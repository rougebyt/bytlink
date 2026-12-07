import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getStorageUsageBytes } from '@/actions/files'
import { isPaidPlan } from '@/lib/billing'
import { SettingsForm } from '@/components/settings/SettingsForm'
import { BillingSection } from '@/components/settings/BillingSection'
import { formatDate } from '@/lib/utils'
import { PLAN_LIMITS } from '@/types'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Settings' }

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ billing?: string; upgrade?: string }>
}) {
  const { billing, upgrade } = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: profile }, usedBytes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    getStorageUsageBytes(),
  ])

  const plan = (profile?.plan ?? 'free') as keyof typeof PLAN_LIMITS
  const limitBytes = PLAN_LIMITS[plan].storageMB * 1024 * 1024
  const usedMB = usedBytes / 1024 / 1024
  const limitMB = PLAN_LIMITS[plan].storageMB
  const usedPct = Math.min((usedBytes / limitBytes) * 100, 100)
  const barColor = usedPct > 90 ? 'var(--red)' : usedPct > 70 ? 'var(--amber)' : 'var(--cyan)'

  const billingNotice =
    billing === 'success' ? 'success' : billing === 'canceled' ? 'canceled' : null
  const highlightedPlan = isPaidPlan(upgrade) ? upgrade : null

  return (
    <div className="settings-layout">
      <div className="settings-column">
        {/* Plan & Billing */}
        <BillingSection
          currentPlan={plan}
          hasCustomerId={Boolean(profile?.stripe_customer_id)}
          hasSubscription={Boolean(profile?.stripe_subscription_id)}
          subscriptionStatus={profile?.subscription_status ?? null}
          currentPeriodEnd={profile?.subscription_current_period_end ?? null}
          cancelAtPeriodEnd={Boolean(profile?.subscription_cancel_at_period_end)}
          highlightedPlan={highlightedPlan}
          billingNotice={billingNotice}
        />

        {/* Storage usage */}
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--r2)', padding: '20px 24px',
        }}>
          <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--muted)', marginBottom: 16 }}>
            Storage
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
            <span style={{ fontSize: 13.5, color: 'var(--text)' }}>{usedMB.toFixed(1)} MB used</span>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>
              of {limitMB >= 1024 ? `${limitMB / 1024} GB` : `${limitMB} MB`}
            </span>
          </div>
          <div style={{ height: 6, background: 'var(--bg3)', borderRadius: 3, overflow: 'hidden', marginBottom: 10 }}>
            <div style={{
              height: '100%', width: `${usedPct}%`,
              background: barColor, borderRadius: 3, transition: 'width 0.4s ease',
            }} />
          </div>
          {usedPct > 80 && (
            <div style={{ fontSize: 12, color: usedPct > 90 ? 'var(--red)' : 'var(--amber)', marginBottom: 8 }}>
              {usedPct > 90
                ? 'Storage almost full. Delete unused files or upgrade your plan quota.'
                : "You're using over 80% of your storage quota."}
            </div>
          )}
        </div>
      </div>

      <div className="settings-column">
        {/* Account info (read-only) */}
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--r2)', padding: '20px 24px',
        }}>
          <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--muted)', marginBottom: 16 }}>
            Account
          </div>
          <Row label="Email" value={user.email ?? 'Not provided'} />
          <Row label="Member since" value={formatDate(user.created_at)} />
          <Row label="User ID" value={user.id.slice(0, 8) + '…'} mono />
        </div>

        {/* Editable profile form */}
        <SettingsForm
          initialFullName={profile?.full_name ?? ''}
          initialCountry={profile?.country ?? ''}
          userId={user.id}
        />
      </div>
    </div>
  )
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '10px 0', borderBottom: '1px solid var(--border)',
    }}>
      <span style={{ fontSize: 13.5, color: 'var(--text)' }}>{label}</span>
      <span style={{
        fontSize: 13, color: 'var(--muted)',
        fontFamily: mono ? 'var(--font-mono)' : 'var(--font-sans)',
      }}>
        {value}
      </span>
    </div>
  )
}
