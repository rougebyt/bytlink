'use server'

import { createClient } from '@/lib/supabase/server'

export interface RevenuePoint {
  month: string   // e.g. "Jan", "Feb"
  amount: number
  currency: string
}

export interface ProjectStats {
  todo: number
  progress: number
  review: number
  done: number
  total: number
}

export interface AnalyticsData {
  // Revenue per currency for the last 6 months (only paid invoices)
  revenuePerCurrency: Record<string, RevenuePoint[]>
  projectStats: ProjectStats
  recentActivity: ActivityEntry[]
  error?: string
}

export interface ActivityEntry {
  id: string
  entity_type: string
  action: string
  meta: Record<string, unknown> | null
  created_at: string
}

export async function getDashboardAnalytics(): Promise<AnalyticsData> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return {
      revenuePerCurrency: {},
      projectStats: { todo: 0, progress: 0, review: 0, done: 0, total: 0 },
      recentActivity: [],
    }
  }

  // ── Last 6 months of paid invoices ──────────────────────────────────────────
  const sixMonthsAgo = new Date()
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5)
  sixMonthsAgo.setDate(1)
  sixMonthsAgo.setHours(0, 0, 0, 0)

  const [
    { data: paidInvoices, error: paidErr },
    { data: projects, error: projErr },
    { data: activityLog, error: actErr },
  ] = await Promise.all([
    supabase
      .from('invoices')
      .select('amount, currency, paid_at')
      .eq('user_id', user.id)
      .eq('status', 'paid')
      .gte('paid_at', sixMonthsAgo.toISOString()),
    supabase
      .from('projects')
      .select('status')
      .eq('user_id', user.id),
    supabase
      .from('activity_log')
      .select('id, entity_type, action, meta, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10),
  ])

  // ── Build last-6-months label array ─────────────────────────────────────────
  const months: { label: string; year: number; month: number }[] = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date()
    d.setMonth(d.getMonth() - i)
    months.push({
      label: d.toLocaleString('en-US', { month: 'short' }),
      year: d.getFullYear(),
      month: d.getMonth(),
    })
  }

  // ── Bucket paid invoices into currency buckets, then month buckets ───────────
  const currencyBuckets: Record<string, Record<string, number>> = {}
  for (const inv of paidInvoices ?? []) {
    const cur = (inv.currency ?? 'USD').toUpperCase()
    const paidDate = new Date(inv.paid_at)
    const label = months.find(
      m => m.year === paidDate.getFullYear() && m.month === paidDate.getMonth()
    )?.label
    if (!label) continue
    if (!currencyBuckets[cur]) currencyBuckets[cur] = {}
    currencyBuckets[cur][label] = (currencyBuckets[cur][label] ?? 0) + Number(inv.amount)
  }

  // Convert to arrays, filling zeros for months without data
  const revenuePerCurrency: Record<string, RevenuePoint[]> = {}
  for (const [cur, bucket] of Object.entries(currencyBuckets)) {
    revenuePerCurrency[cur] = months.map(m => ({
      month: m.label,
      amount: bucket[m.label] ?? 0,
      currency: cur,
    }))
  }

  // If no paid invoices exist yet, show an empty USD chart
  if (Object.keys(revenuePerCurrency).length === 0) {
    revenuePerCurrency['USD'] = months.map(m => ({ month: m.label, amount: 0, currency: 'USD' }))
  }

  // ── Project stats ─────────────────────────────────────────────────────────
  const statsMap: ProjectStats = { todo: 0, progress: 0, review: 0, done: 0, total: 0 }
  for (const p of projects ?? []) {
    statsMap[p.status as keyof Omit<ProjectStats, 'total'>]++
    statsMap.total++
  }

  const queryError = paidErr?.message ?? projErr?.message ?? actErr?.message

  return {
    revenuePerCurrency,
    projectStats: statsMap,
    recentActivity: (activityLog ?? []) as ActivityEntry[],
    ...(queryError ? { error: queryError } : {}),
  }
}