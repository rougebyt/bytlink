import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getInvoiceById } from '@/actions/invoices'
import { getProjects } from '@/actions/projects'
import { InvoiceDetailActions } from '@/components/invoices/InvoiceDetailActions'
import { CopyLinkButton } from '@/components/invoices/CopyLinkButton'
import { formatCurrency, formatDate } from '@/lib/utils'

export const dynamic = 'force-dynamic'

const STATUS_CFG: Record<string, { label: string; color: string; bg: string }> = {
  pending: { label: 'Pending', color: 'var(--amber)', bg: 'var(--amber-dim)' },
  paid:    { label: 'Paid',    color: 'var(--green)', bg: 'var(--green-dim)' },
  overdue: { label: 'Overdue', color: 'var(--red)',   bg: 'var(--red-dim)'   },
}

export default async function InvoiceDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ paid?: string }>
}) {
  const { id }   = await params
  const { paid } = await searchParams
  const [invoice, projects] = await Promise.all([getInvoiceById(id), getProjects()])

  if (!invoice) notFound()

  const isPaid     = invoice.status === 'paid'
  const isOverdue  = !isPaid && invoice.due_date && new Date(invoice.due_date) < new Date()
  const displayStatus = isPaid ? 'paid' : isOverdue ? 'overdue' : 'pending'
  const cfg = STATUS_CFG[displayStatus]

  const appUrl       = process.env.NEXT_PUBLIC_APP_URL ?? ''
  const payLink      = `${appUrl}/pay/${invoice.id}`
  const client       = (invoice as any).project?.client
  const projectTitle = (invoice as any).project?.title

  return (
    <div style={{ maxWidth: 700 }}>
      {/* Breadcrumb */}
      <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 20 }}>
        <Link href="/invoices" style={{ color: 'var(--muted)', textDecoration: 'none' }}>
          Invoices
        </Link>
        <span style={{ margin: '0 8px' }}>›</span>
        <span style={{ color: 'var(--text)' }}>#{id.slice(0, 8).toUpperCase()}</span>
      </div>

      {/* Payment confirmed banner */}
      {paid === '1' && (
        <div style={{
          background: 'var(--green-dim)', border: '1px solid var(--green)',
          borderRadius: 'var(--r)', padding: '12px 16px',
          fontSize: 13.5, color: 'var(--green)', marginBottom: 20,
        }}>
          ✓ Payment received and recorded automatically.
        </div>
      )}

      {/* Hero */}
      <div style={{
        background: 'var(--bg2)', border: '1px solid var(--border)',
        borderRadius: 'var(--r2)', overflow: 'hidden', marginBottom: 16,
      }}>
        <div style={{ height: 4, background: cfg.color }} />
        <div style={{ padding: '24px 24px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 6 }}>
                Invoice #{id.slice(0, 8).toUpperCase()}
              </div>
              <div style={{ fontSize: 36, fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>
                {formatCurrency(invoice.amount, invoice.currency)}
              </div>
              <span style={{
                display: 'inline-flex', alignItems: 'center',
                padding: '4px 12px', borderRadius: 20,
                fontSize: 12.5, fontWeight: 500,
                color: cfg.color, background: cfg.bg,
              }}>
                {cfg.label}
              </span>
            </div>

            {/* Edit/Delete — hidden for paid invoices (component returns null) */}
            <InvoiceDetailActions invoice={invoice} projects={projects} />
          </div>

          {/* Meta grid */}
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
            gap: 16, marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--border)',
          }}>
            {projectTitle && (
              <MetaItem label="Project">
                <Link href={`/projects/${invoice.project_id}`} style={{ color: 'var(--cyan)', textDecoration: 'none', fontSize: 13.5 }}>
                  {projectTitle}
                </Link>
              </MetaItem>
            )}
            {client?.name && (
              <MetaItem label="Client">
                <span style={{ fontSize: 13.5, color: 'var(--text)' }}>{client.name}</span>
              </MetaItem>
            )}
            {invoice.due_date && (
              <MetaItem label="Due date">
                <span style={{ fontSize: 13.5, color: isOverdue ? 'var(--red)' : 'var(--text)' }}>
                  {formatDate(invoice.due_date)}
                </span>
              </MetaItem>
            )}
            {invoice.paid_at && (
              <MetaItem label="Paid on">
                <span style={{ fontSize: 13.5, color: 'var(--green)' }}>{formatDate(invoice.paid_at)}</span>
              </MetaItem>
            )}
            <MetaItem label="Created">
              <span style={{ fontSize: 13.5, color: 'var(--text)' }}>{formatDate(invoice.created_at)}</span>
            </MetaItem>
          </div>
        </div>
      </div>

      {/* Unpaid: show shareable client pay link */}
      {!isPaid && (
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--r2)', padding: '20px 24px', marginBottom: 16,
        }}>
          <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)', marginBottom: 4 }}>
            Client payment link
          </div>
          <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 14 }}>
            Share this with your client. No account needed — the invoice is marked paid
            automatically once Stripe or Chapa confirms.
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <code style={{
              flex: 1, background: 'var(--bg3)', border: '1px solid var(--border)',
              borderRadius: 'var(--r)', padding: '9px 13px',
              fontSize: 12.5, color: 'var(--cyan)', fontFamily: 'var(--font-mono)',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0,
            }}>
              {payLink}
            </code>
            <CopyLinkButton url={payLink} />
          </div>
        </div>
      )}

      {/* Paid: clean confirmation panel, no link */}
      {isPaid && (
        <div style={{
          background: 'var(--green-dim)', border: '1px solid var(--green)',
          borderRadius: 'var(--r2)', padding: '20px 24px', marginBottom: 16,
          display: 'flex', alignItems: 'center', gap: 14,
        }}>
          <div style={{ fontSize: 28, lineHeight: 1 }}>✓</div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--green)', marginBottom: 4 }}>
              Payment confirmed
            </div>
            <div style={{ fontSize: 13, color: 'var(--green)', opacity: 0.85 }}>
              {formatCurrency(invoice.amount, invoice.currency)} received
              {invoice.paid_at ? ` on ${formatDate(invoice.paid_at)}` : ''}.
            </div>
          </div>
        </div>
      )}

      {/* Payment reference IDs */}
      {(invoice.stripe_session_id || invoice.chapa_tx_ref) && (
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--r2)', padding: '16px 20px',
        }}>
          <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--muted)', marginBottom: 12 }}>
            Payment Reference
          </div>
          {invoice.stripe_session_id && <RefRow label="Stripe Session" value={invoice.stripe_session_id} />}
          {invoice.chapa_tx_ref      && <RefRow label="Chapa TX Ref"   value={invoice.chapa_tx_ref} />}
        </div>
      )}
    </div>
  )
}

function MetaItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--muted2)', marginBottom: 4 }}>
        {label}
      </div>
      {children}
    </div>
  )
}

function RefRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: 13,
    }}>
      <span style={{ color: 'var(--muted)' }}>{label}</span>
      <span style={{ color: 'var(--text)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{value}</span>
    </div>
  )
}