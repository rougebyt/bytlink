// TODO Phase 5 — validate token, fetch client data, show projects + invoices
// No auth required — token-gated only
import { EmptyState } from '@/components/shared/EmptyState'

export default async function ClientPortalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--bg)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <EmptyState
        icon="⊙"
        title="Client Portal"
        description={`Token: ${token} — client view wired in Phase 5.`}
      />
    </div>
  )
}