'use client'

import { useState, useTransition, useMemo } from 'react'
import { createInvoice, deleteInvoice } from '@/actions/invoices'
import { InvoiceCard } from '@/components/invoices/InvoiceCard'
import { InvoiceForm } from '@/components/invoices/InvoiceForm'
import { EmptyState } from '@/components/shared/EmptyState'
import { Modal } from '@/components/shared/Modal'
import { formatCurrency } from '@/lib/utils'
import type { Invoice, InvoiceStatus, Project } from '@/types'
import type { ExchangeRate } from '@/actions/exchange-rates'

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
  exchangeRates: ExchangeRate[]
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Groups invoice amounts into { currency → total } — never mixes currencies */
function perCurrencyMap(
  invoices: Invoice[],
  predicate: (inv: Invoice) => boolean
): Record<string, number> {
  const map: Record<string, number> = {}
  for (const inv of invoices) {
    if (!predicate(inv)) continue
    const cur = (inv.currency ?? 'USD').toUpperCase()
    map[cur] = (map[cur] ?? 0) + Number(inv.amount)
  }
  return map
}

/**
 * Approximates total in USD using: amount / rate_to_usd
 * (rate_to_usd = how many of that currency equal 1 USD)
 * Returns null if any currency is missing from rate table — we never guess.
 */
function approxToUsd(
  currencyMap: Record<string, number>,
  rates: ExchangeRate[]
): number | null {
  const rateMap: Record<string, number> = {}
  for (const r of rates) rateMap[r.currency.toUpperCase()] = r.rate_to_usd

  let total = 0
  for (const [cur, amount] of Object.entries(currencyMap)) {
    if (cur === 'USD') {
      total += amount
    } else if (rateMap[cur]) {
      total += amount / rateMap[cur]
    } else {
      return null // rate missing — don't show a potentially wrong number
    }
  }
  return total
}

/** How stale are the rates? Returns a human string e.g. "updated 2h ago" */
function ratesAgeLabel(rates: ExchangeRate[]): string {
  if (!rates.length) return ''
  const latest = rates.reduce((a, b) =>
    new Date(a.updated_at) > new Date(b.updated_at) ? a : b
  )
  const diff = Date.now() - new Date(latest.updated_at).getTime()
  const mins  = Math.floor(diff / 60_000)
  const hours = Math.floor(diff / 3_600_000)
  if (mins < 2)   return 'rates updated just now'
  if (mins < 60)  return `rates updated ${mins}m ago`
  if (hours < 24) return `rates updated ${hours}h ago`
  return `rates updated ${Math.floor(hours / 24)}d ago`
}

// ── Component ─────────────────────────────────────────────────────────────────

