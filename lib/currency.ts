export const SUPPORTED_CURRENCIES: readonly { code: string; label: string }[] = [
  { code: 'USD', label: 'USD — US Dollar'          },
  { code: 'EUR', label: 'EUR — Euro'                },
  { code: 'GBP', label: 'GBP — British Pound'      },
  { code: 'CAD', label: 'CAD — Canadian Dollar'    },
  { code: 'AUD', label: 'AUD — Australian Dollar'  },
  { code: 'CHF', label: 'CHF — Swiss Franc'        },
  { code: 'JPY', label: 'JPY — Japanese Yen'       },
  { code: 'SEK', label: 'SEK — Swedish Krona'      },
  { code: 'NOK', label: 'NOK — Norwegian Krone'    },
  { code: 'DKK', label: 'DKK — Danish Krone'       },
  { code: 'SGD', label: 'SGD — Singapore Dollar'   },
  { code: 'AED', label: 'AED — UAE Dirham'         },
  { code: 'SAR', label: 'SAR — Saudi Riyal'        },
  { code: 'KES', label: 'KES — Kenyan Shilling'    },
  { code: 'GHS', label: 'GHS — Ghanaian Cedi'      },
  { code: 'ZAR', label: 'ZAR — South African Rand' },
  { code: 'NGN', label: 'NGN — Nigerian Naira'     },
]

const SUPPORTED_CURRENCY_SET = new Set(SUPPORTED_CURRENCIES.map(c => c.code))

const ZERO_DECIMAL_CURRENCIES = new Set([
  'BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA',
  'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF',
])

const THREE_DECIMAL_CURRENCIES = new Set([
  'BHD', 'JOD', 'KWD', 'OMR', 'TND',
])

/** Returns true if the currency code is in the shared Stripe-supported allowlist. */
export function isSupportedCurrency(currency: string): boolean {
  return SUPPORTED_CURRENCY_SET.has(currency.trim().toUpperCase())
}

/** Returns the multiplier between major currency units and Stripe smallest units. */
export function getCurrencyMultiplier(currency: string): number {
  const code = currency.trim().toUpperCase()
  if (ZERO_DECIMAL_CURRENCIES.has(code)) return 1
  if (THREE_DECIMAL_CURRENCIES.has(code)) return 1000
  return 100
}

/** Converts a major-unit invoice amount (e.g. 10.50 USD, 1500 JPY) to Stripe smallest units. */
export function toStripeUnitAmount(amount: number, currency: string): number {
  return Math.round(amount * getCurrencyMultiplier(currency))
}

/** Converts Stripe smallest units back to major currency units. */
export function fromStripeUnitAmount(unitAmount: number, currency: string): number {
  return unitAmount / getCurrencyMultiplier(currency)
}

/** Returns expected fraction digits for formatting a currency. */
export function getCurrencyFractionDigits(currency: string): number {
  const code = currency.trim().toUpperCase()
  if (ZERO_DECIMAL_CURRENCIES.has(code)) return 0
  if (THREE_DECIMAL_CURRENCIES.has(code)) return 3
  return 2
}

/** Returns HTML number input step string matching the currency's smallest unit. */
export function getCurrencyStep(currency: string): string {
  const digits = getCurrencyFractionDigits(currency)
  if (digits === 0) return '1'
  if (digits === 3) return '0.001'
  return '0.01'
}

/** Validates that an amount is positive and aligns with the currency's decimal precision. */
export function isValidCurrencyAmount(amount: number, currency: string): boolean {
  if (!Number.isFinite(amount) || amount <= 0) return false
  const multiplier = getCurrencyMultiplier(currency)
  const scaled = amount * multiplier
  return Math.abs(scaled - Math.round(scaled)) < 1e-6 && Math.round(scaled) >= 1
}
