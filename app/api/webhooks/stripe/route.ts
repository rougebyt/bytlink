import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { getStripe } from '@/lib/stripe'
import { createAdminClient } from '@/lib/supabase/admin'
import { fromStripeUnitAmount, toStripeUnitAmount } from '@/lib/currency'
import { syncSubscriptionToProfile } from '@/lib/subscription-sync'

async function handleInvoiceCheckoutCompleted(
  supabaseAdmin: ReturnType<typeof createAdminClient>,
  session: Stripe.Checkout.Session
): Promise<NextResponse | null> {
  const invoiceId = session.metadata?.invoice_id

  if (!invoiceId) {
    console.error('[stripe webhook] no invoice_id in session metadata')
    return null
  }

  if (session.payment_status !== 'paid') {
    console.warn('[stripe webhook] session not paid yet:', session.id, session.payment_status)
    return null
  }

  const { data: invoice, error: findErr } = await supabaseAdmin
    .from('invoices')
    .select('id, user_id, amount, currency, status')
    .eq('id', invoiceId)
    .single()

  if (findErr || !invoice) {
    console.error('[stripe webhook] invoice not found:', invoiceId)
    return null
  }

  const expectedCurrency = (invoice.currency ?? 'USD').toLowerCase()
  const expectedUnitAmount = toStripeUnitAmount(Number(invoice.amount), invoice.currency ?? 'USD')

  if (
    (session.currency && session.currency.toLowerCase() !== expectedCurrency) ||
    (session.amount_total !== null && session.amount_total !== expectedUnitAmount)
  ) {
    console.error('[stripe webhook] amount/currency mismatch for invoice:', invoiceId, {
      expectedCurrency,
      actualCurrency: session.currency,
      expectedUnitAmount,
      actualAmount: session.amount_total,
    })
    return NextResponse.json({ error: 'Payment amount or currency mismatch' }, { status: 400 })
  }

  if (invoice.status !== 'paid') {
    const { data: updated, error: updateErr } = await supabaseAdmin
      .from('invoices')
      .update({
        status:            'paid',
        paid_at:           new Date().toISOString(),
        stripe_session_id: session.id,
      })
      .eq('id', invoiceId)
      .neq('status', 'paid')
      .select('id')
      .maybeSingle()

    if (updateErr) {
      console.error('[stripe webhook] DB update failed:', updateErr.message)
      return NextResponse.json({ error: 'DB update failed' }, { status: 500 })
    }

    if (updated) {
      const paidAmount =
        session.amount_total !== null && session.currency
          ? fromStripeUnitAmount(session.amount_total, session.currency)
          : Number(invoice.amount)

      await supabaseAdmin.from('activity_log').insert({
        user_id:     invoice.user_id,
        entity_type: 'invoice',
        entity_id:   invoiceId,
        action:      'paid',
        meta: {
          provider: 'stripe',
          amount:   paidAmount,
          currency: session.currency ?? invoice.currency,
        },
      })
    }
  }

  return null
}

async function handleSubscriptionCheckoutCompleted(
  supabaseAdmin: ReturnType<typeof createAdminClient>,
  stripe: Stripe,
  session: Stripe.Checkout.Session
): Promise<NextResponse | null> {
  const subscriptionId =
    typeof session.subscription === 'string'
      ? session.subscription
      : session.subscription?.id ?? null

  if (!subscriptionId) {
    console.error('[stripe webhook] subscription checkout missing subscription id:', session.id)
    return null
  }

  const subscription = await stripe.subscriptions.retrieve(subscriptionId)
  const syncResult = await syncSubscriptionToProfile(supabaseAdmin, subscription, {
    userId: session.metadata?.supabase_user_id ?? session.client_reference_id ?? null,
  })

  if (syncResult.error) {
    console.error('[stripe webhook] subscription checkout sync failed:', syncResult.error)
    return NextResponse.json({ error: 'Subscription sync failed' }, { status: 500 })
  }

  return null
}

export async function POST(req: NextRequest) {
  const sig = req.headers.get('stripe-signature')
  if (!sig) {
    console.error('[stripe webhook] missing stripe-signature header')
    return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 })
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret) {
    console.error('[stripe webhook] STRIPE_WEBHOOK_SECRET is not configured')
    return NextResponse.json({ error: 'Webhook secret not configured' }, { status: 500 })
  }

  // Read the raw body — must be a string for constructEvent
  const body = await req.text()
  if (!body) {
    console.error('[stripe webhook] empty request body')
    return NextResponse.json({ error: 'Empty body' }, { status: 400 })
  }

  let stripe: Stripe
  let event: Stripe.Event
  try {
    stripe = getStripe()
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret)
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Signature verification failed'
    console.error('[stripe webhook] signature verification failed:', message)
    return NextResponse.json({ error: `Webhook error: ${message}` }, { status: 400 })
  }

  let supabaseAdmin: ReturnType<typeof createAdminClient>
  try {
    supabaseAdmin = createAdminClient()
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Supabase admin configuration error'
    return NextResponse.json({ error: message }, { status: 500 })
  }

  // Replay protection: check if this Stripe event ID was already processed
  const { data: existingEvent } = await supabaseAdmin
    .from('webhook_logs')
    .select('id')
    .eq('provider', 'stripe')
    .eq('event_id', event.id)
    .maybeSingle()

  if (existingEvent) {
    return NextResponse.json({ received: true, duplicate: true })
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session
    const earlyResponse =
      session.mode === 'subscription'
        ? await handleSubscriptionCheckoutCompleted(supabaseAdmin, stripe, session)
        : await handleInvoiceCheckoutCompleted(supabaseAdmin, session)

    if (earlyResponse) return earlyResponse
  } else if (
    event.type === 'customer.subscription.created' ||
    event.type === 'customer.subscription.updated' ||
    event.type === 'customer.subscription.deleted'
  ) {
    const subscription = event.data.object as Stripe.Subscription
    const syncResult = await syncSubscriptionToProfile(supabaseAdmin, subscription)
    if (syncResult.error) {
      console.error('[stripe webhook] subscription event sync failed:', syncResult.error)
      return NextResponse.json({ error: 'Subscription sync failed' }, { status: 500 })
    }
  }

  // Record processed event ID after successful handling (ignore unique race)
  const { error: logErr } = await supabaseAdmin.from('webhook_logs').insert({
    provider:   'stripe',
    event_id:   event.id,
    event_type: event.type,
    payload:    event as unknown as Record<string, unknown>,
  })

  if (logErr && logErr.code !== '23505') {
    console.error('[stripe webhook] failed to log webhook event:', logErr.message)
  }

  return NextResponse.json({ received: true })
}
