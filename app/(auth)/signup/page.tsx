import { isPaidPlan } from '@/lib/billing'
import { SignupForm } from '@/components/auth/SignupForm'
import type { Plan } from '@/types'

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>
}) {
  const { plan } = await searchParams
  const selectedPlan: Plan = isPaidPlan(plan) ? plan : 'free'

  return <SignupForm selectedPlan={selectedPlan} />
}
