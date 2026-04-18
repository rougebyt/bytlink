'use client'

import { useState, useTransition, useMemo } from 'react'
import { createInvoice, deleteInvoice } from '@/actions/invoices'
import { InvoiceCard } from '@/components/invoices/InvoiceCard'
import { InvoiceForm } from '@/components/invoices/InvoiceForm'
import { EmptyState } from '@/components/shared/EmptyState'
import { Modal } from '@/components/shared/Modal'
import { formatCurrency } from '@/lib/utils'
import type { Invoice, InvoiceStatus, Project } from '@/types'

type Filter = 'all' | InvoiceStatus

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all',     label: 'All'     },
  { key: 'pending', label: 'Pending' },
  { key: 'paid',    label: 'Paid'    },
  { key: 'overdue', label: 'Overdue' },
]

interface Props {
  initialInvoices: Invoice[]
  projects: Project[]
}

export function InvoicesPageClient({ initialInvoices, projects }: Props) {
  const [invoices, setInvoices] = useState<Invoice[]>(initialInvoices)
  const [filter, setFilter] = useState<Filter>('all')
  const [showAdd, setShowAdd] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const filtered = useMemo(() => {
    if (filter === 'all') return invoices
    if (filter === 'overdue') {
      return invoices.filter(
        inv => inv.status === 'pending' && inv.due_date && new Date(inv.due_date) < new Date()
      )
    }
    return invoices.filter(inv => inv.status === filter)
  }, [invoices, filter])

  // Summary stats
  const unpaid = invoices
    .filter(i => i.status !== 'paid')
    .reduce((s, i) => s + Number(i.amount), 0)
  const paid = invoices
    .filter(i => i.status === 'paid')
    .reduce((s, i) => s + Number(i.amount), 0)

  function handleCreate(data: Pick<Invoice, 'project_id' | 'amount' | 'currency' | 'due_date'>) {
    startTransition(async () => {
      const result = await createInvoice(data)
      if (result.error) { setError(result.error); return }
      if (result.data) setInvoices(prev => [result.data!, ...prev])
      setShowAdd(false)
      setError(null)
    })
  }

  function handleDelete(id: string) {
    setDeletingId(id)
    startTransition(async () => {
      const result = await deleteInvoice(id)
      if (result.error) { setError(result.error) }
      else setInvoices(prev => prev.filter(i => i.id !== id))
      setDeletingId(null)
    })
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 600, color: 'var(--text)', margin: 0 }}>Invoices</h2>
          <p style={{ fontSize: 13, color: 'var(--muted)', margin: '4px 0 0' }}>
            {invoices.length} invoice{invoices.length !== 1 ? 's' : ''}
          </p>
        </div>
        <button
          onClick={() => { setError(null); setShowAdd(true) }}
          style={{
            background: 'var(--cyan)', color: '#000', border: 'none',
            padding: '9px 18px', borderRadius: 'var(--r)',
            fontSize: 13, fontWeight: 600, cursor: 'pointer',
            fontFamily: 'var(--font-sans)',
          }}
        >
          + New Invoice
        </button>
      </div>

      {/* Stats row */}
      {invoices.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 20 }}>
          <StatCard label="Outstanding" value={formatCurrency(unpaid)} color="var(--amber)" />
          <StatCard label="Collected"   value={formatCurrency(paid)}   color="var(--green)" />
          <StatCard label="Total"       value={formatCurrency(unpaid + paid)} />
        </div>
      )}

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 20 }}>
        {FILTERS.map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            style={{
              background: filter === f.key ? 'var(--cyan-dim)' : 'var(--bg2)',
              border: `1px solid ${filter === f.key ? 'var(--cyan)' : 'var(--border)'}`,
              color: filter === f.key ? 'var(--cyan)' : 'var(--muted)',
              padding: '6px 14px', borderRadius: 20,
              fontSize: 12.5, cursor: 'pointer', fontFamily: 'var(--font-sans)',
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Error */}
      {error && (
        <div style={{
          background: 'var(--red-dim)', border: '1px solid var(--red)',
          borderRadius: 'var(--r)', padding: '10px 14px',
          fontSize: 13, color: 'var(--red)', marginBottom: 16,
          display: 'flex', justifyContent: 'space-between',
        }}>
          {error}
          <button onClick={() => setError(null)} style={{ background: 'none', border: 'none', color: 'var(--red)', cursor: 'pointer' }}>×</button>
        </div>
      )}

      {/* List */}
      {invoices.length === 0 ? (
        <EmptyState
          icon="◎"
          title="No invoices yet"
          description="Create your first invoice to start getting paid."
          action={
            <button
              onClick={() => setShowAdd(true)}
              style={{
                background: 'var(--cyan)', color: '#000', border: 'none',
                padding: '9px 18px', borderRadius: 'var(--r)',
                fontSize: 13, fontWeight: 600, cursor: 'pointer',
                fontFamily: 'var(--font-sans)',
              }}
            >
              + New Invoice
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState icon="◎" title="No invoices" description={`No ${filter} invoices.`} />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
          {filtered.map(invoice => (
            <InvoiceCard
              key={invoice.id}
              invoice={invoice}
              onDelete={deletingId === invoice.id ? undefined : () => {
                if (confirm(`Delete this invoice for ${formatCurrency(invoice.amount, invoice.currency)}? This cannot be undone.`)) {
                  handleDelete(invoice.id)
                }
              }}
            />
          ))}
        </div>
      )}

      {/* Add modal */}
      {showAdd && (
        <Modal title="New Invoice" onClose={() => { setShowAdd(false); setError(null) }}>
          <InvoiceForm
            projects={projects}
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

function StatCard({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div style={{
      background: 'var(--bg2)', border: '1px solid var(--border)',
      borderRadius: 'var(--r2)', padding: '14px 18px',
    }}>
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--muted)', marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ fontSize: 20, fontWeight: 600, color: color ?? 'var(--text)' }}>
        {value}
      </div>
    </div>
  )
}