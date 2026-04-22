import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Sidebar } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'
import { UserProvider } from '@/components/providers/UserProvider'

export const metadata: Metadata = {
  title: 'Dashboard — BytLink',
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  return (
    <UserProvider>
      <div style={{
        display: 'flex',
        minHeight: '100vh',
        background: 'var(--bg)',
      }}>
        {/* Sidebar — hidden on mobile via CSS */}
        <div style={{ flexShrink: 0 }} className="sidebar-wrapper">
          <Sidebar />
        </div>

        {/* Main */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <Topbar />

          <main
            className="dashboard-layout-content"
            style={{
              flex: 1,
              padding: '28px 32px',
              overflowY: 'auto',
            }}
          >
            {children}
          </main>
        </div>
      </div>

      {/* Mobile bottom nav */}
      <style>{`
        @media (max-width: 768px) {
          .sidebar-wrapper {
            display: none;
          }
        }
      `}</style>
    </UserProvider>
  )
}