'use server'

// TODO Phase 2 — implement with Supabase + Realtime subscription
import type { Project, ActionResult } from '@/types'

export async function getProjects(): Promise<Project[]> {
  return []
}

export async function createProject(
  _data: Pick<Project, 'title' | 'description' | 'client_id' | 'due_date'>
): Promise<ActionResult<Project>> {
  return { error: 'Not implemented — Phase 2' }
}

export async function updateProject(
  _id: string,
  _data: Partial<Pick<Project, 'title' | 'description' | 'status' | 'due_date'>>
): Promise<ActionResult<Project>> {
  return { error: 'Not implemented — Phase 2' }
}

export async function deleteProject(_id: string): Promise<ActionResult> {
  return { error: 'Not implemented — Phase 2' }
}
