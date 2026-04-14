// TODO Phase 3
import type { ProjectFile } from '@/types'
export function FileList({ files }: { files: ProjectFile[] }) {
  return <div style={{ color: 'var(--muted)', fontSize: 13 }}>{files.length} files — Phase 3</div>
}
