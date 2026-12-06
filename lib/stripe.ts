import Stripe from 'stripe'

let cachedStripe: Stripe | null = null

/** Lazily initializes and returns the configured Stripe client. */
export function getStripe(): Stripe {
  if (cachedStripe) return cachedStripe

  const secretKey = process.env.STRIPE_SECRET_KEY
  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY is not configured')
  }

  cachedStripe = new Stripe(secretKey, {
    apiVersion: '2025-02-24.acacia',
    typescript: true,
  })
  return cachedStripe
}
