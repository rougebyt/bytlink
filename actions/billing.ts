'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getStripe } from '@/lib/stripe'
import { getAppUrl } from '@/lib/app-url'
import { PAID_PLAN_META, getPriceIdForPlan, isPaidPlan } from '@/lib/billing'
import { syncSubscriptionToProfile } from '@/lib/subscription-sync'
import type { ActionResult, CheckoutResult, PaidPlan, Plan } from '@/types'

function revalidatePlanPaths() {
  revalidatePath('/settings')
  revalidatePath('/dashboard')
  revalidatePath('/clients')
  revalidatePath('/projects')
  revalidatePath('/files')
}

async function ensureFreelancerStripeCustomer(params: {
  supabaseAdmin: ReturnType<typeof createAdminClient>
  userId: string
  email?: string | null
  fullName?: string | null
  existingCustomerId?: string | null
}): Promise<string> {
  const { supabaseAdmin, userId, email, fullName, existingCustomerId } = params
  if (existingCustomerId) return existingCustomerId

  const stripe = getStripe()
  const customer = await stripe.customers.create({
    ...(email && { email }),
    ...(fullName && { name: fullName }),
    metadata: { supabase_user_id: userId },
  })

  const { data: saved } = await supabaseAdmin
    .from('profiles')
    .update({ stripe_customer_id: customer.id })
    .eq('id', userId)
    .is('stripe_customer_id', null)
    .select('stripe_customer_id')
    .maybeSingle()

  if (saved?.stripe_customer_id) {
    return saved.stripe_customer_id
  }

  // Concurrent request already persisted a customer ID; re-read authoritative ID
  const { data: latest } = await supabaseAdmin
    .from('profiles')
    .select('stripe_customer_id')
    .eq('id', userId)
    .single()

  return latest?.stripe_customer_id ?? customer.id
}

/** Starts a Stripe Subscription Checkout session for upgrading from Free to Pro/Agency. */
export async function createSubscriptionCheckout(
  plan: PaidPlan
): Promise<ActionResult<{ url?: string; plan?: Plan }>> {
  if (!isPaidPlan(plan)) {
    return { error: 'Invalid subscription plan' }
  }

  const priceId = getPriceIdForPlan(plan)
  if (!priceId) {
    return {
      error: `${PAID_PLAN_META[plan].name} plan billing is not configured (${PAID_PLAN_META[plan].envVar} is missing).`,
    }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const supabaseAdmin = createAdminClient()
  const { data: profile, error: profileErr } = await supabaseAdmin
    .from('profiles')
    .select('id, full_name, plan, stripe_customer_id, stripe_subscription_id')
    .eq('id', user.id)
    .single()

  if (profileErr || !profile) {
    return { error: 'Profile not found' }
  }

  const stripe = getStripe()
  const appUrl = await getAppUrl()

  // If the user already has a non-canceled subscription, handle via plan change or portal
  if (profile.stripe_subscription_id) {
    try {
      const existingSub = await stripe.subscriptions.retrieve(profile.stripe_subscription_id)
      if (['active', 'trialing', 'past_due'].includes(existingSub.status)) {
        return changeSubscriptionPlan(plan)
      }
    } catch (err) {
      console.warn('[billing] could not retrieve prior subscription, continuing with checkout:', err)
    }
  }

  try {
    const customerId = await ensureFreelancerStripeCustomer({
      supabaseAdmin,
      userId: user.id,
      email: user.email,
      fullName: profile.full_name,
      existingCustomerId: profile.stripe_customer_id,
    })

    const session = await stripe.checkout.sessions.create({
      customer:             customerId,
      client_reference_id:  user.id,
      mode:                 'subscription',
      allow_promotion_codes: true,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${appUrl}/settings?billing=success`,
      cancel_url:  `${appUrl}/settings?billing=canceled`,
      metadata: {
        supabase_user_id: user.id,
        target_plan:      plan,
      },
      subscription_data: {
        metadata: {
          supabase_user_id: user.id,
          target_plan:      plan,
        },
      },
    })

    if (!session.url) {
      return { error: 'Stripe did not return a checkout URL' }
    }

    return { data: { url: session.url } }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Subscription checkout failed'
    console.error('[billing] createSubscriptionCheckout failed:', message)
    return { error: message }
  }
}

/** Switches an active paid subscription between Pro and Agency with proration. */
export async function changeSubscriptionPlan(
  targetPlan: PaidPlan
): Promise<ActionResult<{ plan: Plan; url?: string }>> {
  if (!isPaidPlan(targetPlan)) {
    return { error: 'Invalid target plan' }
  }

  const newPriceId = getPriceIdForPlan(targetPlan)
  if (!newPriceId) {
    return {
      error: `${PAID_PLAN_META[targetPlan].name} plan billing is not configured (${PAID_PLAN_META[targetPlan].envVar} is missing).`,
    }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }

  const supabaseAdmin = createAdminClient()
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('plan, stripe_subscription_id, subscription_cancel_at_period_end')
    .eq('id', user.id)
    .single()

  if (!profile?.stripe_subscription_id) {
    const checkout = await createSubscriptionCheckout(targetPlan)
    if (checkout.error) return { error: checkout.error }
    return { data: { plan: profile?.plan ?? 'free', url: checkout.data?.url } }
  }

  try {
    const stripe = getStripe()
    const subscription = await stripe.subscriptions.retrieve(profile.stripe_subscription_id)

    if (subscription.status === 'canceled' || subscription.status === 'incomplete_expired') {
      const checkout = await createSubscriptionCheckout(targetPlan)
      if (checkout.error) return { error: checkout.error }
      return { data: { plan: 'free', url: checkout.data?.url } }
    }

    if (subscription.status !== 'active' && subscription.status !== 'trialing') {
      return { error: 'Please resolve your current subscription payment in the billing portal first.' }
    }

    const firstItem = subscription.items.data[0]
    if (!firstItem) {
      return { error: 'Subscription has no active plan item to update' }
    }

    if (firstItem.price.id === newPriceId && !subscription.cancel_at_period_end) {
      return { error: `You are already on the ${PAID_PLAN_META[targetPlan].name} plan.` }
    }

    const updatedSub = await stripe.subscriptions.update(subscription.id, {
      items: [{ id: firstItem.id, price: newPriceId }],
      cancel_at_period_end: false,
      proration_behavior:   'create_prorations',
      metadata: {
        ...subscription.metadata,
        supabase_user_id: user.id,
        target_plan:      targetPlan,
      },
    })

    const syncResult = await syncSubscriptionToProfile(supabaseAdmin, updatedSub, {
      userId: user.id,
      fallbackPlan: targetPlan,
    })

    if (syncResult.error) {
      return { error: syncResult.error }
    }

    revalidatePlanPaths()
    return { data: { plan: targetPlan } }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Could not update subscription plan'
    console.error('[billing] changeSubscriptionPlan failed:', message)
    return { error: message }
  }
}
