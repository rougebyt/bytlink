'use client'

import { useState } from 'react'

export function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback for browsers without clipboard API
      const el = document.createElement('textarea')
      el.value = url
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      document.body.removeChild(el)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <button
      onClick={handleCopy}
      style={{
        background: copied ? 'var(--green-dim)' : 'var(--bg3)',
        border: `1px solid ${copied ? 'var(--green)' : 'var(--border2)'}`,
        color: copied ? 'var(--green)' : 'var(--muted)',
        padding: '9px 16px', borderRadius: 'var(--r)',
        fontSize: 13, fontWeight: 500, cursor: 'pointer',
        fontFamily: 'var(--font-sans)', whiteSpace: 'nowrap',
        transition: 'all 0.15s',
      }}
    >
      {copied ? '✓ Copied!' : 'Copy link'}
    </button>
  )
}