// TODO Phase 2
import type { Client } from '@/types'
export function ClientCard({ client }: { client: Client }) {
  return <div style={{ color: 'var(--muted)', fontSize: 13 }}>{client.name} — Phase 2</div>
}
