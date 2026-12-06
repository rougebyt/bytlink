'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateInvoice, deleteInvoice } from '@/actions/invoices'
import { InvoiceForm } from '@/components/invoices/InvoiceForm'
import { Modal } from '@/components/shared/Modal'
import type { Invoice, Project } from '@/types'

interface Props {
  invoice: Invoice
  projects: Project[]
}

export function InvoiceDetailActions({ invoice, projects }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showEdit, setShowEdit] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Paid invoices are immutable — no editing or deleting
  if (invoice.status === 'paid') return null

  function handleUpdate(data: Pick<Invoice, 'project_id' | 'amount' | 'currency' | 'due_date'>) {
    startTransition(async () => {
      const result = await updateInvoice(invoice.id, {
        amount: data.amount,
        currency: data.currency,
        due_date: data.due_date,
      })
      if (result.error) { setError(result.error); return }
      setShowEdit(false)
      router.refresh()
    })
  }

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteInvoice(invoice.id)
      if (result.error) { setError(result.error); return }
      router.push('/invoices')
    })
  }

  return (
    <>
      <div style={{ display: 'flex', gap: 8, flexShrink: 0, flexWrap: 'wrap' }}>
        <button
          onClick={() => { setError(null); setShowEdit(true) }}
          style={{
            background: 'var(--bg3)', border: '1px solid var(--border2)',
            color: 'var(--muted)', padding: '7px 14px',
            borderRadius: 'var(--r)', fontSize: 13, cursor: 'pointer',
            fontFamily: 'var(--font-sans)',
          }}
        >
          ✎ Edit
        </button>
        <button
          onClick={() => { setError(null); setShowDelete(true) }}
          style={{
            background: 'var(--red-dim)', border: '1px solid var(--red)',
            color: 'var(--red)', padding: '7px 14px',
            borderRadius: 'var(--r)', fontSize: 13, cursor: 'pointer',
            fontFamily: 'var(--font-sans)',
          }}
        >
          Delete
        </button>
      </div>

      {error && (
        <div style={{ width: '100%', fontSize: 12.5, color: 'var(--red)', marginTop: 8 }}>
          {error}
        </div>
      )}

      {showEdit && (
        <Modal title="Edit Invoice" onClose={() => { setShowEdit(false); setError(null) }}>
          <InvoiceForm
            projects={projects}
            initialData={invoice}
            onSubmit={handleUpdate}
            onCancel={() => { setShowEdit(false); setError(null) }}
            loading={isPending}
            error={error}
          />
        </Modal>
      )}

      {showDelete && (
        <Modal title="Delete Invoice" onClose={() => setShowDelete(false)}>
          <p style={{ fontSize: 14, color: 'var(--muted)', marginBottom: 20, lineHeight: 1.6 }}>
            Are you sure you want to delete this invoice? This cannot be undone.
          </p>
          {error && <p style={{ fontSize: 13, color: 'var(--red)', marginBottom: 12 }}>{error}</p>}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button
              onClick={() => setShowDelete(false)}
              style={{
                background: 'var(--bg3)', border: '1px solid var(--border2)',
                color: 'var(--muted)', padding: '8px 16px', borderRadius: 'var(--r)',
                fontSize: 13, cursor: 'pointer', fontFamily: 'var(--font-sans)',
              }}
            >
              Cancel
            </button>
            <button
              onClick={handleDelete}
              disabled={isPending}
              style={{
                background: 'var(--red)', border: 'none', color: '#fff',
                padding: '8px 16px', borderRadius: 'var(--r)',
                fontSize: 13, fontWeight: 600,
                cursor: isPending ? 'not-allowed' : 'pointer',
                opacity: isPending ? 0.6 : 1, fontFamily: 'var(--font-sans)',
              }}
            >
              {isPending ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}