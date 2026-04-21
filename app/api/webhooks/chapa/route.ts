import { NextRequest, NextResponse } from 'next/server'
import { verifyChapaWebhook } from '@/lib/chapa'
import { createClient } from '@supabase/supabase-js'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET() {
  return NextResponse.json({ ok: true })
}

export async function POST(req: NextRequest) {
  // Read the raw body as an ArrayBuffer first, then decode —
  // this guarantees the exact bytes Chapa signed are what we hash.
  const arrayBuffer = await req.arrayBuffer()
  const body = new TextDecoder('utf-8').decode(arrayBuffer)

  if (!body) {
    return NextResponse.json({ error: 'Empty body' }, { status: 400 })
  }

  const signature =
    req.headers.get('Chapa-Signature') ??
    req.headers.get('chapa-signature') ??
    req.headers.get('x-chapa-signature') ??
    ''

  // ── Debug block: log what we're actually receiving ──────────────────────────
  // Remove this after you've confirmed the fix is working.
  console.log('[chapa webhook] headers:', JSON.stringify(Object.fromEntries(req.headers)))
  console.log('[chapa webhook] signature header:', signature)
  console.log('[chapa webhook] CHAPA_WEBHOOK_SECRET set:', !!process.env.CHAPA_WEBHOOK_SECRET)
  console.log('[chapa webhook] body (first 200 chars):', body.slice(0, 200))
  // ────────────────────────────────────────────────────────────────────────────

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

  await supabaseAdmin.from('webhook_logs').insert({
    provider: 'chapa',
    event_type: String(payload.event ?? 'unknown'),
    payload,
  })

  const event = String(payload.event ?? '')
  const status = String(payload.status ?? '')
  const txRef = String(payload.tx_ref ?? payload.trx_ref ?? '')

  if ((event === 'charge.success' || status === 'success') && txRef) {
    const { data: invoice, error: findErr } = await supabaseAdmin
      .from('invoices')
      .select('id, user_id, project_id, amount, currency, status')
      .eq('chapa_tx_ref', txRef)
      .single()

    if (findErr || !invoice) {
      console.error('[chapa webhook] invoice not found for tx_ref:', txRef)
      return NextResponse.json({ received: true })
    }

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
      user_id: invoice.user_id,
      entity_type: 'invoice',
      entity_id: invoice.id,
      action: 'paid',
      meta: {
        provider: 'chapa',
        tx_ref: txRef,
        amount: invoice.amount,
        currency: invoice.currency,
        reference: payload.reference ?? null,
      },
    })

    console.log('[chapa webhook] invoice marked paid:', invoice.id)
  }

  return NextResponse.json({ received: true })
}