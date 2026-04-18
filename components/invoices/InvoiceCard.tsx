import Link from 'next/link'
import { formatCurrency, formatDate } from '@/lib/utils'
import type { Invoice } from '@/types'

const STATUS_CFG: Record<string, { label: string; color: string; bg: string }> = {
  pending: { label: 'Pending', color: 'var(--amber)', bg: 'var(--amber-dim)' },
  paid:    { label: 'Paid',    color: 'var(--green)', bg: 'var(--green-dim)' },
  overdue: { label: 'Overdue', color: 'var(--red)',   bg: 'var(--red-dim)'   },
}

interface Props {
  invoice: Invoice
  onDelete?: () => void
}

export function InvoiceCard({ invoice, onDelete }: Props) {
  const cfg = STATUS_CFG[invoice.status] ?? STATUS_CFG.pending
  const client = (invoice as any).project?.client
  const projectTitle = (invoice as any).project?.title

  const isOverdue =
    invoice.status === 'pending' &&
    invoice.due_date &&
    new Date(invoice.due_date) < new Date()

  const displayStatus = isOverdue ? 'overdue' : invoice.status
  const displayCfg = STATUS_CFG[displayStatus] ?? STATUS_CFG.pending

  return (
    <div
      style={{
        background: 'var(--bg2)', border: '1px solid var(--border)',
        borderRadius: 'var(--r2)', overflow: 'hidden',
        transition: 'border-color 0.15s',
      }}
      onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--border2)')}
      onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border)')}
    >
      {/* Color bar */}
      <div style={{ height: 3, background: displayCfg.color, opacity: 0.7 }} />

      <div style={{ padding: '14px 16px' }}>
        {/* Top row: amount + status */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)' }}>
            {formatCurrency(invoice.amount, invoice.currency)}
          </div>
          <span style={{
            display: 'inline-flex', alignItems: 'center',
            padding: '3px 10px', borderRadius: 20,
            fontSize: 11.5, fontWeight: 500,
            color: displayCfg.color, background: displayCfg.bg,
          }}>
            {displayCfg.label}
          </span>
        </div>

        {/* Meta */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 14 }}>
          {projectTitle && (
            <div style={{ fontSize: 13, color: 'var(--text)', fontWeight: 500 }}>
              {projectTitle}
            </div>
          )}
          {client?.name && (
            <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>{client.name}</div>
          )}
          {invoice.due_date && (
            <div style={{ fontSize: 12, color: isOverdue ? 'var(--red)' : 'var(--muted2)' }}>
              {isOverdue ? '⚠ Overdue · ' : 'Due '}
              {formatDate(invoice.due_date)}
            </div>
          )}
          {invoice.paid_at && (
            <div style={{ fontSize: 12, color: 'var(--green)' }}>
              Paid {formatDate(invoice.paid_at)}
            </div>
          )}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 8 }}>
          <Link
            href={`/invoices/${invoice.id}`}
            style={{
              flex: 1, textAlign: 'center',
              background: 'var(--bg3)', border: '1px solid var(--border2)',
              color: 'var(--muted)', padding: '7px 0',
              borderRadius: 'var(--r)', fontSize: 12.5,
              textDecoration: 'none', fontWeight: 500,
              fontFamily: 'var(--font-sans)',
            }}
          >
            View
          </Link>
          {onDelete && invoice.status !== 'paid' && (
            <button
              onClick={onDelete}
              style={{
                background: 'transparent', border: '1px solid var(--border)',
                color: 'var(--muted2)', padding: '7px 10px',
                borderRadius: 'var(--r)', fontSize: 12, cursor: 'pointer',
                fontFamily: 'var(--font-sans)',
              }}
            >
              ✕
            </button>
          )}
        </div>
      </div>
    </div>
  )
}