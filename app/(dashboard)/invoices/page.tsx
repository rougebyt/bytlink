import { Suspense } from 'react'
import { getInvoices } from '@/actions/invoices'
import { getProjects } from '@/actions/projects'
import { InvoicesPageClient } from '@/components/invoices/InvoicesPageClient'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'

export const dynamic = 'force-dynamic'

export default async function InvoicesPage() {
  const [invoices, projects] = await Promise.all([
    getInvoices(),
    getProjects(),
  ])

  return (
    <Suspense fallback={<LoadingSpinner />}>
      <InvoicesPageClient initialInvoices={invoices} projects={projects} />
    </Suspense>
  )
}