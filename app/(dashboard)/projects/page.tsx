// TODO Phase 2 — fetch projects, render kanban board
import { EmptyState } from '@/components/shared/EmptyState'

export default function ProjectsPage() {
  return (
    <EmptyState
      icon="◈"
      title="Projects"
      description="Kanban board with todo / in-progress / review / done columns. Phase 2."
    />
  )
}
