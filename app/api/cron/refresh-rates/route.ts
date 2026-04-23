import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

// This route is called by Vercel Cron every hour (see vercel.json).
// It fetches the latest exchange rates from ExchangeRate-API (free tier)
// and upserts them into the `exchange_rates` table.
//
// Uses the SERVICE ROLE key — never expose this to the client.
// Protected by a CRON_SECRET check so only Vercel (or you) can trigger it.
//
// ExchangeRate-API free tier:
//   - Base currency: USD
//   - Response: { conversion_rates: { ETB: 125.5, EUR: 0.92, ... } }
//   - 1,500 req/month free — at 1/hour we use ~720/month (well within limit)

const CURRENCIES_WE_CARE_ABOUT = [
  'USD', 'ETB', 'EUR', 'GBP', 'CAD', 'AUD',
  'INR', 'NGN', 'KES', 'GHS', 'ZAR', 'EGP',
  'MAD', 'TZS', 'UGX',
]

export async function GET(request: Request) {
  // ── Auth check ─────────────────────────────────────────────────────────────
  const authHeader = request.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // ── Fetch from ExchangeRate-API ────────────────────────────────────────────
  const apiKey = process.env.EXCHANGE_RATE_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: 'EXCHANGE_RATE_API_KEY not set' }, { status: 500 })
  }

  let rates: Record<string, number>
  try {
    const res = await fetch(
      `https://v6.exchangerate-api.com/v6/${apiKey}/latest/USD`,
      { next: { revalidate: 0 } } // never cache — we want fresh data
    )
    if (!res.ok) {
      const text = await res.text()
      return NextResponse.json(
        { error: `ExchangeRate-API error: ${res.status}`, detail: text },
        { status: 502 }
      )
    }
    const json = await res.json()
    if (json.result !== 'success') {
      return NextResponse.json({ error: 'API returned non-success', detail: json }, { status: 502 })
    }
    rates = json.conversion_rates
  } catch (err) {
    return NextResponse.json({ error: 'Failed to fetch exchange rates', detail: String(err) }, { status: 502 })
  }

  // ── Upsert into Supabase (service role — bypasses RLS) ────────────────────
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const now = new Date().toISOString()
  const rows = CURRENCIES_WE_CARE_ABOUT
    .filter(cur => rates[cur] !== undefined)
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