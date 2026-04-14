// TODO Phase 4 — verify Chapa hash, update invoice status, log to webhook_logs
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  // TODO:
  // 1. const signature = req.headers.get('chapa-signature')
  // 2. const body = await req.text()
  // 3. verifyChapaWebhook(body, signature) — throw if invalid
  // 4. const payload = JSON.parse(body)
  // 5. find invoice by chapa_tx_ref → update status = 'paid', paid_at = now()
  // 6. log raw payload to webhook_logs table

  return NextResponse.json({ received: true })
}
