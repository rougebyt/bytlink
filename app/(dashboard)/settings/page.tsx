import { createClient } from '@/lib/supabase/server'
import { getStorageUsageBytes } from '@/actions/files'
import { SettingsForm } from '@/components/settings/SettingsForm'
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

  const [{ data: profile }, usedBytes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user!.id).single(),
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
          <a href="#" style={{
            background: 'var(--cyan)', color: '#000', textDecoration: 'none',
            padding: '8px 18px', borderRadius: 'var(--r)',
            fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap',
          }}>
            Upgrade →
          </a>
        )}
        {plan !== 'free' && (
          <a href="#" style={{
            background: 'transparent', color: 'var(--muted)',
            border: '1px solid var(--border2)', textDecoration: 'none',
            padding: '8px 16px', borderRadius: 'var(--r)',
            fontSize: 13, whiteSpace: 'nowrap',
          }}>
            Manage billing
          </a>
        )}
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
          <span style={{ fontSize: 13.5, color: 'var(--text)' }}>
            {usedMB.toFixed(1)} MB used
          </span>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>
            of {limitMB >= 1024 ? `${limitMB / 1024} GB` : `${limitMB} MB`}
          </span>
        </div>

        <div style={{
          height: 6, background: 'var(--bg3)',
          borderRadius: 3, overflow: 'hidden', marginBottom: 10,
        }}>
          <div style={{
            height: '100%', width: `${usedPct}%`,
            background: barColor, borderRadius: 3,
            transition: 'width 0.4s ease',
          }} />
        </div>

        {usedPct > 80 && (
          <div style={{
            fontSize: 12, color: usedPct > 90 ? 'var(--red)' : 'var(--amber)',
            marginBottom: 8,
          }}>
            {usedPct > 90
              ? 'Storage almost full — upgrade to continue uploading files.'
              : 'You\'re using over 80% of your storage quota.'}
          </div>
        )}

        {plan === 'free' && (
          <div style={{ fontSize: 12, color: 'var(--muted2)' }}>
            <a href="#" style={{ color: 'var(--cyan)', textDecoration: 'none', fontWeight: 500 }}>
              Upgrade to Pro
            </a>{' '}to get 20 GB of storage.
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