'use client'
// TODO Phase 4 — triggers checkout server action, redirects to Stripe or Chapa
export function PayButton({ invoiceId }: { invoiceId: string }) {
  return (
    <button
      disabled
      style={{
        background: 'var(--cyan)',
        color: '#000',
        border: 'none',
        padding: '8px 20px',
        borderRadius: 'var(--r)',
        fontSize: 13,
        fontWeight: 600,
        cursor: 'not-allowed',
        opacity: 0.5,
        fontFamily: 'var(--font-sans)',
      }}
    >
      Pay Now — Phase 4
    </button>
  )
}
