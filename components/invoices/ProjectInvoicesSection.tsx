'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { createInvoice, deleteInvoice } from '@/actions/invoices'
import { InvoiceForm } from '@/components/invoices/InvoiceForm'
import { PayButton } from '@/components/invoices/PayButton'
import { Modal } from '@/components/shared/Modal'
import { formatCurrency, formatDate } from '@/lib/utils'
import type { Invoice, Project } from '@/types'

const STATUS_CFG: Record<string, { label: string; color: string; bg: string }> = {
  pending: { label: 'Pending', color: 'var(--amber)', bg: 'var(--amber-dim)' },
  paid:    { label: 'Paid',    color: 'var(--green)', bg: 'var(--green-dim)' },
  overdue: { label: 'Overdue', color: 'var(--red)',   bg: 'var(--red-dim)'   },
}

interface Props {
  projectId: string
  initialInvoices: Invoice[]
  projects: Project[]
}

export function ProjectInvoicesSection({ projectId, initialInvoices, projects }: Props) {
  const [invoices, setInvoices] = useState<Invoice[]>(initialInvoices)
  const [showAdd, setShowAdd] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function handleCreate(data: Pick<Invoice, 'project_id' | 'amount' | 'currency' | 'due_date'>) {
    // Force project_id to this project
    startTransition(async () => {
      const result = await createInvoice({ ...data, project_id: projectId })
      if (result.error) { setError(result.error); return }
      if (result.data) setInvoices(prev => [result.data!, ...prev])
      setShowAdd(false)
      setError(null)
    })
  }

  function handleDelete(invoice: Invoice) {
    if (!confirm(`Delete invoice for ${formatCurrency(invoice.amount, invoice.currency)}? This cannot be undone.`)) return
    startTransition(async () => {
      const result = await deleteInvoice(invoice.id)
      if (result.error) { setError(result.error); return }
      setInvoices(prev => prev.filter(i => i.id !== invoice.id))
    })
  }

  return (
    <div style={{
      background: 'var(--bg2)', border: '1px solid var(--border)',
      borderRadius: 'var(--r2)', overflow: 'hidden', marginBottom: 16,
    }}>
      {/* Header */}
      <div style={{
        padding: '14px 20px', borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', margin: 0 }}>
            Invoices
          </h3>
          <span style={{
            fontSize: 11.5, background: 'var(--bg3)', color: 'var(--muted2)',
            borderRadius: 10, padding: '2px 8px',
          }}>
            {invoices.length}
          </span>
        </div>
        <button
          onClick={() => { setError(null); setShowAdd(true) }}
          style={{
            background: 'var(--cyan)', color: '#000', border: 'none',
            padding: '6px 14px', borderRadius: 'var(--r)',
            fontSize: 12.5, fontWeight: 600, cursor: 'pointer',
            fontFamily: 'var(--font-sans)',
          }}
        >
          + New Invoice
        </button>
      </div>

      {/* Error */}
      {error && (
        <div style={{
          margin: '12px 20px 0',
          background: 'var(--red-dim)', border: '1px solid var(--red)',
          borderRadius: 'var(--r)', padding: '8px 13px',
          fontSize: 12.5, color: 'var(--red)',
          display: 'flex', justifyContent: 'space-between',
        }}>
          {error}
          <button onClick={() => setError(null)} style={{ background: 'none', border: 'none', color: 'var(--red)', cursor: 'pointer' }}>×</button>
        </div>
      )}

      {/* Invoice rows */}
      {invoices.length === 0 ? (
        <div style={{ padding: '32px 20px', textAlign: 'center' }}>
          <div style={{ fontSize: 24, marginBottom: 8 }}>🧾</div>
          <div style={{ fontSize: 13.5, color: 'var(--muted)', marginBottom: 4 }}>
            No invoices for this project yet.
          </div>
          <div style={{ fontSize: 12, color: 'var(--muted2)' }}>
            Click &quot;+ New Invoice&quot; to create one.
          </div>
        </div>
      ) : (
        <div>
          {invoices.map((invoice, i) => {
            const isOverdue =
              invoice.status === 'pending' &&
              invoice.due_date &&
              new Date(invoice.due_date) < new Date()
            const displayStatus = isOverdue ? 'overdue' : invoice.status
            const cfg = STATUS_CFG[displayStatus] ?? STATUS_CFG.pending

            return (
              <div
                key={invoice.id}
                style={{
                  display: 'flex', alignItems: 'center', gap: 16,
                  padding: '14px 20px',
                  borderBottom: i < invoices.length - 1 ? '1px solid var(--border)' : 'none',
                }}
              >
                {/* Amount + meta */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 3 }}>
                    <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>
                      {formatCurrency(invoice.amount, invoice.currency)}
                    </span>
                    <span style={{
                      display: 'inline-flex', alignItems: 'center',
                      padding: '2px 8px', borderRadius: 20,
                      fontSize: 11, fontWeight: 500,
                      color: cfg.color, background: cfg.bg,
                    }}>
                      {cfg.label}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--muted2)' }}>
                    #{invoice.id.slice(0, 8).toUpperCase()}
                    {invoice.due_date && (
                      <span style={{ marginLeft: 8, color: isOverdue ? 'var(--red)' : 'var(--muted2)' }}>
                        · Due {formatDate(invoice.due_date)}
                      </span>
                    )}
                    {invoice.paid_at && (
                      <span style={{ marginLeft: 8, color: 'var(--green)' }}>
                        · Paid {formatDate(invoice.paid_at)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
                  {invoice.status !== 'paid' && (
                    <PayButton invoiceId={invoice.id} />
                  )}
                  <Link
                    href={`/invoices/${invoice.id}`}
                    style={{
                      background: 'var(--bg3)', border: '1px solid var(--border2)',
                      color: 'var(--muted)', padding: '7px 12px',
                      borderRadius: 'var(--r)', fontSize: 12.5,
                      textDecoration: 'none', fontFamily: 'var(--font-sans)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    View →
                  </Link>
                  {invoice.status !== 'paid' && (
                    <button
                      onClick={() => handleDelete(invoice)}
                      disabled={isPending}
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
            )
          })}
        </div>
      )}

      {/* Create modal */}
      {showAdd && (
        <Modal title="New Invoice" onClose={() => { setShowAdd(false); setError(null) }}>
          <InvoiceForm
            projects={projects}
            initialData={{ project_id: projectId } as any}
            onSubmit={handleCreate}
            onCancel={() => { setShowAdd(false); setError(null) }}
            loading={isPending}
            error={error}
          />
        </Modal>
      )}
    </div>
  )
}