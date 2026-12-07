'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createSubscriptionCheckout, changeSubscriptionPlan } from '@/actions/billing'
import { BillingPortalButton } from '@/components/settings/BillingPortalButton'
import { formatDate } from '@/lib/utils'
import type { PaidPlan, Plan } from '@/types'

interface Props {
  currentPlan: Plan
  hasCustomerId: boolean
  hasSubscription: boolean
  subscriptionStatus: string | null
  currentPeriodEnd: string | null
  cancelAtPeriodEnd: boolean
  highlightedPlan: PaidPlan | null
  billingNotice: 'success' | 'canceled' | null
}

const PLAN_CONFIG: Record<Plan, { label: string; color: string; desc: string }> = {
  free:   { label: 'Free',   color: 'var(--muted)',  desc: '2 clients · 5 projects · 500 MB storage' },
  pro:    { label: 'Pro',    color: 'var(--cyan)',   desc: 'Unlimited clients & projects · 20 GB storage · Multi-currency analytics' },
  agency: { label: 'Agency', color: 'var(--purple)', desc: 'Everything in Pro · 100 GB storage · Priority agency tier' },
}

export function BillingSection({
  currentPlan,
  hasCustomerId,
  hasSubscription,
  subscriptionStatus,
  currentPeriodEnd,
  cancelAtPeriodEnd,
  highlightedPlan,
  billingNotice,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [pendingAction, setPendingAction] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const planCfg = PLAN_CONFIG[currentPlan]
  const isActivePaid =
    hasSubscription &&
    (subscriptionStatus === 'active' || subscriptionStatus === 'trialing' || subscriptionStatus === 'past_due')

  function handleUpgrade(plan: PaidPlan) {
    setError(null)
    setSuccessMsg(null)
    setPendingAction(plan)
    startTransition(async () => {
      const result = await createSubscriptionCheckout(plan)
      if (result.error) {
        setError(result.error)
        setPendingAction(null)
        return
      }
      if (result.data?.url) {
        window.location.href = result.data.url
        return
      }
      setPendingAction(null)
      router.refresh()
    })
  }

  function handleSwitchPlan(targetPlan: PaidPlan) {
    const label = targetPlan === 'agency' ? 'Agency ($59/mo)' : 'Pro ($29/mo)'
    if (!confirm(`Switch your subscription to ${label}? Prorated charges or credits will apply on your next invoice.`)) {
      return
    }
    setError(null)
    setSuccessMsg(null)
    setPendingAction(targetPlan)
    startTransition(async () => {
      const result = await changeSubscriptionPlan(targetPlan)
      if (result.error) {
        setError(result.error)
        setPendingAction(null)
        return
      }
      if (result.data?.url) {
        window.location.href = result.data.url
        return
      }
      setSuccessMsg(`Your plan has been updated to ${targetPlan === 'agency' ? 'Agency' : 'Pro'}.`)
      setPendingAction(null)
      router.refresh()
    })
  }

  return (
    <div style={{
      background: 'var(--bg2)', border: '1px solid var(--border)',
      borderRadius: 'var(--r2)', padding: '20px 24px', marginBottom: 24,
    }}>
      {billingNotice === 'success' && (
        <div style={{
          background: 'var(--green-dim)', border: '1px solid var(--green)',
          borderRadius: 'var(--r)', padding: '10px 14px',
          fontSize: 13, color: 'var(--green)', marginBottom: 16,
        }}>
          ✓ Subscription checkout completed. Your plan limits are active.
        </div>
      )}

      {billingNotice === 'canceled' && (
        <div style={{
          background: 'var(--bg3)', border: '1px solid var(--border2)',
          borderRadius: 'var(--r)', padding: '10px 14px',
          fontSize: 13, color: 'var(--muted)', marginBottom: 16,
        }}>
          Checkout was canceled — your current plan was not changed.
        </div>
      )}

      {highlightedPlan && currentPlan === 'free' && !billingNotice && (
        <div style={{
          background: 'var(--cyan-dim)', border: '1px solid rgba(0,212,170,0.3)',
          borderRadius: 'var(--r)', padding: '10px 14px',
          fontSize: 13, color: 'var(--cyan)', marginBottom: 16,
        }}>
          Complete your {highlightedPlan === 'pro' ? 'Pro ($29/mo)' : 'Agency ($59/mo)'} upgrade below via Stripe Checkout.
        </div>
      )}

      {subscriptionStatus === 'past_due' && (
        <div style={{
          background: 'var(--red-dim)', border: '1px solid var(--red)',
          borderRadius: 'var(--r)', padding: '10px 14px',
          fontSize: 13, color: 'var(--red)', marginBottom: 16,
        }}>
          Payment failed for your subscription. Please update your payment method in the billing portal.
        </div>
      )}

      {/* Current Plan Summary */}
      <div style={{
        display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
        gap: 16, flexWrap: 'wrap', marginBottom: 16,
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 15, fontWeight: 600, color: planCfg.color }}>
              {planCfg.label} Plan
            </span>
            {isActivePaid && !cancelAtPeriodEnd && (
              <span style={{
                fontSize: 10.5, background: 'var(--green-dim)', color: 'var(--green)',
                padding: '2px 8px', borderRadius: 20, fontWeight: 500,
              }}>
                {subscriptionStatus === 'trialing' ? 'Trialing' : subscriptionStatus === 'past_due' ? 'Past due' : 'Active'}
              </span>
            )}
            {cancelAtPeriodEnd && currentPeriodEnd && (
              <span style={{
                fontSize: 10.5, background: 'var(--amber-dim)', color: 'var(--amber)',
                padding: '2px 8px', borderRadius: 20, fontWeight: 500,
              }}>
                Cancels {formatDate(currentPeriodEnd)}
              </span>
            )}
          </div>
          <div style={{ fontSize: 13, color: 'var(--muted)' }}>{planCfg.desc}</div>
          {isActivePaid && currentPeriodEnd && !cancelAtPeriodEnd && (
            <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 4 }}>
              Renews on {formatDate(currentPeriodEnd)}
            </div>
          )}
        </div>

        {hasCustomerId && <BillingPortalButton />}
      </div>

      {/* Plan Actions */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {!isActivePaid ? (
          <>
            <button
              onClick={() => handleUpgrade('pro')}
              disabled={isPending}
              style={{
                background: highlightedPlan === 'agency' ? 'var(--bg3)' : 'var(--cyan)',
                color: highlightedPlan === 'agency' ? 'var(--text)' : '#000',
                border: highlightedPlan === 'agency' ? '1px solid var(--border2)' : 'none',
                padding: '8px 16px',
                borderRadius: 'var(--r)',
                fontSize: 13,
                fontWeight: 600,
                cursor: isPending ? 'not-allowed' : 'pointer',
                opacity: isPending ? 0.6 : 1,
                fontFamily: 'var(--font-sans)',
              }}
            >
              {pendingAction === 'pro' ? 'Redirecting…' : 'Upgrade to Pro — $29/mo'}
            </button>
            <button
              onClick={() => handleUpgrade('agency')}
              disabled={isPending}
              style={{
                background: highlightedPlan === 'agency' ? 'var(--cyan)' : 'var(--bg3)',
                color: highlightedPlan === 'agency' ? '#000' : 'var(--text)',
                border: highlightedPlan === 'agency' ? 'none' : '1px solid var(--border2)',
                padding: '8px 16px',
                borderRadius: 'var(--r)',
                fontSize: 13,
                fontWeight: 600,
                cursor: isPending ? 'not-allowed' : 'pointer',
                opacity: isPending ? 0.6 : 1,
                fontFamily: 'var(--font-sans)',
              }}
            >
              {pendingAction === 'agency' ? 'Redirecting…' : 'Upgrade to Agency — $59/mo'}
            </button>
          </>
        ) : currentPlan === 'pro' ? (
          <button
            onClick={() => handleSwitchPlan('agency')}
            disabled={isPending}
            style={{
              background: 'var(--cyan)',
              color: '#000',
              border: 'none',
              padding: '8px 16px',
              borderRadius: 'var(--r)',
              fontSize: 13,
              fontWeight: 600,
              cursor: isPending ? 'not-allowed' : 'pointer',
              opacity: isPending ? 0.6 : 1,
              fontFamily: 'var(--font-sans)',
            }}
          >
            {pendingAction === 'agency' ? 'Updating…' : 'Upgrade to Agency — $59/mo'}
          </button>
        ) : currentPlan === 'agency' ? (
          <button
            onClick={() => handleSwitchPlan('pro')}
            disabled={isPending}
            style={{
              background: 'var(--bg3)',
              color: 'var(--text)',
              border: '1px solid var(--border2)',
              padding: '8px 16px',
              borderRadius: 'var(--r)',
              fontSize: 13,
              fontWeight: 600,
              cursor: isPending ? 'not-allowed' : 'pointer',
              opacity: isPending ? 0.6 : 1,
              fontFamily: 'var(--font-sans)',
            }}
          >
            {pendingAction === 'pro' ? 'Updating…' : 'Switch to Pro — $29/mo'}
          </button>
        ) : null}
      </div>

      {error && (
        <div style={{
          marginTop: 12,
          background: 'var(--red-dim)', border: '1px solid var(--red)',
          borderRadius: 'var(--r)', padding: '9px 13px',
          fontSize: 12.5, color: 'var(--red)',
        }}>
          {error}
        </div>
      )}

      {successMsg && (
        <div style={{
          marginTop: 12,
          background: 'var(--green-dim)', border: '1px solid var(--green)',
          borderRadius: 'var(--r)', padding: '9px 13px',
          fontSize: 12.5, color: 'var(--green)',
        }}>
          {successMsg}
        </div>
      )}
    </div>
  )
}
