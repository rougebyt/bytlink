'use server'

// TODO Phase 3 — implement with Supabase Storage
import type { ProjectFile, ActionResult } from '@/types'

export async function getProjectFiles(_projectId: string): Promise<ProjectFile[]> {
  return []
}

export async function getSignedDownloadUrl(_filePath: string): Promise<string | null> {
  // TODO: supabase.storage.from('project-files').createSignedUrl(filePath, 3600)
  return null
}

export async function deleteFile(_id: string, _filePath: string): Promise<ActionResult> {
  return { error: 'Not implemented — Phase 3' }
}
