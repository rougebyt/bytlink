import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Sidebar } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'
import { UserProvider } from '@/components/providers/UserProvider'

export const metadata: Metadata = {
  title: {
    default: 'Dashboard | BytLink',
    template: '%s | BytLink',
  },
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Redirect to onboarding if country not set yet (kept from original)
  const { data: profile } = await supabase
    .from('profiles')
    .select('country')
    .eq('id', user.id)
    .single()

  if (!profile?.country) redirect('/onboarding')

  return (
    <UserProvider>
      {/*
        height: 100vh + overflow: hidden on the outer shell means the sidebar
        and topbar never scroll out of view — only <main> scrolls independently.
      */}
      <div style={{
        display: 'flex',
        height: '100vh',
        overflow: 'hidden',
        background: 'var(--bg)',
      }}>
        {/* Sidebar — full height, fixed in place */}
        <Sidebar />

        {/* Right column */}
        <div style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          minWidth: 0,
        }}>
          {/* Topbar — pinned to top of right column */}
          <Topbar />

          {/* Main content — this is the only thing that scrolls */}
          <main
            className="dashboard-layout-content"
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '28px 32px',
            }}
          >
            {children}
          </main>
        </div>
      </div>
    </UserProvider>
  )
}