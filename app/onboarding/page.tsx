'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const COUNTRIES = [
  'Afghanistan','Albania','Algeria','Argentina','Armenia','Australia','Austria','Azerbaijan',
  'Bahrain','Bangladesh','Belgium','Bolivia','Bosnia and Herzegovina','Brazil','Bulgaria',
  'Cambodia','Cameroon','Canada','Chile','China','Colombia','Croatia','Czech Republic',
  'Denmark','Dominican Republic','Ecuador','Egypt','El Salvador','Estonia','Ethiopia',
  'Finland','France','Georgia','Germany','Ghana','Greece','Guatemala','Honduras','Hungary',
  'India','Indonesia','Iran','Iraq','Ireland','Israel','Italy','Ivory Coast',
  'Jamaica','Japan','Jordan','Kazakhstan','Kenya','Kuwait','Lebanon','Libya',
  'Lithuania','Luxembourg','Malaysia','Mexico','Morocco','Mozambique','Netherlands',
  'New Zealand','Nicaragua','Nigeria','Norway','Oman','Pakistan','Panama','Paraguay',
  'Peru','Philippines','Poland','Portugal','Qatar','Romania','Russia','Rwanda',
  'Saudi Arabia','Senegal','Serbia','Singapore','Slovakia','Slovenia','Somalia',
  'South Africa','South Korea','Spain','Sri Lanka','Sudan','Sweden','Switzerland',
  'Syria','Taiwan','Tanzania','Thailand','Tunisia','Turkey','Uganda','Ukraine',
  'United Arab Emirates','United Kingdom','United States','Uruguay','Venezuela',
  'Vietnam','Yemen','Zimbabwe',
]

export default function OnboardingPage() {
  const router = useRouter()
  const [country, setCountry] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!country) { setError('Please select your country.'); return }
    setError(null)
    setLoading(true)

    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) { router.push('/login'); return }

    const { error } = await supabase
      .from('profiles')
      .update({ country })
      .eq('id', user.id)

    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }

    router.push('/dashboard')
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center',
      justifyContent: 'center', background: 'var(--bg)', padding: 24,
    }}>
      <div style={{ width: '100%', maxWidth: 440 }}>
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{
            width: 52, height: 52, background: 'var(--cyan)', borderRadius: 14,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 24, fontWeight: 700, color: '#000', margin: '0 auto 16px',
          }}>P</div>
          <h1 style={{ fontSize: 22, fontWeight: 600, color: 'var(--text)', marginBottom: 8 }}>
            Welcome to PortalKit
          </h1>
          <p style={{ fontSize: 14, color: 'var(--muted)' }}>
            One quick thing before you start — where are you based?
            <br />We use this to route payments correctly.
          </p>
        </div>

        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--r2)', padding: 32,
        }}>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)' }}>
                Your country
              </label>
              <select
                value={country}
                onChange={e => setCountry(e.target.value)}
                style={{
                  background: 'var(--bg3)', border: '1px solid var(--border2)',
                  borderRadius: 'var(--r)', padding: '10px 14px',
                  fontSize: 14, color: country ? 'var(--text)' : 'var(--muted)',
                  outline: 'none', width: '100%', fontFamily: 'var(--font-sans)',
                  cursor: 'pointer',
                }}
              >
                <option value="" disabled>Select your country…</option>
                {COUNTRIES.map(c => (
                  <option key={c} value={c} style={{ background: 'var(--bg3)', color: 'var(--text)' }}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {country === 'Ethiopia' && (
              <div style={{
                background: 'var(--blue-dim)', border: '1px solid rgba(78,141,240,0.2)',
                borderRadius: 'var(--r)', padding: '10px 14px',
                fontSize: 13, color: 'var(--blue)',
              }}>
                Payments will be processed in ETB via Chapa.
              </div>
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

            <button type="submit" disabled={loading || !country} style={{
              background: 'var(--cyan)', color: '#000', border: 'none',
              borderRadius: 'var(--r)', padding: '11px 0',
              fontSize: 14, fontWeight: 600,
              cursor: loading || !country ? 'not-allowed' : 'pointer',
              opacity: loading || !country ? 0.6 : 1,
              fontFamily: 'var(--font-sans)', width: '100%',
            }}>
              {loading ? 'Setting up…' : 'Go to my dashboard →'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}