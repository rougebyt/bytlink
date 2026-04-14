export function LoadingSpinner({ size = 20 }: { size?: number }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        border: `2px solid var(--border2)`,
        borderTopColor: 'var(--cyan)',
        borderRadius: '50%',
        animation: 'spin 0.7s linear infinite',
      }}
    />
  )
}

// Inject keyframes once — safe to duplicate in server components since it's idempotent
export function SpinnerStyles() {
  return (
    <style>{`
      @keyframes spin {
        to { transform: rotate(360deg); }
      }
    `}</style>
  )
}
