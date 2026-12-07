import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

const mockState = {
  user: { id: 'user-1' } as { id: string } | null,
  selectError: null as { message: string } | null,
  clientsData: [{ id: 'c-1', user_id: 'user-1', name: 'Alice', email: 'alice@example.com', company: 'Acme' }],
  updatePayloads: [] as Record<string, unknown>[],
  activityInserts: [] as unknown[],
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: mockState.user } }),
    },
    from: (table: string) => {
      if (table === 'clients') {
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({
                data: mockState.selectError ? null : mockState.clientsData,
                error: mockState.selectError,
              }),
            }),
          }),
          update: (payload: Record<string, unknown>) => {
            mockState.updatePayloads.push(payload)
            return {
              eq: () => ({
                eq: () => ({
                  select: () => ({
                    single: async () => ({
                      data: { id: 'c-1', user_id: 'user-1', name: 'Alice Updated', email: 'alice@example.com', company: 'Acme', ...payload },
                      error: null,
                    }),
                  }),
                }),
              }),
            }
          },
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

import { getClientsWithError, updateClient } from '@/actions/clients'

describe('client server actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockState.user = { id: 'user-1' }
    mockState.selectError = null
    mockState.updatePayloads = []
    mockState.activityInserts = []
  })

  it('surfaces database read errors in getClientsWithError', async () => {
    mockState.selectError = { message: 'connection refused' }
    const res = await getClientsWithError()
    expect(res.data).toEqual([])
    expect(res.error).toBe('connection refused')
  })

  it('preserves omitted email and company on partial updateClient calls', async () => {
    const res = await updateClient('c-1', { name: 'Alice Updated' })
    expect(res.error).toBeUndefined()
    expect(mockState.updatePayloads).toEqual([{ name: 'Alice Updated' }])
    expect('email' in mockState.updatePayloads[0]).toBe(false)
    expect('company' in mockState.updatePayloads[0]).toBe(false)
  })

  it('rejects empty name updates', async () => {
    const res = await updateClient('c-1', { name: '   ' })
    expect(res.error).toMatch(/cannot be empty/i)
    expect(mockState.updatePayloads).toHaveLength(0)
  })
})
