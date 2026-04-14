// TODO Phase 4 — detect country, route to Stripe or Chapa
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  // TODO:
  // 1. Parse invoiceId from body
  // 2. Fetch invoice + user profile (country) from Supabase
  // 3. Detect country from profile; fallback to IP via getCountryFromIP()
  // 4. if Ethiopia → initializeChapaPayment() → return { url: checkout_url }
  //    else        → stripe.checkout.sessions.create() → return { url: session.url }
  // 5. Store tx ref / session id on invoice row

  return NextResponse.json({ error: 'Not implemented yet — Phase 4' }, { status: 501 })
}
