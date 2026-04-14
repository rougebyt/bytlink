// TODO Phase 2 — fetch project + files + linked invoices
import { EmptyState } from '@/components/shared/EmptyState'

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <EmptyState
      icon="◈"
      title="Project detail"
      description="Project detail + files + invoices. Phase 2."
    />
  )
}