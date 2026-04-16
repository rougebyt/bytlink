'use client'

import { type Plan, PLAN_LIMITS } from '@/types'
import Link from 'next/link'

// ─── Limit-gate variant (used in Clients & Projects pages) ───────────────────
// Pass `allowed`, `message`, `upgradeCta` to show an inline tooltip/blocker
// when the user has hit their plan limit.

interface PlanGateProps {
  /** Whether the action is allowed (i.e. limit not yet hit) */
  allowed: boolean
  /** Message shown when not allowed */
  message: string
  /** CTA text shown when not allowed */
  upgradeCta: string
  children: React.ReactNode
}

export function PlanGate({ allowed, message, upgradeCta, children }: PlanGateProps) {
  if (allowed) return <>{children}</>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
      {/* Disabled slot — render children but visually disabled */}
      <div style={{ pointerEvents: 'none', opacity: 0.4 }}>{children}</div>
      <div
        style={{
          background: 'var(--amber-dim)',
          border: '1px solid var(--amber)',
          borderRadius: 'var(--r)',
          padding: '9px 14px',
          fontSize: 12.5,
          color: 'var(--amber)',
          maxWidth: 320,
          textAlign: 'right',
        }}
      >
        <div style={{ marginBottom: 4 }}>{message}</div>
        <Link
          href="/settings"
          style={{
            color: 'var(--cyan)',
            fontSize: 12,
            textDecoration: 'none',
            fontWeight: 500,
          }}
        >
          {upgradeCta}
        </Link>
      </div>
    </div>
  )
}

// ─── Plan-rank variant (for feature gating by plan tier) ─────────────────────

interface PlanFeatureGateProps {
  /** Current user plan */
  plan: Plan
  /** Minimum plan required */
  required: Plan
  children: React.ReactNode
  fallback?: React.ReactNode
}

const PLAN_ORDER: Plan[] = ['free', 'pro', 'agency']

function planRank(plan: Plan): number {
  return PLAN_ORDER.indexOf(plan)
}

export function PlanFeatureGate({ plan, required, children, fallback }: PlanFeatureGateProps) {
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
      <Link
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
      </Link>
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