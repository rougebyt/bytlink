import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getClientsWithError } from '@/actions/clients'
import { ClientsPageClient } from '@/components/clients/ClientsPageClient'
import { LoadErrorBanner } from '@/components/shared/LoadErrorBanner'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { PLAN_LIMITS } from '@/types'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Clients' }

export default async function ClientsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: clients, error: clientsErr }, { data: profile, error: profileErr }] = await Promise.all([
    getClientsWithError(),
    supabase.from('profiles').select('plan').eq('id', user.id).single(),
  ])

  const plan = (profile?.plan ?? 'free') as keyof typeof PLAN_LIMITS
  const limit = PLAN_LIMITS[plan].clients
  const atLimit = limit !== Infinity && clients.length >= limit

  return (
    <Suspense fallback={<LoadingSpinner />}>
      {(clientsErr || profileErr) && (
        <LoadErrorBanner message="Could not load clients from the database. Please refresh and try again." />
      )}
      <ClientsPageClient
        initialClients={clients}
        plan={plan}
        clientLimit={limit}
        atLimit={atLimit}
      />
    </Suspense>
  )
}
