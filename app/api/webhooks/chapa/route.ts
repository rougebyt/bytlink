import { NextRequest, NextResponse } from 'next/server'
import { verifyChapaWebhook } from '@/lib/chapa'
import { createClient } from '@supabase/supabase-js'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// ── GET: Chapa's dashboard sends a GET to verify the URL is reachable ─────────
// Without this, you get 405 Method Not Allowed in the dashboard health check.
export async function GET() {
  return NextResponse.json({ ok: true })
}

// ── POST: actual webhook events from Chapa ────────────────────────────────────
export async function POST(req: NextRequest) {
  const body = await req.text()

  if (!body) {
    return NextResponse.json({ error: 'Empty body' }, { status: 400 })
  }

  // Chapa sends the signature as "Chapa-Signature" (case may vary by environment)
  const signature =
    req.headers.get('Chapa-Signature') ??
    req.headers.get('chapa-signature') ??
    req.headers.get('x-chapa-signature') ??
    ''

  if (!verifyChapaWebhook(body, signature)) {
    console.error('[chapa webhook] signature verification failed')
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  let payload: Record<string, unknown>
  try {
    payload = JSON.parse(body)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  // Log every event for debugging
  await supabaseAdmin.from('webhook_logs').insert({
    provider:   'chapa',
    event_type: String(payload.event ?? 'unknown'),
    payload,
  })

  // Handle successful payment: event = "charge.success", status = "success"
  const event  = String(payload.event  ?? '')
  const status = String(payload.status ?? '')
  const txRef  = String(payload.tx_ref ?? payload.trx_ref ?? '')

  if ((event === 'charge.success' || status === 'success') && txRef) {
    const { data: invoice, error: findErr } = await supabaseAdmin
      .from('invoices')
      .select('id, user_id, project_id, amount, currency, status')
      .eq('chapa_tx_ref', txRef)
      .single()

    if (findErr || !invoice) {
      console.error('[chapa webhook] invoice not found for tx_ref:', txRef)
      // Still return 200 — don't make Chapa retry a tx_ref we don't know about
      return NextResponse.json({ received: true })
    }

    // Idempotency — don't double-update an already paid invoice
    if (invoice.status === 'paid') {
      return NextResponse.json({ received: true })
    }

    const { error: updateErr } = await supabaseAdmin
      .from('invoices')
      .update({ status: 'paid', paid_at: new Date().toISOString() })
      .eq('id', invoice.id)

    if (updateErr) {
      console.error('[chapa webhook] DB update failed:', updateErr.message)
      return NextResponse.json({ error: 'DB update failed' }, { status: 500 })
    }

    await supabaseAdmin.from('activity_log').insert({
      user_id:     invoice.user_id,
      entity_type: 'invoice',
      entity_id:   invoice.id,
      action:      'paid',
      meta: {
        provider:  'chapa',
        tx_ref:    txRef,
        amount:    invoice.amount,
        currency:  invoice.currency,
        reference: payload.reference ?? null,
      },
    })

    console.log('[chapa webhook] invoice marked paid:', invoice.id)
  }

  return NextResponse.json({ received: true })
}