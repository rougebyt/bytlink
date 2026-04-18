import { NextRequest, NextResponse } from 'next/server'
import { verifyChapaWebhook } from '@/lib/chapa'
import { createClient } from '@supabase/supabase-js'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  const signature = req.headers.get('chapa-signature') ?? ''

  const body = await req.text()
  if (!body) {
    return NextResponse.json({ error: 'Empty body' }, { status: 400 })
  }

  if (!verifyChapaWebhook(body, signature)) {
    console.error('[chapa webhook] invalid signature')
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  let payload: Record<string, unknown>
  try {
    payload = JSON.parse(body)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  // Log every event
  await supabaseAdmin.from('webhook_logs').insert({
    provider:   'chapa',
    event_type: String(payload.event ?? 'unknown'),
    payload,
  })

  const status = String(payload.status ?? '')
  const txRef  = String(payload.tx_ref ?? payload.trx_ref ?? '')

  if (status === 'success' && txRef) {
    const { data: invoice, error: findErr } = await supabaseAdmin
      .from('invoices')
      .select('id, user_id, project_id, amount, currency')
      .eq('chapa_tx_ref', txRef)
      .single()

    if (findErr || !invoice) {
      console.error('[chapa webhook] invoice not found for tx_ref:', txRef)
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
      meta: { provider: 'chapa', tx_ref: txRef, amount: invoice.amount, currency: 'ETB' },
    })
  }

  return NextResponse.json({ received: true })
}