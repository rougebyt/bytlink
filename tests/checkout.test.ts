import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('next/headers', () => ({
  headers: async () => new Headers({ host: 'localhost:3000' }),
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: null } }) },
  }),
}))

const retrieveMock = vi.fn()
const expireMock = vi.fn()
const createSessionMock = vi.fn()

vi.mock('@/lib/stripe', () => ({
  getStripe: () => ({
    checkout: {
      sessions: {
        retrieve: retrieveMock,
        expire: expireMock,
        create: createSessionMock,
      },
    },
  }),
}))

interface InvoiceRow {
  id: string
  amount: number
  currency: string
  status: string
  user_id: string
  stripe_session_id: string | null
  checkout_locked_until: string | null
  checkout_lock_token: string | null
  project: { id: string; title: string; client: { id: string; name: string; email: string } }
}

const mockState = {
  invoice: null as InvoiceRow | null,
  failSaveSession: false,
}

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: mockState.invoice ? { status: mockState.invoice.status } : null,
            error: null,
          }),
        }),
      }),
      update: (payload: Record<string, unknown>) => {
        // Claim lease path: .eq('id', ...).neq('status', 'paid').or(...).select(...).maybeSingle()
        if ('checkout_locked_until' in payload && !('stripe_session_id' in payload)) {
          return {
            eq: (_col: string, val: string) => ({
              neq: () => ({
                or: () => ({
                  select: () => ({
                    maybeSingle: async () => {
                      const inv = mockState.invoice
                      const now = Date.now()
                      const isLocked =
                        inv?.checkout_locked_until != null &&
                        new Date(inv.checkout_locked_until).getTime() > now
                      if (!inv || inv.id !== val || inv.status === 'paid' || isLocked) {
                        return { data: null, error: null }
                      }
                      inv.checkout_locked_until = payload.checkout_locked_until as string
                      inv.checkout_lock_token = payload.checkout_lock_token as string
                      return { data: { ...inv }, error: null }
                    },
                  }),
                }),
              }),
              // Release lease path in finally: .eq('id', ...).eq('checkout_lock_token', ...)
              eq: async (_tokenCol: string, tokenVal: string) => {
                const inv = mockState.invoice
                if (inv && inv.id === val && inv.checkout_lock_token === tokenVal) {
                  inv.checkout_locked_until = null
                  inv.checkout_lock_token = null
                }
                return { error: null }
              },
            }),
          }
        }

        // Save stripe_session_id + release lease path:
        // .eq('id', ...).eq('checkout_lock_token', ...).eq('amount', ...).eq('currency', ...).neq('status', 'paid').select('id').maybeSingle()
        return {
          eq: (_idCol: string, idVal: string) => ({
            eq: (_tokCol: string, tokVal: string) => ({
              eq: (_amtCol: string, amtVal: number) => ({
                eq: (_curCol: string, curVal: string) => ({
                  neq: () => ({
                    select: () => ({
                      maybeSingle: async () => {
                        if (mockState.failSaveSession) {
                          return { data: null, error: { message: 'DB error' } }
                        }
                        const inv = mockState.invoice
                        if (
                          !inv ||
                          inv.id !== idVal ||
                          inv.checkout_lock_token !== tokVal ||
                          inv.amount !== amtVal ||
                          inv.currency !== curVal ||
                          inv.status === 'paid'
                        ) {
                          return { data: null, error: null }
                        }
                        inv.stripe_session_id = payload.stripe_session_id as string
                        inv.checkout_locked_until = null
                        inv.checkout_lock_token = null
                        return { data: { id: inv.id }, error: null }
                      },
                    }),
                  }),
                }),
              }),
            }),
          }),
        }
      },
    }),
  }),
}))

import { initiatePublicCheckout } from '@/actions/checkout'

