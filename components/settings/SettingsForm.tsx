'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useUser } from '@/components/providers/UserProvider'

const COUNTRIES = [
  'Afghanistan','Albania','Algeria','Argentina','Armenia','Australia','Austria','Azerbaijan',
  'Bahrain','Bangladesh','Belgium','Bolivia','Brazil','Bulgaria','Cambodia','Cameroon',
  'Canada','Chile','China','Colombia','Croatia','Czech Republic','Denmark','Dominican Republic',
  'Ecuador','Egypt','El Salvador','Estonia','Ethiopia','Finland','France','Georgia',
  'Germany','Ghana','Greece','Guatemala','Honduras','Hungary','India','Indonesia',
  'Iran','Iraq','Ireland','Israel','Italy','Ivory Coast','Jamaica','Japan','Jordan',
  'Kazakhstan','Kenya','Kuwait','Lebanon','Libya','Lithuania','Luxembourg','Malaysia',
  'Mexico','Morocco','Mozambique','Netherlands','New Zealand','Nicaragua','Nigeria',
  'Norway','Oman','Pakistan','Panama','Paraguay','Peru','Philippines','Poland',
  'Portugal','Qatar','Romania','Russia','Rwanda','Saudi Arabia','Senegal','Serbia',
  'Singapore','Slovakia','Slovenia','Somalia','South Africa','South Korea','Spain',
  'Sri Lanka','Sudan','Sweden','Switzerland','Syria','Taiwan','Tanzania','Thailand',
  'Tunisia','Turkey','Uganda','Ukraine','United Arab Emirates','United Kingdom',
  'United States','Uruguay','Venezuela','Vietnam','Yemen','Zimbabwe',
]

interface Props {
  initialFullName: string
  initialCountry: string
  userId: string
}

export function SettingsForm({ initialFullName, initialCountry, userId }: Props) {
  const { refresh } = useUser()
  const [fullName, setFullName] = useState(initialFullName)
  const [country, setCountry] = useState(initialCountry)
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSaved(false)
    setLoading(true)

    const supabase = createClient()
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName, country })
      .eq('id', userId)

    if (error) {
      setError(error.message)
    } else {
      setSaved(true)
      await refresh()
      setTimeout(() => setSaved(false), 3000)
    }
    setLoading(false)
  }

  return (
    <div style={{
      background: 'var(--bg2)', border: '1px solid var(--border)',
      borderRadius: 'var(--r2)', padding: '20px 24px',
    }}>
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--muted)', marginBottom: 20 }}>
        Profile
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <Field label="Full name">
          <input
            type="text" value={fullName} required
            onChange={e => setFullName(e.target.value)}
            placeholder="Your full name"
            style={inputStyle}
          />
        </Field>

        <Field label="Country">
          <select
            value={country}
            onChange={e => setCountry(e.target.value)}
            style={{
              ...inputStyle,
              color: country ? 'var(--text)' : 'var(--muted)',
              cursor: 'pointer',
            }}
          >
            <option value="" disabled>Select country…</option>
            {COUNTRIES.map(c => (
              <option key={c} value={c} style={{ background: 'var(--bg3)' }}>{c}</option>
            ))}
          </select>
        </Field>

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

        {saved && (
          <div style={{
            background: 'var(--green-dim)', border: '1px solid rgba(82,214,138,0.2)',
            borderRadius: 'var(--r)', padding: '10px 14px',
            fontSize: 13, color: 'var(--green)',
          }}>
            Profile saved successfully.
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" disabled={loading} style={{
            background: 'var(--cyan)', color: '#000', border: 'none',
            borderRadius: 'var(--r)', padding: '9px 22px',
            fontSize: 13, fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.6 : 1, fontFamily: 'var(--font-sans)',
          }}>
            {loading ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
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