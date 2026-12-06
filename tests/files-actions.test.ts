import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

const storageUploadMock = vi.fn()
const storageRemoveMock = vi.fn()

const mockState = {
  user: { id: 'user-1' } as { id: string } | null,
  projectExists: true,
  plan: 'free',
  usedBytes: 0,
  fileRow: {
    id: 'file-1',
    project_id: 'proj-1',
    file_path: 'user-1/proj-1/authoritative_name.pdf',
    project: { user_id: 'user-1' },
  } as Record<string, unknown> | null,
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: mockState.user } }),
    },
    storage: {
      from: () => ({
        upload: storageUploadMock,
        remove: storageRemoveMock,
      }),
    },
    from: (table: string) => {
      if (table === 'projects') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                single: async () => ({ data: mockState.projectExists ? { id: 'proj-1' } : null, error: null }),
              }),
            }),
          }),
        }
      }
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({ data: { plan: mockState.plan }, error: null }),
            }),
          }),
        }
      }
      if (table === 'project_files') {
        return {
          select: (cols: string) => {
            if (cols.includes('file_size')) {
              return {
                eq: async () => ({
                  data: mockState.usedBytes > 0
                    ? [{ file_size: mockState.usedBytes, project: { user_id: 'user-1' } }]
                    : [],
                  error: null,
                }),
              }
            }
            return {
              eq: () => ({
                single: async () => ({ data: mockState.fileRow, error: null }),
              }),
            }
          },
          delete: () => ({
            eq: async () => ({ error: null }),
          }),
        }
      }
      throw new Error(`Unexpected table: ${table}`)
    },
  }),
}))

import { uploadFile, deleteFile } from '@/actions/files'

describe('file server actions security', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockState.user = { id: 'user-1' }
    mockState.projectExists = true
    mockState.plan = 'free'
    mockState.usedBytes = 0
    storageUploadMock.mockResolvedValue({ error: null })
    storageRemoveMock.mockResolvedValue({ error: null })
  })

  it('rejects disallowed SVG uploads before touching storage', async () => {
    const formData = new FormData()
    const file = new File(['<svg onload="alert(1)"></svg>'], 'evil.svg', { type: 'image/svg+xml' })
    formData.append('file', file)

    const result = await uploadFile('proj-1', formData)
    expect(result.error).toMatch(/not allowed/i)
    expect(storageUploadMock).not.toHaveBeenCalled()
  })

  it('deletes using the authoritative DB file_path instead of untrusted client input', async () => {
    const result = await deleteFile('file-1', 'user-1/proj-2/different_file.pdf')
    expect(result.error).toBeUndefined()
    expect(storageRemoveMock).toHaveBeenCalledWith(['user-1/proj-1/authoritative_name.pdf'])
  })
})
