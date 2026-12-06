import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

const retrieveSessionMock = vi.fn()
const expireSessionMock = vi.fn()

vi.mock('@/lib/stripe', () => ({
  getStripe: () => ({
    checkout: {
      sessions: {
        retrieve: retrieveSessionMock,
        expire: expireSessionMock,
      },
    },
  }),
}))

const adminUpdatePayloads: Record<string, unknown>[] = []
const adminUpdateFilters: Array<{ op: string; col: string; val: unknown }> = []

function makeAdminUpdateChain(payload: Record<string, unknown>) {
  adminUpdatePayloads.push(payload)
  const chain: any = {
    eq: (col: string, val: unknown) => {
      adminUpdateFilters.push({ op: 'eq', col, val })
      return chain
    },
    neq: (col: string, val: unknown) => {
      adminUpdateFilters.push({ op: 'neq', col, val })
      return chain
    },
    is: (col: string, val: unknown) => {
      adminUpdateFilters.push({ op: 'is', col, val })
      return chain
    },
    or: (expr: string) => {
      adminUpdateFilters.push({ op: 'or', col: 'or', val: expr })
      return chain
    },
    select: () => ({
      single: async () => ({
        data: mockState.updateError ? null : { ...mockState.updatedRow, ...payload },
        error: mockState.updateError ?? (mockState.updatedRow ? null : { message: 'Update blocked' }),
      }),
    }),
  }
  return chain
}

const adminUpdateMock = vi.fn((payload: Record<string, unknown>) => makeAdminUpdateChain(payload))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({
      update: adminUpdateMock,
    }),
  }),
}))

const mockState = {
  user: { id: 'user-1' } as { id: string } | null,
  existingProject: { id: 'proj-1', title: 'Site' } as { id: string; title: string } | null,
  existingInvoice: null as {
    id: string
    project_id: string
    amount: number
    currency: string
    status: string
    stripe_session_id: string | null
    checkout_locked_until: string | null
  } | null,
  updatedRow: null as Record<string, unknown> | null,
  updateError: null as { message: string; code?: string } | null,
  deletedRow: null as { id: string } | null,
  activityInserts: [] as unknown[],
  lastUpdateFilters: [] as Array<{ op: string; col: string; val: unknown }>,
}

