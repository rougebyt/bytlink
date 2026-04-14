'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function SignupPage() {
  const router = useRouter()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmSent, setConfirmSent] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setLoading(true)
    const supabase = createClient()

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${location.origin}/auth/callback`,
      },
    })

    if (error) {
      setError(error.message)
    } else if (data.session) {
      // Auto-confirmed (e.g. local dev) — go straight to onboarding
      router.push('/onboarding')
    } else {
      // Email confirmation required
      setConfirmSent(true)
    }
    setLoading(false)
  }

  return (
    <div style={{ width: '100%', maxWidth: 400 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 40, justifyContent: 'center' }}>
        <div style={{
          width: 34, height: 34, background: 'var(--cyan)', borderRadius: 9,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 16, fontWeight: 700, color: '#000',
        }}>P</div>
        <span style={{ fontSize: 18, fontWeight: 600, color: 'var(--text)' }}>PortalKit</span>
      </div>

      <div style={{
        background: 'var(--bg2)', border: '1px solid var(--border)',
        borderRadius: 'var(--r2)', padding: 32,
      }}>
        <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 6, color: 'var(--text)' }}>
          Create your account
        </h1>
        <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 28 }}>
          Free forever. No credit card required.
        </p>

        {confirmSent ? (
          <div style={{
            background: 'var(--cyan-dim)', border: '1px solid rgba(0,212,170,0.2)',
            borderRadius: 'var(--r)', padding: '20px 18px', textAlign: 'center',
          }}>
            <div style={{ fontSize: 28, marginBottom: 10 }}>✉</div>
            <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--cyan)', marginBottom: 6 }}>
              Confirm your email
            </div>
            <div style={{ fontSize: 13, color: 'var(--muted)' }}>
              We sent a confirmation link to{' '}
              <strong style={{ color: 'var(--text)' }}>{email}</strong>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Field label="Full name">
              <input
                type="text" required value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="Jane Smith"
                style={inputStyle}
              />
            </Field>

            <Field label="Email">
              <input
                type="email" required value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                style={inputStyle}
              />
            </Field>

            <Field label="Password">
              <input
                type="password" required value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Min. 8 characters"
                style={inputStyle}
              />
            </Field>

            {error && (
              <div style={{
                background: 'var(--red-dim)', border: '1px solid rgba(224,92,92,0.2)',
                borderRadius: 'var(--r)', padding: '10px 14px',
                fontSize: 13, color: 'var(--red)',
              }}>
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} style={{
              ...primaryBtn, opacity: loading ? 0.6 : 1, cursor: loading ? 'not-allowed' : 'pointer',
            }}>
              {loading ? 'Creating account…' : 'Create free account'}
            </button>

            <p style={{ fontSize: 12, color: 'var(--muted2)', textAlign: 'center', margin: 0 }}>
              By signing up you agree to our Terms of Service and Privacy Policy.
            </p>
          </form>
        )}
      </div>

      <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--muted)', marginTop: 20 }}>
        Already have an account?{' '}
        <Link href="/login" style={{ color: 'var(--cyan)', textDecoration: 'none', fontWeight: 500 }}>
          Sign in
        </Link>
      </p>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)' }}>{label}</label>
      {children}
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  background: 'var(--bg3)', border: '1px solid var(--border2)',
  borderRadius: 'var(--r)', padding: '10px 14px',
  fontSize: 14, color: 'var(--text)', outline: 'none',
  width: '100%', fontFamily: 'var(--font-sans)',
}

const primaryBtn: React.CSSProperties = {
  background: 'var(--cyan)', color: '#000', border: 'none',
  borderRadius: 'var(--r)', padding: '11px 0',
  fontSize: 14, fontWeight: 600, cursor: 'pointer',
  fontFamily: 'var(--font-sans)', width: '100%',
}