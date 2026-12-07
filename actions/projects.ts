'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { PLAN_LIMITS } from '@/types'
import type { Project, ProjectStatus, ActionResult } from '@/types'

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
    entity_type: 'project',
    entity_id: entityId,
    action,
    meta: meta ?? null,
  })
}

// ─── Read ─────────────────────────────────────────────────────────────────────

export async function getProjectsWithError(): Promise<{ data: Project[]; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: [], error: 'Not authenticated' }

  const { data, error } = await supabase
    .from('projects')
    .select('*, client:clients(id, name, email, company, avatar_url, user_id, created_at)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[getProjects]', error.message)
    return { data: [], error: error.message }
  }
  return { data: data ?? [] }
}

export async function getProjects(): Promise<Project[]> {
  const { data } = await getProjectsWithError()
  return data
}

export async function getProjectsByClient(clientId: string): Promise<Project[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const { data, error } = await supabase
    .from('projects')
    .select('*, client:clients(id, name, email, company, avatar_url, user_id, created_at)')
    .eq('client_id', clientId)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) return []
  return data ?? []
}

export async function getProjectById(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data, error } = await supabase
    .from('projects')
    .select(`
      *,
      client:clients(id, name, email, company, avatar_url, user_id, created_at),
      project_files(id, file_name, file_path, file_size, created_at, uploaded_by),
      invoices(id, amount, currency, status, due_date, created_at)
    `)
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (error) return null
  return data
}

export async function getProjectsByStatus(): Promise<Record<ProjectStatus, Project[]>> {
  const projects = await getProjects()
  return {
    todo:     projects.filter(p => p.status === 'todo'),
    progress: projects.filter(p => p.status === 'progress'),
    review:   projects.filter(p => p.status === 'review'),
    done:     projects.filter(p => p.status === 'done'),
  }
}

export async function getProjectCount(): Promise<number> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return 0

  const { count } = await supabase
    .from('projects')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', user.id)

  return count ?? 0
}

// ─── Create ───────────────────────────────────────────────────────────────────

export async function createProject(
  data: Pick<Project, 'title' | 'description' | 'client_id' | 'due_date'>
): Promise<ActionResult<Project>> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  // Plan gate
  const { data: profile } = await supabase
    .from('profiles')
    .select('plan')
    .eq('id', user.id)
    .single()

  const plan = profile?.plan ?? 'free'
  const limit = PLAN_LIMITS[plan as keyof typeof PLAN_LIMITS].projects

  if (limit !== Infinity) {
    const { count } = await supabase
      .from('projects')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)

    if ((count ?? 0) >= limit) {
      return {
        error: `Free plan is limited to ${limit} projects. Upgrade to Pro for unlimited projects.`,
      }
    }
  }

  // Validate
  const title = data.title?.trim()
  if (!title) return { error: 'Project title is required' }
  if (!data.client_id) return { error: 'Client is required' }

  // Verify client belongs to this user
  const { data: clientCheck } = await supabase
    .from('clients')
    .select('id')
    .eq('id', data.client_id)
    .eq('user_id', user.id)
    .single()

  if (!clientCheck) return { error: 'Client not found or access denied' }

  const { data: project, error } = await supabase
    .from('projects')
    .insert({
      user_id: user.id,
      client_id: data.client_id,
      title,
      description: data.description?.trim() || null,
      due_date: data.due_date || null,
      status: 'todo',
    })
    .select('*, client:clients(id, name, email, company, avatar_url, user_id, created_at)')
    .single()

  if (error) return { error: error.message }

  await logActivity(supabase, user.id, project.id, 'created', { title: project.title })
  revalidatePath('/projects')
  revalidatePath(`/clients/${data.client_id}`)
  return { data: project }
}

// ─── Update ───────────────────────────────────────────────────────────────────

export async function updateProject(
  id: string,
  data: Partial<Pick<Project, 'title' | 'description' | 'status' | 'due_date' | 'client_id'>>
): Promise<ActionResult<Project>> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  if (data.title !== undefined && !data.title?.trim()) {
    return { error: 'Project title cannot be empty' }
  }

  const payload: Record<string, unknown> = {}
  if (data.title !== undefined) payload.title = data.title.trim()
  if (data.description !== undefined) payload.description = data.description?.trim() || null
  if (data.status !== undefined) payload.status = data.status
  if (data.due_date !== undefined) payload.due_date = data.due_date || null
  if (data.client_id !== undefined) payload.client_id = data.client_id

  const { data: project, error } = await supabase
    .from('projects')
    .update(payload)
    .eq('id', id)
    .eq('user_id', user.id)
    .select('*, client:clients(id, name, email, company, avatar_url, user_id, created_at)')
    .single()

  if (error) return { error: error.message }
  if (!project) return { error: 'Project not found or access denied' }

  await logActivity(supabase, user.id, id, 'updated', {
    title: project.title,
    ...(data.status && { status: data.status }),
  })

  revalidatePath('/projects')
  revalidatePath(`/projects/${id}`)
  revalidatePath(`/clients/${project.client_id}`)
  return { data: project }
}

// ─── Update Status (optimistic drag & drop use case) ─────────────────────────

export async function updateProjectStatus(
  id: string,
  status: ProjectStatus
): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const validStatuses: ProjectStatus[] = ['todo', 'progress', 'review', 'done']
  if (!validStatuses.includes(status)) return { error: 'Invalid status' }

  const { error } = await supabase
    .from('projects')
    .update({ status })
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) return { error: error.message }

  await logActivity(supabase, user.id, id, 'updated', { status })
  revalidatePath('/projects')
  return {}
}

// ─── Delete ───────────────────────────────────────────────────────────────────

export async function deleteProject(id: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: existing } = await supabase
    .from('projects')
    .select('title, client_id')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  const { error } = await supabase
    .from('projects')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) return { error: error.message }

  await logActivity(supabase, user.id, id, 'deleted', { title: existing?.title })
  revalidatePath('/projects')
  if (existing?.client_id) revalidatePath(`/clients/${existing.client_id}`)
  return {}
}

// ─── Search ───────────────────────────────────────────────────────────────────

export async function searchProjects(query: string): Promise<Project[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const q = query.trim()
  if (!q) return getProjects()

  const { data } = await supabase
    .from('projects')
    .select('*, client:clients(id, name, email, company, avatar_url, user_id, created_at)')
    .eq('user_id', user.id)
    .or(`title.ilike.%${q}%,description.ilike.%${q}%`)
    .order('created_at', { ascending: false })
    .limit(20)

  return data ?? []
}