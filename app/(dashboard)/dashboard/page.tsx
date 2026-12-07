import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { StatCard } from '@/components/dashboard/StatCard'
import { DashboardAnalytics } from '@/components/dashboard/DashboardAnalytics'
import { getDashboardAnalytics } from '@/actions/analytics'
import { getExchangeRates } from '@/actions/exchange-rates'
import { formatCurrency } from '@/lib/utils'
import { LoadErrorBanner } from '@/components/shared/LoadErrorBanner'
import type { ExchangeRate } from '@/actions/exchange-rates'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Dashboard' }

// Groups into { currency → total } — never sums across currencies
function perCurrencyMap(
  invoices: { amount: string | number; currency?: string | null }[]
): Record<string, number> {
  const map: Record<string, number> = {}
  for (const inv of invoices) {
    const cur = (inv.currency ?? 'USD').toUpperCase()
    map[cur] = (map[cur] ?? 0) + Number(inv.amount)
  }
  return map
}

// Returns approx USD total, or null if any rate is missing
function approxToUsd(
  currencyMap: Record<string, number>,
  rates: ExchangeRate[]
): number | null {
  const rateMap: Record<string, number> = {}
  for (const r of rates) rateMap[r.currency.toUpperCase()] = r.rate_to_usd
  let total = 0
  for (const [cur, amount] of Object.entries(currencyMap)) {
    if (cur === 'USD')       total += amount
    else if (rateMap[cur])   total += amount / rateMap[cur]
    else                     return null
  }
  return total
}

// Formats a currency map as a StatCard value string
// Single currency: "$1,200"
// Multi currency:  "$1,200  ·  €950"
// With approx:     "$1,200  ·  €950\n≈ $2,230 USD"
function formatStatValue(
  currencyMap: Record<string, number>,
  rates: ExchangeRate[]
): { value: string; sublabel?: string } {
  const entries = Object.entries(currencyMap)
  if (entries.length === 0) return { value: formatCurrency(0) }

  const perCur = entries.map(([cur, amt]) => formatCurrency(amt, cur)).join('  ·  ')

  if (entries.length === 1) return { value: perCur }

  // Multi-currency — try to show approx USD
  const approx = approxToUsd(currencyMap, rates)
  return {
    value: perCur,
    sublabel: approx !== null
      ? `≈ ${formatCurrency(approx, 'USD')} approx. USD`
      : 'per currency · no conversion',
  }
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [
    { count: totalClients, error: clientsErr },
    { count: activeProjects, error: projectsErr },
    { data: unpaidInvoices, error: unpaidErr },
    { data: paidInvoices, error: paidErr },
    analytics,
    { data: profile, error: profileErr },
    exchangeRates,
  ] = await Promise.all([
    supabase.from('clients')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id),
    supabase.from('projects')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .in('status', ['todo', 'progress', 'review']),
    supabase.from('invoices')
      .select('amount, currency')
      .eq('user_id', user.id)
      .in('status', ['pending', 'overdue']),
    supabase.from('invoices')
      .select('amount, currency')
      .eq('user_id', user.id)
      .eq('status', 'paid'),
    getDashboardAnalytics(),
    supabase.from('profiles').select('full_name, plan').eq('id', user.id).single(),
    getExchangeRates(),
  ])

  const unpaidMap   = perCurrencyMap(unpaidInvoices ?? [])
  const collectedMap = perCurrencyMap(paidInvoices ?? [])

  const unpaidStat    = formatStatValue(unpaidMap, exchangeRates)
  const collectedStat = formatStatValue(collectedMap, exchangeRates)

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const firstName = profile?.full_name?.split(' ')[0] ?? 'there'

  const hasLoadError = Boolean(
    clientsErr || projectsErr || unpaidErr || paidErr || profileErr || analytics.error
  )

  return (
    <div>
      {hasLoadError && (
        <LoadErrorBanner message="Some dashboard data could not be loaded. Please refresh or check your database connection." />
      )}

      {/* Greeting */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 600, color: 'var(--text)', margin: '0 0 4px' }}>
          {greeting}, {firstName} 👋
        </h1>
        <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: 0 }}>
          Here&apos;s what&apos;s happening with your business today.
        </p>
      </div>

      {/* Stat cards */}
      <div className="stat-grid" style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: 16,
        marginBottom: 28,
      }}>
        <StatCard
          label="Total Clients"
          value={totalClients ?? 0}
        />
        <StatCard
          label="Active Projects"
          value={activeProjects ?? 0}
        />
        <StatCard
          label="Outstanding"
          value={unpaidStat.value}
          accent="var(--amber)"
          sublabel={unpaidStat.sublabel}
        />
        <StatCard
          label="Collected"
          value={collectedStat.value}
          accent="var(--green)"
          sublabel={collectedStat.sublabel}
        />
      </div>

      {/* Charts + activity feed */}
      <DashboardAnalytics
        revenuePerCurrency={analytics.revenuePerCurrency}
        projectStats={analytics.projectStats}
        recentActivity={analytics.recentActivity}
      />
    </div>
  )
}