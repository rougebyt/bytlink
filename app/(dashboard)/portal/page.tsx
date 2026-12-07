import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { CopyLinkButton } from '@/components/invoices/CopyLinkButton'
import { EmptyState } from '@/components/shared/EmptyState'
import { LoadErrorBanner } from '@/components/shared/LoadErrorBanner'
import { formatDate } from '@/lib/utils'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Client Portal' }

interface ClientWithTokens {
  id: string
  name: string
  company: string | null
  portal_tokens: Array<{
    id: string
    token: string
    expires_at: string | null
    created_at: string
  }>
}

export default async function PortalOverviewPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: clients, error } = await supabase
    .from('clients')
    .select(`
      id, name, company,
      portal_tokens(id, token, expires_at, created_at)
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? '').trim().replace(/\/$/, '')
  const rows = ((clients ?? []) as ClientWithTokens[]).map(client => {
    const tokens = [...(client.portal_tokens ?? [])].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    const activeTokens = tokens.filter(
      t => !t.expires_at || new Date(t.expires_at) > new Date()
    )
    return { ...client, activeTokens, totalTokens: tokens.length }
  })

  return (
    <div style={{ maxWidth: 1100 }}>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, color: 'var(--text)', margin: 0 }}>
          Client Portals
        </h2>
        <p style={{ fontSize: 13, color: 'var(--muted)', margin: '4px 0 0' }}>
          Share read-only portal links with clients so they can view projects, download files, and pay invoices.
        </p>
      </div>

      {error && <LoadErrorBanner message="Could not load client portal links. Please refresh and try again." />}

      {!error && rows.length === 0 ? (
        <EmptyState
          icon="◈"
          title="No clients yet"
          description="Add a client first to generate and share a client portal link."
          action={
            <Link
              href="/clients"
              style={{
                display: 'inline-block',
                background: 'var(--cyan)',
                color: '#000',
                textDecoration: 'none',
                padding: '9px 18px',
                borderRadius: 'var(--r)',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              Go to Clients →
            </Link>
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {rows.map(client => {
            const latestActive = client.activeTokens[0]
            const portalPath = latestActive ? `/portal/${latestActive.token}` : null
            const portalUrl = portalPath ? `${appUrl}${portalPath}` : null

            return (
              <div
                key={client.id}
                style={{
                  background: 'var(--bg2)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--r2)',
                  padding: '18px 20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                }}>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>
                      {client.name}
                    </div>
                    {client.company && (
                      <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>
                        {client.company}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{
                      fontSize: 11.5,
                      padding: '3px 10px',
                      borderRadius: 20,
                      background: client.activeTokens.length > 0 ? 'var(--cyan-dim)' : 'var(--bg3)',
                      color: client.activeTokens.length > 0 ? 'var(--cyan)' : 'var(--muted)',
                      fontWeight: 500,
                    }}>
                      {client.activeTokens.length} active link{client.activeTokens.length !== 1 ? 's' : ''}
                    </span>
                    <Link
                      href={`/clients/${client.id}`}
                      style={{
                        background: 'var(--bg3)',
                        border: '1px solid var(--border2)',
                        color: 'var(--text)',
                        textDecoration: 'none',
                        padding: '6px 12px',
                        borderRadius: 'var(--r)',
                        fontSize: 12.5,
                        fontWeight: 500,
                      }}
                    >
                      Manage links →
                    </Link>
                  </div>
                </div>

                {portalUrl && latestActive ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <code style={{
                      flex: 1,
                      minWidth: 0,
                      background: 'var(--bg3)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--r)',
                      padding: '8px 12px',
                      fontSize: 12,
                      color: 'var(--cyan)',
                      fontFamily: 'var(--font-mono)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}>
                      {portalUrl}
                    </code>
                    <span style={{ fontSize: 11.5, color: 'var(--muted2)', whiteSpace: 'nowrap' }}>
                      {latestActive.expires_at
                        ? `Expires ${formatDate(latestActive.expires_at)}`
                        : 'Never expires'}
                    </span>
                    <CopyLinkButton url={portalUrl} />
                  </div>
                ) : (
                  <div style={{ fontSize: 12.5, color: 'var(--muted2)' }}>
                    No active portal link yet. Open{' '}
                    <Link href={`/clients/${client.id}`} style={{ color: 'var(--cyan)', textDecoration: 'none' }}>
                      {client.name}&apos;s profile
                    </Link>{' '}
                    to generate one.
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
