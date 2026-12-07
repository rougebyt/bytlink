import type { PaidPlan, Plan } from '@/types'

export const PAID_PLAN_META: Record<PaidPlan, { name: string; priceLabel: string; envVar: string }> = {
  pro:    { name: 'Pro',    priceLabel: '$29/mo', envVar: 'STRIPE_PRO_PRICE_ID' },
  agency: { name: 'Agency', priceLabel: '$59/mo', envVar: 'STRIPE_AGENCY_PRICE_ID' },
}

export function isPaidPlan(value: string | null | undefined): value is PaidPlan {
  return value === 'pro' || value === 'agency'
}

/** Resolves the configured Stripe Price ID for a paid plan. */
export function getPriceIdForPlan(plan: PaidPlan): string | null {
  const raw = plan === 'pro'
    ? process.env.STRIPE_PRO_PRICE_ID
    : process.env.STRIPE_AGENCY_PRICE_ID
  const trimmed = raw?.trim()
  return trimmed || null
}

/** Maps a Stripe Price ID back to a BytLink plan tier. */
export function getPlanForPriceId(priceId: string | null | undefined): PaidPlan | null {
  if (!priceId) return null
  const proId = getPriceIdForPlan('pro')
  const agencyId = getPriceIdForPlan('agency')
  if (proId && priceId === proId) return 'pro'
  if (agencyId && priceId === agencyId) return 'agency'
  return null
}

/** Determines the effective Profile plan from a Stripe subscription status and price ID. */
export function resolvePlanFromSubscription(params: {
  status: string
  priceId?: string | null
  fallbackPlan?: Plan | null
}): Plan {
  const { status, priceId, fallbackPlan } = params
  if (status === 'active' || status === 'trialing' || status === 'past_due') {
    const mapped = getPlanForPriceId(priceId)
    if (mapped) return mapped
    if (fallbackPlan && isPaidPlan(fallbackPlan)) return fallbackPlan
  }
  return 'free'
}
