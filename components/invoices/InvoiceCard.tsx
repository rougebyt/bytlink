// TODO Phase 4
import type { Invoice } from '@/types'
export function InvoiceCard({ invoice }: { invoice: Invoice }) {
  return <div style={{ color: 'var(--muted)', fontSize: 13 }}>Invoice #{invoice.id.slice(0,8)} — Phase 4</div>
}
