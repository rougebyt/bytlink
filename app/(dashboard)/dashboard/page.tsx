import { createClient } from '@/lib/supabase/server'
import { StatCard } from '@/components/dashboard/StatCard'
import { DashboardAnalytics } from '@/components/dashboard/DashboardAnalytics'
import { getDashboardAnalytics } from '@/actions/analytics'
import { formatCurrency } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const [
    { count: totalClients },
    { count: activeProjects },
    { data: unpaidInvoices },
    { data: paidInvoices },
    analytics,
    { data: profile },
  ] = await Promise.all([
    supabase.from('clients').select('*', { count: 'exact', head: true }).eq('user_id', user!.id),
    supabase.from('projects').select('*', { count: 'exact', head: true })
      .eq('user_id', user!.id).in('status', ['todo', 'progress', 'review']),
    supabase.from('invoices').select('amount, currency').eq('user_id', user!.id).in('status', ['pending', 'overdue']),
    supabase.from('invoices').select('amount, currency').eq('user_id', user!.id).eq('status', 'paid'),
    getDashboardAnalytics(),
    supabase.from('profiles').select('full_name').eq('id', user!.id).single(),
  ])

  // For stat cards, we still show a simple sum in the primary currency or USD
  const unpaidTotal = unpaidInvoices?.reduce((sum, inv) => sum + Number(inv.amount), 0) ?? 0
  const totalEarned = paidInvoices?.reduce((sum, inv) => sum + Number(inv.amount), 0) ?? 0

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const firstName = profile?.full_name?.split(' ')[0] ?? 'there'

  return (
    <div>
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
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: 16, marginBottom: 28,
      }}>
        <StatCard label="Total Clients"    value={totalClients ?? 0} />
        <StatCard label="Active Projects"  value={activeProjects ?? 0} />
        <StatCard label="Unpaid Invoices"  value={formatCurrency(unpaidTotal)} accent="var(--amber)" />
        <StatCard label="Total Earned"     value={formatCurrency(totalEarned)} accent="var(--cyan)" />
      </div>

      {/* Client-side analytics (charts + activity feed) */}
      <DashboardAnalytics
        revenuePerCurrency={analytics.revenuePerCurrency}
        projectStats={analytics.projectStats}
        recentActivity={analytics.recentActivity}
      />
    </div>
  )
}