'use client'

import { useState, useTransition, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createProject, updateProject, deleteProject, updateProjectStatus } from '@/actions/projects'
import { ProjectCard } from './ProjectCard'
import { ProjectForm } from './ProjectForm'
import { StatusBadge } from './StatusBadge'
import { EmptyState } from '@/components/shared/EmptyState'
import { PlanGate } from '@/components/shared/PlanGate'
import { Modal } from '@/components/shared/Modal'
import { useProjectsRealtime } from '@/hooks/useProjectsRealtime'
import type { Client, Plan, Project, ProjectStatus } from '@/types'

const COLUMNS: { status: ProjectStatus; label: string; color: string }[] = [
  { status: 'todo',     label: 'To Do',       color: 'var(--muted)' },
  { status: 'progress', label: 'In Progress',  color: 'var(--blue)'  },
  { status: 'review',   label: 'In Review',    color: 'var(--amber)' },
  { status: 'done',     label: 'Done',         color: 'var(--green)' },
]

type ViewMode = 'kanban' | 'list'

interface Props {
  initialProjects: Project[]
  clients: Client[]
  plan: Plan
  projectLimit: number
  atLimit: boolean
}

export function ProjectsPageClient({ initialProjects, clients, plan, projectLimit, atLimit }: Props) {
  const router = useRouter()
  const [projects, setProjects] = useState<Project[]>(initialProjects)
  useProjectsRealtime(setProjects)
  const [view, setView] = useState<ViewMode>('kanban')
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<ProjectStatus | 'all'>('all')
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [deletingProject, setDeletingProject] = useState<Project | null>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const filtered = useMemo(() => {
    let result = projects
    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter(p =>
        p.title.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.client?.name.toLowerCase().includes(q)
      )
    }
    if (filterStatus !== 'all') result = result.filter(p => p.status === filterStatus)
    return result
  }, [projects, search, filterStatus])

  const byStatus = useMemo(() => {
    const map: Record<ProjectStatus, Project[]> = { todo: [], progress: [], review: [], done: [] }
    filtered.forEach(p => map[p.status].push(p))
    return map
  }, [filtered])

  async function handleCreate(data: Pick<Project, 'title' | 'description' | 'client_id' | 'due_date'>) {
    startTransition(async () => {
      const result = await createProject(data)
      if (result.error) { setError(result.error); return }
      if (result.data) setProjects(prev => [result.data!, ...prev])
      setShowAddModal(false)
      setError(null)
    })
  }

  async function handleUpdate(data: Partial<Project>) {
    if (!editingProject) return
    startTransition(async () => {
      const result = await updateProject(editingProject.id, data)
      if (result.error) { setError(result.error); return }
      if (result.data) setProjects(prev => prev.map(p => p.id === editingProject.id ? result.data! : p))
      setEditingProject(null)
      setError(null)
    })
  }

  async function handleDelete() {
    if (!deletingProject) return
    startTransition(async () => {
      const result = await deleteProject(deletingProject.id)
      if (result.error) { setError(result.error); return }
      setProjects(prev => prev.filter(p => p.id !== deletingProject.id))
      setDeletingProject(null)
    })
  }

  async function handleStatusChange(project: Project, newStatus: ProjectStatus) {
    // Optimistic update
    setProjects(prev => prev.map(p => p.id === project.id ? { ...p, status: newStatus } : p))
    const result = await updateProjectStatus(project.id, newStatus)
    if (result.error) {
      // Revert on failure
      setProjects(prev => prev.map(p => p.id === project.id ? project : p))
      setError(result.error)
    }
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 600, color: 'var(--text)', margin: 0 }}>
            Projects
          </h2>
          <p style={{ fontSize: 13, color: 'var(--muted)', margin: '4px 0 0' }}>
            {projects.length} project{projects.length !== 1 ? 's' : ''}
            {projectLimit !== Infinity ? ` · ${projectLimit - projects.length} remaining on Free` : ''}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          {/* View toggle */}
          <div style={{
            display: 'flex', background: 'var(--bg2)', border: '1px solid var(--border)',
            borderRadius: 'var(--r)', overflow: 'hidden',
          }}>
            {(['kanban', 'list'] as ViewMode[]).map(v => (
              <button
                key={v}
                onClick={() => setView(v)}
                style={{
                  background: view === v ? 'var(--bg4)' : 'transparent',
                  border: 'none', color: view === v ? 'var(--text)' : 'var(--muted)',
                  padding: '7px 14px', fontSize: 12.5, cursor: 'pointer',
                  fontFamily: 'var(--font-sans)', textTransform: 'capitalize',
                }}
              >
                {v === 'kanban' ? '⊞ Kanban' : '≡ List'}
              </button>
            ))}
          </div>

          {clients.length === 0 ? (
            <Link
              href="/clients"
              style={{
                background: 'var(--bg3)',
                border: '1px solid var(--border2)',
                color: 'var(--cyan)',
                textDecoration: 'none',
                padding: '9px 16px',
                borderRadius: 'var(--r)',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              Add a client first →
            </Link>
          ) : (
            <PlanGate allowed={!atLimit} message={`${projectLimit}-project limit reached on Free plan.`} upgradeCta="Upgrade for unlimited →">
              <button
                onClick={() => { setError(null); setShowAddModal(true) }}
                style={{
                  background: 'var(--cyan)', color: '#000', border: 'none',
                  padding: '9px 18px', borderRadius: 'var(--r)',
                  fontSize: 13, fontWeight: 600, cursor: 'pointer',
                  fontFamily: 'var(--font-sans)',
                }}
              >
                + New Project
              </button>
            </PlanGate>
          )}
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Search projects…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{
            background: 'var(--bg2)', border: '1px solid var(--border2)',
            borderRadius: 'var(--r)', padding: '8px 13px',
            fontSize: 13, color: 'var(--text)', outline: 'none',
            fontFamily: 'var(--font-sans)', width: '100%', maxWidth: 240,
          }}
        />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {([['all', 'All'], ['todo', 'Todo'], ['progress', 'Progress'], ['review', 'Review'], ['done', 'Done']] as [ProjectStatus | 'all', string][]).map(([s, label]) => (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              style={{
                background: filterStatus === s ? 'var(--cyan-dim)' : 'var(--bg2)',
                border: `1px solid ${filterStatus === s ? 'var(--cyan)' : 'var(--border)'}`,
                color: filterStatus === s ? 'var(--cyan)' : 'var(--muted)',
                padding: '6px 12px', borderRadius: 20,
                fontSize: 12.5, cursor: 'pointer', fontFamily: 'var(--font-sans)',
              }}
            >
              {label}
            </button>
          ))}
        </div>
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

      {/* No projects at all */}
      {projects.length === 0 && (
        <EmptyState
          icon="◈"
          title="No projects yet"
          description={
            clients.length === 0
              ? 'Add your first client before creating a project.'
              : 'Create your first project to start tracking work.'
          }
          action={
            clients.length === 0 ? (
              <Link
                href="/clients"
                style={{
                  display: 'inline-block',
                  background: 'var(--cyan)', color: '#000', textDecoration: 'none',
                  padding: '9px 18px', borderRadius: 'var(--r)',
                  fontSize: 13, fontWeight: 600,
                }}
              >
                Add a client →
              </Link>
            ) : !atLimit ? (
              <button
                onClick={() => setShowAddModal(true)}
                style={{
                  background: 'var(--cyan)', color: '#000', border: 'none',
                  padding: '9px 18px', borderRadius: 'var(--r)',
                  fontSize: 13, fontWeight: 600, cursor: 'pointer',
                  fontFamily: 'var(--font-sans)',
                }}
              >
                + New Project
              </button>
            ) : undefined
          }
        />
      )}

      {/* Kanban */}
      {projects.length > 0 && view === 'kanban' && (
        <div className="kanban-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, alignItems: 'start' }}>
          {COLUMNS.map(col => {
            const colProjects = byStatus[col.status]
            return (
              <div key={col.status}>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12,
                }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: col.color }} />
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    {col.label}
                  </span>
                  <span style={{
                    fontSize: 11, background: 'var(--bg3)', color: 'var(--muted2)',
                    borderRadius: 10, padding: '1px 7px', marginLeft: 'auto',
                  }}>
                    {colProjects.length}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {colProjects.length === 0 && (
                    <div style={{
                      border: '1.5px dashed var(--border)', borderRadius: 'var(--r2)',
                      padding: '20px 12px', textAlign: 'center',
                      fontSize: 12.5, color: 'var(--muted2)',
                    }}>
                      No projects
                    </div>
                  )}
                  {colProjects.map(project => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      onEdit={() => { setError(null); setEditingProject(project) }}
                      onDelete={() => setDeletingProject(project)}
                      onClick={() => router.push(`/projects/${project.id}`)}
                      onStatusChange={(s) => handleStatusChange(project, s)}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* List */}
      {projects.length > 0 && view === 'list' && (
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--r2)', overflow: 'hidden',
        }}>
          {filtered.length === 0 ? (
            <div style={{ padding: 32, textAlign: 'center', fontSize: 14, color: 'var(--muted)' }}>
              No projects match your search
            </div>
          ) : (
            filtered.map((project, i) => (
              <div
                key={project.id}
                onClick={() => router.push(`/projects/${project.id}`)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 16,
                  padding: '14px 18px',
                  borderBottom: i < filtered.length - 1 ? '1px solid var(--border)' : 'none',
                  cursor: 'pointer', transition: 'background 0.1s',
                }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg3)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                <StatusBadge status={project.status} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)' }}>{project.title}</div>
                  {project.client && (
                    <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>{project.client.name}</div>
                  )}
                </div>
                {project.due_date && (
                  <span style={{ fontSize: 12, color: 'var(--muted2)', whiteSpace: 'nowrap' }}>
                    Due {new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(project.due_date))}
                  </span>
                )}
                <div style={{ display: 'flex', gap: 6 }} onClick={e => e.stopPropagation()}>
                  <SmallBtn onClick={() => { setError(null); setEditingProject(project) }}>✎</SmallBtn>
                  <SmallBtn onClick={() => setDeletingProject(project)} danger>✕</SmallBtn>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Add modal */}
      {showAddModal && (
        <Modal title="New Project" onClose={() => { setShowAddModal(false); setError(null) }}>
          <ProjectForm
            clients={clients}
            onSubmit={handleCreate}
            onCancel={() => { setShowAddModal(false); setError(null) }}
            loading={isPending}
            error={error}
          />
        </Modal>
      )}

      {/* Edit modal */}
      {editingProject && (
        <Modal title="Edit Project" onClose={() => { setEditingProject(null); setError(null) }}>
          <ProjectForm
            initialData={editingProject}
            clients={clients}
            onSubmit={handleUpdate}
            onCancel={() => { setEditingProject(null); setError(null) }}
            loading={isPending}
            error={error}
          />
        </Modal>
      )}

      {/* Delete confirm */}
      {deletingProject && (
        <Modal title="Delete Project" onClose={() => setDeletingProject(null)}>
          <p style={{ fontSize: 14, color: 'var(--muted)', marginBottom: 20, lineHeight: 1.6 }}>
            Are you sure you want to delete <strong style={{ color: 'var(--text)' }}>{deletingProject.title}</strong>?
            This will also delete all files and invoices linked to this project. This cannot be undone.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button
              onClick={() => setDeletingProject(null)}
              style={{
                background: 'var(--bg3)', border: '1px solid var(--border2)',
                color: 'var(--muted)', padding: '8px 16px', borderRadius: 'var(--r)',
                fontSize: 13, cursor: 'pointer', fontFamily: 'var(--font-sans)',
              }}
            >Cancel</button>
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
    </div>
  )
}

function SmallBtn({ onClick, danger, children }: { onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      style={{
        background: 'var(--bg3)', border: '1px solid var(--border2)',
        color: danger ? 'var(--red)' : 'var(--muted)',
        width: 26, height: 26, borderRadius: 6,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'pointer', fontSize: 12, padding: 0,
        fontFamily: 'var(--font-sans)',
      }}
    >
      {children}
    </button>
  )
}