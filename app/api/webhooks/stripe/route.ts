import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { stripe } from '@/lib/stripe'
import { createClient } from '@supabase/supabase-js'

// CRITICAL: must read raw body for Stripe signature verification.
// Next.js App Router does NOT buffer the body by default — req.text()
// works correctly here as long as nothing else consumes the stream first.
// The `config` export with bodyParser:false is only needed in Pages Router;
// in App Router we just call req.text() directly and it works.

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  const sig = req.headers.get('stripe-signature')
  if (!sig) {
    console.error('[stripe webhook] missing stripe-signature header')
    return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 })
  }

  // Read the raw body — must be a string for constructEvent
  const body = await req.text()
  if (!body) {
    console.error('[stripe webhook] empty request body')
    return NextResponse.json({ error: 'Empty body' }, { status: 400 })
  }

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!)
  } catch (err: any) {
    console.error('[stripe webhook] signature verification failed:', err.message)
    return NextResponse.json({ error: `Webhook error: ${err.message}` }, { status: 400 })
  }

  // Log every event regardless of type
  await supabaseAdmin.from('webhook_logs').insert({
    provider:   'stripe',
    event_type: event.type,
    payload:    event as unknown as Record<string, unknown>,
  })

  if (event.type === 'checkout.session.completed') {
    const session   = event.data.object as Stripe.Checkout.Session
    const invoiceId = session.metadata?.invoice_id
    const userId    = session.metadata?.user_id

    if (!invoiceId) {
      console.error('[stripe webhook] no invoice_id in session metadata — did you set it in checkout.ts?')
      return NextResponse.json({ received: true })
    }

    const { error } = await supabaseAdmin
      .from('invoices')
      .update({
        status:            'paid',
        paid_at:           new Date().toISOString(),
        stripe_session_id: session.id,
      })
      .eq('id', invoiceId)

    if (error) {
      console.error('[stripe webhook] DB update failed:', error.message)
      return NextResponse.json({ error: 'DB update failed' }, { status: 500 })
    }

    if (userId) {
      await supabaseAdmin.from('activity_log').insert({
        user_id:     userId,
        entity_type: 'invoice',
        entity_id:   invoiceId,
        action:      'paid',
        meta: {
          provider: 'stripe',
          amount:   session.amount_total ? session.amount_total / 100 : null,
          currency: session.currency,
        },
      })
    }
  }

  return NextResponse.json({ received: true })
}