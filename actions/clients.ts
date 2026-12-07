'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { PLAN_LIMITS } from '@/types'
import type { Client, ActionResult } from '@/types'

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function logActivity(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  entityId: string,
  action: 'created' | 'updated' | 'deleted',
  meta?: Record<string, unknown>
) {
  await supabase.from('activity_log').insert({
    user_id: userId,
    entity_type: 'client',
    entity_id: entityId,
    action,
    meta: meta ?? null,
  })
}

// ─── Read ─────────────────────────────────────────────────────────────────────

export async function getClientsWithError(): Promise<{ data: Client[]; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: [], error: 'Not authenticated' }

  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[getClients]', error.message)
    return { data: [], error: error.message }
  }
  return { data: data ?? [] }
}

export async function getClients(): Promise<Client[]> {
  const { data } = await getClientsWithError()
  return data
}

export async function getClientById(id: string): Promise<Client | null> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (error) return null
  return data
}

export async function getClientWithProjects(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const [{ data: client }, { data: projects }] = await Promise.all([
    supabase
      .from('clients')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single(),
    supabase
      .from('projects')
      .select('*')
      .eq('client_id', id)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
  ])

  if (!client) return null
  return { client, projects: projects ?? [] }
}

export async function getClientCount(): Promise<number> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return 0

  const { count } = await supabase
    .from('clients')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', user.id)

  return count ?? 0
}

// ─── Create ───────────────────────────────────────────────────────────────────

export async function createClient_action(
  data: Pick<Client, 'name' | 'email' | 'company'>
): Promise<ActionResult<Client>> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  // Plan gate check
  const { data: profile } = await supabase
    .from('profiles')
    .select('plan')
    .eq('id', user.id)
    .single()

  const plan = profile?.plan ?? 'free'
  const limit = PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS].clients

  if (limit !== Infinity) {
    const { count } = await supabase
      .from('clients')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)

    if ((count ?? 0) >= limit) {
      return {
        error: `Free plan is limited to ${limit} clients. Upgrade to Pro to add unlimited clients.`,
      }
    }
  }

  // Validate
  const name = data.name?.trim()
  if (!name) return { error: 'Client name is required' }

  const { data: client, error } = await supabase
    .from('clients')
    .insert({
      user_id: user.id,
      name,
      email: data.email?.trim() || null,
      company: data.company?.trim() || null,
    })
    .select()
    .single()

  if (error) return { error: error.message }

  await logActivity(supabase, user.id, client.id, 'created', { name: client.name })
  revalidatePath('/clients')
  return { data: client }
}

// ─── Update ───────────────────────────────────────────────────────────────────

export async function updateClient(
  id: string,
  data: Partial<Pick<Client, 'name' | 'email' | 'company'>>
): Promise<ActionResult<Client>> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const payload: Record<string, unknown> = {}
  if (data.name !== undefined) {
    const trimmedName = data.name.trim()
    if (!trimmedName) return { error: 'Client name cannot be empty' }
    payload.name = trimmedName
  }
  if (data.email !== undefined) payload.email = data.email?.trim() || null
  if (data.company !== undefined) payload.company = data.company?.trim() || null

  if (Object.keys(payload).length === 0) {
    return { error: 'No fields provided to update' }
  }

  const { data: client, error } = await supabase
    .from('clients')
    .update(payload)
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .single()

  if (error) return { error: error.message }
  if (!client) return { error: 'Client not found or access denied' }

  await logActivity(supabase, user.id, id, 'updated', { name: client.name })
  revalidatePath('/clients')
  revalidatePath(`/clients/${id}`)
  return { data: client }
}

// ─── Delete ───────────────────────────────────────────────────────────────────

export async function deleteClient(id: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  // Get client name for activity log before delete
  const { data: existing } = await supabase
    .from('clients')
    .select('name')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  const { error } = await supabase
    .from('clients')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) return { error: error.message }

  await logActivity(supabase, user.id, id, 'deleted', { name: existing?.name })
  revalidatePath('/clients')
  return {}
}

// ─── Search ───────────────────────────────────────────────────────────────────

export async function searchClients(query: string): Promise<Client[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const q = query.trim()
  if (!q) return getClients()

  const { data } = await supabase
    .from('clients')
    .select('*')
    .eq('user_id', user.id)
    .or(`name.ilike.%${q}%,email.ilike.%${q}%,company.ilike.%${q}%`)
    .order('created_at', { ascending: false })
    .limit(20)

  return data ?? []
}