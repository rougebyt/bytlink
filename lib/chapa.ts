import { createHmac } from 'crypto'

// ─── Per Chapa docs: https://developer.chapa.co/integrations/accept-payments
//
// Required:  amount, currency (ETB or USD)
// Optional:  everything else including email, first_name, last_name
//
// customization must be a nested object — NOT bracket notation like
// "customization[title]" which is PHP/form-encoded syntax, not JSON.

export interface ChapaInitPayload {
  amount: string
  currency: 'ETB' | 'USD'
  tx_ref: string
  callback_url: string
  return_url: string
  // Optional
  email?: string
  first_name?: string
  last_name?: string
  phone_number?: string
  customization?: {
    title?: string
    description?: string
    logo?: string
  }
  meta?: {
    hide_receipt?: boolean
    disable_phone_edit?: boolean
    custom_receipt_enabled?: boolean
    payment_reason?: string
    invoices?: Array<{ key: string; value: string }>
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

  // Read body once regardless of status
  const text = await res.text()

  if (!res.ok) {
    throw new Error(`Chapa HTTP ${res.status}: ${text}`)
  }

  let data: ChapaInitResponse
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error(`Chapa returned non-JSON: ${text}`)
  }

  if (data.status !== 'success' || !data.data?.checkout_url) {
    throw new Error(`Chapa: ${data.message ?? 'Unknown error'}`)
  }

  return data
}

// ─── Webhook verification ─────────────────────────────────────────────────────

export function verifyChapaWebhook(payload: string, signature: string): boolean {
  const secret = process.env.CHAPA_WEBHOOK_SECRET
  if (!secret) {
    console.warn('[chapa webhook] CHAPA_WEBHOOK_SECRET not set — skipping verification')
    return true
  }
  const hash = createHmac('sha256', secret).update(payload).digest('hex')
  return hash === signature
}