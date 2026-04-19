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

// ─── Unified checkout ─────────────────────────────────────────────────────────

export async function initiatePublicCheckout(
  invoiceId: string
): Promise<ActionResult<CheckoutResult>> {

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

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('stripe_customer_id, full_name')
    .eq('id', invoice.user_id)
    .single()

  const appUrl       = await getAppUrl()
  const client       = (invoice.project as any)?.client
  const projectTitle = (invoice.project as any)?.title ?? 'Project'
  const clientName   = client?.name?.trim() || profile?.full_name || 'Client'

  // ── Payer email (MUST be from the CLIENT for Chapa) ───────────────────────
  const payerEmail = client?.email?.trim() ?? ''

  // Very strict check (matches Chapa's Laravel validator)
  const hasValidEmail = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/i.test(payerEmail)

  const payerCountry = await getPayerCountry()
  const isET         = isEthiopian(payerCountry)

  // Only use Chapa if we have a REAL client email
  if (!isET || !hasValidEmail) {
    const reason = !isET
      ? `Country detected: ${payerCountry || 'unknown'} (not Ethiopia)`
      : `Client email is missing or invalid ("${payerEmail}")`
    return { error: `Chapa skipped → ${reason}. Using Stripe instead.` }
  }

  // ── Chapa path ─────────────────────────────────────────────────────────────
  const tx_ref     = `inv-${invoiceId.slice(0, 8)}-${generateToken().slice(0, 8)}`
  const nameParts  = clientName.split(/\s+/)
  const first_name = nameParts[0]
  const last_name  = nameParts.length > 1 ? nameParts.slice(1).join(' ') : first_name

  try {
    const chapaRes = await initializeChapaPayment({
      amount:       String(invoice.amount),
      currency:     'ETB',
      email:        payerEmail,           // ← now guaranteed valid client email
      first_name,
      last_name,
      // phone_number is optional but highly recommended by Chapa
      // (add phone field to clients table later if you want)
      tx_ref,
      callback_url: `${appUrl}/api/webhooks/chapa`,
      return_url:   `${appUrl}/pay/${invoiceId}?paid=1`,
      customizations: {                    // ← singular "customization" (official docs)
        title:       `Invoice — ${projectTitle}`,
        description: `Invoice #${invoiceId.slice(0, 8).toUpperCase()}`,
      },
    })

    await supabaseAdmin
      .from('invoices')
      .update({ chapa_tx_ref: tx_ref })
      .eq('id', invoiceId)

    return { data: { url: chapaRes.data.checkout_url } }
  } catch (err: any) {
    return { error: `Chapa init failed: ${err.message}` }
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