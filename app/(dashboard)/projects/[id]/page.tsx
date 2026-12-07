import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { getProjectById, getProjects } from '@/actions/projects'
import { getProjectFiles, getStorageUsageBytes } from '@/actions/files'
import { getInvoicesByProject } from '@/actions/invoices'
import { StatusBadge } from '@/components/projects/StatusBadge'
import { ProjectDetailActions } from '@/components/projects/ProjectDetailActions'
import { ProjectFilesSection } from '@/components/files/ProjectFilesSection'
import { ProjectInvoicesSection } from '@/components/invoices/ProjectInvoicesSection'
import { formatDate, formatCurrency } from '@/lib/utils'
import { createClient } from '@/lib/supabase/server'
import { PLAN_LIMITS } from '@/types'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Project' }

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function ProjectDetailPage({ params }: PageProps) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [project, files, invoices, allProjects, usedBytes, { data: profile }] = await Promise.all([
    getProjectById(id),
    getProjectFiles(id),
    getInvoicesByProject(id),
    getProjects(),
    getStorageUsageBytes(),
    supabase.from('profiles').select('plan').eq('id', user.id).single(),
  ])

  if (!project) notFound()

  const plan = (profile?.plan ?? 'free') as keyof typeof PLAN_LIMITS
  const limitBytes = PLAN_LIMITS[plan].storageMB * 1024 * 1024

  const formatPerCurrency = (subset: typeof invoices): string => {
    if (subset.length === 0) return formatCurrency(0)
    const totals: Record<string, number> = {}
    for (const inv of subset) {
      const cur = (inv.currency ?? 'USD').toUpperCase()
      totals[cur] = (totals[cur] ?? 0) + Number(inv.amount)
    }
    return Object.entries(totals)
      .map(([cur, amt]) => formatCurrency(amt, cur))
      .join(' · ')
  }

  const totalInvoicedDisplay = formatPerCurrency(invoices)
  const totalPaidDisplay = formatPerCurrency(invoices.filter(inv => inv.status === 'paid'))

  return (
    <div style={{ maxWidth: 860 }}>
      {/* Breadcrumb */}
      <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 20 }}>
        <Link href="/projects" style={{ color: 'var(--muted)', textDecoration: 'none' }}>
          Projects
        </Link>
        <span style={{ margin: '0 8px' }}>›</span>
        <span style={{ color: 'var(--text)' }}>{project.title}</span>
      </div>

      {/* Hero card */}
      <div style={{
        background: 'var(--bg2)', border: '1px solid var(--border)',
        borderRadius: 'var(--r2)', padding: 24, marginBottom: 20,
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
              <h2 style={{ fontSize: 22, fontWeight: 600, color: 'var(--text)', margin: 0 }}>
                {project.title}
              </h2>
              <StatusBadge status={project.status} />
            </div>

            {project.description && (
              <p style={{ fontSize: 14, color: 'var(--muted)', margin: '0 0 14px', lineHeight: 1.6 }}>
                {project.description}
              </p>
            )}

            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
              {project.client && (
                <MetaItem label="Client">
                  <Link
                    href={`/clients/${project.client.id}`}
                    style={{ color: 'var(--cyan)', textDecoration: 'none', fontSize: 13.5 }}
                  >
                    {project.client.name}
                    {project.client.company ? ` · ${project.client.company}` : ''}
                  </Link>
                </MetaItem>
              )}
              {project.due_date && (
                <MetaItem label="Due date">
                  <span style={{
                    fontSize: 13.5,
                    color: project.status !== 'done' && new Date(project.due_date) < new Date()
                      ? 'var(--red)' : 'var(--text)',
                  }}>
                    {formatDate(project.due_date)}
                  </span>
                </MetaItem>
              )}
              <MetaItem label="Created">
                <span style={{ fontSize: 13.5, color: 'var(--text)' }}>
                  {formatDate(project.created_at)}
                </span>
              </MetaItem>
            </div>
          </div>

          <ProjectDetailActions project={project} />
        </div>
      </div>

      {/* Stats row */}
      <div className="project-stats-row" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 20 }}>
        <StatCard label="Files"    value={files.length} />
        <StatCard label="Invoiced" value={totalInvoicedDisplay} accent="var(--blue)" />
        <StatCard label="Paid"     value={totalPaidDisplay}     accent="var(--green)" />
      </div>

      {/* Files section */}
      <ProjectFilesSection
        projectId={project.id}
        initialFiles={files}
        usedBytes={usedBytes}
        limitBytes={limitBytes}
      />

      {/* Invoices section */}
      <ProjectInvoicesSection
        projectId={project.id}
        initialInvoices={invoices}
        projects={allProjects}
      />
    </div>
  )
}

function MetaItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--muted2)', marginBottom: 3 }}>
        {label}
      </div>
      {children}
    </div>
  )
}

function StatCard({ label, value, accent }: { label: string; value: string | number; accent?: string }) {
  return (
    <div style={{
      background: 'var(--bg3)', border: '1px solid var(--border)',
      borderRadius: 'var(--r2)', padding: '16px 18px',
    }}>
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--muted)', marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 600, color: accent ?? 'var(--text)' }}>
        {value}
      </div>
    </div>
  )
}