import type Stripe from 'stripe'
import type { createAdminClient } from '@/lib/supabase/admin'
import { isPaidPlan, resolvePlanFromSubscription } from '@/lib/billing'
import type { Plan } from '@/types'

/**
 * Syncs a Stripe Subscription object onto the matching `profiles` row.
 * Intended for trusted server-only paths (Stripe webhooks & billing actions).
 */
export async function syncSubscriptionToProfile(
  supabaseAdmin: ReturnType<typeof createAdminClient>,
  subscription: Stripe.Subscription,
  options?: { userId?: string | null; fallbackPlan?: Plan | null }
): Promise<{ error?: string }> {
  const customerId =
    typeof subscription.customer === 'string'
      ? subscription.customer
      : subscription.customer?.id ?? null

  const priceId = subscription.items?.data?.[0]?.price?.id ?? null
  const metadataPlan = isPaidPlan(subscription.metadata?.target_plan)
    ? subscription.metadata.target_plan
    : null

  // Resolve target profile by userId, stripe_subscription_id, or stripe_customer_id
  let profileId = options?.userId ?? subscription.metadata?.supabase_user_id ?? null

  if (!profileId) {
    const { data: bySub } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('stripe_subscription_id', subscription.id)
      .maybeSingle()
    profileId = bySub?.id ?? null
  }

  if (!profileId && customerId) {
    const { data: byCustomer } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('stripe_customer_id', customerId)
      .maybeSingle()
    profileId = byCustomer?.id ?? null
  }

  if (!profileId) {
    return { error: `No matching profile found for subscription ${subscription.id}` }
  }

  const nextPlan = resolvePlanFromSubscription({
    status: subscription.status,
    priceId,
    fallbackPlan: options?.fallbackPlan ?? metadataPlan,
  })

  const periodEndIso =
    typeof subscription.current_period_end === 'number'
      ? new Date(subscription.current_period_end * 1000).toISOString()
      : null

  const { error } = await supabaseAdmin
    .from('profiles')
    .update({
      plan:                              nextPlan,
      ...(customerId && { stripe_customer_id: customerId }),
      stripe_subscription_id:            subscription.status === 'canceled' ? null : subscription.id,
      subscription_status:               subscription.status,
      subscription_current_period_end:   periodEndIso,
      subscription_cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
    })
    .eq('id', profileId)

  if (error) {
    return { error: error.message }
  }

  return {}
}
