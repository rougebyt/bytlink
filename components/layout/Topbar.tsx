'use client'

import { usePathname } from 'next/navigation'
import { useUser } from '@/components/providers/UserProvider'
import { getInitials } from '@/lib/utils'

const PAGE_META: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/clients':   'Clients',
  '/projects':  'Projects',
  '/invoices':  'Invoices',
  '/files':     'Files',
  '/portal':    'Client Portal',
  '/settings':  'Settings',
}

function getTitle(pathname: string): string {
  if (PAGE_META[pathname]) return PAGE_META[pathname]
  for (const key of Object.keys(PAGE_META)) {
    if (pathname.startsWith(key + '/')) return PAGE_META[key]
  }
  return 'PortalKit'
}

export function Topbar() {
  const pathname = usePathname()
  const { profile } = useUser()
  const title = getTitle(pathname)
  const initials = getInitials(profile?.full_name ?? 'U')

  return (
    <header style={{
      background: 'var(--bg2)', borderBottom: '1px solid var(--border)',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 28px', height: 56, minHeight: 56,
    }}>
      <h1 style={{ fontSize: 16, fontWeight: 500, color: 'var(--text)', margin: 0 }}>
        {title}
      </h1>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {profile && (
          <span style={{ fontSize: 13, color: 'var(--muted)' }}>
            Hey, <strong style={{ color: 'var(--text)', fontWeight: 500 }}>
              {profile.full_name?.split(' ')[0] ?? 'there'}
            </strong>
          </span>
        )}
        <div style={{
          width: 32, height: 32, borderRadius: '50%',
          background: 'var(--cyan-dim)', border: '1.5px solid var(--cyan)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 12, fontWeight: 600, color: 'var(--cyan)',
        }}>
          {initials}
        </div>
      </div>
    </header>
  )
}