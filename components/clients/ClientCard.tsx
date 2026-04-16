'use client'

import { getInitials } from '@/lib/utils'
import type { Client } from '@/types'

interface Props {
  client: Client
  projectCount?: number
  onEdit?: () => void
  onDelete?: () => void
  onClick?: () => void
}

const AVATAR_COLORS = [
  '#00d4aa', '#4e8df0', '#a78bfa', '#f5a623',
  '#52d68a', '#e05c5c', '#00b4d8', '#fb8c00',
]

function getAvatarColor(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

export function ClientCard({ client, projectCount, onEdit, onDelete, onClick }: Props) {
  const initials = getInitials(client.name)
  const avatarColor = getAvatarColor(client.name)
  const isDark = ['#00d4aa', '#52d68a', '#f5a623', '#fb8c00'].includes(avatarColor)

  return (
    <div
      onClick={onClick}
      style={{
        background: 'var(--bg2)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--r2)',
        padding: 18,
        cursor: onClick ? 'pointer' : 'default',
        transition: 'border-color 0.15s, transform 0.15s',
        position: 'relative',
        overflow: 'hidden',
      }}
      onMouseEnter={e => {
        if (onClick) {
          ;(e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border2)'
          ;(e.currentTarget as HTMLDivElement).style.transform = 'translateY(-1px)'
        }
      }}
      onMouseLeave={e => {
        ;(e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border)'
        ;(e.currentTarget as HTMLDivElement).style.transform = 'translateY(0)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
        {/* Avatar */}
        <div style={{
          width: 40, height: 40, borderRadius: '50%',
          background: avatarColor,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 14, fontWeight: 700,
          color: isDark ? '#000' : '#fff',
          flexShrink: 0,
        }}>
          {initials}
        </div>

        {/* Name + company */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontSize: 14.5, fontWeight: 600, color: 'var(--text)',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>
            {client.name}
          </div>
          {client.company && (
            <div style={{
              fontSize: 12.5, color: 'var(--muted)', marginTop: 2,
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>
              {client.company}
            </div>
          )}
        </div>

        {/* Actions — stop propagation so card click doesn't fire */}
        {(onEdit || onDelete) && (
          <div
            style={{ display: 'flex', gap: 4 }}
            onClick={e => e.stopPropagation()}
          >
            {onEdit && (
              <ActionBtn onClick={onEdit} title="Edit">✎</ActionBtn>
            )}
            {onDelete && (
              <ActionBtn onClick={onDelete} title="Delete" danger>✕</ActionBtn>
            )}
          </div>
        )}
      </div>

      {/* Details */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {client.email && (
          <DetailRow icon="@" value={client.email} />
        )}
        {projectCount !== undefined && (
          <DetailRow icon="◈" value={`${projectCount} project${projectCount !== 1 ? 's' : ''}`} />
        )}
      </div>

      {/* Join date */}
      <div style={{
        marginTop: 12, paddingTop: 10,
        borderTop: '1px solid var(--border)',
        fontSize: 11.5, color: 'var(--muted2)',
      }}>
        Added {new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(client.created_at))}
      </div>
    </div>
  )
}

function DetailRow({ icon, value }: { icon: string; value: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, color: 'var(--muted)' }}>
      <span style={{ width: 14, textAlign: 'center', fontSize: 11 }}>{icon}</span>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {value}
      </span>
    </div>
  )
}

function ActionBtn({
  onClick, title, danger, children
}: { onClick: () => void; title: string; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      title={title}
      style={{
        background: 'var(--bg3)', border: '1px solid var(--border2)',
        color: danger ? 'var(--red)' : 'var(--muted)',
        width: 28, height: 28, borderRadius: 6,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'pointer', fontSize: 13, padding: 0,
        transition: 'background 0.1s',
        fontFamily: 'var(--font-sans)',
      }}
      onMouseEnter={e => {
        ;(e.currentTarget as HTMLButtonElement).style.background = danger ? 'var(--red-dim)' : 'var(--bg4)'
      }}
      onMouseLeave={e => {
        ;(e.currentTarget as HTMLButtonElement).style.background = 'var(--bg3)'
      }}
    >
      {children}
    </button>
  )
}