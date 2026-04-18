import { createHmac } from 'crypto'

export interface ChapaInitPayload {
  amount: string
  currency: string        // ETB for Ethiopian payers; kept flexible
  email: string
  first_name: string
  last_name: string
  tx_ref: string
  callback_url: string
  return_url: string
  customizations?: {
    title?: string
    description?: string
    logo?: string
  }
}

export interface ChapaInitResponse {
  message: string
  status: string
  data: {
    checkout_url: string
  }
}

export async function initializeChapaPayment(
  payload: ChapaInitPayload
): Promise<ChapaInitResponse> {
  const res = await fetch('https://api.chapa.co/v1/transaction/initialize', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Chapa init failed: ${text}`)
  }

  return res.json() as Promise<ChapaInitResponse>
}

/** Verify Chapa webhook HMAC-SHA256 hash */
export function verifyChapaWebhook(
  payload: string,
  signature: string
): boolean {
  // If no webhook secret is configured, skip verification in dev
  const secret = process.env.CHAPA_WEBHOOK_SECRET
  if (!secret) {
    console.warn('[chapa webhook] CHAPA_WEBHOOK_SECRET not set — skipping signature check')
    return true
  }
  const hash = createHmac('sha256', secret)
    .update(payload)
    .digest('hex')
  return hash === signature
}