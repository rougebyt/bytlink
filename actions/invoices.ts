'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getStripe } from '@/lib/stripe'
import { getCurrencyFractionDigits, isSupportedCurrency, isValidCurrencyAmount } from '@/lib/currency'
import type { Invoice, ActionResult } from '@/types'

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function logActivity(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  entityId: string,
  action: 'created' | 'updated' | 'paid' | 'deleted',
  meta?: Record<string, unknown>
) {
  await supabase.from('activity_log').insert({
    user_id: userId,
    entity_type: 'invoice',
    entity_id: entityId,
    action,
    meta: meta ?? null,
  })
}

function currencyAmountError(currency: string): string {
  const digits = getCurrencyFractionDigits(currency)
  return digits === 0
    ? `${currency} amounts must be whole numbers`
    : `${currency} supports at most ${digits} decimal places`
}

// ─── Read ─────────────────────────────────────────────────────────────────────

export async function getInvoicesWithError(): Promise<{ data: Invoice[]; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: [], error: 'Not authenticated' }

  const { data, error } = await supabase
    .from('invoices')
    .select(`
      *,
      project:projects(id, title, client_id,
        client:clients(id, name, company)
      )
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[getInvoices]', error.message)
    return { data: [], error: error.message }
  }
  return { data: data ?? [] }
}

export async function getInvoices(): Promise<Invoice[]> {
  const { data } = await getInvoicesWithError()
  return data
}

export async function getInvoiceById(id: string): Promise<Invoice | null> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data, error } = await supabase
    .from('invoices')
    .select(`
      *,
      project:projects(id, title, client_id,
        client:clients(id, name, email, company)
      )
    `)
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (error) return null
  return data
}

export async function getInvoicesByProject(projectId: string): Promise<Invoice[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const { data, error } = await supabase
    .from('invoices')
    .select('*')
    .eq('project_id', projectId)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) return []
  return data ?? []
}

// ─── Create ───────────────────────────────────────────────────────────────────

export async function createInvoice(
  data: Pick<Invoice, 'project_id' | 'amount' | 'currency' | 'due_date'> & { notes?: string }
): Promise<ActionResult<Invoice>> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  if (!data.project_id) return { error: 'Project is required' }

  const currency = (data.currency ?? 'USD').toUpperCase()
  if (!isSupportedCurrency(currency)) {
    return { error: `Unsupported currency: ${currency}` }
  }
  const numericAmount = Number(data.amount)
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return { error: 'Amount must be greater than 0' }
  }
  if (!isValidCurrencyAmount(numericAmount, currency)) {
    return { error: currencyAmountError(currency) }
  }

  // Verify the project belongs to this user
  const { data: project } = await supabase
    .from('projects')
    .select('id, title')
    .eq('id', data.project_id)
    .eq('user_id', user.id)
    .single()

  if (!project) return { error: 'Project not found or access denied' }

  const { data: invoice, error } = await supabase
    .from('invoices')
    .insert({
      user_id: user.id,
      project_id: data.project_id,
      amount: numericAmount,
      currency,
      due_date: data.due_date || null,
      status: 'pending',
    })
    .select(`
      *,
      project:projects(id, title, client_id,
        client:clients(id, name, company)
      )
    `)
    .single()

  if (error) return { error: error.message }

  await logActivity(supabase, user.id, invoice.id, 'created', {
    amount: invoice.amount,
    currency: invoice.currency,
    project: project.title,
  })

  revalidatePath('/invoices')
  revalidatePath(`/projects/${data.project_id}`)
  return { data: invoice }
}

// ─── Update ───────────────────────────────────────────────────────────────────

export async function updateInvoice(
  id: string,
  data: Partial<Pick<Invoice, 'amount' | 'currency' | 'due_date'>>
): Promise<ActionResult<Invoice>> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  if ('status' in (data as Record<string, unknown>)) {
    return { error: 'Invoice status cannot be changed manually' }
  }

  if (data.amount !== undefined && (!Number.isFinite(Number(data.amount)) || Number(data.amount) <= 0)) {
    return { error: 'Amount must be greater than 0' }
  }

  const { data: existing } = await supabase
    .from('invoices')
    .select('id, status, amount, currency, stripe_session_id, checkout_locked_until')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!existing) return { error: 'Invoice not found or access denied' }
  if (existing.status === 'paid') {
    return { error: 'Paid invoices cannot be modified' }
  }

  const nextAmount = data.amount !== undefined ? Number(data.amount) : Number(existing.amount)
  const nextCurrency = (data.currency ?? existing.currency ?? 'USD').toUpperCase()
  if (!isSupportedCurrency(nextCurrency)) {
    return { error: `Unsupported currency: ${nextCurrency}` }
  }
  if (!isValidCurrencyAmount(nextAmount, nextCurrency)) {
    return { error: currencyAmountError(nextCurrency) }
  }

  const amountOrCurrencyChanged =
    (data.amount !== undefined && nextAmount !== Number(existing.amount)) ||
    (data.currency !== undefined && nextCurrency !== (existing.currency ?? 'USD').toUpperCase())

  if (
    amountOrCurrencyChanged &&
    existing.checkout_locked_until &&
    new Date(existing.checkout_locked_until) > new Date()
  ) {
    return { error: 'Cannot change amount or currency while a checkout session is being created' }
  }

  // Reconcile any active Stripe Checkout Session before changing invoice amount or currency
  let shouldClearStripeSession = false
  if (existing.stripe_session_id && amountOrCurrencyChanged) {
    try {
      const stripe = getStripe()
      const session = await stripe.checkout.sessions.retrieve(existing.stripe_session_id)
      if (session.payment_status === 'paid') {
        return { error: 'Payment has already been completed for this invoice' }
      }
      if (session.status === 'open') {
        await stripe.checkout.sessions.expire(existing.stripe_session_id)
      }
      shouldClearStripeSession = true
    } catch (err) {
      console.error('[updateInvoice] failed to reconcile active Stripe session:', err)
      return { error: 'Cannot change amount or currency while a Stripe checkout session is active' }
    }
  }

  const payload: Record<string, unknown> = {}
  if (data.amount !== undefined) payload.amount = nextAmount
  if (data.currency !== undefined) payload.currency = nextCurrency
  if (data.due_date !== undefined) payload.due_date = data.due_date || null
  if (shouldClearStripeSession) payload.stripe_session_id = null

  if (Object.keys(payload).length === 0) {
    return { error: 'No editable fields provided' }
  }

  // Use service role only when clearing an expired stripe_session_id in the same
  // atomic update (trigger blocks authenticated clients from altering stripe_session_id).
  const updateClient = shouldClearStripeSession ? createAdminClient() : supabase

  let query = updateClient
    .from('invoices')
    .update(payload)
    .eq('id', id)
    .eq('user_id', user.id)
    .neq('status', 'paid')

  // Atomically enforce no active checkout lease or un-reconciled Stripe session
  // when changing amount or currency.
  if (amountOrCurrencyChanged) {
    query = query.or(`checkout_locked_until.is.null,checkout_locked_until.lt.${new Date().toISOString()}`)
    query = existing.stripe_session_id
      ? query.eq('stripe_session_id', existing.stripe_session_id)
      : query.is('stripe_session_id', null)
  }

  const { data: invoice, error } = await query
    .select(`
      *,
      project:projects(id, title, client_id,
        client:clients(id, name, company)
      )
    `)
    .single()

  if (error) {
    if (amountOrCurrencyChanged && error.code === 'PGRST116') {
      return { error: 'Invoice cannot be modified while a checkout session is active or already paid' }
    }
    return { error: error.message }
  }
  if (!invoice) return { error: 'Invoice not found or already paid' }

  await logActivity(supabase, user.id, id, 'updated')

  revalidatePath('/invoices')
  revalidatePath(`/invoices/${id}`)
  revalidatePath(`/projects/${invoice.project_id}`)
  return { data: invoice }
}

// ─── Delete ───────────────────────────────────────────────────────────────────

export async function deleteInvoice(id: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: existing } = await supabase
    .from('invoices')
    .select('id, project_id, amount, status')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (!existing) return { error: 'Invoice not found or access denied' }
  if (existing.status === 'paid') {
    return { error: 'Paid invoices cannot be deleted' }
  }

  const { data: deleted, error } = await supabase
    .from('invoices')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)
    .neq('status', 'paid')
    .select('id')
    .maybeSingle()

  if (error) return { error: error.message }
  if (!deleted) return { error: 'Paid invoices cannot be deleted' }

  await logActivity(supabase, user.id, id, 'deleted')

  revalidatePath('/invoices')
  if (existing.project_id) revalidatePath(`/projects/${existing.project_id}`)
  return {}
}
