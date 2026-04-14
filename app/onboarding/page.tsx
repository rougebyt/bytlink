// TODO Phase 1 — collect country, store in profiles, redirect to /dashboard
import { EmptyState } from '@/components/shared/EmptyState'

export default function OnboardingPage() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg)',
      }}
    >
      <EmptyState
        icon="⊙"
        title="Welcome to PortalKit"
        description="Country selection + profile setup. Phase 1."
      />
    </div>
  )
}