describe('initiatePublicCheckout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockState.invoice = {
      id: 'inv-1',
      amount: 100,
      currency: 'USD',
      status: 'pending',
      user_id: 'user-1',
      stripe_session_id: null,
      checkout_locked_until: null,
      checkout_lock_token: null,
      project: { id: 'proj-1', title: 'Site', client: { id: 'c-1', name: 'Alice', email: 'alice@example.com' } },
    }
    mockState.failSaveSession = false
    createSessionMock.mockResolvedValue({ id: 'cs_new', url: 'https://checkout.stripe.com/c/pay/cs_new' })
    expireMock.mockResolvedValue({ id: 'cs_expired', status: 'expired' })
  })

  it('rejects unsupported currencies before calling Stripe and releases lease', async () => {
    mockState.invoice!.currency = 'ETB'
    const result = await initiatePublicCheckout('inv-1')
    expect(result.error).toMatch(/unsupported invoice currency/i)
    expect(createSessionMock).not.toHaveBeenCalled()
    expect(mockState.invoice!.checkout_locked_until).toBeNull()
  })

  it('fails closed if reconciling an existing checkout session errors and releases lease', async () => {
    mockState.invoice!.stripe_session_id = 'cs_old'
    retrieveMock.mockRejectedValue(new Error('Stripe timeout'))

    const result = await initiatePublicCheckout('inv-1')
    expect(result.error).toMatch(/unable to verify existing checkout session/i)
    expect(createSessionMock).not.toHaveBeenCalled()
    expect(mockState.invoice!.checkout_locked_until).toBeNull()
  })

  it('expires an open prior session before creating a new session', async () => {
    mockState.invoice!.stripe_session_id = 'cs_old'
    retrieveMock.mockResolvedValue({ status: 'open', payment_status: 'unpaid' })

    const result = await initiatePublicCheckout('inv-1')
    expect(expireMock).toHaveBeenCalledWith('cs_old')
    expect(createSessionMock).toHaveBeenCalledTimes(1)
    expect(result).toEqual({ data: { url: 'https://checkout.stripe.com/c/pay/cs_new' } })
    expect(mockState.invoice!.stripe_session_id).toBe('cs_new')
    expect(mockState.invoice!.checkout_locked_until).toBeNull()
  })

  it('expires the newly created session if saving stripe_session_id fails', async () => {
    mockState.failSaveSession = true

    const result = await initiatePublicCheckout('inv-1')
    expect(result.error).toMatch(/could not save checkout session/i)
    expect(expireMock).toHaveBeenCalledWith('cs_new')
    expect(mockState.invoice!.checkout_locked_until).toBeNull()
  })

  it('expires the newly created session if invoice amount changed before finalization', async () => {
    createSessionMock.mockImplementation(async () => {
      mockState.invoice!.amount = 250
      return { id: 'cs_stale', url: 'https://checkout.stripe.com/c/pay/cs_stale' }
    })

    const result = await initiatePublicCheckout('inv-1')
    expect(result.error).toMatch(/invoice details changed/i)
    expect(expireMock).toHaveBeenCalledWith('cs_stale')
    expect(mockState.invoice!.stripe_session_id).toBeNull()
    expect(mockState.invoice!.checkout_locked_until).toBeNull()
  })

  it('allows only one session to be created under concurrent checkout requests', async () => {
    createSessionMock.mockImplementation(
      () => new Promise(resolve => setTimeout(() => resolve({
        id: 'cs_concurrent',
        url: 'https://checkout.stripe.com/c/pay/cs_concurrent',
      }), 20))
    )

    const [first, second] = await Promise.all([
      initiatePublicCheckout('inv-1'),
      initiatePublicCheckout('inv-1'),
    ])

    expect(createSessionMock).toHaveBeenCalledTimes(1)
    const results = [first, second]
    expect(results.filter(r => r.data?.url)).toHaveLength(1)
    expect(results.filter(r => r.error?.match(/already in progress/i))).toHaveLength(1)
    expect(mockState.invoice!.checkout_locked_until).toBeNull()
  })
})
