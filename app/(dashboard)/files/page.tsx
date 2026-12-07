import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getAllFilesWithError, getStorageUsageBytes } from '@/actions/files'
import { FilesPageClient } from '@/components/files/FilesPageClient'
import { LoadErrorBanner } from '@/components/shared/LoadErrorBanner'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { PLAN_LIMITS } from '@/types'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Files' }

export default async function FilesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: files, error: filesErr }, usedBytes, { data: profile, error: profileErr }] = await Promise.all([
    getAllFilesWithError(),
    getStorageUsageBytes(),
    supabase.from('profiles').select('plan').eq('id', user.id).single(),
  ])

  const plan = (profile?.plan ?? 'free') as keyof typeof PLAN_LIMITS
  const limitBytes = PLAN_LIMITS[plan].storageMB * 1024 * 1024

  return (
    <Suspense fallback={<LoadingSpinner />}>
      {(filesErr || profileErr) && (
        <LoadErrorBanner message="Could not load files from the database. Please refresh and try again." />
      )}
      <FilesPageClient
        initialFiles={files}
        usedBytes={usedBytes}
        limitBytes={limitBytes}
        plan={plan}
      />
    </Suspense>
  )
}
