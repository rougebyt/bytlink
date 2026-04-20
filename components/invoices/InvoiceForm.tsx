'use client'

import { useState, useEffect } from 'react'
import type { Invoice, Project } from '@/types'

// ETB is handled by Chapa. Everything else is handled by Stripe.
// This list is the intersection of Stripe-supported currencies we want to expose,
// plus ETB. Do NOT add currencies Stripe doesn't support — they will error at checkout.
// Full Stripe currency list: https://stripe.com/docs/currencies
const CURRENCIES: { code: string; label: string }[] = [
  { code: 'USD', label: 'USD — US Dollar'          },
  { code: 'EUR', label: 'EUR — Euro'                },
  { code: 'GBP', label: 'GBP — British Pound'      },
  { code: 'CAD', label: 'CAD — Canadian Dollar'    },
  { code: 'AUD', label: 'AUD — Australian Dollar'  },
  { code: 'CHF', label: 'CHF — Swiss Franc'        },
  { code: 'JPY', label: 'JPY — Japanese Yen'       },
  { code: 'SEK', label: 'SEK — Swedish Krona'      },
  { code: 'NOK', label: 'NOK — Norwegian Krone'    },
  { code: 'DKK', label: 'DKK — Danish Krone'       },
  { code: 'SGD', label: 'SGD — Singapore Dollar'   },
  { code: 'AED', label: 'AED — UAE Dirham'         },
  { code: 'SAR', label: 'SAR — Saudi Riyal'        },
  { code: 'KES', label: 'KES — Kenyan Shilling'    },
  { code: 'GHS', label: 'GHS — Ghanaian Cedi'      },
  { code: 'ZAR', label: 'ZAR — South African Rand' },
  { code: 'NGN', label: 'NGN — Nigerian Naira'     },
  { code: 'ETB', label: 'ETB — Ethiopian Birr'     }, // → Chapa
]

interface FormData {
  project_id: string
  amount: string
  currency: string
  due_date: string
}

interface Props {
  projects: Project[]
  initialData?: Invoice | null
  onSubmit: (data: Pick<Invoice, 'project_id' | 'amount' | 'currency' | 'due_date'>) => void
  onCancel: () => void
  loading?: boolean
  error?: string | null
}

