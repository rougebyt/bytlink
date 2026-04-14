'use server'

export async function getCountryFromIP(ip: string): Promise<string | null> {
  try {
    const res = await fetch(`https://ipapi.co/${ip}/country_name/`, {
      next: { revalidate: 3600 },
    })
    if (!res.ok) return null
    const country = await res.text()
    return country.trim()
  } catch {
    return null
  }
}

export function isEthiopian(country: string | null): boolean {
  return country === 'Ethiopia'
}
