import { Suspense } from 'react'
import { getInvoices } from '@/actions/invoices'
import { getProjects } from '@/actions/projects'
import { getExchangeRates } from '@/actions/exchange-rates'
import { InvoicesPageClient } from '@/components/invoices/InvoicesPageClient'
import { LoadingSpinner } from '@/components/shared/LoadingSpinner'

export const dynamic = 'force-dynamic'

export default async function InvoicesPage() {
  const [invoices, projects, exchangeRates] = await Promise.all([
    getInvoices(),
    getProjects(),
    getExchangeRates(),
  ])

  return (
    <Suspense fallback={<LoadingSpinner />}>
      <InvoicesPageClient
        initialInvoices={invoices}
        projects={projects}
        exchangeRates={exchangeRates}
      />
    </Suspense>
  )
}