export function InvoiceForm({ projects, initialData, onSubmit, onCancel, loading, error }: Props) {
  const [form, setForm] = useState<FormData>({
    project_id: initialData?.project_id ?? '',
    amount:     initialData?.amount     ? String(initialData.amount) : '',
    currency:   initialData?.currency   ?? 'USD',
    due_date:   initialData?.due_date   ? initialData.due_date.slice(0, 10) : '',
  })
  const [touched, setTouched] = useState<Partial<Record<keyof FormData, boolean>>>({})
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    if (initialData) {
      setForm({
        project_id: initialData.project_id ?? '',
        amount:     initialData.amount ? String(initialData.amount) : '',
        currency:   initialData.currency ?? 'USD',
        due_date:   initialData.due_date ? initialData.due_date.slice(0, 10) : '',
      })
    }
  }, [initialData])

  function validate(): string | null {
    if (!form.project_id) return 'Please select a project'
    if (!form.amount || isNaN(Number(form.amount)) || Number(form.amount) <= 0)
      return 'Enter a valid amount greater than 0'
    return null
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const err = validate()
    if (err) { setLocalError(err); return }
    setLocalError(null)
    onSubmit({
      project_id: form.project_id,
      amount:     Number(form.amount) as any,
      currency:   form.currency,
      due_date:   form.due_date || null as any,
    })
  }

  const projectError = touched.project_id && !form.project_id ? 'Project is required' : null
  const amountError  = touched.amount && (!form.amount || Number(form.amount) <= 0)
    ? 'Enter a valid amount' : null
  const today = new Date().toISOString().slice(0, 10)
  const isETB = form.currency === 'ETB'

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

      {/* Project */}
      <Field label="Project" required error={projectError}>
        <select
          value={form.project_id}
          onChange={e => setForm(f => ({ ...f, project_id: e.target.value }))}
          onBlur={() => setTouched(t => ({ ...t, project_id: true }))}
          style={{
            ...inputStyle(!!projectError),
            color: form.project_id ? 'var(--text)' : 'var(--muted)',
            cursor: 'pointer', appearance: 'none',
            backgroundImage: chevronSvg,
            backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center',
            paddingRight: 32,
          }}
        >
          <option value="" disabled>Select a project…</option>
          {projects.length === 0 && (
            <option value="" disabled>No projects — create one first</option>
          )}
          {projects.map(p => (
            <option key={p.id} value={p.id} style={{ background: 'var(--bg3)' }}>
              {p.title}{(p as any).client?.name ? ` · ${(p as any).client.name}` : ''}
            </option>
          ))}
        </select>
      </Field>

      {/* Amount + Currency */}
      <div style={{ display: 'flex', gap: 10 }}>
        <Field label="Amount" required error={amountError} style={{ flex: 1 }}>
          <input
            type="number"
            min="0.01"
            step="0.01"
            placeholder="0.00"
            value={form.amount}
            onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
            onBlur={() => setTouched(t => ({ ...t, amount: true }))}
            style={inputStyle(!!amountError)}
          />
        </Field>

        <Field label="Currency" style={{ width: 120 }}>
          <select
            value={form.currency}
            onChange={e => setForm(f => ({ ...f, currency: e.target.value }))}
            style={{
              ...inputStyle(false),
              cursor: 'pointer', appearance: 'none',
              backgroundImage: chevronSvg,
              backgroundRepeat: 'no-repeat', backgroundPosition: 'right 10px center',
              paddingRight: 28,
            }}
          >
            {CURRENCIES.map(c => (
              <option key={c.code} value={c.code} style={{ background: 'var(--bg3)' }}>
                {c.code}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {/* Currency full name hint */}
      <p style={{ fontSize: 11.5, color: 'var(--muted2)', margin: '-8px 0 0' }}>
        {CURRENCIES.find(c => c.code === form.currency)?.label}
      </p>

      {/* Gateway notice */}
      {isETB ? (
        <div style={{
          background: 'var(--blue-dim)', border: '1px solid rgba(78,141,240,0.25)',
          borderRadius: 'var(--r)', padding: '8px 12px',
          fontSize: 12, color: 'var(--blue)',
        }}>
          ETB invoices are processed via <strong>Chapa</strong> — accepts Ethiopian payment methods
          and international Visa/Mastercard.
        </div>
      ) : (
        <div style={{
          background: 'var(--bg3)', border: '1px solid var(--border)',
          borderRadius: 'var(--r)', padding: '8px 12px',
          fontSize: 12, color: 'var(--muted2)',
        }}>
          Non-ETB invoices are processed via <strong style={{ color: 'var(--muted)' }}>Stripe</strong>.
        </div>
      )}

      {/* Due date */}
      <Field label="Due date" hint="Optional — flagged when overdue">
        <input
          type="date"
          value={form.due_date}
          min={today}
          onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))}
          style={{ ...inputStyle(false), colorScheme: 'dark', width: 'auto' }}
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
            background: 'var(--cyan)', border: 'none', color: '#000',
            padding: '9px 20px', borderRadius: 'var(--r)',
            fontSize: 13.5, fontWeight: 600,
            cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.7 : 1, fontFamily: 'var(--font-sans)',
          }}
        >
          {loading ? 'Saving…' : initialData ? 'Save Changes' : 'Create Invoice'}
        </button>
      </div>
    </form>
  )
}

function Field({
  label, required, error, hint, children, style,
}: {
  label: string; required?: boolean; error?: string | null
  hint?: string; children: React.ReactNode; style?: React.CSSProperties
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, ...style }}>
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
    fontSize: 13.5, color: 'var(--text)',
    outline: 'none', width: '100%',
    fontFamily: 'var(--font-sans)',
    transition: 'border-color 0.15s',
  }
}

const chevronSvg = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%237a8394' d='M6 8L1 3h10z'/%3E%3C/svg%3E")`