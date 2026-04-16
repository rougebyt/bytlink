'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateProject, deleteProject } from '@/actions/projects'
import { ProjectForm } from '@/components/projects/ProjectForm'
import { Modal } from '@/components/shared/Modal'
import { getClients } from '@/actions/clients'
import type { Client, Project } from '@/types'

interface Props {
  project: Project
}

export function ProjectDetailActions({ project }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showEdit, setShowEdit] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const [clients, setClients] = useState<Client[]>([])
  const [error, setError] = useState<string | null>(null)

  async function openEdit() {
    // Lazy-load clients only when the edit modal is opened
    if (clients.length === 0) {
      const data = await getClients()
      setClients(data)
    }
    setError(null)
    setShowEdit(true)
  }

  function handleUpdate(data: Partial<Project>) {
    startTransition(async () => {
      const result = await updateProject(project.id, data)
      if (result.error) { setError(result.error); return }
      setShowEdit(false)
      router.refresh()
    })
  }

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteProject(project.id)
      if (result.error) { setError(result.error); return }
      router.push('/projects')
    })
  }

  return (
    <>
      <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
        <button
          onClick={openEdit}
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

      {showEdit && (
        <Modal title="Edit Project" onClose={() => { setShowEdit(false); setError(null) }}>
          <ProjectForm
            initialData={project}
            clients={clients}
            onSubmit={handleUpdate}
            onCancel={() => { setShowEdit(false); setError(null) }}
            loading={isPending}
            error={error}
          />
        </Modal>
      )}

      {showDelete && (
        <Modal title="Delete Project" onClose={() => setShowDelete(false)}>
          <p style={{ fontSize: 14, color: 'var(--muted)', marginBottom: 20, lineHeight: 1.6 }}>
            Are you sure you want to delete{' '}
            <strong style={{ color: 'var(--text)' }}>{project.title}</strong>?
            This will also delete all linked files and invoices. This cannot be undone.
          </p>
          {error && (
            <p style={{ fontSize: 13, color: 'var(--red)', marginBottom: 12 }}>{error}</p>
          )}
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
                opacity: isPending ? 0.6 : 1,
                fontFamily: 'var(--font-sans)',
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