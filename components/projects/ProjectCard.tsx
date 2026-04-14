// TODO Phase 2
import type { Project } from '@/types'
export function ProjectCard({ project }: { project: Project }) {
  return <div style={{ color: 'var(--muted)', fontSize: 13 }}>{project.title} — Phase 2</div>
}
