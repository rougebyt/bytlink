'use client'

import { useState, useTransition, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { createClient_action, updateClient, deleteClient } from '@/actions/clients'
import { ClientCard } from '@/components/clients/ClientCard'
import { ClientForm } from '@/components/clients/ClientForm'
import { EmptyState } from '@/components/shared/EmptyState'
import { PlanGate } from '@/components/shared/PlanGate'
import { Modal } from '@/components/shared/Modal'
import type { Client, Plan } from '@/types'

interface Props {
  initialClients: Client[]
  plan: Plan
  clientLimit: number
  atLimit: boolean
}

export function ClientsPageClient({ initialClients, plan, clientLimit, atLimit }: Props) {
  const router = useRouter()
  const [clients, setClients] = useState<Client[]>(initialClients)
  const [search, setSearch] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingClient, setEditingClient] = useState<Client | null>(null)
  const [deletingClient, setDeletingClient] = useState<Client | null>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const filtered = useMemo(() => {
    if (!search.trim()) return clients
    const q = search.toLowerCase()
    return clients.filter(c =>
      c.name.toLowerCase().includes(q) ||
      c.email?.toLowerCase().includes(q) ||
      c.company?.toLowerCase().includes(q)
    )
  }, [clients, search])

  function handleAdd() {
    setError(null)
    setShowAddModal(true)
  }

  function handleEdit(client: Client) {
    setError(null)
    setEditingClient(client)
  }

  async function handleCreate(data: Pick<Client, 'name' | 'email' | 'company'>) {
    startTransition(async () => {
      const result = await createClient_action(data)
      if (result.error) { setError(result.error); return }
      if (result.data) setClients(prev => [result.data!, ...prev])
      setShowAddModal(false)
      setError(null)
    })
  }

  async function handleUpdate(data: Pick<Client, 'name' | 'email' | 'company'>) {
    if (!editingClient) return
    startTransition(async () => {
      const result = await updateClient(editingClient.id, data)
      if (result.error) { setError(result.error); return }
      if (result.data) {
        setClients(prev => prev.map(c => c.id === editingClient.id ? result.data! : c))
      }
      setEditingClient(null)
      setError(null)
    })
  }

  async function handleDelete() {
    if (!deletingClient) return
    startTransition(async () => {
      const result = await deleteClient(deletingClient.id)
      if (result.error) { setError(result.error); return }
      setClients(prev => prev.filter(c => c.id !== deletingClient.id))
      setDeletingClient(null)
    })
  }

  return (
    <div>
      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 600, color: 'var(--text)', margin: 0 }}>
            Clients
          </h2>
          <p style={{ fontSize: 13, color: 'var(--muted)', margin: '4px 0 0' }}>
            {clients.length} client{clients.length !== 1 ? 's' : ''}
            {clientLimit !== Infinity ? ` · ${clientLimit - clients.length} slot${clientLimit - clients.length !== 1 ? 's' : ''} remaining` : ''}
          </p>
        </div>
        <PlanGate
          allowed={!atLimit}
          message={`You've reached the ${clientLimit}-client limit on the Free plan.`}
          upgradeCta="Upgrade to Pro for unlimited clients →"
        >
          <button
            onClick={handleAdd}
            style={{
              background: 'var(--cyan)', color: '#000',
              border: 'none', padding: '9px 18px',
              borderRadius: 'var(--r)', fontSize: 13, fontWeight: 600,
              cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
              fontFamily: 'var(--font-sans)',
            }}
          >
            + Add Client
          </button>
        </PlanGate>
      </div>

      {/* Search */}
      {clients.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <input
            type="text"
            placeholder="Search clients by name, email or company…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{
              width: '100%', maxWidth: 400,
              background: 'var(--bg2)', border: '1px solid var(--border2)',
              borderRadius: 'var(--r)', padding: '9px 14px',
              fontSize: 13.5, color: 'var(--text)', outline: 'none',
              fontFamily: 'var(--font-sans)',
            }}
          />
        </div>
      )}

      {/* Error banner */}
      {error && (
        <div style={{
          background: 'var(--red-dim)', border: '1px solid var(--red)',
          borderRadius: 'var(--r)', padding: '10px 14px',
          fontSize: 13, color: 'var(--red)', marginBottom: 16,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          {error}
          <button
            onClick={() => setError(null)}
            style={{ background: 'none', border: 'none', color: 'var(--red)', cursor: 'pointer', fontSize: 16 }}
          >×</button>
        </div>
      )}

      {/* List */}
      {filtered.length === 0 && clients.length === 0 ? (
        <EmptyState
          icon="◉"
          title="No clients yet"
          description="Add your first client to start managing projects and invoices."
          action={
            !atLimit ? (
              <button
                onClick={handleAdd}
                style={{
                  background: 'var(--cyan)', color: '#000',
                  border: 'none', padding: '9px 18px',
                  borderRadius: 'var(--r)', fontSize: 13, fontWeight: 600,
                  cursor: 'pointer', fontFamily: 'var(--font-sans)',
                }}
              >
                + Add Client
              </button>
            ) : undefined
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="◉"
          title="No results"
          description={`No clients match "${search}"`}
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
          {filtered.map(client => (
            <ClientCard
              key={client.id}
              client={client}
              onEdit={() => handleEdit(client)}
              onDelete={() => setDeletingClient(client)}
              onClick={() => router.push(`/clients/${client.id}`)}
            />
          ))}
        </div>
      )}

      {/* Add modal */}
      {showAddModal && (
        <Modal title="Add Client" onClose={() => { setShowAddModal(false); setError(null) }}>
          <ClientForm
            onSubmit={handleCreate}
            onCancel={() => { setShowAddModal(false); setError(null) }}
            loading={isPending}
            error={error}
          />
        </Modal>
      )}

      {/* Edit modal */}
      {editingClient && (
        <Modal title="Edit Client" onClose={() => { setEditingClient(null); setError(null) }}>
          <ClientForm
            initialData={editingClient}
            onSubmit={handleUpdate}
            onCancel={() => { setEditingClient(null); setError(null) }}
            loading={isPending}
            error={error}
          />
        </Modal>
      )}

      {/* Delete confirm */}
      {deletingClient && (
        <Modal title="Delete Client" onClose={() => setDeletingClient(null)}>
          <p style={{ fontSize: 14, color: 'var(--muted)', marginBottom: 20, lineHeight: 1.6 }}>
            Are you sure you want to delete <strong style={{ color: 'var(--text)' }}>{deletingClient.name}</strong>?
            This will also delete all their projects and related data. This cannot be undone.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button
              onClick={() => setDeletingClient(null)}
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
                fontSize: 13, fontWeight: 600, cursor: isPending ? 'not-allowed' : 'pointer',
                opacity: isPending ? 0.6 : 1, fontFamily: 'var(--font-sans)',
              }}
            >
              {isPending ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}