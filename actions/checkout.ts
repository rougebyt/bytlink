'use server'

import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getStripe } from '@/lib/stripe'
import { isSupportedCurrency, isValidCurrencyAmount, toStripeUnitAmount } from '@/lib/currency'
import { generateToken } from '@/lib/utils'
import type { ActionResult, CheckoutResult } from '@/types'

const CHECKOUT_LEASE_MS = 30_000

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

// ─── Public Invoice Checkout (Stripe) ─────────────────────────────────────────

export async function initiatePublicCheckout(
  invoiceId: string
): Promise<ActionResult<CheckoutResult>> {
  const supabaseAdmin = createAdminClient()
  const now = new Date()
  const lockToken = generateToken()
  const lockUntil = new Date(now.getTime() + CHECKOUT_LEASE_MS).toISOString()

  // Atomically claim a short-lived lease on the invoice row so concurrent
  // requests cannot create multiple payable Stripe Checkout sessions.
  const { data: invoice, error: claimErr } = await supabaseAdmin
    .from('invoices')
    .update({
      checkout_locked_until: lockUntil,
      checkout_lock_token:   lockToken,
    })
    .eq('id', invoiceId)
    .neq('status', 'paid')
    .or(`checkout_locked_until.is.null,checkout_locked_until.lt.${now.toISOString()}`)
    .select(`
      id, amount, currency, status, user_id, stripe_session_id,
      project:projects(
        id, title,
        client:clients(id, name, email)
      )
    `)
    .maybeSingle()

  if (claimErr) {
    console.error('[stripe] failed to acquire checkout lease:', claimErr.message)
    return { error: 'Could not start checkout. Please try again.' }
  }

  if (!invoice) {
    const { data: existing } = await supabaseAdmin
      .from('invoices')
      .select('status')
      .eq('id', invoiceId)
      .maybeSingle()

    if (!existing) return { error: 'Invoice not found' }
    if (existing.status === 'paid') return { error: 'This invoice has already been paid' }
    return { error: 'Checkout is already in progress. Please try again in a few seconds.' }
  }

  let leaseReleased = false

  try {
    const currency = (invoice.currency ?? 'USD').toUpperCase()
    if (!isSupportedCurrency(currency)) {
      return { error: `Unsupported invoice currency: ${currency}` }
    }

    const numericAmount = Number(invoice.amount)
    if (!isValidCurrencyAmount(numericAmount, currency)) {
      return { error: 'Invalid invoice amount' }
    }

    const unitAmount   = toStripeUnitAmount(numericAmount, currency)
    const appUrl       = await getAppUrl()
    const client       = (invoice.project as any)?.client
    const projectTitle = (invoice.project as any)?.title ?? 'Project'

    const payerEmail = client?.email?.trim() ?? ''
    const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payerEmail)

    const stripe = getStripe()

    // Fail closed if an existing Stripe session cannot be verified/expired
    if (invoice.stripe_session_id) {
      let previous
      try {
        previous = await stripe.checkout.sessions.retrieve(invoice.stripe_session_id)
      } catch (err) {
        console.error('[stripe] failed to retrieve previous checkout session:', err)
        return { error: 'Unable to verify existing checkout session. Please try again.' }
      }

      if (previous.payment_status === 'paid') {
        return { error: 'This invoice has already been paid' }
      }
      if (previous.status === 'open') {
        try {
          await stripe.checkout.sessions.expire(invoice.stripe_session_id)
        } catch (err) {
          console.error('[stripe] failed to expire previous checkout session:', err)
          return { error: 'Unable to close existing checkout session. Please try again.' }
        }
      }
    }

    const session = await stripe.checkout.sessions.create({
      ...(hasValidEmail && { customer_email: payerEmail }),
      payment_method_types: ['card'],
      mode:                 'payment',
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency:    currency.toLowerCase(),
            unit_amount: unitAmount,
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
      },
    })

    if (!session.url) {
      try {
        await stripe.checkout.sessions.expire(session.id)
      } catch (expireErr) {
        console.error('[stripe] failed to expire session without URL:', session.id, expireErr)
      }
      return { error: 'Stripe did not return a checkout URL' }
    }

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from('invoices')
      .update({
        stripe_session_id:     session.id,
        checkout_locked_until: null,
        checkout_lock_token:   null,
      })
      .eq('id', invoiceId)
      .eq('checkout_lock_token', lockToken)
      .eq('amount', invoice.amount)
      .eq('currency', invoice.currency)
      .neq('status', 'paid')
      .select('id')
      .maybeSingle()

    if (updateErr || !updated) {
      try {
        await stripe.checkout.sessions.expire(session.id)
      } catch (expireErr) {
        console.error('[stripe] failed to expire unrecorded session:', session.id, expireErr)
      }
      if (updateErr) {
        return { error: 'Could not save checkout session' }
      }
      const { data: latest } = await supabaseAdmin
        .from('invoices')
        .select('status')
        .eq('id', invoiceId)
        .maybeSingle()
      if (latest?.status === 'paid') {
        return { error: 'This invoice has already been paid' }
      }
      return { error: 'Invoice details changed while preparing checkout. Please try again.' }
    }

    leaseReleased = true
    return { data: { url: session.url } }
  } catch (err: any) {
    console.error('[stripe] checkout failed:', err.message)
    return { error: err.message ?? 'Stripe checkout failed' }
  } finally {
    if (!leaseReleased) {
      try {
        await supabaseAdmin
          .from('invoices')
          .update({
            checkout_locked_until: null,
            checkout_lock_token:   null,
          })
          .eq('id', invoiceId)
          .eq('checkout_lock_token', lockToken)
      } catch (unlockErr) {
        console.error('[stripe] failed to release checkout lease:', unlockErr)
      }
    }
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
    return { error: 'No billing account found.' }
  }

  const appUrl = await getAppUrl()

  try {
    const stripe = getStripe()
    const session = await stripe.billingPortal.sessions.create({
      customer:   profile.stripe_customer_id,
      return_url: `${appUrl}/settings`,
    })
    return { data: { url: session.url } }
  } catch (err: any) {
    return { error: err.message ?? 'Could not open billing portal' }
  }
}
