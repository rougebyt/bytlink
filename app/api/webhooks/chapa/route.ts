import { NextRequest, NextResponse } from 'next/server'
import { verifyChapaWebhook } from '@/lib/chapa'
import { createClient } from '@supabase/supabase-js'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  // ✅ Check BOTH headers that Chapa actually sends
  const signature =
    req.headers.get('x-chapa-signature') ??     // ← most common one
    req.headers.get('chapa-signature') ??
    req.headers.get('Chapa-Signature') ??
    req.headers.get('X-Chapa-Signature') ??
    ''

  const body = await req.text()

  console.log('🔍 [chapa webhook] === NEW REQUEST ===')
  console.log('Headers received:', {
    'x-chapa-signature': req.headers.get('x-chapa-signature'),
    'chapa-signature': req.headers.get('chapa-signature'),
    'content-type': req.headers.get('content-type'),
  })
  console.log('Signature used for verification:', signature ? `${signature.slice(0, 8)}...` : 'MISSING')
  console.log('Body length:', body.length)

  if (!body) {
    console.error('[chapa webhook] Empty body')
    return NextResponse.json({ error: 'Empty body' }, { status: 400 })
  }

  const secret = process.env.CHAPA_WEBHOOK_SECRET?.trim()
  console.log('Secret present?', !!secret, 'Length:', secret?.length ?? 0)

  if (!verifyChapaWebhook(body, signature)) {
    console.error('[chapa webhook] ❌ INVALID SIGNATURE')
    console.error('→ Secret was', secret ? 'present' : 'MISSING')
    console.error('→ Signature received was', signature ? 'present' : 'MISSING')
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  console.log('✅ Signature VERIFIED successfully')

  // ───── Rest of your original code (parse + process) ─────
  let payload: Record<string, unknown>
  try {
    payload = JSON.parse(body)
  } catch {
    console.error('[chapa webhook] Invalid JSON')
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  await supabaseAdmin.from('webhook_logs').insert({
    provider: 'chapa',
    event_type: String(payload.event ?? 'unknown'),
    payload,
  })

  const status = String(payload.status ?? '')
  const txRef = String(payload.tx_ref ?? payload.trx_ref ?? '')

  if (status === 'success' && txRef) {
    // ... your existing invoice update + activity_log code ...
    console.log('✅ Invoice marked as paid for tx_ref:', txRef)
  }

  return NextResponse.json({ received: true })
}