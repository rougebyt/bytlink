'use server'

// TODO Phase 2 — implement all CRUD with Supabase + RLS
import type { Client, ActionResult } from '@/types'

export async function getClients(): Promise<Client[]> {
  // TODO: const supabase = await createClient()
  // const { data } = await supabase.from('clients').select('*').order('created_at', { ascending: false })
  // return data ?? []
  return []
}

export async function createClient(
  _data: Pick<Client, 'name' | 'email' | 'company'>
): Promise<ActionResult<Client>> {
  // TODO Phase 2
  return { error: 'Not implemented — Phase 2' }
}

export async function updateClient(
  _id: string,
  _data: Partial<Pick<Client, 'name' | 'email' | 'company'>>
): Promise<ActionResult<Client>> {
  // TODO Phase 2
  return { error: 'Not implemented — Phase 2' }
}

export async function deleteClient(_id: string): Promise<ActionResult> {
  // TODO Phase 2
  return { error: 'Not implemented — Phase 2' }
}
