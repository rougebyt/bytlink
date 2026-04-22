'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { generateToken } from '@/lib/utils'
import type { PortalToken, ActionResult } from '@/types'

// Service role for public portal reads (no user session on client side)
const supabaseAdmin = createAdminClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// ─── Token management (authenticated — freelancer only) ───────────────────────

export async function getPortalTokensForClient(clientId: string): Promise<PortalToken[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const { data } = await supabase
    .from('portal_tokens')
    .select('*')
    .eq('client_id', clientId)
    .order('created_at', { ascending: false })

  return data ?? []
}

export async function createPortalToken(
  clientId: string,
  expiresInDays?: number   // undefined = never expires
): Promise<ActionResult<PortalToken>> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  // Verify client belongs to this freelancer
  const { data: client } = await supabase
    .from('clients')
    .select('id')
    .eq('id', clientId)
    .eq('user_id', user.id)
    .single()

  if (!client) return { error: 'Client not found or access denied' }

  const token     = generateToken()  // 32-char hex
  const expiresAt = expiresInDays
    ? new Date(Date.now() + expiresInDays * 86_400_000).toISOString()
    : null

  const { data, error } = await supabase
    .from('portal_tokens')
    .insert({ client_id: clientId, token, expires_at: expiresAt })
    .select()
    .single()

  if (error) return { error: error.message }

  revalidatePath(`/clients/${clientId}`)
  return { data }
}

export async function revokePortalToken(tokenId: string, clientId: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { error } = await supabase
    .from('portal_tokens')
    .delete()
    .eq('id', tokenId)
    .eq('client_id', clientId)

  if (error) return { error: error.message }

  revalidatePath(`/clients/${clientId}`)
  return {}
}

// ─── Portal data (public — uses service role, validates token) ────────────────

export interface PortalData {
  client: {
    id: string
    name: string
    email: string | null
    company: string | null
  }
  freelancer: {
    full_name: string | null
  }
  projects: Array<{
    id: string
    title: string
    description: string | null
    status: string
    due_date: string | null
    created_at: string
    files: Array<{
      id: string
      file_name: string
      file_path: string
      file_size: number | null
      created_at: string
    }>
    invoices: Array<{
      id: string
      amount: number
      currency: string
      status: string
      due_date: string | null
      paid_at: string | null
      created_at: string
    }>
  }>
}

export async function getPortalData(
  token: string
): Promise<{ data: PortalData } | { error: string; expired?: boolean }> {

  // 1. Look up the token
  const { data: tokenRow, error: tokenErr } = await supabaseAdmin
    .from('portal_tokens')
    .select('id, client_id, expires_at')
    .eq('token', token)
    .single()

  if (tokenErr || !tokenRow) {
    return { error: 'This portal link is invalid.' }
  }

  // 2. Check expiry
  if (tokenRow.expires_at && new Date(tokenRow.expires_at) < new Date()) {
    return { error: 'This portal link has expired.', expired: true }
  }

  // 3. Fetch client + freelancer profile
  const { data: client } = await supabaseAdmin
    .from('clients')
    .select('id, name, email, company, user_id')
    .eq('id', tokenRow.client_id)
    .single()

  if (!client) return { error: 'Client not found.' }

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('full_name')
    .eq('id', client.user_id)
    .single()

  // 4. Fetch projects with files + invoices
  const { data: projects } = await supabaseAdmin
    .from('projects')
    .select(`
      id, title, description, status, due_date, created_at,
      project_files(id, file_name, file_path, file_size, created_at),
      invoices(id, amount, currency, status, due_date, paid_at, created_at)
    `)
    .eq('client_id', tokenRow.client_id)
    .eq('user_id', client.user_id)
    .order('created_at', { ascending: false })

  return {
    data: {
      client: {
        id:      client.id,
        name:    client.name,
        email:   client.email,
        company: client.company,
      },
      freelancer: {
        full_name: profile?.full_name ?? null,
      },
      projects: (projects ?? []).map(p => ({
        id:          p.id,
        title:       p.title,
        description: p.description,
        status:      p.status,
        due_date:    p.due_date,
        created_at:  p.created_at,
        files:    (p as any).project_files   ?? [],
        invoices: (p as any).invoices        ?? [],
      })),
    },
  }
}

// ─── Signed URL for portal file downloads (no auth) ───────────────────────────

export async function getPortalSignedUrl(
  token: string,
  filePath: string
): Promise<string | null> {
  // Validate token first before generating any URL
  const { data: tokenRow } = await supabaseAdmin
    .from('portal_tokens')
    .select('client_id, expires_at')
    .eq('token', token)
    .single()

  if (!tokenRow) return null
  if (tokenRow.expires_at && new Date(tokenRow.expires_at) < new Date()) return null

  // Verify the file belongs to a project of the token's client
  const { data: fileRow } = await supabaseAdmin
    .from('project_files')
    .select('id, project:projects(client_id)')
    .eq('file_path', filePath)
    .single()

  if (!fileRow || (fileRow.project as any)?.client_id !== tokenRow.client_id) return null

  const { data } = await supabaseAdmin.storage
    .from('project-files')
    .createSignedUrl(filePath, 3600)

  return data?.signedUrl ?? null
}