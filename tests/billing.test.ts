import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

vi.mock('@/lib/app-url', () => ({
  getAppUrl: async () => 'http://localhost:3000',
}))

const customersCreateMock = vi.fn()
const sessionsCreateMock = vi.fn()
const subscriptionsRetrieveMock = vi.fn()
const subscriptionsUpdateMock = vi.fn()

vi.mock('@/lib/stripe', () => ({
  getStripe: () => ({
    customers: {
      create: customersCreateMock,
    },
    checkout: {
      sessions: {
        create: sessionsCreateMock,
      },
    },
    subscriptions: {
      retrieve: subscriptionsRetrieveMock,
      update: subscriptionsUpdateMock,
    },
  }),
}))

interface ProfileRow {
  id: string
  full_name: string | null
  plan: 'free' | 'pro' | 'agency'
  stripe_customer_id: string | null
  stripe_subscription_id: string | null
  subscription_status: string | null
  subscription_current_period_end: string | null
  subscription_cancel_at_period_end: boolean
}

const mockState = {
  user: { id: 'user-1', email: 'jane@example.com' } as { id: string; email: string } | null,
  profile: null as ProfileRow | null,
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: mockState.user } }),
    },
  }),
}))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () => ({
            data: mockState.profile,
            error: mockState.profile ? null : { message: 'Not found' },
          }),
          maybeSingle: async () => ({
            data: mockState.profile ? { id: mockState.profile.id } : null,
            error: null,
          }),
        }),
      }),
      update: (payload: Partial<ProfileRow>) => {
        // Customer ID CAS path: .eq('id', ...).is('stripe_customer_id', null).select(...).maybeSingle()
        if ('stripe_customer_id' in payload && Object.keys(payload).length === 1) {
          return {
            eq: () => ({
              is: () => ({
                select: () => ({
                  maybeSingle: async () => {
                    if (!mockState.profile || mockState.profile.stripe_customer_id) {
                      return { data: null, error: null }
                    }
                    mockState.profile.stripe_customer_id = payload.stripe_customer_id ?? null
                    return { data: { stripe_customer_id: mockState.profile.stripe_customer_id }, error: null }
                  },
                }),
              }),
            }),
          }
        }

        // Subscription sync update path: .eq('id', ...)
        return {
          eq: async () => {
            if (mockState.profile) {
              Object.assign(mockState.profile, payload)
            }
            return { error: null }
          },
        }
      },
    }),
  }),
}))

import { getPlanForPriceId, resolvePlanFromSubscription } from '@/lib/billing'
import { createSubscriptionCheckout, changeSubscriptionPlan } from '@/actions/billing'

