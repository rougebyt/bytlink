'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type Mode = 'password' | 'magic'

export default function LoginPage() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [magicSent, setMagicSent] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const supabase = createClient()

    if (mode === 'magic') {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${location.origin}/auth/callback` },
      })
      if (error) setError(error.message)
      else setMagicSent(true)
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(error.message)
      else router.push('/dashboard')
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
          Welcome back
        </h1>
        <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 28 }}>
          Sign in to your PortalKit account
        </p>

        {magicSent ? (
          <div style={{
            background: 'var(--cyan-dim)', border: '1px solid rgba(0,212,170,0.2)',
            borderRadius: 'var(--r)', padding: '20px 18px', textAlign: 'center',
          }}>
            <div style={{ fontSize: 28, marginBottom: 10 }}>✉</div>
            <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--cyan)', marginBottom: 6 }}>
              Check your email
            </div>
            <div style={{ fontSize: 13, color: 'var(--muted)' }}>
              Magic link sent to <strong style={{ color: 'var(--text)' }}>{email}</strong>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Field label="Email">
              <input
                type="email" required value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                style={inputStyle}
              />
            </Field>

            {mode === 'password' && (
              <Field label="Password">
                <input
                  type="password" required value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  style={inputStyle}
                />
              </Field>
            )}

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
              {loading ? 'Please wait…' : mode === 'magic' ? 'Send magic link' : 'Sign in'}
            </button>

            <button type="button"
              onClick={() => { setMode(mode === 'password' ? 'magic' : 'password'); setError(null) }}
              style={ghostBtn}
            >
              {mode === 'password' ? 'Sign in with magic link instead' : 'Sign in with password instead'}
            </button>
          </form>
        )}
      </div>

      <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--muted)', marginTop: 20 }}>
        No account?{' '}
        <Link href="/signup" style={{ color: 'var(--cyan)', textDecoration: 'none', fontWeight: 500 }}>
          Create one free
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

const ghostBtn: React.CSSProperties = {
  background: 'transparent', color: 'var(--muted)',
  border: '1px solid var(--border2)', borderRadius: 'var(--r)',
  padding: '10px 0', fontSize: 13, cursor: 'pointer',
  fontFamily: 'var(--font-sans)', width: '100%',
}