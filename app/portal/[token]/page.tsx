import Image from 'next/image'
import { getPortalData } from '@/actions/portal'
import { PortalProjectCard } from '@/components/portal/PortalProjectCard'
import { formatDate, getInitials } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default async function ClientPortalPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const result = await getPortalData(token)

  // ── Invalid / expired token ──────────────────────────────────────────────────
  if ('error' in result) {
    return (
      <div style={{
        minHeight: '100vh', background: 'var(--bg)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 24, fontFamily: 'var(--font-sans)',
      }}>
        <div style={{
          maxWidth: 420, width: '100%', textAlign: 'center',
        }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>
            {result.expired ? '⏱' : '🔒'}
          </div>
          <h1 style={{ fontSize: 20, fontWeight: 600, color: 'var(--text)', marginBottom: 10 }}>
            {result.expired ? 'Link expired' : 'Invalid link'}
          </h1>
          <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6 }}>
            {result.expired
              ? 'This portal link has expired. Ask your freelancer to generate a new one.'
              : 'This portal link is invalid or has been revoked.'}
          </p>
        </div>
      </div>
    )
  }

  const { client, freelancer, projects } = result.data

  const avatarColors = ['#00d4aa', '#4e8df0', '#a78bfa', '#f5a623', '#52d68a']
  let hash = 0
  for (let i = 0; i < client.name.length; i++) {
    hash = client.name.charCodeAt(i) + ((hash << 5) - hash)
  }
  const avatarColor = avatarColors[Math.abs(hash) % avatarColors.length]

  const activeProjects = projects.filter(p => p.status !== 'done')
  const doneProjects   = projects.filter(p => p.status === 'done')
  const unpaidInvoices = projects.flatMap(p =>
    p.invoices.filter(i => i.status !== 'paid').map(i => ({ ...i, projectTitle: p.title }))
  )

  return (
    <div style={{
      minHeight: '100vh', background: 'var(--bg)',
      fontFamily: 'var(--font-sans)',
    }}>
      {/* Top bar */}
      <header style={{
        background: 'var(--bg2)', borderBottom: '1px solid var(--border)',
        padding: '0 32px', height: 56,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* <Image src="/logo.png" alt="BytLink" width={26} height={26} style={{ borderRadius: 7 }} /> */}
          <Image src="/logo-wordmark.png" alt="BytLink" width={120} height={30} style={{ objectFit: 'contain' }} />
        </div>
        <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
          Client portal · Read-only view
        </span>
      </header>

      <main style={{ maxWidth: 860, margin: '0 auto', padding: '32px 24px' }}>

        {/* Client hero */}
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--r2)', padding: 24, marginBottom: 24,
          display: 'flex', alignItems: 'flex-start', gap: 18,
        }}>
          <div style={{
            width: 52, height: 52, borderRadius: '50%',
            background: avatarColor, flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 18, fontWeight: 700, color: '#000',
          }}>
            {getInitials(client.name)}
          </div>
          <div style={{ flex: 1 }}>
            <h1 style={{ fontSize: 20, fontWeight: 600, color: 'var(--text)', margin: '0 0 6px' }}>
              {client.name}
            </h1>
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              {client.company && (
                <span style={{ fontSize: 13, color: 'var(--muted)' }}>🏢 {client.company}</span>
              )}
              {client.email && (
                <a href={`mailto:${client.email}`} style={{ fontSize: 13, color: 'var(--cyan)', textDecoration: 'none' }}>
                  {client.email}
                </a>
              )}
            </div>
            <p style={{ fontSize: 12, color: 'var(--muted2)', margin: '8px 0 0' }}>
              Shared by <strong style={{ color: 'var(--muted)' }}>{freelancer.full_name ?? 'your freelancer'}</strong>
            </p>
          </div>

          {/* Summary stats */}
          <div style={{ display: 'flex', gap: 12, flexShrink: 0 }}>
            <MiniStat label="Active" value={activeProjects.length} color="var(--blue)" />
            <MiniStat label="Done" value={doneProjects.length} color="var(--green)" />
            <MiniStat label="Unpaid" value={unpaidInvoices.length} color="var(--amber)" />
          </div>
        </div>

        {/* Unpaid invoices banner */}
        {unpaidInvoices.length > 0 && (
          <div style={{
            background: 'var(--amber-dim)', border: '1px solid var(--amber)',
            borderRadius: 'var(--r2)', padding: '16px 20px', marginBottom: 24,
          }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--amber)', marginBottom: 12 }}>
              {unpaidInvoices.length} unpaid invoice{unpaidInvoices.length !== 1 ? 's' : ''}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {unpaidInvoices.map(inv => {
                const isOverdue = inv.due_date && new Date(inv.due_date) < new Date()
                return (
                  <div key={inv.id} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    background: 'rgba(0,0,0,0.15)', borderRadius: 'var(--r)',
                    padding: '10px 14px', gap: 16, flexWrap: 'wrap',
                  }}>
                    <div>
                      <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>
                        {new Intl.NumberFormat('en-US', { style: 'currency', currency: inv.currency }).format(inv.amount)}
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--muted)', marginLeft: 10 }}>
                        {inv.projectTitle}
                      </span>
                      {inv.due_date && (
                        <span style={{ fontSize: 12, marginLeft: 10, color: isOverdue ? 'var(--red)' : 'var(--muted2)' }}>
                          · {isOverdue ? '⚠ Overdue · ' : 'Due '}{formatDate(inv.due_date)}
                        </span>
                      )}
                    </div>
                    <a
                      href={`/pay/${inv.id}`}
                      style={{
                        background: 'var(--cyan)', color: '#000',
                        padding: '7px 16px', borderRadius: 'var(--r)',
                        fontSize: 13, fontWeight: 600, textDecoration: 'none',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      ⚡ Pay Now
                    </a>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Projects */}
        <div style={{ marginBottom: 8 }}>
          <h2 style={{ fontSize: 15, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 0.5, margin: '0 0 14px' }}>
            Projects ({projects.length})
          </h2>

          {projects.length === 0 ? (
            <div style={{
              background: 'var(--bg2)', border: '1px solid var(--border)',
              borderRadius: 'var(--r2)', padding: '40px 24px', textAlign: 'center',
            }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>◈</div>
              <div style={{ fontSize: 14, color: 'var(--muted)' }}>No projects yet.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {projects.map(project => (
                <PortalProjectCard
                  key={project.id}
                  project={project}
                  token={token}
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

function MiniStat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{
      background: 'var(--bg3)', border: '1px solid var(--border)',
      borderRadius: 'var(--r)', padding: '8px 14px', textAlign: 'center', minWidth: 60,
    }}>
      <div style={{ fontSize: 20, fontWeight: 700, color, lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: 10.5, color: 'var(--muted)', marginTop: 3, textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</div>
    </div>
  )
}