describe('subscription billing', () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    vi.clearAllMocks()
    process.env = {
      ...originalEnv,
      STRIPE_PRO_PRICE_ID: 'price_pro_monthly',
      STRIPE_AGENCY_PRICE_ID: 'price_agency_monthly',
    }
    mockState.user = { id: 'user-1', email: 'jane@example.com' }
    mockState.profile = {
      id: 'user-1',
      full_name: 'Jane Smith',
      plan: 'free',
      stripe_customer_id: null,
      stripe_subscription_id: null,
      subscription_status: null,
      subscription_current_period_end: null,
      subscription_cancel_at_period_end: false,
    }
    customersCreateMock.mockResolvedValue({ id: 'cus_123' })
    sessionsCreateMock.mockResolvedValue({ id: 'cs_sub_1', url: 'https://checkout.stripe.com/c/pay/cs_sub_1' })
  })

  afterEach(() => {
    process.env = originalEnv
  })

  it('maps Stripe price IDs and subscription statuses to effective plans', () => {
    expect(getPlanForPriceId('price_pro_monthly')).toBe('pro')
    expect(getPlanForPriceId('price_agency_monthly')).toBe('agency')
    expect(getPlanForPriceId('price_unknown')).toBeNull()

    expect(resolvePlanFromSubscription({ status: 'active', priceId: 'price_pro_monthly' })).toBe('pro')
    expect(resolvePlanFromSubscription({ status: 'trialing', priceId: 'price_agency_monthly' })).toBe('agency')
    expect(resolvePlanFromSubscription({ status: 'canceled', priceId: 'price_agency_monthly' })).toBe('free')
    expect(resolvePlanFromSubscription({ status: 'unpaid', priceId: 'price_pro_monthly' })).toBe('free')
  })

  it('returns a clear error when the plan Stripe Price ID is missing', async () => {
    delete process.env.STRIPE_PRO_PRICE_ID
    const res = await createSubscriptionCheckout('pro')
    expect(res.error).toMatch(/STRIPE_PRO_PRICE_ID/i)
    expect(sessionsCreateMock).not.toHaveBeenCalled()
  })

  it('creates a Stripe customer and subscription checkout session for free accounts', async () => {
    const res = await createSubscriptionCheckout('pro')
    expect(customersCreateMock).toHaveBeenCalledWith({
      email: 'jane@example.com',
      name: 'Jane Smith',
      metadata: { supabase_user_id: 'user-1' },
    })
    expect(mockState.profile!.stripe_customer_id).toBe('cus_123')
    expect(sessionsCreateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        customer: 'cus_123',
        mode: 'subscription',
        line_items: [{ price: 'price_pro_monthly', quantity: 1 }],
        success_url: 'http://localhost:3000/settings?billing=success',
        cancel_url: 'http://localhost:3000/settings?billing=canceled',
      })
    )
    expect(res).toEqual({ data: { url: 'https://checkout.stripe.com/c/pay/cs_sub_1' } })
  })

  it('switches an active Pro subscription to Agency and syncs profile immediately', async () => {
    mockState.profile!.plan = 'pro'
    mockState.profile!.stripe_customer_id = 'cus_123'
    mockState.profile!.stripe_subscription_id = 'sub_123'
    mockState.profile!.subscription_status = 'active'

    subscriptionsRetrieveMock.mockResolvedValue({
      id: 'sub_123',
      status: 'active',
      cancel_at_period_end: false,
      metadata: {},
      items: { data: [{ id: 'si_1', price: { id: 'price_pro_monthly' } }] },
    })
    subscriptionsUpdateMock.mockResolvedValue({
      id: 'sub_123',
      customer: 'cus_123',
      status: 'active',
      cancel_at_period_end: false,
      current_period_end: 1800000000,
      metadata: { supabase_user_id: 'user-1', target_plan: 'agency' },
      items: { data: [{ id: 'si_1', price: { id: 'price_agency_monthly' } }] },
    })

    const res = await changeSubscriptionPlan('agency')
    expect(res).toEqual({ data: { plan: 'agency' } })
    expect(subscriptionsUpdateMock).toHaveBeenCalledWith(
      'sub_123',
      expect.objectContaining({
        items: [{ id: 'si_1', price: 'price_agency_monthly' }],
        cancel_at_period_end: false,
      })
    )
    expect(mockState.profile!.plan).toBe('agency')
    expect(mockState.profile!.subscription_status).toBe('active')
  })

  it('rejects switching to the same active plan', async () => {
    mockState.profile!.plan = 'pro'
    mockState.profile!.stripe_subscription_id = 'sub_123'
    subscriptionsRetrieveMock.mockResolvedValue({
      id: 'sub_123',
      status: 'active',
      cancel_at_period_end: false,
      items: { data: [{ id: 'si_1', price: { id: 'price_pro_monthly' } }] },
    })

    const res = await changeSubscriptionPlan('pro')
    expect(res.error).toMatch(/already on the pro plan/i)
    expect(subscriptionsUpdateMock).not.toHaveBeenCalled()
  })

  it('blocks plan switching when subscription payment is past_due', async () => {
    mockState.profile!.plan = 'pro'
    mockState.profile!.stripe_subscription_id = 'sub_123'
    subscriptionsRetrieveMock.mockResolvedValue({
      id: 'sub_123',
      status: 'past_due',
      items: { data: [{ id: 'si_1', price: { id: 'price_pro_monthly' } }] },
    })

    const res = await changeSubscriptionPlan('agency')
    expect(res.error).toMatch(/billing portal/i)
    expect(subscriptionsUpdateMock).not.toHaveBeenCalled()
  })
})
