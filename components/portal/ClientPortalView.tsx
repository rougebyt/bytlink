// TODO Phase 5 — read-only client view: projects + files + invoice pay button
import type { Client, Project, Invoice } from '@/types'
interface Props {
  client: Client
  projects: Project[]
  invoices: Invoice[]
}
export function ClientPortalView({ client }: Props) {
  return (
    <div style={{ color: 'var(--muted)', fontSize: 13 }}>
      Portal view for {client.name} — Phase 5
    </div>
  )
}
