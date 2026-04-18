'use client'

import { useState, useTransition } from 'react'
import { initiatePublicCheckout } from '@/actions/checkout'

interface Props {
  invoiceId: string
  disabled?: boolean
}

export function PayButton({ invoiceId, disabled }: Props) {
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
        disabled={isPending || disabled}
        style={{
          background: isPending || disabled ? 'var(--bg3)' : 'var(--cyan)',
          color: isPending || disabled ? 'var(--muted)' : '#000',
          border: 'none', padding: '8px 20px',
          borderRadius: 'var(--r)', fontSize: 13, fontWeight: 600,
          cursor: isPending || disabled ? 'not-allowed' : 'pointer',
          fontFamily: 'var(--font-sans)',
          display: 'flex', alignItems: 'center', gap: 6,
          transition: 'background 0.15s, color 0.15s',
        }}
      >
        {isPending ? (
          <>
            <span style={{
              width: 12, height: 12,
              border: '2px solid var(--muted2)',
              borderTopColor: 'var(--cyan)',
              borderRadius: '50%', display: 'inline-block',
              animation: 'spin 0.7s linear infinite',
            }} />
            Redirecting…
          </>
        ) : (
          '⚡ Pay Now'
        )}
      </button>

      {error && (
        <div style={{
          marginTop: 8,
          background: 'var(--red-dim)', border: '1px solid var(--red)',
          borderRadius: 'var(--r)', padding: '7px 12px',
          fontSize: 12.5, color: 'var(--red)',
        }}>
          {error}
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}