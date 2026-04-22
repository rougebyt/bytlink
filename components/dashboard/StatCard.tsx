'use client'

interface Props {
  label: string
  value: string | number
  accent?: string
  sublabel?: string
}

export function StatCard({ label, value, accent, sublabel }: Props) {
  return (
    <>
      <style>{`
        .stat-card:hover {
          border-color: var(--border2) !important;
          transform: translateY(-1px);
        }
      `}</style>
      <div className="stat-card" style={{
        background: 'var(--bg2)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--r2)',
        padding: '18px 20px',
        position: 'relative',
        overflow: 'hidden',
        backdropFilter: 'blur(8px)',
        transition: 'border-color 0.15s, transform 0.15s',
      }}>
        {accent && (
          <div style={{
            position: 'absolute', top: -20, right: -20,
            width: 80, height: 80, borderRadius: '50%',
            background: `${accent}18`,
            filter: 'blur(20px)',
            pointerEvents: 'none',
          }} />
        )}
        <div style={{
          fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.6,
          color: 'var(--muted)', marginBottom: 8, fontWeight: 500,
        }}>
          {label}
        </div>
        <div style={{
          fontSize: 26, fontWeight: 700,
          color: accent ?? 'var(--text)',
          lineHeight: 1.1,
        }}>
          {value}
        </div>
        {sublabel && (
          <div style={{ fontSize: 11.5, color: 'var(--muted2)', marginTop: 5 }}>{sublabel}</div>
        )}
      </div>
    </>
  )
}