'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const NAV_MAIN = [
  { href: '/dashboard',  label: 'Dashboard', icon: '▣' },
  { href: '/clients',    label: 'Clients',   icon: '◉' },
  { href: '/projects',   label: 'Projects',  icon: '◈' },
  { href: '/invoices',   label: 'Invoices',  icon: '◎' },
  { href: '/files',      label: 'Files',     icon: '◻' },
]

const NAV_ACCOUNT = [
  { href: '/portal',   label: 'Client Portal', icon: '⊙' },
  { href: '/settings', label: 'Settings',      icon: '⊕' },
]

export function Sidebar() {
  const pathname = usePathname()

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(href + '/')
  }

  return (
    <aside
      style={{
        width: 220,
        minWidth: 220,
        background: 'var(--bg2)',
        borderRight: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        padding: '20px 0',
      }}
    >
      {/* Logo */}
      <div
        style={{
          padding: '0 18px 20px',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          borderBottom: '1px solid var(--border)',
          marginBottom: 8,
        }}
      >
        <div
          style={{
            width: 30,
            height: 30,
            background: 'var(--cyan)',
            borderRadius: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 14,
            fontWeight: 700,
            color: '#000',
          }}
        >
          P
        </div>
        <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>PortalKit</span>
      </div>

      {/* Main nav */}
      <NavSection label="Main" />
      {NAV_MAIN.map((item) => (
        <NavItem key={item.href} {...item} active={isActive(item.href)} />
      ))}

      {/* Account nav */}
      <NavSection label="Account" />
      {NAV_ACCOUNT.map((item) => (
        <NavItem key={item.href} {...item} active={isActive(item.href)} />
      ))}

      {/* User pill */}
      <div
        style={{
          marginTop: 'auto',
          padding: '12px 18px',
          borderTop: '1px solid var(--border)',
        }}
      >
        {/* TODO Phase 1 — replace with real user from Supabase session */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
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
            }}
          >
            JD
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)' }}>James Doe</div>
            <div style={{ fontSize: 11, color: 'var(--cyan)' }}>Pro Plan</div>
          </div>
        </div>
      </div>
    </aside>
  )
}

function NavSection({ label }: { label: string }) {
  return (
    <div
      style={{
        padding: '12px 18px 6px',
        fontSize: 10,
        textTransform: 'uppercase',
        letterSpacing: 1,
        color: 'var(--muted2)',
      }}
    >
      {label}
    </div>
  )
}

function NavItem({
  href,
  label,
  icon,
  active,
}: {
  href: string
  label: string
  icon: string
  active: boolean
}) {
  return (
    <Link
      href={href}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '9px 18px',
        fontSize: 13.5,
        color: active ? 'var(--cyan)' : 'var(--muted)',
        background: active ? 'var(--cyan-glow)' : 'transparent',
        borderLeft: `2px solid ${active ? 'var(--cyan)' : 'transparent'}`,
        textDecoration: 'none',
        transition: 'all 0.15s',
      }}
    >
      <span style={{ fontSize: 15, width: 18, textAlign: 'center' }}>{icon}</span>
      {label}
    </Link>
  )
}