function makeUpdateChain() {
  const chain: any = {
    eq: (col: string, val: unknown) => {
      mockState.lastUpdateFilters.push({ op: 'eq', col, val })
      return chain
    },
    neq: (col: string, val: unknown) => {
      mockState.lastUpdateFilters.push({ op: 'neq', col, val })
      return chain
    },
    is: (col: string, val: unknown) => {
      mockState.lastUpdateFilters.push({ op: 'is', col, val })
      return chain
    },
    or: (expr: string) => {
      mockState.lastUpdateFilters.push({ op: 'or', col: 'or', val: expr })
      return chain
    },
    select: () => ({
      single: async () => ({
        data: mockState.updateError ? null : mockState.updatedRow,
        error: mockState.updateError ?? (mockState.updatedRow ? null : { message: 'Update blocked' }),
      }),
    }),
  }
  return chain
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: mockState.user } }),
    },
    from: (table: string) => {
      if (table === 'projects') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                single: async () => ({
                  data: mockState.existingProject,
                  error: mockState.existingProject ? null : { message: 'Not found' },
                }),
              }),
            }),
          }),
        }
      }
      if (table === 'invoices') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                single: async () => ({
                  data: mockState.existingInvoice,
                  error: mockState.existingInvoice ? null : { message: 'Not found' },
                }),
              }),
            }),
          }),
          update: () => makeUpdateChain(),
          delete: () => ({
            eq: () => ({
              eq: () => ({
                neq: () => ({
                  select: () => ({
                    maybeSingle: async () => ({
                      data: mockState.deletedRow,
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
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

import { createInvoice, updateInvoice, deleteInvoice } from '@/actions/invoices'

describe('invoice server actions integrity', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockState.user = { id: 'user-1' }
    mockState.existingProject = { id: 'proj-1', title: 'Site' }
    mockState.existingInvoice = {
      id: 'inv-1',
      project_id: 'proj-1',
      amount: 250,
      currency: 'USD',
      status: 'pending',
      stripe_session_id: null,
      checkout_locked_until: null,
    }
    mockState.updatedRow = {
      id: 'inv-1',
      project_id: 'proj-1',
      amount: 300,
      currency: 'USD',
      status: 'pending',
      stripe_session_id: null,
    }
    mockState.updateError = null
    mockState.deletedRow = { id: 'inv-1' }
    mockState.activityInserts = []
    mockState.lastUpdateFilters = []
    adminUpdatePayloads.length = 0
    adminUpdateFilters.length = 0
  })

  it('rejects unsupported currencies on createInvoice and updateInvoice', async () => {
    const createRes = await createInvoice({
      project_id: 'proj-1',
      amount: 100,
      currency: 'ETB',
      due_date: null,
    })
    expect(createRes.error).toMatch(/unsupported currency/i)

    const updateRes = await updateInvoice('inv-1', { currency: 'ETB' })
    expect(updateRes.error).toMatch(/unsupported currency/i)
  })

  it('rejects fractional JPY amounts on createInvoice and updateInvoice', async () => {
    const createRes = await createInvoice({
      project_id: 'proj-1',
      amount: 1500.5,
      currency: 'JPY',
      due_date: null,
    })
    expect(createRes.error).toMatch(/whole numbers/i)

    const updateRes = await updateInvoice('inv-1', { amount: 1500.5, currency: 'JPY' })
    expect(updateRes.error).toMatch(/whole numbers/i)
  })

  it('blocks setting status manually via updateInvoice', async () => {
    const result = await updateInvoice('inv-1', { status: 'paid' } as any)
    expect(result.error).toMatch(/status cannot be changed/i)
  })

  it('blocks editing an already paid invoice', async () => {
    mockState.existingInvoice!.status = 'paid'
    const result = await updateInvoice('inv-1', { amount: 999 })
    expect(result.error).toMatch(/paid invoices cannot be modified/i)
  })

  it('applies atomic lease and session guards on update when amount changes', async () => {
    const result = await updateInvoice('inv-1', { amount: 300 })
    expect(result.error).toBeUndefined()
    expect(mockState.lastUpdateFilters.some(f => f.op === 'or' && String(f.val).includes('checkout_locked_until'))).toBe(true)
    expect(mockState.lastUpdateFilters.some(f => f.op === 'is' && f.col === 'stripe_session_id')).toBe(true)
  })

  it('returns an error if a concurrent checkout claims the lease before update commits', async () => {
    mockState.updateError = { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' }
    const result = await updateInvoice('inv-1', { amount: 300 })
    expect(result.error).toMatch(/checkout session is active or already paid/i)
  })

  it('expires an open Stripe checkout session and atomically clears stripe_session_id when amount changes', async () => {
    mockState.existingInvoice!.stripe_session_id = 'cs_open_1'
    retrieveSessionMock.mockResolvedValue({ status: 'open', payment_status: 'unpaid' })
    expireSessionMock.mockResolvedValue({ id: 'cs_open_1', status: 'expired' })

    const result = await updateInvoice('inv-1', { amount: 300 })

    expect(result.error).toBeUndefined()
    expect(expireSessionMock).toHaveBeenCalledWith('cs_open_1')
    expect(adminUpdateMock).toHaveBeenCalledTimes(1)
    expect(adminUpdatePayloads[0]).toMatchObject({ amount: 300, stripe_session_id: null })
    expect(adminUpdateFilters.some(f => f.op === 'eq' && f.col === 'stripe_session_id' && f.val === 'cs_open_1')).toBe(true)
    expect(adminUpdateFilters.some(f => f.op === 'or' && String(f.val).includes('checkout_locked_until'))).toBe(true)
    expect(result.data?.stripe_session_id).toBeNull()
  })

  it('blocks editing when an existing Stripe checkout session is already paid', async () => {
    mockState.existingInvoice!.stripe_session_id = 'cs_paid_1'
    retrieveSessionMock.mockResolvedValue({ status: 'complete', payment_status: 'paid' })

    const result = await updateInvoice('inv-1', { amount: 300 })

    expect(result.error).toMatch(/already been completed/i)
    expect(expireSessionMock).not.toHaveBeenCalled()
  })

  it('allows updating pending invoice amount', async () => {
    const result = await updateInvoice('inv-1', { amount: 300 })
    expect(result.error).toBeUndefined()
    expect(result.data).toBeDefined()
    expect(mockState.activityInserts).toHaveLength(1)
  })

  it('blocks deleting a paid invoice', async () => {
    mockState.existingInvoice!.status = 'paid'
    const result = await deleteInvoice('inv-1')
    expect(result.error).toMatch(/paid invoices cannot be deleted/i)
  })

  it('allows deleting a pending invoice', async () => {
    const result = await deleteInvoice('inv-1')
    expect(result.error).toBeUndefined()
    expect(mockState.activityInserts).toHaveLength(1)
  })
})
