import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import { getAllFiles, getStorageUsageBytes } from '@/actions/files'
import { FilesPageClient } from '@/components/files/FilesPageClient'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'
import { PLAN_LIMITS } from '@/types'

export const dynamic = 'force-dynamic'

export default async function FilesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const [files, usedBytes, { data: profile }] = await Promise.all([
    getAllFiles(),
    getStorageUsageBytes(),
    supabase.from('profiles').select('plan').eq('id', user!.id).single(),
  ])

  const plan = (profile?.plan ?? 'free') as keyof typeof PLAN_LIMITS
  const limitBytes = PLAN_LIMITS[plan].storageMB * 1024 * 1024

  return (
    <Suspense fallback={<LoadingSpinner />}>
      <FilesPageClient
        initialFiles={files}
        usedBytes={usedBytes}
        limitBytes={limitBytes}
        plan={plan}
      />
    </Suspense>
  )
}