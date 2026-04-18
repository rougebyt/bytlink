import type { Metadata } from 'next'
import { DM_Sans, DM_Mono } from 'next/font/google'
import { UserProvider } from '@/components/providers/UserProvider'
import './globals.css'

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  weight: ['300', '400', '500', '600'],
})

const dmMono = DM_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  weight: ['400', '500'],
})

export const metadata: Metadata = {
  title: 'BytLink — Client Portal for Freelancers',
  description: 'Manage clients, projects, invoices, and files in one beautiful dark portal.',
  icons: {
    icon: [
      { url: '/favicon.ico',           sizes: 'any'   },
      { url: '/icon.png',              type: 'image/png', sizes: '32x32' },
    ],
    apple: '/apple-icon.png',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${dmSans.variable} ${dmMono.variable}`}>
      <body>
        <UserProvider>
          {children}
        </UserProvider>
      </body>
    </html>
  )
}