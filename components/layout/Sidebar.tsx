'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useUser } from '@/components/providers/UserProvider'
import { createClient } from '@/lib/supabase/client'
import { getInitials } from '@/lib/utils'

// Lucide Icons
import {
  LayoutDashboard,
  Users,
  FolderOpen,
  DollarSign,
  Folder,
  Monitor,
  Settings,
} from 'lucide-react'

const NAV_MAIN = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/clients',   label: 'Clients',   icon: Users },
  { href: '/projects',  label: 'Projects',  icon: FolderOpen },
  { href: '/invoices',  label: 'Invoices',  icon: DollarSign },
  { href: '/files',     label: 'Files',     icon: Folder },
]

const NAV_ACCOUNT = [
  { href: '/portal',   label: 'Client Portal', icon: Monitor },
  { href: '/settings', label: 'Settings',      icon: Settings },
]

const PLAN_LABEL: Record<string, string> = {
  free:   'Free',
  pro:    'Pro',
  agency: 'Agency',
}

export function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { profile, loading } = useUser()

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(href + '/')
  }

  async function handleSignOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  const displayName = profile?.full_name ?? 'Your Account'
  const initials = getInitials(displayName)
  const plan = profile?.plan ?? 'free'

  return (
    <aside className="dashboard-sidebar" style={{
      width: 220,
      minWidth: 220,
      background: 'var(--bg2)',
      borderRight: '1px solid var(--border)',
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
    }}>
      {/* Logo Area - 56px high, aligned to the left like nav items */}
      <div style={{
        height: 56,
        minHeight: 56,
        padding: '0 18px',                    // Same left padding as nav items
        display: 'flex',
        alignItems: 'center',
        borderBottom: '1px solid var(--border)',
        flexShrink: 0,
      }}>
        <Image
          src="/logo-wordmark.png"
          alt="BytLink"
          width={120}
          height={30}
          style={{ 
            objectFit: 'contain',
          }}
          priority
        />
      </div>

      {/* Navigation Content */}
      <div style={{ 
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        padding: '20px 0',
        overflowY: 'auto',
      }}>
        <NavSection label="Main" />
        {NAV_MAIN.map(item => (
          <NavItem 
            key={item.href} 
            href={item.href} 
            label={item.label} 
            Icon={item.icon} 
            active={isActive(item.href)} 
          />
        ))}

        <NavSection label="Account" />
        {NAV_ACCOUNT.map(item => (
          <NavItem 
            key={item.href} 
            href={item.href} 
            label={item.label} 
            Icon={item.icon} 
            active={isActive(item.href)} 
          />
        ))}
      </div>

      {/* User Section */}
      <div style={{
        borderTop: '1px solid var(--border)',
        flexShrink: 0,
      }}>
        {!loading && (
          <>
            <Link href="/settings" style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '14px 18px',
              textDecoration: 'none',
              cursor: 'pointer',
            }}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%',
                background: 'var(--cyan-dim)',
                border: '1.5px solid var(--cyan)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 12,
                fontWeight: 600,
                color: 'var(--cyan)',
                flexShrink: 0,
              }}>
                {initials}
              </div>
              <div style={{ overflow: 'hidden' }}>
                <div style={{
                  fontSize: 13,
                  fontWeight: 500,
                  color: 'var(--text)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}>
                  {displayName}
                </div>
                <div style={{ fontSize: 11, color: 'var(--cyan)' }}>
                  {PLAN_LABEL[plan]} Plan
                </div>
              </div>
            </Link>

            <button
              onClick={handleSignOut}
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                borderTop: '1px solid var(--border)',
                color: 'var(--muted)',
                padding: '10px 18px',
                fontSize: 12.5,
                cursor: 'pointer',
                textAlign: 'left',
                fontFamily: 'var(--font-sans)',
                transition: 'color 0.15s',
              }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--red)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--muted)')}
            >
              ← Sign out
            </button>
          </>
        )}
      </div>
    </aside>
  )
}

function NavSection({ label }: { label: string }) {
  return (
    <div style={{
      padding: '12px 18px 6px',
      fontSize: 10,
      textTransform: 'uppercase',
      letterSpacing: 1,
      color: 'var(--muted2)',
    }}>
      {label}
    </div>
  )
}

function NavItem({ 
  href, 
  label, 
  Icon, 
  active 
}: { 
  href: string; 
  label: string; 
  Icon: React.ComponentType<any>; 
  active: boolean;
}) {
  return (
    <Link 
      href={href} 
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 18px',
        fontSize: 13.5,
        color: active ? 'var(--cyan)' : 'var(--muted)',
        background: active ? 'var(--cyan-glow)' : 'transparent',
        borderLeft: `3px solid ${active ? 'var(--cyan)' : 'transparent'}`,
        textDecoration: 'none',
        transition: 'all 0.15s',
      }}
    >
      <Icon 
        size={18} 
        strokeWidth={2.25} 
        style={{ 
          minWidth: 18,
          color: active ? 'var(--cyan)' : 'inherit'
        }} 
      />
      {label}
    </Link>
  )
}