import { NextRequest, NextResponse } from 'next/server'
import { createHmac } from 'crypto'
import { createClient } from '@supabase/supabase-js'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

function verifyChapaWebhook(payload: string, signatures: string[]): boolean {
  const secret = process.env.CHAPA_WEBHOOK_SECRET
  if (!secret) {
    console.warn('[chapa webhook] CHAPA_WEBHOOK_SECRET not set — skipping verification')
    return true
  }

  const expected = createHmac('sha256', secret).update(payload).digest('hex')
  console.log('[chapa webhook] expected HMAC:', expected)
  console.log('[chapa webhook] received signatures:', signatures)

  // Accept if ANY of the provided signature headers matches
  return signatures.some(sig => sig === expected)
}

export async function GET() {
  return NextResponse.json({ ok: true })
}

export async function POST(req: NextRequest) {
  const arrayBuffer = await req.arrayBuffer()
  const body = new TextDecoder('utf-8').decode(arrayBuffer)

  if (!body) {
    return NextResponse.json({ error: 'Empty body' }, { status: 400 })
  }

  // Chapa inconsistently sends either 'chapa-signature' or 'x-chapa-signature'
  // depending on environment. Collect both and accept whichever one matches.
  const signatures = [
    req.headers.get('chapa-signature'),
    req.headers.get('x-chapa-signature'),
  ].filter((s): s is string => !!s)

  if (!verifyChapaWebhook(body, signatures)) {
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