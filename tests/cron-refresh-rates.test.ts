import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const upsertMock = vi.fn()
const fromMock = vi.fn(() => ({ upsert: upsertMock }))

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({ from: fromMock }),
}))

import { GET } from '@/app/api/cron/refresh-rates/route'

describe('GET /api/cron/refresh-rates', () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    vi.clearAllMocks()
    process.env = { ...originalEnv }
  })

  afterEach(() => {
    process.env = originalEnv
    vi.unstubAllGlobals()
  })

  it('fails closed with 401 when CRON_SECRET is missing', async () => {
    delete process.env.CRON_SECRET
    const res = await GET(new Request('http://localhost/api/cron/refresh-rates'))
    expect(res.status).toBe(401)
  })

  it('rejects requests with invalid Authorization header', async () => {
    process.env.CRON_SECRET = 'super-secret'
    const res = await GET(
      new Request('http://localhost/api/cron/refresh-rates', {
        headers: { authorization: 'Bearer wrong-secret' },
      })
    )
    expect(res.status).toBe(401)
  })

  it('upserts rates when authorized with valid CRON_SECRET', async () => {
    process.env.CRON_SECRET = 'super-secret'
    process.env.EXCHANGE_RATE_API_KEY = 'rate-key'
    upsertMock.mockResolvedValue({ error: null })

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          result: 'success',
          conversion_rates: { USD: 1, EUR: 0.92, JPY: 150.5 },
        }),
      })
    )

    const res = await GET(
      new Request('http://localhost/api/cron/refresh-rates', {
        headers: { authorization: 'Bearer super-secret' },
      })
    )
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json.ok).toBe(true)
    expect(json.updated).toBe(3)
    expect(fromMock).toHaveBeenCalledWith('exchange_rates')
    expect(upsertMock).toHaveBeenCalledTimes(1)
  })
})