export function InvoicesPageClient({ initialInvoices, projects, exchangeRates }: Props) {
  const [invoices, setInvoices]     = useState<Invoice[]>(initialInvoices)
  const [filter, setFilter]         = useState<Filter>('all')
  const [showAdd, setShowAdd]       = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError]           = useState<string | null>(null)

  const filtered = useMemo(() => {
    if (filter === 'all') return invoices
    if (filter === 'overdue') {
      return invoices.filter(
        inv => inv.status === 'pending' && inv.due_date && new Date(inv.due_date) < new Date()
      )
    }
    return invoices.filter(inv => inv.status === filter)
  }, [invoices, filter])

  const outstandingMap = useMemo(
    () => perCurrencyMap(invoices, i => i.status !== 'paid'),
    [invoices]
  )
  const collectedMap = useMemo(
    () => perCurrencyMap(invoices, i => i.status === 'paid'),
    [invoices]
  )

  const currencies = useMemo(
    () => [...new Set(invoices.map(i => (i.currency ?? 'USD').toUpperCase()))],
    [invoices]
  )
  const isMultiCurrency = currencies.length > 1

  // Only compute approximations when user actually has multiple currencies
  const outstandingApprox = useMemo(
    () => isMultiCurrency ? approxToUsd(outstandingMap, exchangeRates) : null,
    [outstandingMap, exchangeRates, isMultiCurrency]
  )
  const collectedApprox = useMemo(
    () => isMultiCurrency ? approxToUsd(collectedMap, exchangeRates) : null,
    [collectedMap, exchangeRates, isMultiCurrency]
  )

  const ageLabel = useMemo(() => ratesAgeLabel(exchangeRates), [exchangeRates])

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
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', marginBottom: 20,
      }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 600, color: 'var(--text)', margin: 0 }}>
            Invoices
          </h2>
          <p style={{ fontSize: 13, color: 'var(--muted)', margin: '4px 0 0' }}>
            {invoices.length} invoice{invoices.length !== 1 ? 's' : ''}
            {isMultiCurrency && (
              <span style={{ marginLeft: 8, color: 'var(--muted2)' }}>
                · {currencies.join(', ')}
              </span>
            )}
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

      {/* ── Outstanding + Collected stat cards ─────────────────────────────── */}
      {invoices.length > 0 && (
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)',
          gap: 12, marginBottom: 16,
        }}>
          <CurrencyStatCard
            label="Outstanding"
            currencyMap={outstandingMap}
            approxUsd={outstandingApprox}
            color="var(--amber)"
          />
          <CurrencyStatCard
            label="Collected"
            currencyMap={collectedMap}
            approxUsd={collectedApprox}
            color="var(--green)"
          />
        </div>
      )}

      {/* ── Multi-currency notice ───────────────────────────────────────────── */}
      {isMultiCurrency && invoices.length > 0 && (
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--r)', padding: '9px 14px',
          fontSize: 12.5, color: 'var(--muted)', marginBottom: 16,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: 8, flexWrap: 'wrap',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ color: 'var(--amber)' }}>◈</span>
            <span>
              Invoices in {currencies.length} currencies ({currencies.join(', ')}).
              {outstandingApprox !== null
                ? ' USD approximations are for reference only — actual conversion rates may vary.'
                : ' No exchange rate available for all currencies — totals shown per currency.'}
            </span>
          </div>
          {ageLabel && (
            <span style={{ color: 'var(--muted2)', fontSize: 11.5, flexShrink: 0 }}>
              {ageLabel}
            </span>
          )}
        </div>
      )}

      {/* ── Filter tabs ────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 20 }}>
        {FILTERS.map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            style={{
              background: filter === f.key ? 'var(--cyan-dim, rgba(0,212,170,0.1))' : 'var(--bg2)',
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

      {/* ── Error ──────────────────────────────────────────────────────────── */}
      {error && (
        <div style={{
          background: 'var(--red-dim)', border: '1px solid var(--red)',
          borderRadius: 'var(--r)', padding: '10px 14px',
          fontSize: 13, color: 'var(--red)', marginBottom: 16,
          display: 'flex', justifyContent: 'space-between',
        }}>
          {error}
          <button
            onClick={() => setError(null)}
            style={{ background: 'none', border: 'none', color: 'var(--red)', cursor: 'pointer' }}
          >
            ×
          </button>
        </div>
      )}

      {/* ── Invoice list ───────────────────────────────────────────────────── */}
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
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
          gap: 14,
        }}>
          {filtered.map(invoice => (
            <InvoiceCard
              key={invoice.id}
              invoice={invoice}
              onDelete={deletingId === invoice.id ? undefined : () => {
                if (confirm(
                  `Delete this invoice for ${formatCurrency(invoice.amount, invoice.currency)}? This cannot be undone.`
                )) {
                  handleDelete(invoice.id)
                }
              }}
            />
          ))}
        </div>
      )}

      {/* ── Add invoice modal ───────────────────────────────────────────────── */}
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

// ── CurrencyStatCard ──────────────────────────────────────────────────────────
// Shows each currency on its own line (never mixed), then an ≈ USD total below
// when the user has multiple currencies and all rates are available.

function CurrencyStatCard({
  label,
  currencyMap,
  approxUsd,
  color,
}: {
  label: string
  currencyMap: Record<string, number>
  approxUsd: number | null
  color?: string
}) {
  const entries    = Object.entries(currencyMap)
  const isEmpty    = entries.length === 0
  const isMulti    = entries.length > 1

  return (
    <div style={{
      background: 'var(--bg2)', border: '1px solid var(--border)',
      borderRadius: 'var(--r2)', padding: '16px 20px',
    }}>
      {/* Label */}
      <div style={{
        fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5,
        color: 'var(--muted)', marginBottom: 10, fontWeight: 500,
      }}>
        {label}
      </div>

      {/* Per-currency amounts */}
      {isEmpty ? (
        <div style={{ fontSize: 20, fontWeight: 600, color: color ?? 'var(--text)' }}>
          {formatCurrency(0)}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {entries.map(([cur, amt]) => (
            <div
              key={cur}
              style={{
                display: 'flex', alignItems: 'baseline', gap: 6,
              }}
            >
              <span style={{
                fontSize: isMulti ? 16 : 22,
                fontWeight: 700,
                color: color ?? 'var(--text)',
                lineHeight: 1.3,
              }}>
                {formatCurrency(amt, cur)}
              </span>
              {isMulti && (
                <span style={{ fontSize: 11, color: 'var(--muted2)', fontWeight: 500 }}>
                  {cur}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ≈ USD approximation — only for multi-currency when rates available */}
      {isMulti && approxUsd !== null && (
        <div style={{
          marginTop: 10,
          paddingTop: 10,
          borderTop: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
        }}>
          <span style={{
            fontSize: 15,
            color: 'var(--muted2)',
            fontWeight: 400,
            lineHeight: 1,
          }}>
            ≈
          </span>
          <span style={{
            fontSize: 14,
            fontWeight: 600,
            color: 'var(--text)',
          }}>
            {formatCurrency(approxUsd, 'USD')}
          </span>
          <span style={{ fontSize: 11.5, color: 'var(--muted2)' }}>
            approx. USD
          </span>
        </div>
      )}
    </div>
  )
}