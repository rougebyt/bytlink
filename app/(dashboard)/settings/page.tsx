import { createClient } from '@/lib/supabase/server'
import { SettingsForm } from '@/components/settings/SettingsForm'
import { formatDate } from '@/lib/utils'
import Link from 'next/link'

const PLAN_CONFIG = {
  free:   { label: 'Free',   color: 'var(--muted)',  desc: '2 clients · 5 projects · 500MB storage' },
  pro:    { label: 'Pro',    color: 'var(--cyan)',   desc: 'Unlimited clients & projects · 20GB storage · Custom branding · PDF exports' },
  agency: { label: 'Agency', color: 'var(--purple)', desc: 'Everything in Pro · White-label subdomain · Team members' },
}

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user!.id)
    .single()

  const plan = (profile?.plan ?? 'free') as keyof typeof PLAN_CONFIG
  const planCfg = PLAN_CONFIG[plan]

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
            {plan === 'free' && (
              <span style={{
                fontSize: 10, background: 'var(--cyan-dim)', color: 'var(--cyan)',
                padding: '2px 8px', borderRadius: 20, fontWeight: 500,
              }}>
                Upgrade available
              </span>
            )}
          </div>
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>{planCfg.desc}</div>
        </div>
        {plan === 'free' && (
          <Link href="#" style={{
            background: 'var(--cyan)', color: '#000', textDecoration: 'none',
            padding: '8px 18px', borderRadius: 'var(--r)',
            fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap',
          }}>
            Upgrade →
          </Link>
        )}
        {plan !== 'free' && (
          <Link href="#" style={{
            background: 'transparent', color: 'var(--muted)',
            border: '1px solid var(--border2)', textDecoration: 'none',
            padding: '8px 16px', borderRadius: 'var(--r)',
            fontSize: 13, whiteSpace: 'nowrap',
          }}>
            Manage billing
          </Link>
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
        <Row label="Email" value={user!.email ?? '—'} />
        <Row label="Member since" value={formatDate(user!.created_at)} />
        <Row label="User ID" value={user!.id.slice(0, 8) + '…'} mono />
      </div>

      {/* Editable profile form */}
      <SettingsForm
        initialFullName={profile?.full_name ?? ''}
        initialCountry={profile?.country ?? ''}
        userId={user!.id}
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