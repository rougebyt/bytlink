// TODO Phase 2
import type { Client } from '@/types'
export function ClientList({ clients }: { clients: Client[] }) {
  return <div style={{ color: 'var(--muted)', fontSize: 13 }}>{clients.length} clients (Phase 2)</div>
}
