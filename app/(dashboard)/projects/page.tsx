import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getProjectsWithError } from '@/actions/projects'
import { getClientsWithError } from '@/actions/clients'
import { ProjectsPageClient } from '@/components/projects/ProjectsPageClient'
import { LoadErrorBanner } from '@/components/shared/LoadErrorBanner'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { PLAN_LIMITS } from '@/types'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Projects' }

export default async function ProjectsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [
    { data: projects, error: projectsErr },
    { data: clients, error: clientsErr },
    { data: profile, error: profileErr },
  ] = await Promise.all([
    getProjectsWithError(),
    getClientsWithError(),
    supabase.from('profiles').select('plan').eq('id', user.id).single(),
  ])

  const plan = (profile?.plan ?? 'free') as keyof typeof PLAN_LIMITS
  const limit = PLAN_LIMITS[plan].projects
  const atLimit = limit !== Infinity && projects.length >= limit

  return (
    <Suspense fallback={<LoadingSpinner />}>
      {(projectsErr || clientsErr || profileErr) && (
        <LoadErrorBanner message="Could not load projects from the database. Please refresh and try again." />
      )}
      <ProjectsPageClient
        initialProjects={projects}
        clients={clients}
        plan={plan}
        projectLimit={limit}
        atLimit={atLimit}
      />
    </Suspense>
  )
}
