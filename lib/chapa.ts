import { createHmac } from 'crypto'

export interface ChapaInitPayload {
  amount: string
  currency: 'ETB' | 'USD'
  tx_ref: string
  callback_url: string
  return_url: string
  // All optional per Chapa docs
  email?: string
  first_name?: string
  last_name?: string
  phone_number?: string
  customization?: {
    title?: string        // max 16 chars, only [a-z0-9 \-_.] (case insensitive)
    description?: string  // same charset, no explicit max but keep it short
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
  data: { checkout_url: string }
}

/**
 * Sanitize a string for Chapa's customization fields.
 * Allowed: letters, numbers, hyphens, underscores, spaces, dots.
 * Everything else (em dashes, #, !, etc.) is stripped/replaced.
 */
export function sanitizeChapaText(text: string, maxLen: number): string {
  return text
    .replace(/[—–]/g, '-')           // typographic dashes → hyphen
    .replace(/[^\w\s.\-]/g, '')      // strip anything not in [a-z0-9 _ . -]
    .replace(/\s+/g, ' ')            // collapse whitespace
    .trim()
    .slice(0, maxLen)
    .trim()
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
    throw new Error(`Chapa: ${typeof data.message === 'string' ? data.message : JSON.stringify(data.message)}`)
  }

  return data
}

export function verifyChapaWebhook(payload: string, signature: string): boolean {
  const secret = process.env.CHAPA_WEBHOOK_SECRET
  if (!secret) {
    console.warn('[chapa webhook] CHAPA_WEBHOOK_SECRET not set — skipping verification')
    return true
  }
  const hash = createHmac('sha256', secret).update(payload).digest('hex')
  return hash === signature
}