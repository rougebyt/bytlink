import { type Plan, PLAN_LIMITS } from '@/types'

interface PlanGateProps {
  /** Current user plan */
  plan: Plan
  /** Which plan is required to access this feature */
  required: Plan
  children: React.ReactNode
  /** Custom fallback — defaults to upgrade prompt */
  fallback?: React.ReactNode
}

const PLAN_ORDER: Plan[] = ['free', 'pro', 'agency']

function planRank(plan: Plan): number {
  return PLAN_ORDER.indexOf(plan)
}

export function PlanGate({ plan, required, children, fallback }: PlanGateProps) {
  const hasAccess = planRank(plan) >= planRank(required)

  if (hasAccess) return <>{children}</>

  if (fallback) return <>{fallback}</>

  return (
    <div
      style={{
        background: 'var(--bg3)',
        border: '1px solid var(--border2)',
        borderRadius: 'var(--r2)',
        padding: '20px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
      }}
    >
      <div>
        <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)', marginBottom: 4 }}>
          {required === 'pro' ? 'Pro' : 'Agency'} feature
        </div>
        <div style={{ fontSize: 13, color: 'var(--muted)' }}>
          Upgrade to unlock this feature.
        </div>
      </div>
      <a
        href="/settings"
        style={{
          background: 'var(--cyan)',
          color: '#000',
          padding: '8px 18px',
          borderRadius: 'var(--r)',
          fontSize: 13,
          fontWeight: 600,
          textDecoration: 'none',
          whiteSpace: 'nowrap',
        }}
      >
        Upgrade →
      </a>
    </div>
  )
}

/** Check if a user on a free plan has hit the client limit */
export function isClientLimitReached(plan: Plan, currentCount: number): boolean {
  return currentCount >= PLAN_LIMITS[plan].clients
}

/** Check if a user on a free plan has hit the project limit */
export function isProjectLimitReached(plan: Plan, currentCount: number): boolean {
  return currentCount >= PLAN_LIMITS[plan].projects
}
