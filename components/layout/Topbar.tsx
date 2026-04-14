'use client'

import { usePathname } from 'next/navigation'

const PAGE_META: Record<string, { title: string }> = {
  '/dashboard': { title: 'Dashboard' },
  '/clients':   { title: 'Clients' },
  '/projects':  { title: 'Projects' },
  '/invoices':  { title: 'Invoices' },
  '/files':     { title: 'Files' },
  '/portal':    { title: 'Client Portal' },
  '/settings':  { title: 'Settings' },
  '/onboarding':{ title: 'Get Started' },
}

function getTitle(pathname: string): string {
  const exact = PAGE_META[pathname]
  if (exact) return exact.title
  for (const key of Object.keys(PAGE_META)) {
    if (pathname.startsWith(key + '/')) return PAGE_META[key].title
  }
  return 'PortalKit'
}

export function Topbar() {
  const pathname = usePathname()
  const title = getTitle(pathname)

  return (
    <header
      style={{
        background: 'var(--bg2)',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 28px',
        height: 56,
        minHeight: 56,
      }}
    >
      <h1 style={{ fontSize: 16, fontWeight: 500, color: 'var(--text)', margin: 0 }}>
        {title}
      </h1>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {/* TODO Phase 1 — wire notifications */}
        <button
          style={{
            background: 'transparent',
            border: '1px solid var(--border2)',
            color: 'var(--muted)',
            padding: '7px 14px',
            borderRadius: 'var(--r)',
            fontSize: 13,
            cursor: 'pointer',
            fontFamily: 'var(--font-sans)',
          }}
        >
          ○ Notifications
        </button>
        {/* TODO Phase 1 — replace with real user menu */}
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: '50%',
            background: 'var(--cyan-dim)',
            border: '1.5px solid var(--cyan)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 12,
            fontWeight: 600,
            color: 'var(--cyan)',
            cursor: 'pointer',
          }}
        >
          JD
        </div>
      </div>
    </header>
  )
}
