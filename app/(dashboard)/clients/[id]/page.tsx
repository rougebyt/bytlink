import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getClientWithProjects } from '@/actions/clients'
import { StatusBadge } from '@/components/projects/StatusBadge'
import { ClientDetailActions } from '@/components/clients/ClientDetailActions'
import { PortalTokenManager } from '@/components/portal/PortalTokenManager'
import { formatDate, getInitials } from '@/lib/utils'
import type { Project } from '@/types'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Client' }

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const result = await getClientWithProjects(id)
  if (!result) notFound()

  const { client, projects } = result
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? ''

  const active = projects.filter(p => ['todo', 'progress', 'review'].includes(p.status))
  const done   = projects.filter(p => p.status === 'done')

  const avatarColors = ['#00d4aa', '#4e8df0', '#a78bfa', '#f5a623', '#52d68a']
  let hash = 0
  for (let i = 0; i < client.name.length; i++) hash = client.name.charCodeAt(i) + ((hash << 5) - hash)
  const avatarColor = avatarColors[Math.abs(hash) % avatarColors.length]

  return (
    <div style={{ maxWidth: 900 }}>
      {/* Hover style for project rows — no JS needed */}
      <style>{`
        .project-row:hover { background: var(--bg3) !important; }
      `}</style>

      {/* Breadcrumb */}
      <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 20 }}>
        <Link href="/clients" style={{ color: 'var(--muted)', textDecoration: 'none' }}>
          Clients
        </Link>
        <span style={{ margin: '0 8px' }}>›</span>
        <span style={{ color: 'var(--text)' }}>{client.name}</span>
      </div>

      {/* Client hero */}
      <div style={{
        background: 'var(--bg2)', border: '1px solid var(--border)',
        borderRadius: 'var(--r2)', padding: 24, marginBottom: 20,
        display: 'flex', alignItems: 'flex-start', gap: 20,
      }}>
        <div style={{
          width: 56, height: 56, borderRadius: '50%',
          background: avatarColor,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 20, fontWeight: 700, color: '#000', flexShrink: 0,
        }}>
          {getInitials(client.name)}
        </div>

        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: 22, fontWeight: 600, color: 'var(--text)', margin: 0 }}>
              {client.name}
            </h2>
          </div>
          <div style={{ display: 'flex', gap: 20, marginTop: 8, flexWrap: 'wrap' }}>
            {client.company && (
              <MetaItem icon="🏢" value={client.company} />
            )}
            {client.email && (
              <MetaItem icon="@" value={client.email} href={`mailto:${client.email}`} />
            )}
            <MetaItem icon="📅" value={`Client since ${formatDate(client.created_at)}`} />
          </div>
        </div>

        <ClientDetailActions client={client} />
      </div>

      {/* Stats row */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
        gap: 14, marginBottom: 24,
      }}>
        <StatCard label="Total Projects" value={projects.length} />
        <StatCard label="Active"         value={active.length}   accent="var(--blue)" />
        <StatCard label="Completed"      value={done.length}     accent="var(--green)" />
      </div>

      {/* Projects list */}
      <div style={{
        background: 'var(--bg2)', border: '1px solid var(--border)',
        borderRadius: 'var(--r2)', overflow: 'hidden', marginBottom: 20,
      }}>
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <h3 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)', margin: 0 }}>
            Projects
          </h3>
          <Link
            href={`/projects?client=${id}`}
            style={{ fontSize: 12.5, color: 'var(--cyan)', textDecoration: 'none' }}
          >
            View all →
          </Link>
        </div>

        {projects.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center' }}>
            <div style={{ fontSize: 24, marginBottom: 8 }}>◈</div>
            <div style={{ fontSize: 14, color: 'var(--muted)' }}>No projects yet for this client</div>
          </div>
        ) : (
          <div>
            {projects.map((project, i) => (
              <ProjectRow key={project.id} project={project} last={i === projects.length - 1} />
            ))}
          </div>
        )}
      </div>

      {/* Portal token management */}
      <PortalTokenManager clientId={id} appUrl={appUrl} />
    </div>
  )
}

function ProjectRow({ project, last }: { project: Project; last: boolean }) {
  return (
    <Link
      href={`/projects/${project.id}`}
      className="project-row"
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '14px 20px',
        borderBottom: last ? 'none' : '1px solid var(--border)',
        textDecoration: 'none',
        transition: 'background 0.1s',
        background: 'transparent',
      }}
    >
      <div>
        <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)', marginBottom: 3 }}>
          {project.title}
        </div>
        {project.description && (
          <div style={{
            fontSize: 12.5, color: 'var(--muted)',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 400,
          }}>
            {project.description}
          </div>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        {project.due_date && (
          <span style={{ fontSize: 12, color: 'var(--muted2)' }}>
            Due {formatDate(project.due_date)}
          </span>
        )}
        <StatusBadge status={project.status} />
        <span style={{ color: 'var(--muted2)', fontSize: 14 }}>›</span>
      </div>
    </Link>
  )
}

function MetaItem({ icon, value, href }: { icon: string; value: string; href?: string }) {
  const content = (
    <span style={{ fontSize: 13.5, color: href ? 'var(--cyan)' : 'var(--muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
      <span>{icon}</span> {value}
    </span>
  )
  if (href) return <a href={href} style={{ textDecoration: 'none' }}>{content}</a>
  return content
}

function StatCard({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div style={{
      background: 'var(--bg3)', border: '1px solid var(--border)',
      borderRadius: 'var(--r2)', padding: '16px 18px',
    }}>
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--muted)', marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ fontSize: 28, fontWeight: 600, color: accent ?? 'var(--text)' }}>
        {value}
      </div>
    </div>
  )
}