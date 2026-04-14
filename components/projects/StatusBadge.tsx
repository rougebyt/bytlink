import type { ProjectStatus } from '@/types'

const STATUS_CONFIG: Record<ProjectStatus, { label: string; color: string; bg: string }> = {
  todo:     { label: 'Todo',        color: 'var(--muted)',  bg: 'rgba(122,131,148,0.15)' },
  progress: { label: 'In Progress', color: 'var(--blue)',   bg: 'var(--blue-dim)'        },
  review:   { label: 'In Review',   color: 'var(--amber)',  bg: 'var(--amber-dim)'       },
  done:     { label: 'Done',        color: 'var(--green)',  bg: 'var(--green-dim)'       },
}

export function StatusBadge({ status }: { status: ProjectStatus }) {
  const cfg = STATUS_CONFIG[status]
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '3px 10px',
        borderRadius: 20,
        fontSize: 11.5,
        fontWeight: 500,
        color: cfg.color,
        background: cfg.bg,
      }}
    >
      {cfg.label}
    </span>
  )
}
