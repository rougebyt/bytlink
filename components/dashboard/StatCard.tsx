interface StatCardProps {
  label: string
  value: string | number
  trend?: string
  trendUp?: boolean
  accent?: string
}

export function StatCard({ label, value, trend, trendUp, accent }: StatCardProps) {
  return (
    <div
      style={{
        background: 'var(--bg2)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--r2)',
        padding: 20,
      }}
    >
      <div
        style={{
          fontSize: 11,
          textTransform: 'uppercase',
          letterSpacing: '0.5px',
          color: 'var(--muted)',
          marginBottom: 8,
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontSize: 26,
          fontWeight: 600,
          marginBottom: 4,
          color: accent ?? 'var(--text)',
        }}
      >
        {value}
      </div>
      {trend && (
        <div
          style={{
            fontSize: 12,
            color: trendUp ? 'var(--green)' : 'var(--red)',
          }}
        >
          {trend}
        </div>
      )}
    </div>
  )
}
