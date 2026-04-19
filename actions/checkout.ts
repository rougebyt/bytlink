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

  // ── Resolve payer email (client first, freelancer as fallback) ─────────────
  let payerEmail = client?.email?.trim() ?? ''

  if (!payerEmail || !payerEmail.includes('@')) {
    const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(invoice.user_id)
    payerEmail = authUser?.user?.email?.trim() ?? ''
  }

  // Chapa is very strict — this regex matches exactly what their validation.email expects
  const hasValidEmail = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/i.test(payerEmail)

  const payerCountry = await getPayerCountry()
  const useChapa     = isEthiopian(payerCountry) && hasValidEmail

  // ── Debug info (you will see this in the browser if Chapa is skipped) ──────
  if (!useChapa) {
    const reason = !isEthiopian(payerCountry)
      ? `Country detected as "${payerCountry || 'unknown'}" (not Ethiopia)`
      : `Client/freelancer email is invalid or missing ("${payerEmail}")`
    return { error: `Chapa skipped → ${reason}. Falling back to Stripe.` }
  }

  // ── Chapa (Ethiopian payer with valid email) ───────────────────────────────
  const tx_ref     = `inv-${invoiceId.slice(0, 8)}-${generateToken().slice(0, 8)}`
  const nameParts  = clientName.trim().split(/\s+/)
  const first_name = nameParts[0]
  const last_name  = nameParts.length > 1 ? nameParts.slice(1).join(' ') : nameParts[0]

  try {
    const chapaRes = await initializeChapaPayment({
      amount:       String(invoice.amount),
      currency:     'ETB',
      email:        payerEmail,                    // ← guaranteed valid
      first_name,
      last_name,
      tx_ref,
      callback_url: `${appUrl}/api/webhooks/chapa`,
      return_url:   `${appUrl}/pay/${invoiceId}?paid=1`,
      customizations: {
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