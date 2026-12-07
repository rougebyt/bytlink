import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

const constructEventMock = vi.fn()
const subscriptionsRetrieveMock = vi.fn()

vi.mock('@/lib/stripe', () => ({
  getStripe: () => ({
    webhooks: {
      constructEvent: constructEventMock,
    },
    subscriptions: {
      retrieve: subscriptionsRetrieveMock,
    },
  }),
}))

const mockState = {
  existingWebhook: null as { id: string } | null,
  invoice: null as { id: string; user_id: string; amount: number; currency: string; status: string } | null,
  updatedInvoice: { id: 'inv-1' } as { id: string } | null,
  updateError: null as { message: string } | null,
  profile: null as { id: string; plan: string; stripe_customer_id: string | null; stripe_subscription_id: string | null } | null,
  profileUpdates: [] as Record<string, unknown>[],
  activityInserts: [] as unknown[],
  webhookInserts: [] as unknown[],
}

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === 'webhook_logs') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: mockState.existingWebhook, error: null }),
              }),
            }),
          }),
          insert: async (row: unknown) => {
            mockState.webhookInserts.push(row)
            return { error: null }
          },
        }
      }
      if (table === 'invoices') {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({
                data: mockState.invoice,
                error: mockState.invoice ? null : { message: 'Not found' },
              }),
            }),
          }),
          update: () => ({
            eq: () => ({
              neq: () => ({
                select: () => ({
                  maybeSingle: async () => ({
                    data: mockState.updatedInvoice,
                    error: mockState.updateError,
                  }),
                }),
              }),
            }),
          }),
        }
      }
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: (_col: string, val: string) => ({
              maybeSingle: async () => {
                const p = mockState.profile
                if (!p) return { data: null, error: null }
                if (p.stripe_subscription_id === val || p.stripe_customer_id === val || p.id === val) {
                  return { data: { id: p.id }, error: null }
                }
                return { data: null, error: null }
              },
            }),
          }),
          update: (payload: Record<string, unknown>) => ({
            eq: async () => {
              mockState.profileUpdates.push(payload)
              if (mockState.profile) Object.assign(mockState.profile, payload)
              return { error: null }
            },
          }),
        }
      }
      if (table === 'activity_log') {
        return {
          insert: async (row: unknown) => {
            mockState.activityInserts.push(row)
            return { error: null }
          },
        }
      }
      throw new Error(`Unexpected table: ${table}`)
    },
  }),
}))

import { POST } from '@/app/api/webhooks/stripe/route'

function makeRequest(body: string, signature?: string) {
  return new NextRequest('http://localhost/api/webhooks/stripe', {
    method: 'POST',
    headers: signature ? { 'stripe-signature': signature } : {},
    body,
  })
}

