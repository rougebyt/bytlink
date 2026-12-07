// TODO Phase 2
import type { Project } from '@/types'
export function ProjectList({ projects }: { projects: Project[] }) {
  return <div style={{ color: 'var(--muted)', fontSize: 13 }}>{projects.length} projects (Phase 2)</div>
}
