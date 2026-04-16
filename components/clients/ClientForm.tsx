'use client'

import { useState, useEffect } from 'react'
import type { Client } from '@/types'

interface FormData {
  name: string
  email: string
  company: string
}

interface Props {
  initialData?: Client | null
  onSubmit: (data: Pick<Client, 'name' | 'email' | 'company'>) => void
  onCancel: () => void
  loading?: boolean
  error?: string | null
}

export function ClientForm({ initialData, onSubmit, onCancel, loading, error }: Props) {
  const [form, setForm] = useState<FormData>({
    name: initialData?.name ?? '',
    email: initialData?.email ?? '',
    company: initialData?.company ?? '',
  })
  const [touched, setTouched] = useState<Partial<Record<keyof FormData, boolean>>>({})
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    if (initialData) {
      setForm({ name: initialData.name, email: initialData.email ?? '', company: initialData.company ?? '' })
    }
  }, [initialData])

  function validate(): string | null {
    if (!form.name.trim()) return 'Client name is required'
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return 'Invalid email address'
    return null
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const err = validate()
    if (err) { setLocalError(err); return }
    setLocalError(null)
    onSubmit({ name: form.name.trim(), email: form.email.trim() || null as any, company: form.company.trim() || null as any })
  }

  const nameError = touched.name && !form.name.trim() ? 'Name is required' : null
  const emailError = touched.email && form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) ? 'Invalid email' : null

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {(localError || error) && (
        <div style={{
          background: 'var(--red-dim)', border: '1px solid var(--red)',
          borderRadius: 'var(--r)', padding: '9px 13px',
          fontSize: 13, color: 'var(--red)',
        }}>
          {localError || error}
        </div>
      )}

      <Field
        label="Name"
        required
        error={nameError}
        hint="Client's full name or display name"
      >
        <input
          type="text"
          placeholder="Jane Smith"
          value={form.name}
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
          onBlur={() => setTouched(t => ({ ...t, name: true }))}
          style={inputStyle(!!nameError)}
          autoFocus
        />
      </Field>

      <Field label="Email" error={emailError}>
        <input
          type="email"
          placeholder="jane@example.com"
          value={form.email}
          onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
          onBlur={() => setTouched(t => ({ ...t, email: true }))}
          style={inputStyle(!!emailError)}
        />
      </Field>

      <Field label="Company">
        <input
          type="text"
          placeholder="Acme Inc."
          value={form.company}
          onChange={e => setForm(f => ({ ...f, company: e.target.value }))}
          style={inputStyle(false)}
        />
      </Field>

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
          {loading ? 'Saving…' : initialData ? 'Save Changes' : 'Add Client'}
        </button>
      </div>
    </form>
  )
}

function Field({ label, required, error, hint, children }: {
  label: string; required?: boolean; error?: string | null; hint?: string; children: React.ReactNode
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <label style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--muted)', letterSpacing: 0.3 }}>
        {label}{required && <span style={{ color: 'var(--red)', marginLeft: 3 }}>*</span>}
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