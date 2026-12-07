'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import type { Client, Project } from '@/types'

interface FormData {
  title: string
  description: string
  client_id: string
  due_date: string
}

interface Props {
  initialData?: Project | null
  clients: Client[]
  onSubmit: (data: Pick<Project, 'title' | 'description' | 'client_id' | 'due_date'>) => void
  onCancel: () => void
  loading?: boolean
  error?: string | null
}

export function ProjectForm({ initialData, clients, onSubmit, onCancel, loading, error }: Props) {
  const [form, setForm] = useState<FormData>({
    title:       initialData?.title        ?? '',
    description: initialData?.description  ?? '',
    client_id:   initialData?.client_id    ?? '',
    due_date:    initialData?.due_date      ? initialData.due_date.slice(0, 10) : '',
  })
  const [touched, setTouched] = useState<Partial<Record<keyof FormData, boolean>>>({})
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    if (initialData) {
      setForm({
        title:       initialData.title ?? '',
        description: initialData.description ?? '',
        client_id:   initialData.client_id ?? '',
        due_date:    initialData.due_date ? initialData.due_date.slice(0, 10) : '',
      })
    }
  }, [initialData])

  function validate(): string | null {
    if (!form.title.trim()) return 'Project title is required'
    if (!form.client_id)    return 'Please select a client'
    return null
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const err = validate()
    if (err) { setLocalError(err); return }
    setLocalError(null)
    onSubmit({
      title:       form.title.trim(),
      description: form.description.trim() || null as any,
      client_id:   form.client_id,
      due_date:    form.due_date || null as any,
    })
  }

  const titleError = touched.title && !form.title.trim() ? 'Title is required' : null
  const clientError = touched.client_id && !form.client_id ? 'Client is required' : null

  const today = new Date().toISOString().slice(0, 10)

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {(localError || error) && (
        <div
          style={{
            background: 'var(--red-dim)', border: '1px solid var(--red)',
            borderRadius: 'var(--r)', padding: '9px 13px',
            fontSize: 13, color: 'var(--red)',
          }}
        >
          {localError || error}
        </div>
      )}

      {/* Title */}
      <Field label="Project title" required error={titleError}>
        <input
          type="text"
          placeholder="e.g. Brand refresh for Acme Co."
          value={form.title}
          onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
          onBlur={() => setTouched(t => ({ ...t, title: true }))}
          style={inputStyle(!!titleError)}
          autoFocus
        />
      </Field>

      {/* Client selector */}
      <Field label="Client" required error={clientError}>
        {clients.length === 0 ? (
          <div style={{
            background: 'var(--bg3)',
            border: '1px solid var(--border2)',
            borderRadius: 'var(--r)',
            padding: '10px 13px',
            fontSize: 13,
            color: 'var(--muted)',
          }}>
            No clients available yet.{' '}
            <Link href="/clients" style={{ color: 'var(--cyan)', textDecoration: 'none', fontWeight: 500 }}>
              Add a client first →
            </Link>
          </div>
        ) : (
          <select
            value={form.client_id}
            onChange={e => setForm(f => ({ ...f, client_id: e.target.value }))}
            onBlur={() => setTouched(t => ({ ...t, client_id: true }))}
            style={{
              ...inputStyle(!!clientError),
              color: form.client_id ? 'var(--text)' : 'var(--muted)',
              cursor: 'pointer',
              appearance: 'none',
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%237a8394' d='M6 8L1 3h10z'/%3E%3C/svg%3E")`,
              backgroundRepeat: 'no-repeat',
              backgroundPosition: 'right 12px center',
              paddingRight: 32,
            }}
          >
            <option value="" disabled>Select a client…</option>
            {clients.map(c => (
              <option key={c.id} value={c.id} style={{ background: 'var(--bg3)' }}>
                {c.name}{c.company ? ` · ${c.company}` : ''}
              </option>
            ))}
          </select>
        )}
      </Field>

      {/* Description */}
      <Field label="Description" hint="Optional — shown on the project card and client portal">
        <textarea
          placeholder="Brief overview of what this project involves…"
          value={form.description}
          onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
          rows={3}
          style={{
            ...inputStyle(false),
            resize: 'vertical',
            minHeight: 72,
            lineHeight: 1.5,
          }}
        />
      </Field>

      {/* Due date */}
      <Field label="Due date" hint="Optional — shown on kanban card and flagged when overdue">
        <input
          type="date"
          value={form.due_date}
          min={today}
          onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))}
          style={{
            ...inputStyle(false),
            colorScheme: 'dark',
            width: 'auto',
          }}
        />
      </Field>

      {/* Actions */}
      <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', paddingTop: 4 }}>
        <button
          type="button"
          onClick={onCancel}
          style={{
            background: 'var(--bg3)', border: '1px solid var(--border2)',
            color: 'var(--muted)', padding: '9px 18px', borderRadius: 'var(--r)',
            fontSize: 13.5, cursor: 'pointer', fontFamily: 'var(--font-sans)',
          }}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          style={{
            background: 'var(--cyan)', border: 'none',
            color: '#000', padding: '9px 20px', borderRadius: 'var(--r)',
            fontSize: 13.5, fontWeight: 600,
            cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.7 : 1,
            fontFamily: 'var(--font-sans)',
          }}
        >
          {loading ? 'Saving…' : initialData ? 'Save Changes' : 'Create Project'}
        </button>
      </div>
    </form>
  )
}

function Field({
  label,
  required,
  error,
  hint,
  children,
}: {
  label: string
  required?: boolean
  error?: string | null
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <label style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--muted)', letterSpacing: 0.3 }}>
        {label}
        {required && <span style={{ color: 'var(--red)', marginLeft: 3 }}>*</span>}
      </label>
      {children}
      {error && <p style={{ fontSize: 12, color: 'var(--red)', margin: 0 }}>{error}</p>}
      {hint && !error && <p style={{ fontSize: 12, color: 'var(--muted2)', margin: 0 }}>{hint}</p>}
    </div>
  )
}

function inputStyle(hasError: boolean): React.CSSProperties {
  return {
    background: 'var(--bg3)',
    border: `1px solid ${hasError ? 'var(--red)' : 'var(--border2)'}`,
    borderRadius: 'var(--r)',
    padding: '9px 13px',
    fontSize: 13.5,
    color: 'var(--text)',
    outline: 'none',
    width: '100%',
    fontFamily: 'var(--font-sans)',
    transition: 'border-color 0.15s',
  }
}