describe('POST /api/webhooks/stripe', () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    vi.clearAllMocks()
    process.env = {
      ...originalEnv,
      STRIPE_WEBHOOK_SECRET: 'whsec_test',
      STRIPE_PRO_PRICE_ID: 'price_pro_monthly',
      STRIPE_AGENCY_PRICE_ID: 'price_agency_monthly',
    }
    mockState.existingWebhook = null
    mockState.invoice = { id: 'inv-1', user_id: 'user-1', amount: 100, currency: 'USD', status: 'pending' }
    mockState.updatedInvoice = { id: 'inv-1' }
    mockState.updateError = null
    mockState.profile = {
      id: 'user-1',
      plan: 'free',
      stripe_customer_id: 'cus_1',
      stripe_subscription_id: null,
    }
    mockState.profileUpdates = []
    mockState.activityInserts = []
    mockState.webhookInserts = []
  })

  afterEach(() => {
    process.env = originalEnv
  })

  it('returns 400 when stripe-signature header is missing', async () => {
    const res = await POST(makeRequest('{}'))
    expect(res.status).toBe(400)
  })

  it('returns 500 when STRIPE_WEBHOOK_SECRET is not configured', async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET
    const res = await POST(makeRequest('{}', 'sig'))
    expect(res.status).toBe(500)
  })

  it('returns 400 when signature verification fails', async () => {
    constructEventMock.mockImplementation(() => {
      throw new Error('Invalid signature')
    })
    const res = await POST(makeRequest('{}', 'bad-sig'))
    expect(res.status).toBe(400)
  })

  it('ignores replayed events that already exist in webhook_logs', async () => {
    mockState.existingWebhook = { id: 'log-1' }
    constructEventMock.mockReturnValue({
      id: 'evt_duplicate',
      type: 'checkout.session.completed',
      data: { object: {} },
    })

    const res = await POST(makeRequest('{"id":"evt_duplicate"}', 'sig'))
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json).toEqual({ received: true, duplicate: true })
    expect(mockState.activityInserts).toHaveLength(0)
    expect(mockState.webhookInserts).toHaveLength(0)
  })

  it('rejects payment when session amount or currency mismatches invoice', async () => {
    constructEventMock.mockReturnValue({
      id: 'evt_mismatch',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_1',
          mode: 'payment',
          payment_status: 'paid',
          currency: 'usd',
          amount_total: 5000, // expects 10000
          metadata: { invoice_id: 'inv-1', user_id: 'user-1' },
        },
      },
    })

    const res = await POST(makeRequest('{}', 'sig'))
    expect(res.status).toBe(400)
    expect(mockState.activityInserts).toHaveLength(0)
    expect(mockState.webhookInserts).toHaveLength(0)
  })

  it('marks invoice paid, handles zero-decimal JPY amounts, and attributes activity to invoice.user_id', async () => {
    mockState.invoice = { id: 'inv-jpy', user_id: 'owner-user', amount: 5000, currency: 'JPY', status: 'pending' }
    constructEventMock.mockReturnValue({
      id: 'evt_jpy_ok',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_jpy',
          mode: 'payment',
          payment_status: 'paid',
          currency: 'jpy',
          amount_total: 5000,
          metadata: { invoice_id: 'inv-jpy', user_id: 'stale-metadata-user' },
        },
      },
    })

    const res = await POST(makeRequest('{}', 'sig'))
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json).toEqual({ received: true })
    expect(mockState.activityInserts).toHaveLength(1)
    expect(mockState.activityInserts[0]).toMatchObject({ user_id: 'owner-user', entity_id: 'inv-jpy', action: 'paid' })
    expect(mockState.webhookInserts).toHaveLength(1)
  })

  it('activates Pro plan when subscription checkout.session.completed fires', async () => {
    constructEventMock.mockReturnValue({
      id: 'evt_sub_checkout',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_sub',
          mode: 'subscription',
          subscription: 'sub_1',
          client_reference_id: 'user-1',
          metadata: { supabase_user_id: 'user-1', target_plan: 'pro' },
        },
      },
    })
    subscriptionsRetrieveMock.mockResolvedValue({
      id: 'sub_1',
      customer: 'cus_1',
      status: 'active',
      cancel_at_period_end: false,
      current_period_end: 1800000000,
      metadata: { supabase_user_id: 'user-1', target_plan: 'pro' },
      items: { data: [{ price: { id: 'price_pro_monthly' } }] },
    })

    const res = await POST(makeRequest('{}', 'sig'))
    expect(res.status).toBe(200)
    expect(mockState.profile!.plan).toBe('pro')
    expect(mockState.profile!.stripe_subscription_id).toBe('sub_1')
    expect(mockState.webhookInserts).toHaveLength(1)
  })

  it('downgrades profile to free when customer.subscription.deleted fires', async () => {
    mockState.profile = {
      id: 'user-1',
      plan: 'agency',
      stripe_customer_id: 'cus_1',
      stripe_subscription_id: 'sub_1',
    }
    constructEventMock.mockReturnValue({
      id: 'evt_sub_deleted',
      type: 'customer.subscription.deleted',
      data: {
        object: {
          id: 'sub_1',
          customer: 'cus_1',
          status: 'canceled',
          cancel_at_period_end: false,
          current_period_end: 1800000000,
          metadata: {},
          items: { data: [{ price: { id: 'price_agency_monthly' } }] },
        },
      },
    })

    const res = await POST(makeRequest('{}', 'sig'))
    expect(res.status).toBe(200)
    expect(mockState.profile!.plan).toBe('free')
    expect(mockState.profile!.stripe_subscription_id).toBeNull()
    expect(mockState.profileUpdates[0]).toMatchObject({
      plan: 'free',
      subscription_status: 'canceled',
    })
  })
})
