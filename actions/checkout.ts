'use server'

import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { stripe } from '@/lib/stripe'
import { initializeChapaPayment } from '@/lib/chapa'
import { getPayerCountry, isEthiopian } from '@/lib/geo'
import { generateToken } from '@/lib/utils'
import type { ActionResult, CheckoutResult } from '@/types'

const supabaseAdmin = createAdminClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

async function getAppUrl(): Promise<string> {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (fromEnv && (fromEnv.startsWith('http://') || fromEnv.startsWith('https://'))) {
    return fromEnv
  }
  const hdrs = await headers()
  const host = hdrs.get('x-forwarded-host') ?? hdrs.get('host') ?? 'localhost:3000'
  const proto = hdrs.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}

export async function initiatePublicCheckout(
  invoiceId: string
): Promise<ActionResult<CheckoutResult>> {

  const { data: invoice, error: invErr } = await supabaseAdmin
    .from('invoices')
    .select(`
      id, amount, currency, status, user_id,
      project:projects(
        id, title,
        client:clients(id, name, phone)
      )
    `)
    .eq('id', invoiceId)
    .single()

  if (invErr || !invoice) return { error: 'Invoice not found' }
  if (invoice.status === 'paid') return { error: 'This invoice has already been paid' }

  const appUrl = await getAppUrl()
  const client = (invoice.project as any)?.client
  const projectTitle = (invoice.project as any)?.title ?? 'Project'

  const payerCountry = await getPayerCountry()

  if (isEthiopian(payerCountry)) {
    const tx_ref = `inv-${invoiceId.slice(0, 8)}-${generateToken().slice(0, 8)}`

    // Use client's phone if available, else fallback to a test Ethiopian number
    let phone_number = client?.phone?.trim()
    if (!phone_number) {
      phone_number = '251911234567'   // ← Change this to a real test number
    }

    try {
      const chapaRes = await initializeChapaPayment({
        amount:       String(invoice.amount),
        currency:     'ETB',
        phone_number,                    // ← Using phone_number as in your doc example
        tx_ref,
        callback_url: `${appUrl}/api/webhooks/chapa`,
        return_url:   `${appUrl}/pay/${invoiceId}?paid=1`,
        // Do NOT send email, first_name, last_name, or customization for now
      })

      await supabaseAdmin
        .from('invoices')
        .update({ chapa_tx_ref: tx_ref })
        .eq('id', invoiceId)

      return { data: { url: chapaRes.data.checkout_url } }
    } catch (err: any) {
      console.error('Chapa Error Details:', err.message)
      return { error: `Chapa init failed: ${err.message}` }
    }
  }

  // Stripe fallback (for non-Ethiopian or when Chapa fails)
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('stripe_customer_id')
    .eq('id', invoice.user_id)
    .single()

  let stripeCustomerId = profile?.stripe_customer_id ?? null
  const clientName = client?.name?.trim() || 'Client'

  if (!stripeCustomerId) {
    const customer = await stripe.customers.create({
      name: clientName,
      metadata: { supabase_user_id: invoice.user_id },
    })
    stripeCustomerId = customer.id
    await supabaseAdmin
      .from('profiles')
      .update({ stripe_customer_id: stripeCustomerId })
      .eq('id', invoice.user_id)
  }

  const amountCents = Math.round(Number(invoice.amount) * 100)
  const currency = (invoice.currency ?? 'USD').toLowerCase()

  try {
    const session = await stripe.checkout.sessions.create({
      customer: stripeCustomerId,
      payment_method_types: ['card'],
      mode: 'payment',
      line_items: [{
        quantity: 1,
        price_data: {
          currency,
          unit_amount: amountCents,
          product_data: {
            name: `Invoice — ${projectTitle}`,
            description: `Invoice #${invoiceId.slice(0, 8).toUpperCase()}`,
          },
        },
      }],
      success_url: `${appUrl}/pay/${invoiceId}?paid=1`,
      cancel_url: `${appUrl}/pay/${invoiceId}`,
      metadata: { invoice_id: invoiceId, user_id: invoice.user_id },
    })

    await supabaseAdmin
      .from('invoices')
      .update({ stripe_session_id: session.id })
      .eq('id', invoiceId)

    return { data: { url: session.url! } }
  } catch (err: any) {
    return { error: `Stripe checkout failed: ${err.message}` }
  }
}

// Customer Portal remains unchanged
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
      customer: profile.stripe_customer_id,
      return_url: `${appUrl}/settings`,
    })
    return { data: { url: session.url } }
  } catch (err: any) {
    return { error: err.message ?? 'Could not open billing portal' }
  }
}