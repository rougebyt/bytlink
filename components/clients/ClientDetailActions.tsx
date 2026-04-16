'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateClient, deleteClient } from '@/actions/clients'
import { ClientForm } from './ClientForm'
import { Modal } from '@/components/shared/Modal'
import type { Client } from '@/types'

export function ClientDetailActions({ client }: { client: Client }) {
  const router = useRouter()
  const [showEdit, setShowEdit] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  async function handleUpdate(data: Pick<Client, 'name' | 'email' | 'company'>) {
    startTransition(async () => {
      const result = await updateClient(client.id, data)
      if (result.error) { setError(result.error); return }
      setShowEdit(false)
      router.refresh()
    })
  }

  async function handleDelete() {
    startTransition(async () => {
      const result = await deleteClient(client.id)
      if (result.error) { setError(result.error); return }
      router.push('/clients')
    })
  }

  return (
    <>
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          onClick={() => setShowEdit(true)}
          style={{
            background: 'var(--bg3)', border: '1px solid var(--border2)',
            color: 'var(--muted)', padding: '7px 14px', borderRadius: 'var(--r)',
            fontSize: 13, cursor: 'pointer', fontFamily: 'var(--font-sans)',
          }}
        >
          ✎ Edit
        </button>
        <button
          onClick={() => setShowDelete(true)}
          style={{
            background: 'var(--red-dim)', border: '1px solid var(--red)',
            color: 'var(--red)', padding: '7px 14px', borderRadius: 'var(--r)',
            fontSize: 13, cursor: 'pointer', fontFamily: 'var(--font-sans)',
          }}
        >
          Delete
        </button>
      </div>

      {showEdit && (
        <Modal title="Edit Client" onClose={() => { setShowEdit(false); setError(null) }}>
          <ClientForm
            initialData={client}
            onSubmit={handleUpdate}
            onCancel={() => { setShowEdit(false); setError(null) }}
            loading={isPending}
            error={error}
          />
        </Modal>
      )}

      {showDelete && (
        <Modal title="Delete Client" onClose={() => setShowDelete(false)}>
          <p style={{ fontSize: 14, color: 'var(--muted)', marginBottom: 20, lineHeight: 1.6 }}>
            Are you sure you want to delete <strong style={{ color: 'var(--text)' }}>{client.name}</strong>?
            This will also delete all their projects and related data. This cannot be undone.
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
                background: 'var(--red)', border: 'none',
                color: '#fff', padding: '8px 16px', borderRadius: 'var(--r)',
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