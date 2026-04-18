import { notFound } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import { PublicPayClient } from '@/components/invoices/PublicPayClient'
import { formatCurrency, formatDate } from '@/lib/utils'

export const dynamic = 'force-dynamic'

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export default async function PublicPayPage({
  params,
  searchParams,
}: {
  params: Promise<{ invoiceId: string }>
  searchParams: Promise<{ paid?: string }>
}) {
  const { invoiceId } = await params
  const { paid }      = await searchParams

  const { data: invoice } = await admin
    .from('invoices')
    .select(`
      id, amount, currency, status, due_date, paid_at, created_at,
      project:projects(
        id, title,
        client:clients(id, name, company),
        profile:profiles(full_name)
      )
    `)
    .eq('id', invoiceId)
    .single()

  if (!invoice) notFound()

  const project    = (invoice as any).project
  const client     = project?.client
  const freelancer = project?.profile
  const isPaid     = invoice.status === 'paid'
  const isOverdue  = !isPaid && invoice.due_date && new Date(invoice.due_date) < new Date()
  const displayStatus = isPaid ? 'paid' : isOverdue ? 'overdue' : 'pending'

  const STATUS_CFG: Record<string, { label: string; color: string; bg: string }> = {
    pending: { label: 'Pending', color: 'var(--amber)', bg: 'var(--amber-dim)' },
    paid:    { label: 'Paid',    color: 'var(--green)', bg: 'var(--green-dim)' },
    overdue: { label: 'Overdue', color: 'var(--red)',   bg: 'var(--red-dim)'   },
  }
  const cfg = STATUS_CFG[displayStatus]

  return (
    <div style={{
      minHeight: '100vh', background: 'var(--bg)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '32px 20px', fontFamily: 'var(--font-sans)',
    }}>
      <div style={{ width: '100%', maxWidth: 480 }}>

        {/* Brand */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{
            width: 40, height: 40, background: 'var(--cyan)', borderRadius: 10,
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 18, fontWeight: 700, color: '#000', marginBottom: 10,
          }}>P</div>
          <div style={{ fontSize: 14, color: 'var(--muted)' }}>
            Invoice from{' '}
            <strong style={{ color: 'var(--text)' }}>
              {freelancer?.full_name ?? 'your freelancer'}
            </strong>
          </div>
        </div>

        {/* Invoice card */}
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--r2)', overflow: 'hidden',
        }}>
          <div style={{ height: 4, background: cfg.color }} />

          <div style={{ padding: '28px 28px 24px' }}>

            {/* ── PAID STATE: just a thank you, nothing else ── */}
            {isPaid ? (
              <div style={{ textAlign: 'center', padding: '24px 0' }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>✓</div>
                <div style={{ fontSize: 22, fontWeight: 600, color: 'var(--green)', marginBottom: 10 }}>
                  Payment received
                </div>
                <div style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6 }}>
                  Thank you — your payment of{' '}
                  <strong style={{ color: 'var(--text)' }}>
                    {formatCurrency(invoice.amount, invoice.currency)}
                  </strong>{' '}
                  has been confirmed.
                </div>
              </div>
            ) : (
              <>
                {/* Just-paid success banner (before webhook lands, redirect shows this) */}
                {paid === '1' && (
                  <div style={{
                    background: 'var(--green-dim)', border: '1px solid var(--green)',
                    borderRadius: 'var(--r)', padding: '12px 16px',
                    fontSize: 13.5, color: 'var(--green)', marginBottom: 24,
                  }}>
                    ✓ Payment submitted — thank you! This page will update shortly.
                  </div>
                )}

                {/* Amount + status */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 }}>
                  <div>
                    <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 4 }}>
                      Invoice #{invoiceId.slice(0, 8).toUpperCase()}
                    </div>
                    <div style={{ fontSize: 38, fontWeight: 700, color: 'var(--text)', lineHeight: 1 }}>
                      {formatCurrency(invoice.amount, invoice.currency)}
                    </div>
                  </div>
                  <span style={{
                    padding: '4px 12px', borderRadius: 20,
                    fontSize: 12.5, fontWeight: 500,
                    color: cfg.color, background: cfg.bg,
                  }}>
                    {cfg.label}
                  </span>
                </div>

                {/* Meta */}
                <div style={{
                  display: 'flex', flexDirection: 'column', gap: 10,
                  paddingTop: 20, borderTop: '1px solid var(--border)',
                  marginBottom: 24,
                }}>
                  {project?.title && <MetaRow label="Project"   value={project.title} />}
                  {client?.name   && (
                    <MetaRow
                      label="Billed to"
                      value={client.company ? `${client.name} · ${client.company}` : client.name}
                    />
                  )}
                  {invoice.due_date && (
                    <MetaRow
                      label="Due date"
                      value={formatDate(invoice.due_date)}
                      valueColor={isOverdue ? 'var(--red)' : undefined}
                    />
                  )}
                  <MetaRow label="Issued" value={formatDate(invoice.created_at)} />
                </div>

                {/* Pay button */}
                <PublicPayClient invoiceId={invoiceId} />
              </>
            )}
          </div>
        </div>

        <div style={{ textAlign: 'center', marginTop: 20, fontSize: 12, color: 'var(--muted2)' }}>
          Powered by BytLink · Secure payment via Stripe or Chapa
        </div>
      </div>
    </div>
  )
}

function MetaRow({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 16 }}>
      <span style={{ fontSize: 13, color: 'var(--muted)', flexShrink: 0 }}>{label}</span>
      <span style={{ fontSize: 13, color: valueColor ?? 'var(--text)', textAlign: 'right' }}>{value}</span>
    </div>
  )
}