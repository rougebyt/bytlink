import { createClient } from '@/lib/supabase/server'
import { StatCard } from '@/components/dashboard/StatCard'
import { formatCurrency } from '@/lib/utils'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const [
    { count: totalClients },
    { count: activeProjects },
    { data: unpaidInvoices },
    { data: paidInvoices },
  ] = await Promise.all([
    supabase.from('clients').select('*', { count: 'exact', head: true }).eq('user_id', user!.id),
    supabase.from('projects').select('*', { count: 'exact', head: true })
      .eq('user_id', user!.id).in('status', ['todo', 'progress', 'review']),
    supabase.from('invoices').select('amount').eq('user_id', user!.id).in('status', ['pending', 'overdue']),
    supabase.from('invoices').select('amount').eq('user_id', user!.id).eq('status', 'paid'),
  ])

  const unpaidTotal = unpaidInvoices?.reduce((sum: number, inv: { amount: any }) => sum + Number(inv.amount), 0) ?? 0
  const totalEarned = paidInvoices?.reduce((sum: number, inv: { amount: any }) => sum + Number(inv.amount), 0) ?? 0

  return (
    <div>
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)',
        gap: 16, marginBottom: 28,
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
          label="Unpaid Invoices"
          value={formatCurrency(unpaidTotal)}
          accent="var(--amber)"
        />
        <StatCard
          label="Total Earned"
          value={formatCurrency(totalEarned)}
          accent="var(--cyan)"
        />
      </div>

      {/* Revenue chart placeholder — Phase 6 */}
      <div style={{
        background: 'var(--bg2)', border: '1px solid var(--border)',
        borderRadius: 'var(--r2)', padding: 24, marginBottom: 20,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        minHeight: 180,
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 28, marginBottom: 8, color: 'var(--muted2)' }}>◎</div>
          <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)', marginBottom: 4 }}>
            Revenue chart coming in Phase 6
          </div>
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>
            Analytics and trends will appear here.
          </div>
        </div>
      </div>
    </div>
  )
}