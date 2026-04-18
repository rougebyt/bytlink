'use server'

import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { stripe } from '@/lib/stripe'
import { initializeChapaPayment } from '@/lib/chapa'
import { getCountryFromIP, isEthiopian } from '@/lib/geo'
import { generateToken } from '@/lib/utils'
import type { ActionResult, CheckoutResult } from '@/types'

const supabaseAdmin = createAdminClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// ─── Unified checkout ─────────────────────────────────────────────────────────
// Works for both the dashboard PayButton (freelancer) and the public
// /pay/[invoiceId] page (client). No session required.

export async function initiatePublicCheckout(
  invoiceId: string
): Promise<ActionResult<CheckoutResult>> {

  // 1. Fetch invoice
  const { data: invoice, error: invErr } = await supabaseAdmin
    .from('invoices')
    .select(`
      id, amount, currency, status, user_id,
      chapa_tx_ref, stripe_session_id,
      project:projects(
        id, title,
        client:clients(id, name, email)
      )
    `)
    .eq('id', invoiceId)
    .single()

  if (invErr || !invoice) return { error: 'Invoice not found' }
  if (invoice.status === 'paid') return { error: 'This invoice has already been paid' }

  // 2. Freelancer profile — for Stripe customer id and name fallback ONLY.
  //    We do NOT use profile.country for payment routing.
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('stripe_customer_id, full_name')
    .eq('id', invoice.user_id)
    .single()

  const appUrl       = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  const client       = (invoice.project as any)?.client
  const projectTitle = (invoice.project as any)?.title ?? 'Project'
  const clientName   = client?.name?.trim() || profile?.full_name || 'Client'

  // 3. Resolve payer email.
  //    Priority: client.email → freelancer auth email.
  //    If neither is a real address, note it — we'll decide per-gateway below.
  let payerEmail = client?.email?.trim() ?? ''
  if (!payerEmail || !payerEmail.includes('@')) {
    const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(invoice.user_id)
    payerEmail = authUser?.user?.email?.trim() ?? ''
  }
  const hasValidEmail = payerEmail.includes('@') && payerEmail.includes('.')

  // 4. Detect country from the PAYER's IP — this is the request coming from
  //    the client's browser (or the freelancer's browser for previews).
  //    We never use profile.country because that's the freelancer's location.
  const hdrs = await headers()
  const rawIp =
    hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    hdrs.get('x-real-ip') ??
    null

  let payerCountry: string | null = null
  if (rawIp && rawIp !== '::1' && rawIp !== '127.0.0.1') {
    payerCountry = await getCountryFromIP(rawIp)
  }

  // 5. Route: Chapa only when payer is Ethiopian AND we have a real email.
  //    Without a valid email Chapa will reject with validation.email — fall
  //    back to Stripe which can work without one.
  const useChapa = isEthiopian(payerCountry) && hasValidEmail

  // ── Chapa ──────────────────────────────────────────────────────────────────
  if (useChapa) {
    const tx_ref     = `inv-${invoiceId.slice(0, 8)}-${generateToken().slice(0, 8)}`
    const nameParts  = clientName.trim().split(/\s+/)
    const first_name = nameParts[0]
    const last_name  = nameParts.length > 1 ? nameParts.slice(1).join(' ') : nameParts[0]

    try {
      const chapaRes = await initializeChapaPayment({
        amount:       String(invoice.amount),
        currency:     'ETB',
        email:        payerEmail,
        first_name,
        last_name,
        tx_ref,
        callback_url: `${appUrl}/api/webhooks/chapa`,
        return_url:   `${appUrl}/pay/${invoiceId}?paid=1`,
        customizations: {
          title:       projectTitle,
          description: `Invoice #${invoiceId.slice(0, 8).toUpperCase()}`,
        },
      })

      await supabaseAdmin
        .from('invoices')
        .update({ chapa_tx_ref: tx_ref })
        .eq('id', invoiceId)

      return { data: { url: chapaRes.data.checkout_url } }
    } catch (err: any) {
      // Surface the real Chapa error message so it's visible in the UI
      return { error: err.message ?? 'Chapa checkout failed' }
    }
  }

  // ── Stripe ─────────────────────────────────────────────────────────────────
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
  const currency    = (invoice.currency ?? 'USD').toLowerCase()

  try {
    const session = await stripe.checkout.sessions.create({
      customer:             stripeCustomerId,
      payment_method_types: ['card'],
      mode:                 'payment',
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency,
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

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'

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