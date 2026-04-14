export interface ChapaInitPayload {
  amount: string
  currency: 'ETB'
  email: string
  first_name: string
  last_name: string
  tx_ref: string
  callback_url: string
  return_url: string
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

/** Verify Chapa webhook hash */
export function verifyChapaWebhook(
  payload: string,
  signature: string
): boolean {
  const crypto = require('crypto') as typeof import('crypto')
  const hash = crypto
    .createHmac('sha256', process.env.CHAPA_WEBHOOK_SECRET!)
    .update(payload)
    .digest('hex')
  return hash === signature
}
