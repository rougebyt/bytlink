'use server'

// TODO Phase 4 — detect country, route to Stripe or Chapa
import type { ActionResult, CheckoutResult } from '@/types'

export async function initiateCheckout(
  _invoiceId: string
): Promise<ActionResult<CheckoutResult>> {
  // TODO:
  // 1. Fetch invoice from Supabase (amount, currency, project, user)
  // 2. Fetch user profile for country; fallback to IP detection
  // 3. if Ethiopia → Chapa flow
  //    else        → Stripe Checkout flow
  // 4. Store tx_ref / session_id on invoice
  // 5. Return { data: { url } } to redirect client

  return { error: 'Not implemented — Phase 4' }
}
