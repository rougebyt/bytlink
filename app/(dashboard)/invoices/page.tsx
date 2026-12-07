import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getInvoicesWithError } from '@/actions/invoices'
import { getProjectsWithError } from '@/actions/projects'
import { getExchangeRates } from '@/actions/exchange-rates'
import { InvoicesPageClient } from '@/components/invoices/InvoicesPageClient'
import { LoadErrorBanner } from '@/components/shared/LoadErrorBanner'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Invoices' }

export default async function InvoicesPage() {
  const [{ data: invoices, error: invoicesErr }, { data: projects, error: projectsErr }, exchangeRates] = await Promise.all([
    getInvoicesWithError(),
    getProjectsWithError(),
    getExchangeRates(),
  ])

  return (
    <Suspense fallback={<LoadingSpinner />}>
      {(invoicesErr || projectsErr) && (
        <LoadErrorBanner message="Could not load invoices from the database. Please refresh and try again." />
      )}
      <InvoicesPageClient
        initialInvoices={invoices}
        projects={projects}
        exchangeRates={exchangeRates}
      />
    </Suspense>
  )
}
