'use client'

import { useState, useTransition } from 'react'
import { initiatePublicCheckout } from '@/actions/checkout'

export function PublicPayClient({ invoiceId }: { invoiceId: string }) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function handlePay() {
    setError(null)
    startTransition(async () => {
      const result = await initiatePublicCheckout(invoiceId)
      if (result.error) { setError(result.error); return }
      if (result.data?.url) window.location.href = result.data.url
    })
  }

  return (
    <div>
      <button
        onClick={handlePay}
        disabled={isPending}
        style={{
          width: '100%',
          background: isPending ? 'var(--bg3)' : 'var(--cyan)',
          color: isPending ? 'var(--muted)' : '#000',
          border: 'none', padding: '13px 0',
          borderRadius: 'var(--r)', fontSize: 14.5, fontWeight: 600,
          cursor: isPending ? 'not-allowed' : 'pointer',
          fontFamily: 'var(--font-sans)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          transition: 'background 0.15s',
        }}
      >
        {isPending ? (
          <>
            <span style={{
              width: 16, height: 16,
              border: '2px solid var(--muted2)',
              borderTopColor: 'var(--cyan)',
              borderRadius: '50%', display: 'inline-block',
              animation: 'spin 0.7s linear infinite',
            }} />
            Redirecting to payment…
          </>
        ) : (
          '⚡ Pay Now'
        )}
      </button>

      {error && (
        <div style={{
          marginTop: 12,
          background: 'var(--red-dim)', border: '1px solid var(--red)',
          borderRadius: 'var(--r)', padding: '10px 14px',
          fontSize: 13, color: 'var(--red)',
        }}>
          {error}
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}