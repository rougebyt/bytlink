// TODO Phase 4 — verify Stripe signature, update invoice status, log to webhook_logs
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  // TODO:
  // 1. const sig = req.headers.get('stripe-signature')
  // 2. const body = await req.text()
  // 3. const event = stripe.webhooks.constructEvent(body, sig, STRIPE_WEBHOOK_SECRET)
  // 4. if event.type === 'checkout.session.completed' → update invoice.status = 'paid'
  // 5. log raw payload to webhook_logs table

  return NextResponse.json({ received: true })
}
