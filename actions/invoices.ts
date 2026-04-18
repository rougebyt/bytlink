'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { Invoice, InvoiceStatus, ActionResult } from '@/types'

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

// ─── Read ─────────────────────────────────────────────────────────────────────

export async function getInvoices(): Promise<Invoice[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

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
    return []
  }
  return data ?? []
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
  if (!data.amount || Number(data.amount) <= 0) return { error: 'Amount must be greater than 0' }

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
      amount: Number(data.amount),
      currency: data.currency ?? 'USD',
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
  data: Partial<Pick<Invoice, 'amount' | 'currency' | 'due_date' | 'status'>>
): Promise<ActionResult<Invoice>> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  if (data.amount !== undefined && Number(data.amount) <= 0) {
    return { error: 'Amount must be greater than 0' }
  }

  const payload: Record<string, unknown> = {}
  if (data.amount !== undefined) payload.amount = Number(data.amount)
  if (data.currency !== undefined) payload.currency = data.currency
  if (data.due_date !== undefined) payload.due_date = data.due_date || null
  if (data.status !== undefined) {
    payload.status = data.status
    if (data.status === 'paid') payload.paid_at = new Date().toISOString()
  }

  const { data: invoice, error } = await supabase
    .from('invoices')
    .update(payload)
    .eq('id', id)
    .eq('user_id', user.id)
    .select(`
      *,
      project:projects(id, title, client_id,
        client:clients(id, name, company)
      )
    `)
    .single()

  if (error) return { error: error.message }
  if (!invoice) return { error: 'Invoice not found or access denied' }

  await logActivity(supabase, user.id, id, 'updated', {
    ...(data.status && { status: data.status }),
  })

  revalidatePath('/invoices')
  revalidatePath(`/invoices/${id}`)
  revalidatePath(`/projects/${invoice.project_id}`)
  return { data: invoice }
}

export async function updateInvoiceStatus(
  id: string,
  status: InvoiceStatus
): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const payload: Record<string, unknown> = { status }
  if (status === 'paid') payload.paid_at = new Date().toISOString()

  const { error } = await supabase
    .from('invoices')
    .update(payload)
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) return { error: error.message }

  await logActivity(supabase, user.id, id, status === 'paid' ? 'paid' : 'updated', { status })

  revalidatePath('/invoices')
  revalidatePath(`/invoices/${id}`)
  return {}
}

// ─── Delete ───────────────────────────────────────────────────────────────────

export async function deleteInvoice(id: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: existing } = await supabase
    .from('invoices')
    .select('project_id, amount')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  const { error } = await supabase
    .from('invoices')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) return { error: error.message }

  await logActivity(supabase, user.id, id, 'deleted')

  revalidatePath('/invoices')
  if (existing?.project_id) revalidatePath(`/projects/${existing.project_id}`)
  return {}
}