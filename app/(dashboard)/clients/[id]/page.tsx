// TODO Phase 2 — fetch client + linked projects by id
import { EmptyState } from '@/components/shared/EmptyState'

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div>
      <EmptyState
        icon="◉"
        title="Client detail"
        description="Client detail + linked projects. Phase 2."
      />
    </div>
  )
}