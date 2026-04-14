'use server'

// TODO Phase 4 — implement with Supabase
import type { Invoice, ActionResult } from '@/types'

export async function getInvoices(): Promise<Invoice[]> {
  return []
}

export async function createInvoice(
  _data: Pick<Invoice, 'project_id' | 'amount' | 'currency' | 'due_date'>
): Promise<ActionResult<Invoice>> {
  return { error: 'Not implemented — Phase 4' }
}

export async function updateInvoiceStatus(
  _id: string,
  _status: Invoice['status']
): Promise<ActionResult> {
  return { error: 'Not implemented — Phase 4' }
}
