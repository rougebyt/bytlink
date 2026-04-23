'use server'

import { createClient } from '@/lib/supabase/server'

export interface ExchangeRate {
  currency: string
  rate_to_usd: number
  updated_at: string
}

// Fetches all exchange rates from our DB (populated hourly by the cron job).
// Called server-side before rendering the invoices page and dashboard.
// Returns empty array gracefully if table is missing or empty.
export async function getExchangeRates(): Promise<ExchangeRate[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('exchange_rates')
    .select('currency, rate_to_usd, updated_at')

  if (error || !data) return []
  return data as ExchangeRate[]
}

// Returns a map of currency → rate_to_usd for quick lookups
export async function getExchangeRateMap(): Promise<Record<string, number>> {
  const rates = await getExchangeRates()
  const map: Record<string, number> = {}
  for (const r of rates) map[r.currency.toUpperCase()] = r.rate_to_usd
  return map
}