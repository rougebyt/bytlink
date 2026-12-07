import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isPaidPlan } from '@/lib/billing'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const rawNext = searchParams.get('next') ?? '/dashboard'
  const safeNext = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/dashboard'
  const planParam = searchParams.get('plan')
  const selectedPlan = isPaidPlan(planParam) ? planParam : null

  if (code) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error && data.user) {
      // Check if onboarding is complete (country set)
      const { data: profile } = await supabase
        .from('profiles')
        .select('country')
        .eq('id', data.user.id)
        .single()

      if (!profile?.country) {
        const query = selectedPlan ? `?plan=${selectedPlan}` : ''
        return NextResponse.redirect(`${origin}/onboarding${query}`)
      }

      if (selectedPlan) {
        return NextResponse.redirect(`${origin}/settings?upgrade=${selectedPlan}`)
      }

      return NextResponse.redirect(`${origin}${safeNext}`)
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`)
}
