'use server'

import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { stripe } from '@/lib/stripe'
import { initializeChapaPayment } from '@/lib/chapa'
import { generateToken } from '@/lib/utils'
import type { ActionResult, CheckoutResult } from '@/types'

const supabaseAdmin = createAdminClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

/**
 * Build app base URL from request headers — never trust env var alone.
 * NEXT_PUBLIC_APP_URL being empty/missing caused "Invalid URL: An explicit
 * scheme must be provided" on every checkout attempt.
 */
async function getAppUrl(): Promise<string> {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (fromEnv?.startsWith('http://') || fromEnv?.startsWith('https://')) {
    return fromEnv
  }
  const hdrs  = await headers()
  const host  = hdrs.get('x-forwarded-host') ?? hdrs.get('host') ?? 'localhost:3000'
  const proto = hdrs.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}

// ─── Routing rule ─────────────────────────────────────────────────────────────
//
//  invoice.currency === 'ETB'  →  Chapa
//    Chapa handles ETB natively. It also accepts international Visa/Mastercard,
//    so ETB invoices can be paid by anyone worldwide via Chapa.
//
//  invoice.currency !== 'ETB'  →  Stripe
//    All other Stripe-supported currencies (USD, EUR, GBP, CAD, AUD, …).
//
//  Payer location is irrelevant — the invoice currency decides routing entirely.

export async function initiatePublicCheckout(
  invoiceId: string
): Promise<ActionResult<CheckoutResult>> {

  const { data: invoice, error: invErr } = await supabaseAdmin
    .from('invoices')
    .select(`
      id, amount, currency, status, user_id,
      project:projects(
        id, title,
        client:clients(id, name, email)
      )
    `)
    .eq('id', invoiceId)
    .single()

  if (invErr || !invoice) return { error: 'Invoice not found' }
  if (invoice.status === 'paid') return { error: 'This invoice has already been paid' }

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('stripe_customer_id, full_name')
    .eq('id', invoice.user_id)
    .single()

  const appUrl       = await getAppUrl()
  const currency     = (invoice.currency ?? 'USD').toUpperCase()
  const client       = (invoice.project as any)?.client
  const projectTitle = (invoice.project as any)?.title ?? 'Project'
  const clientName   = client?.name?.trim() || profile?.full_name || 'Client'

  // Try to get an email — optional for both gateways but good to have
  let payerEmail = client?.email?.trim() ?? ''
  if (!payerEmail || !payerEmail.includes('@')) {
    const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(invoice.user_id)
    payerEmail = authUser?.user?.email?.trim() ?? ''
  }
  const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payerEmail)

  // ── ETB → Chapa ─────────────────────────────────────────────────────────────
  if (currency === 'ETB') {
    const tx_ref    = `inv-${invoiceId.slice(0, 8)}-${generateToken().slice(0, 8)}`
    const nameParts = clientName.trim().split(/\s+/)

    const chapaPayload: Parameters<typeof initializeChapaPayment>[0] = {
      amount:       String(invoice.amount),
      currency:     'ETB',
      tx_ref,
      callback_url: `${appUrl}/api/webhooks/chapa`,
      return_url:   `${appUrl}/pay/${invoiceId}?paid=1`,
      // Only include optional fields when we actually have values
      ...(hasValidEmail        && { email:      payerEmail }),
      ...(nameParts[0]         && { first_name: nameParts[0] }),
      ...(nameParts.length > 1 && { last_name:  nameParts.slice(1).join(' ') }),
      customization: {
        title:       `Invoice — ${projectTitle}`,
        description: `Invoice #${invoiceId.slice(0, 8).toUpperCase()}`,
      },
    }

    try {
      const chapaRes = await initializeChapaPayment(chapaPayload)

      await supabaseAdmin
        .from('invoices')
        .update({ chapa_tx_ref: tx_ref })
        .eq('id', invoiceId)

      return { data: { url: chapaRes.data.checkout_url } }
    } catch (err: any) {
      console.error('[chapa] init failed:', err.message)
      return { error: err.message ?? 'Chapa checkout failed' }
    }
  }

  // ── Non-ETB → Stripe ────────────────────────────────────────────────────────
  let stripeCustomerId = profile?.stripe_customer_id ?? null

  if (!stripeCustomerId) {
    const customer = await stripe.customers.create({
      ...(hasValidEmail && { email: payerEmail }),
      name:     clientName,
      metadata: { supabase_user_id: invoice.user_id },
    })
    stripeCustomerId = customer.id
    await supabaseAdmin
      .from('profiles')
      .update({ stripe_customer_id: stripeCustomerId })
      .eq('id', invoice.user_id)
  }

  const amountCents = Math.round(Number(invoice.amount) * 100)

  try {
    const session = await stripe.checkout.sessions.create({
      customer:             stripeCustomerId,
      payment_method_types: ['card'],
      mode:                 'payment',
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency:    currency.toLowerCase(),
            unit_amount: amountCents,
            product_data: {
              name:        `Invoice — ${projectTitle}`,
              description: `Invoice #${invoiceId.slice(0, 8).toUpperCase()}`,
            },
          },
        },
      ],
      success_url: `${appUrl}/pay/${invoiceId}?paid=1`,
      cancel_url:  `${appUrl}/pay/${invoiceId}`,
      metadata: {
        invoice_id: invoiceId,
        user_id:    invoice.user_id,
      },
    })

    await supabaseAdmin
      .from('invoices')
      .update({ stripe_session_id: session.id })
      .eq('id', invoiceId)

    return { data: { url: session.url! } }
  } catch (err: any) {
    console.error('[stripe] checkout failed:', err.message)
    return { error: err.message ?? 'Stripe checkout failed' }
  }
}

// ─── Stripe Customer Portal ────────────────────────────────────────────────────

export async function createCustomerPortalSession(): Promise<ActionResult<CheckoutResult>> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const { data: profile } = await supabase
    .from('profiles')
    .select('stripe_customer_id')
    .eq('id', user.id)
    .single()

  if (!profile?.stripe_customer_id) {
    return { error: 'No billing account found. Make a payment first to create one.' }
  }

  const appUrl = await getAppUrl()

  try {
    const session = await stripe.billingPortal.sessions.create({
      customer:   profile.stripe_customer_id,
      return_url: `${appUrl}/settings`,
    })
    return { data: { url: session.url } }
  } catch (err: any) {
    return { error: err.message ?? 'Could not open billing portal' }
  }
}