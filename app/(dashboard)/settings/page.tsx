import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getStorageUsageBytes } from '@/actions/files'
import { SettingsForm } from '@/components/settings/SettingsForm'
import { BillingPortalButton } from '@/components/settings/BillingPortalButton'
import { formatDate } from '@/lib/utils'
import { PLAN_LIMITS } from '@/types'

const PLAN_CONFIG = {
  free:   { label: 'Free',   color: 'var(--muted)',  desc: '2 clients · 5 projects · 500MB storage' },
  pro:    { label: 'Pro',    color: 'var(--cyan)',   desc: 'Unlimited clients & projects · 20GB storage · Custom branding · PDF exports' },
  agency: { label: 'Agency', color: 'var(--purple)', desc: 'Everything in Pro · White-label subdomain · Team members' },
}

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [{ data: profile }, usedBytes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    getStorageUsageBytes(),
  ])

  const plan = (profile?.plan ?? 'free') as keyof typeof PLAN_CONFIG
  const planCfg = PLAN_CONFIG[plan]
  const limitBytes = PLAN_LIMITS[plan].storageMB * 1024 * 1024
  const usedMB = usedBytes / 1024 / 1024
  const limitMB = PLAN_LIMITS[plan].storageMB
  const usedPct = Math.min((usedBytes / limitBytes) * 100, 100)
  const barColor = usedPct > 90 ? 'var(--red)' : usedPct > 70 ? 'var(--amber)' : 'var(--cyan)'

  return (
    <div style={{ maxWidth: 640 }}>

      {/* Plan card */}
      <div style={{
        background: 'var(--bg2)', border: '1px solid var(--border)',
        borderRadius: 'var(--r2)', padding: '20px 24px',
        marginBottom: 24, display: 'flex',
        alignItems: 'center', justifyContent: 'space-between', gap: 16,
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 15, fontWeight: 600, color: planCfg.color }}>
              {planCfg.label} Plan
            </span>
          </div>
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>{planCfg.desc}</div>
        </div>
        {profile?.stripe_customer_id && <BillingPortalButton />}
      </div>

      {/* Storage usage */}
      <div style={{
        background: 'var(--bg2)', border: '1px solid var(--border)',
        borderRadius: 'var(--r2)', padding: '20px 24px', marginBottom: 24,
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
              ? 'Storage almost full — delete unused files or upgrade your plan quota.'
              : "You're using over 80% of your storage quota."}
          </div>
        )}
      </div>

      {/* Account info (read-only) */}
      <div style={{
        background: 'var(--bg2)', border: '1px solid var(--border)',
        borderRadius: 'var(--r2)', padding: '20px 24px', marginBottom: 24,
      }}>
        <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--muted)', marginBottom: 16 }}>
          Account
        </div>
        <Row label="Email" value={user.email ?? '—'} />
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