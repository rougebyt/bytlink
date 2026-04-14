// TODO Phase 4 — fetch invoices, wire Stripe + Chapa checkout
import { EmptyState } from '@/components/shared/EmptyState'

export default function InvoicesPage() {
  return (
    <EmptyState
      icon="◎"
      title="Invoices"
      description="Invoice list with pending / paid / overdue states. Phase 4."
    />
  )
}
