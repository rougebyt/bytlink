export function LoadErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      style={{
        background: 'var(--red-dim)',
        border: '1px solid var(--red)',
        borderRadius: 'var(--r)',
        padding: '10px 14px',
        fontSize: 13,
        color: 'var(--red)',
        marginBottom: 16,
      }}
    >
      {message}
    </div>
  )
}
