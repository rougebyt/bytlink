'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { PLAN_LIMITS } from '@/types'
import type { ProjectFile, ActionResult } from '@/types'

const BUCKET = 'project-files'
const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024 // 50 MB per file

// ─── Read ─────────────────────────────────────────────────────────────────────

export async function getProjectFiles(projectId: string): Promise<ProjectFile[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const { data, error } = await supabase
    .from('project_files')
    .select('*, project:projects(id, title, user_id)')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[getProjectFiles]', error.message)
    return []
  }

  // Ensure the project belongs to this user
  return (data ?? []).filter((f: any) => f.project?.user_id === user.id)
}

export async function getAllFiles(): Promise<ProjectFile[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const { data, error } = await supabase
    .from('project_files')
    .select(`
      *,
      project:projects(id, title, user_id, client:clients(id, name))
    `)
    .eq('projects.user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[getAllFiles]', error.message)
    return []
  }

  // Double-check ownership via join
  return (data ?? []).filter((f: any) => f.project?.user_id === user.id)
}

export async function getSignedDownloadUrl(filePath: string): Promise<string | null> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  // Verify the file belongs to this user before generating a URL
  const { data: fileRow } = await supabase
    .from('project_files')
    .select('id, project:projects(user_id)')
    .eq('file_path', filePath)
    .single()

  if (!fileRow || (fileRow.project as any)?.user_id !== user.id) return null

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(filePath, 3600) // 1-hour expiry

  if (error) {
    console.error('[getSignedDownloadUrl]', error.message)
    return null
  }

  return data.signedUrl
}

export async function getStorageUsageBytes(): Promise<number> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return 0

  const { data, error } = await supabase
    .from('project_files')
    .select('file_size, project:projects(user_id)')
    .eq('projects.user_id', user.id)

  if (error) return 0

  return (data ?? [])
    .filter((f: any) => f.project?.user_id === user.id)
    .reduce((sum: number, f: any) => sum + (f.file_size ?? 0), 0)
}

// ─── Upload ───────────────────────────────────────────────────────────────────

export async function uploadFile(
  projectId: string,
  formData: FormData
): Promise<ActionResult<ProjectFile>> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  // Verify project belongs to user
  const { data: project } = await supabase
    .from('projects')
    .select('id')
    .eq('id', projectId)
    .eq('user_id', user.id)
    .single()

  if (!project) return { error: 'Project not found or access denied' }

  const file = formData.get('file') as File | null
  if (!file) return { error: 'No file provided' }
  if (file.size > MAX_FILE_SIZE_BYTES) return { error: 'File exceeds the 50 MB limit' }

  // Plan storage check
  const { data: profile } = await supabase
    .from('profiles')
    .select('plan')
    .eq('id', user.id)
    .single()

  const plan = (profile?.plan ?? 'free') as keyof typeof PLAN_LIMITS
  const limitBytes = PLAN_LIMITS[plan].storageMB * 1024 * 1024

  const usedBytes = await getStorageUsageBytes()
  if (usedBytes + file.size > limitBytes) {
    return {
      error: `Storage limit reached. Your ${plan} plan allows ${PLAN_LIMITS[plan].storageMB} MB. Please upgrade or delete existing files.`,
    }
  }

  // Build a unique path: userId/projectId/timestamp_filename
  const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const filePath = `${user.id}/${projectId}/${Date.now()}_${safeFileName}`

  const arrayBuffer = await file.arrayBuffer()

  const { error: storageError } = await supabase.storage
    .from(BUCKET)
    .upload(filePath, arrayBuffer, {
      contentType: file.type || 'application/octet-stream',
      upsert: false,
    })

  if (storageError) return { error: storageError.message }

  // Insert metadata row
  const { data: fileRow, error: dbError } = await supabase
    .from('project_files')
    .insert({
      project_id: projectId,
      file_name: file.name,
      file_path: filePath,
      file_size: file.size,
      uploaded_by: user.id,
    })
    .select()
    .single()

  if (dbError) {
    // Roll back storage upload on DB failure
    await supabase.storage.from(BUCKET).remove([filePath])
    return { error: dbError.message }
  }

  // Log activity
  await supabase.from('activity_log').insert({
    user_id: user.id,
    entity_type: 'file',
    entity_id: fileRow.id,
    action: 'uploaded',
    meta: { file_name: file.name, project_id: projectId },
  })

  revalidatePath(`/projects/${projectId}`)
  revalidatePath('/files')
  return { data: fileRow }
}

// ─── Delete ───────────────────────────────────────────────────────────────────

export async function deleteFile(id: string, filePath: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  // Verify ownership via project join
  const { data: fileRow } = await supabase
    .from('project_files')
    .select('id, project_id, project:projects(user_id)')
    .eq('id', id)
    .single()

  if (!fileRow || (fileRow.project as any)?.user_id !== user.id) {
    return { error: 'File not found or access denied' }
  }

  // Delete from storage first
  const { error: storageError } = await supabase.storage
    .from(BUCKET)
    .remove([filePath])

  if (storageError) return { error: storageError.message }

  // Delete metadata row
  const { error: dbError } = await supabase
    .from('project_files')
    .delete()
    .eq('id', id)

  if (dbError) return { error: dbError.message }

  revalidatePath(`/projects/${fileRow.project_id}`)
  revalidatePath('/files')
  return {}
}