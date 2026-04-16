import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getProjectById } from '@/actions/projects'
import { StatusBadge } from '@/components/projects/StatusBadge'
import { ProjectDetailActions } from '@/components/projects/ProjectDetailActions'
import { formatDate, formatCurrency } from '@/lib/utils'

export const dynamic = 'force-dynamic'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function ProjectDetailPage({ params }: PageProps) {
  const { id } = await params
  const project = await getProjectById(id)

  if (!project) notFound()

  const files    = (project as any).project_files  ?? []
  const invoices = (project as any).invoices        ?? []

  const totalInvoiced = invoices.reduce(
    (sum: number, inv: { amount: number }) => sum + Number(inv.amount),
    0
  )
  const totalPaid = invoices
    .filter((inv: { status: string }) => inv.status === 'paid')
    .reduce((sum: number, inv: { amount: number }) => sum + Number(inv.amount), 0)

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
      <div
        style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--r2)', padding: 24, marginBottom: 20,
        }}
      >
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
                  <span
                    style={{
                      fontSize: 13.5,
                      color:
                        project.status !== 'done' && new Date(project.due_date) < new Date()
                          ? 'var(--red)'
                          : 'var(--text)',
                    }}
                  >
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

          {/* Edit / Delete actions — client component */}
          <ProjectDetailActions project={project} />
        </div>
      </div>

      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 20 }}>
        <StatCard label="Files" value={files.length} />
        <StatCard
          label="Invoiced"
          value={formatCurrency(totalInvoiced)}
          accent="var(--blue)"
        />
        <StatCard
          label="Paid"
          value={formatCurrency(totalPaid)}
          accent="var(--green)"
        />
      </div>

      {/* Files section */}
      <Section
        title="Files"
        count={files.length}
        emptyIcon="📎"
        emptyText="No files attached to this project yet."
        emptyHint="File upload will be available in Phase 3."
      >
        {files.map((file: any, i: number) => (
          <FileRow key={file.id} file={file} last={i === files.length - 1} />
        ))}
      </Section>

      {/* Invoices section */}
      <Section
        title="Invoices"
        count={invoices.length}
        emptyIcon="🧾"
        emptyText="No invoices linked to this project yet."
        emptyHint="Invoice creation will be available in Phase 4."
      >
        {invoices.map((invoice: any, i: number) => (
          <InvoiceRow key={invoice.id} invoice={invoice} last={i === invoices.length - 1} />
        ))}
      </Section>
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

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
    <div
      style={{
        background: 'var(--bg3)', border: '1px solid var(--border)',
        borderRadius: 'var(--r2)', padding: '16px 18px',
      }}
    >
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--muted)', marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 600, color: accent ?? 'var(--text)' }}>
        {value}
      </div>
    </div>
  )
}

function Section({
  title,
  count,
  emptyIcon,
  emptyText,
  emptyHint,
  children,
}: {
  title: string
  count: number
  emptyIcon: string
  emptyText: string
  emptyHint?: string
  children: React.ReactNode
}) {
  return (
    <div
      style={{
        background: 'var(--bg2)', border: '1px solid var(--border)',
        borderRadius: 'var(--r2)', overflow: 'hidden', marginBottom: 16,
      }}
    >
      <div
        style={{
          padding: '14px 20px',
          borderBottom: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}
      >
        <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', margin: 0 }}>
          {title}
        </h3>
        <span
          style={{
            fontSize: 11.5, background: 'var(--bg3)', color: 'var(--muted2)',
            borderRadius: 10, padding: '2px 8px',
          }}
        >
          {count}
        </span>
      </div>

      {count === 0 ? (
        <div style={{ padding: '28px 20px', textAlign: 'center' }}>
          <div style={{ fontSize: 24, marginBottom: 8 }}>{emptyIcon}</div>
          <div style={{ fontSize: 13.5, color: 'var(--muted)', marginBottom: 4 }}>{emptyText}</div>
          {emptyHint && (
            <div style={{ fontSize: 12, color: 'var(--muted2)' }}>{emptyHint}</div>
          )}
        </div>
      ) : (
        <div>{children}</div>
      )}
    </div>
  )
}

function FileRow({ file, last }: { file: any; last: boolean }) {
  const sizeLabel =
    file.file_size != null
      ? file.file_size < 1024 * 1024
        ? `${(file.file_size / 1024).toFixed(1)} KB`
        : `${(file.file_size / 1024 / 1024).toFixed(1)} MB`
      : null

  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', gap: 14,
        padding: '12px 20px',
        borderBottom: last ? 'none' : '1px solid var(--border)',
      }}
    >
      <span style={{ fontSize: 18, color: 'var(--muted2)', flexShrink: 0 }}>📄</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: 13.5, color: 'var(--text)', fontWeight: 500,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}
        >
          {file.file_name}
        </div>
        <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 2 }}>
          {formatDate(file.created_at)}
          {sizeLabel && ` · ${sizeLabel}`}
        </div>
      </div>
    </div>
  )
}

const INVOICE_STATUS_CFG: Record<string, { label: string; color: string; bg: string }> = {
  pending: { label: 'Pending', color: 'var(--amber)',  bg: 'var(--amber-dim)'  },
  paid:    { label: 'Paid',    color: 'var(--green)',  bg: 'var(--green-dim)'  },
  overdue: { label: 'Overdue', color: 'var(--red)',    bg: 'var(--red-dim)'    },
}

function InvoiceRow({ invoice, last }: { invoice: any; last: boolean }) {
  const cfg = INVOICE_STATUS_CFG[invoice.status] ?? INVOICE_STATUS_CFG.pending

  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '12px 20px',
        borderBottom: last ? 'none' : '1px solid var(--border)',
        gap: 16,
      }}
    >
      <div>
        <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)' }}>
          {formatCurrency(invoice.amount, invoice.currency)}
        </div>
        {invoice.due_date && (
          <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 2 }}>
            Due {formatDate(invoice.due_date)}
          </div>
        )}
      </div>
      <span
        style={{
          display: 'inline-flex', alignItems: 'center',
          padding: '3px 10px', borderRadius: 20,
          fontSize: 11.5, fontWeight: 500,
          color: cfg.color, background: cfg.bg,
        }}
      >
        {cfg.label}
      </span>
    </div>
  )
}