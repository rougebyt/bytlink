// TODO Phase 4 — fetch invoice, show PayButton, PDF export
import { EmptyState } from '@/components/shared/EmptyState'

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <EmptyState
      icon="◎"
      title="Invoice detail"
      description="Invoice detail + Pay Now button. Phase 4."
    />
  )
}