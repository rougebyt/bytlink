import { headers } from 'next/headers'

/**
 * Detect the payer's country using production-grade sources in priority order:
 *
 * 1. x-vercel-ip-country  — Vercel injects this on every edge request at zero
 *    latency with no rate limit. Returns an ISO 3166-1 alpha-2 code (e.g. "ET").
 *    This is the only source needed in production.
 *
 * 2. cf-ipcountry          — Cloudflare equivalent, same format.
 *
 * 3. ipapi.co              — Free IP lookup API. Used ONLY when running locally
 *    (no Vercel/CF headers present). Has rate limits; never relied on in prod.
 *
 * Returns the full country name ("Ethiopia", "United States", etc.) so the
 * existing isEthiopian() check keeps working unchanged.
 */

// ISO 3166-1 alpha-2 → full country name for the countries we care about routing.
// Covers all African markets + major global ones. Falls back to the code itself
// for anything not in the map (Stripe handles it fine; only Chapa needs "Ethiopia").
const ISO2_TO_NAME: Record<string, string> = {
  ET: 'Ethiopia',
  US: 'United States',
  GB: 'United Kingdom',
  DE: 'Germany',
  FR: 'France',
  CA: 'Canada',
  AU: 'Australia',
  IN: 'India',
  NG: 'Nigeria',
  KE: 'Kenya',
  GH: 'Ghana',
  ZA: 'South Africa',
  EG: 'Egypt',
  TZ: 'Tanzania',
  UG: 'Uganda',
  RW: 'Rwanda',
  SD: 'Sudan',
  SO: 'Somalia',
  ER: 'Eritrea',
  DJ: 'Djibouti',
  AE: 'United Arab Emirates',
  SA: 'Saudi Arabia',
  CN: 'China',
  JP: 'Japan',
  BR: 'Brazil',
  MX: 'Mexico',
  NL: 'Netherlands',
  SE: 'Sweden',
  NO: 'Norway',
  SG: 'Singapore',
}

function codeToName(code: string): string {
  return ISO2_TO_NAME[code.toUpperCase()] ?? code
}

/**
 * Reads country from the current request headers.
 * Call this from a Server Action or Route Handler — never from client code.
 */
export async function getPayerCountry(): Promise<string | null> {
  try {
    const hdrs = await headers()

    // ── 1. Vercel (production) ─────────────────────────────────────────────
    const vercelCountry = hdrs.get('x-vercel-ip-country')
    if (vercelCountry && vercelCountry.length === 2) {
      return codeToName(vercelCountry)
    }

    // ── 2. Cloudflare (if proxied through CF) ──────────────────────────────
    const cfCountry = hdrs.get('cf-ipcountry')
    if (cfCountry && cfCountry.length === 2 && cfCountry !== 'XX') {
      return codeToName(cfCountry)
    }

    // ── 3. ipapi.co (local development fallback only) ──────────────────────
    const ip =
      hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() ??
      hdrs.get('x-real-ip') ??
      null

    // Skip loopback — can't look up localhost
    if (!ip || ip === '::1' || ip === '127.0.0.1' || ip.startsWith('192.168.') || ip.startsWith('10.')) {
      return null
    }

    const res = await fetch(`https://ipapi.co/${ip}/country_name/`, {
      signal: AbortSignal.timeout(2000), // 2s max — don't block checkout
    })
    if (!res.ok) return null
    const name = (await res.text()).trim()
    return name || null
  } catch {
    return null
  }
}

/** Legacy wrapper kept for any call sites that pass an IP string directly */
export async function getCountryFromIP(ip: string): Promise<string | null> {
  if (!ip || ip === '::1' || ip === '127.0.0.1') return null
  try {
    const res = await fetch(`https://ipapi.co/${ip}/country_name/`, {
      signal: AbortSignal.timeout(2000),
    })
    if (!res.ok) return null
    return (await res.text()).trim() || null
  } catch {
    return null
  }
}

export function isEthiopian(country: string | null): boolean {
  if (!country) return false
  const c = country.trim().toLowerCase()
  return c === 'ethiopia' || c === 'et'
}