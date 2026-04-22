import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'

const fontSans = Geist({
  variable: '--font-sans',
  subsets: ['latin'],
})

const fontMono = Geist_Mono({
  variable: '--font-mono',
  subsets: ['latin'],
})

// Safely build the metadataBase URL — ensure it always has a protocol prefix
function buildBaseUrl(): URL {
  const raw = (process.env.NEXT_PUBLIC_APP_URL ?? '').trim()
  const withProtocol = raw.startsWith('http://') || raw.startsWith('https://')
    ? raw
    : raw ? `https://${raw}` : 'http://localhost:3000'
  return new URL(withProtocol)
}

export const metadata: Metadata = {
  title: 'BytLink',
  description: 'The freelancer client portal that just works.',
  metadataBase: buildBaseUrl(),
  openGraph: {
    title: 'BytLink — The freelancer client portal that just works',
    description:
      'Manage clients, projects, files, and invoices. Share a portal link — clients see everything without signing up.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BytLink',
    description: 'The freelancer client portal that just works.',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${fontSans.variable} ${fontMono.variable}`}>
        {children}
      </body>
    </html>
  )
}