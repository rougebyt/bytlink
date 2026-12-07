import { headers } from 'next/headers'

/** Resolves the public application base URL from NEXT_PUBLIC_APP_URL or request headers. */
export async function getAppUrl(): Promise<string> {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, '')
  if (fromEnv?.startsWith('http://') || fromEnv?.startsWith('https://')) {
    return fromEnv
  }
  const hdrs = await headers()
  const host = hdrs.get('x-forwarded-host') ?? hdrs.get('host') ?? 'localhost:3000'
  const proto = hdrs.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}
