interface EmptyStateProps {
  icon?: string
  title: string
  description?: string
  action?: React.ReactNode
}

export function EmptyState({ icon = '◻', title, description, action }: EmptyStateProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '64px 24px',
        gap: 12,
        textAlign: 'center',
      }}
    >
      <div style={{ fontSize: 36, color: 'var(--muted2)' }}>{icon}</div>
      <h3 style={{ fontSize: 15, fontWeight: 500, color: 'var(--text)', margin: 0 }}>{title}</h3>
      {description && (
        <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0, maxWidth: 340 }}>
          {description}
        </p>
      )}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  )
}
