// TODO Phase 1 — fetch real stats from Supabase
// TODO Phase 6 — add RevenueChart + ActivityFeed

import { StatCard }     from '@/components/dashboard/StatCard'
import { EmptyState }   from '@/components/shared/EmptyState'

export default function DashboardPage() {
  return (
    <div>
      {/* Stat cards — data wired in Phase 1 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 16,
          marginBottom: 28,
        }}
      >
        <StatCard label="Total Clients"      value="—" />
        <StatCard label="Active Projects"    value="—" />
        <StatCard label="Unpaid Invoices"    value="—" />
        <StatCard label="Total Earned"       value="—" />
      </div>

      {/* Revenue chart placeholder — Phase 6 */}
      <div
        style={{
          background: 'var(--bg2)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--r2)',
          padding: 20,
          marginBottom: 20,
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 12 }}>Revenue (6 months)</div>
        <EmptyState icon="◎" title="Chart coming in Phase 6" />
      </div>
    </div>
  )
}
