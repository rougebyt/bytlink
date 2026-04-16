import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import { getClients } from '@/actions/clients'
import { ClientsPageClient } from '@/components/clients/ClientsPageClient'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { PLAN_LIMITS } from '@/types'

export const dynamic = 'force-dynamic'

export default async function ClientsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const [clients, { data: profile }] = await Promise.all([
    getClients(),
    supabase.from('profiles').select('plan').eq('id', user!.id).single(),
  ])

  const plan = (profile?.plan ?? 'free') as keyof typeof PLAN_LIMITS
  const limit = PLAN_LIMITS[plan].clients
  const atLimit = limit !== Infinity && clients.length >= limit

  return (
    <Suspense fallback={<LoadingSpinner />}>
      <ClientsPageClient
        initialClients={clients}
        plan={plan}
        clientLimit={limit}
        atLimit={atLimit}
      />
    </Suspense>
  )
}