'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useUser } from '@/components/providers/UserProvider'
import { createClient } from '@/lib/supabase/client'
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

const MOBILE_NAV_LINKS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/clients',   label: 'Clients'   },
  { href: '/projects',  label: 'Projects'  },
  { href: '/invoices',  label: 'Invoices'  },
  { href: '/files',     label: 'Files'     },
  { href: '/portal',    label: 'Portal'    },
  { href: '/settings',  label: 'Settings'  },
]

function getTitle(pathname: string): string {
  if (PAGE_META[pathname]) return PAGE_META[pathname]
  for (const key of Object.keys(PAGE_META)) {
    if (pathname.startsWith(key + '/')) return PAGE_META[key]
  }
  return 'bytlink'
}

export function Topbar() {
  const pathname = usePathname()
  const router = useRouter()
  const { profile } = useUser()
  const title = getTitle(pathname)
  const initials = getInitials(profile?.full_name ?? 'U')

  async function handleSignOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <>
      <header className="topbar-header" style={{
        background: 'var(--bg2)', borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 28px', height: 56, minHeight: 56,
      }}>
        <h1 className="topbar-title" style={{ fontSize: 16, fontWeight: 500, color: 'var(--text)', margin: 0 }}>
          {title}
        </h1>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {profile && (
            <span className="hide-mobile" style={{ fontSize: 13, color: 'var(--muted)' }}>
              Hey, <strong style={{ color: 'var(--text)', fontWeight: 500 }}>
                {profile.full_name?.split(' ')[0] ?? 'there'}
              </strong>
            </span>
          )}
          <Link href="/settings" aria-label="Account settings" style={{ textDecoration: 'none' }}>
            <div style={{
              width: 32, height: 32, borderRadius: '50%',
              background: 'var(--cyan-dim)', border: '1.5px solid var(--cyan)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 12, fontWeight: 600, color: 'var(--cyan)',
            }}>
              {initials}
            </div>
          </Link>
        </div>
      </header>

      {/* Mobile navigation strip (visible only <= 768px via globals.css) */}
      <nav
        aria-label="Mobile navigation"
        className="mobile-nav"
        style={{
          display: 'none',
          background: 'var(--bg2)',
          borderBottom: '1px solid var(--border)',
          padding: '8px 12px',
          gap: 6,
          overflowX: 'auto',
          alignItems: 'center',
          flexShrink: 0,
        }}
      >
        {MOBILE_NAV_LINKS.map(item => {
          const active = pathname === item.href || pathname.startsWith(item.href + '/')
          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
                padding: '5px 11px',
                borderRadius: 16,
                fontSize: 12.5,
                whiteSpace: 'nowrap',
                textDecoration: 'none',
                color: active ? 'var(--cyan)' : 'var(--muted)',
                background: active ? 'var(--cyan-glow)' : 'var(--bg3)',
                border: `1px solid ${active ? 'var(--cyan)' : 'var(--border)'}`,
              }}
            >
              {item.label}
            </Link>
          )
        })}
        <button
          onClick={handleSignOut}
          style={{
            marginLeft: 'auto',
            padding: '5px 11px',
            borderRadius: 16,
            fontSize: 12,
            whiteSpace: 'nowrap',
            background: 'transparent',
            border: '1px solid var(--border)',
            color: 'var(--muted)',
            cursor: 'pointer',
            fontFamily: 'var(--font-sans)',
          }}
        >
          Sign out
        </button>
      </nav>
    </>
  )
}
