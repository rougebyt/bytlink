import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { isPaidPlan } from '@/lib/billing'
import { OnboardingForm } from '@/components/onboarding/OnboardingForm'

export const dynamic = 'force-dynamic'

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>
}) {
  const { plan } = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('country')
    .eq('id', user.id)
    .single()

  const nextPath = isPaidPlan(plan) ? `/settings?upgrade=${plan}` : '/dashboard'
  if (profile?.country) redirect(nextPath)

  return <OnboardingForm initialCountry={profile?.country ?? ''} nextPath={nextPath} />
}
