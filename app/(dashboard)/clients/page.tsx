// TODO Phase 2 — fetch clients from Supabase, wire add/edit/delete
import { EmptyState } from '@/components/shared/EmptyState'

export default function ClientsPage() {
  return (
    <div>
      <EmptyState
        icon="◉"
        title="Clients"
        description="Your client list loads here. CRUD wired in Phase 2."
      />
    </div>
  )
}
