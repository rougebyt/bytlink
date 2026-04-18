'use client'

import { useState, useTransition } from 'react'
import { createCustomerPortalSession } from '@/actions/checkout'

export function BillingPortalButton() {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function handleClick() {
    setError(null)
    startTransition(async () => {
      const result = await createCustomerPortalSession()
      if (result.error) { setError(result.error); return }
      if (result.data?.url) window.location.href = result.data.url
    })
  }

  return (
    <div>
      <button
        onClick={handleClick}
        disabled={isPending}
        style={{
          background: 'transparent',
          color: isPending ? 'var(--muted2)' : 'var(--muted)',
          border: '1px solid var(--border2)',
          padding: '8px 16px', borderRadius: 'var(--r)',
          fontSize: 13, cursor: isPending ? 'not-allowed' : 'pointer',
          whiteSpace: 'nowrap', fontFamily: 'var(--font-sans)',
          opacity: isPending ? 0.6 : 1,
        }}
      >
        {isPending ? 'Opening…' : 'Manage billing'}
      </button>
      {error && (
        <div style={{ fontSize: 12, color: 'var(--red)', marginTop: 6 }}>{error}</div>
      )}
    </div>
  )
}