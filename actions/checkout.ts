'use server'

import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { stripe } from '@/lib/stripe'
import { initializeChapaPayment, sanitizeChapaText } from '@/lib/chapa'
import { generateToken } from '@/lib/utils'
import type { ActionResult, CheckoutResult } from '@/types'

const supabaseAdmin = createAdminClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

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

// ─── Routing: ETB → Chapa | anything else → Stripe ───────────────────────────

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

  // Resolve optional email
  let payerEmail = client?.email?.trim() ?? ''
  if (!payerEmail || !payerEmail.includes('@')) {
    const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(invoice.user_id)
    payerEmail = authUser?.user?.email?.trim() ?? ''
  }
  // Strict RFC-like validation — if it fails this, don't send it at all
  const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payerEmail)

  // ── ETB → Chapa ─────────────────────────────────────────────────────────────
  if (currency === 'ETB') {
    const tx_ref    = `inv-${invoiceId.slice(0, 8)}-${generateToken().slice(0, 8)}`
    const nameParts = clientName.trim().split(/\s+/)

    // Chapa customization rules:
    //   title       — max 16 chars, only [a-z0-9 _ . -] (no em dash, no #, etc.)
    //   description — same charset, keep short
    const chapaTitle = sanitizeChapaText(
      `Inv ${invoiceId.slice(0, 8).toUpperCase()}`,
      16
    )
    const chapaDesc = sanitizeChapaText(
      projectTitle,
      64
    )

    const chapaPayload: Parameters<typeof initializeChapaPayment>[0] = {
      amount:       String(invoice.amount),
      currency:     'ETB',
      tx_ref,
      callback_url: `${appUrl}/api/webhooks/chapa`,
      return_url:   `${appUrl}/pay/${invoiceId}?paid=1`,
      // Only include email if it passes strict validation — empty string causes
      // Chapa's validation.email error even when the field is "optional"
      ...(hasValidEmail        && { email:      payerEmail }),
      ...(nameParts[0]         && { first_name: nameParts[0].slice(0, 50) }),
      ...(nameParts.length > 1 && { last_name:  nameParts.slice(1).join(' ').slice(0, 50) }),
      customization: {
        title:       chapaTitle,
        description: chapaDesc,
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