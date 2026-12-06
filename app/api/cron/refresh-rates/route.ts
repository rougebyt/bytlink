import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

// This route is called by Vercel Cron daily at 08:00 UTC (see vercel.json).
// It fetches the latest exchange rates from ExchangeRate-API and upserts them
// into the `exchange_rates` table using the service role key.
// Protected by CRON_SECRET so only authorized callers can trigger it.

const CURRENCIES_WE_CARE_ABOUT = [
  'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'CHF',
  'JPY', 'SEK', 'NOK', 'DKK', 'SGD', 'AED',
  'SAR', 'INR', 'NGN', 'KES', 'GHS', 'ZAR',
  'EGP', 'MAD', 'TZS', 'UGX',
]

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const apiKey = process.env.EXCHANGE_RATE_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: 'EXCHANGE_RATE_API_KEY not set' }, { status: 500 })
  }

  let rates: Record<string, number>
  try {
    const res = await fetch(
      `https://v6.exchangerate-api.com/v6/${apiKey}/latest/USD`,
      { next: { revalidate: 0 } }
    )
    if (!res.ok) {
      const text = await res.text()
      return NextResponse.json(
        { error: `ExchangeRate-API error: ${res.status}`, detail: text },
        { status: 502 }
      )
    }
    const json = await res.json()
    if (json.result !== 'success' || !json.conversion_rates) {
      return NextResponse.json({ error: 'API returned non-success', detail: json }, { status: 502 })
    }
    rates = json.conversion_rates
  } catch (err) {
    return NextResponse.json({ error: 'Failed to fetch exchange rates', detail: String(err) }, { status: 502 })
  }

  let supabase: ReturnType<typeof createAdminClient>
  try {
    supabase = createAdminClient()
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Supabase admin configuration error' },
      { status: 500 }
    )
  }

  const now = new Date().toISOString()
  const rows = CURRENCIES_WE_CARE_ABOUT
    .filter(cur => typeof rates[cur] === 'number' && Number.isFinite(rates[cur]))
    .map(cur => ({
      currency:    cur,
      rate_to_usd: rates[cur],
      updated_at:  now,
    }))

  const { error } = await supabase
    .from('exchange_rates')
    .upsert(rows, { onConflict: 'currency' })

  if (error) {
    return NextResponse.json({ error: 'Supabase upsert failed', detail: error.message }, { status: 500 })
  }

  return NextResponse.json({
    ok: true,
    updated: rows.length,
    currencies: rows.map(r => r.currency),
    timestamp: now,
  })
}
