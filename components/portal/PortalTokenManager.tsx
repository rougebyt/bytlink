'use client'

import { useState, useTransition, useEffect } from 'react'
import { createPortalToken, revokePortalToken, getPortalTokensForClient } from '@/actions/portal'
import type { PortalToken } from '@/types'

interface Props {
  clientId: string
  appUrl: string
}

const EXPIRY_OPTIONS = [
  { label: 'Never expires', value: undefined },
  { label: '7 days',  value: 7   },
  { label: '30 days', value: 30  },
  { label: '90 days', value: 90  },
]

export function PortalTokenManager({ clientId, appUrl }: Props) {
  const [tokens, setTokens]         = useState<PortalToken[]>([])
  const [loading, setLoading]       = useState(true)
  const [isPending, startTransition] = useTransition()
  const [error, setError]           = useState<string | null>(null)
  const [expiry, setExpiry]         = useState<number | undefined>(undefined)
  const [copiedId, setCopiedId]     = useState<string | null>(null)

  useEffect(() => {
    getPortalTokensForClient(clientId).then(t => {
      setTokens(t)
      setLoading(false)
    })
  }, [clientId])

  function portalUrl(token: string) {
    return `${appUrl}/portal/${token}`
  }

  async function handleCopy(token: PortalToken) {
    try {
      await navigator.clipboard.writeText(portalUrl(token.token))
      setCopiedId(token.id)
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      // fallback
      const el = document.createElement('textarea')
      el.value = portalUrl(token.token)
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
      setCopiedId(token.id)
      setTimeout(() => setCopiedId(null), 2000)
    }
  }

  function handleGenerate() {
    setError(null)
    startTransition(async () => {
      const result = await createPortalToken(clientId, expiry)
      if (result.error) { setError(result.error); return }
      if (result.data) setTokens(prev => [result.data!, ...prev])
    })
  }

  function handleRevoke(tokenId: string) {
    if (!confirm('Revoke this portal link? The client will no longer be able to access it.')) return
    startTransition(async () => {
      const result = await revokePortalToken(tokenId, clientId)
      if (result.error) { setError(result.error); return }
      setTokens(prev => prev.filter(t => t.id !== tokenId))
    })
  }

  const activeTokens  = tokens.filter(t => !t.expires_at || new Date(t.expires_at) > new Date())
  const expiredTokens = tokens.filter(t => t.expires_at && new Date(t.expires_at) <= new Date())

  return (
    <div style={{
      background: 'var(--bg2)', border: '1px solid var(--border)',
      borderRadius: 'var(--r2)', overflow: 'hidden',
    }}>
      {/* Header */}
      <div style={{
        padding: '14px 20px', borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div>
          <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', margin: 0 }}>
            Client Portal
          </h3>
          <p style={{ fontSize: 12, color: 'var(--muted)', margin: '3px 0 0' }}>
            Share a link. Clients can see projects, files, and pay invoices without logging in.
          </p>
        </div>
        {activeTokens.length > 0 && (
          <span style={{
            fontSize: 11.5, background: 'var(--cyan-dim)', color: 'var(--cyan)',
            padding: '2px 10px', borderRadius: 20, fontWeight: 500,
          }}>
            {activeTokens.length} active
          </span>
        )}
      </div>

      <div style={{ padding: '16px 20px' }}>
        {/* Generate */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
          <select
            value={expiry === undefined ? '' : String(expiry)}
            onChange={e => setExpiry(e.target.value === '' ? undefined : Number(e.target.value))}
            style={{
              background: 'var(--bg3)', border: '1px solid var(--border2)',
              borderRadius: 'var(--r)', padding: '7px 12px',
              fontSize: 13, color: 'var(--text)', cursor: 'pointer',
              fontFamily: 'var(--font-sans)', outline: 'none',
            }}
          >
            {EXPIRY_OPTIONS.map(o => (
              <option key={String(o.value)} value={o.value === undefined ? '' : String(o.value)}
                style={{ background: 'var(--bg3)' }}>
                {o.label}
              </option>
            ))}
          </select>
          <button
            onClick={handleGenerate}
            disabled={isPending}
            style={{
              background: 'var(--cyan)', color: '#000', border: 'none',
              padding: '7px 16px', borderRadius: 'var(--r)',
              fontSize: 13, fontWeight: 600, cursor: isPending ? 'not-allowed' : 'pointer',
              fontFamily: 'var(--font-sans)', opacity: isPending ? 0.6 : 1,
            }}
          >
            {isPending ? 'Generating…' : '+ Generate link'}
          </button>
        </div>

        {error && (
          <div style={{
            background: 'var(--red-dim)', border: '1px solid var(--red)',
            borderRadius: 'var(--r)', padding: '8px 12px',
            fontSize: 12.5, color: 'var(--red)', marginBottom: 12,
          }}>
            {error}
          </div>
        )}

        {/* Active tokens */}
        {loading ? (
          <div style={{ fontSize: 13, color: 'var(--muted2)', textAlign: 'center', padding: '12px 0' }}>
            Loading…
          </div>
        ) : activeTokens.length === 0 && expiredTokens.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--muted2)', textAlign: 'center', padding: '12px 0' }}>
            No portal links yet. Generate one above.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {activeTokens.map(t => (
              <TokenRow
                key={t.id}
                token={t}
                url={portalUrl(t.token)}
                copied={copiedId === t.id}
                onCopy={() => handleCopy(t)}
                onRevoke={() => handleRevoke(t.id)}
                expired={false}
              />
            ))}
            {expiredTokens.map(t => (
              <TokenRow
                key={t.id}
                token={t}
                url={portalUrl(t.token)}
                copied={false}
                onCopy={() => {}}
                onRevoke={() => handleRevoke(t.id)}
                expired={true}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function TokenRow({
  token, url, copied, onCopy, onRevoke, expired,
}: {
  token: PortalToken
  url: string
  copied: boolean
  onCopy: () => void
  onRevoke: () => void
  expired: boolean
}) {
  const expiryLabel = token.expires_at
    ? expired
      ? `Expired ${new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(token.expires_at))}`
      : `Expires ${new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(token.expires_at))}`
    : 'Never expires'

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      background: expired ? 'transparent' : 'var(--bg3)',
      border: `1px solid ${expired ? 'var(--border)' : 'var(--border2)'}`,
      borderRadius: 'var(--r)', padding: '8px 12px',
      opacity: expired ? 0.5 : 1,
    }}>
      <code style={{
        flex: 1, fontSize: 11.5, color: expired ? 'var(--muted2)' : 'var(--cyan)',
        fontFamily: 'var(--font-mono)',
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      }}>
        {url}
      </code>
      <span style={{ fontSize: 11, color: expired ? 'var(--red)' : 'var(--muted2)', whiteSpace: 'nowrap', flexShrink: 0 }}>
        {expiryLabel}
      </span>
      {!expired && (
        <button
          onClick={onCopy}
          style={{
            background: copied ? 'var(--green-dim)' : 'var(--bg2)',
            border: `1px solid ${copied ? 'var(--green)' : 'var(--border2)'}`,
            color: copied ? 'var(--green)' : 'var(--muted)',
            padding: '4px 10px', borderRadius: 'var(--r)',
            fontSize: 12, cursor: 'pointer', fontFamily: 'var(--font-sans)',
            whiteSpace: 'nowrap', flexShrink: 0, transition: 'all 0.15s',
          }}
        >
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      )}
      <button
        onClick={onRevoke}
        title="Revoke link"
        style={{
          background: 'transparent', border: '1px solid var(--border)',
          color: 'var(--muted2)', width: 26, height: 26, borderRadius: 6,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', fontSize: 11, padding: 0,
          fontFamily: 'var(--font-sans)', flexShrink: 0,
        }}
      >
        ✕
      </button>
    </div>
  )
}