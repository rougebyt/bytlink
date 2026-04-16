'use client'

import { useState, useRef, useEffect } from 'react'
import { StatusBadge } from './StatusBadge'
import { formatDate } from '@/lib/utils'
import type { Project, ProjectStatus } from '@/types'

const STATUSES: { value: ProjectStatus; label: string }[] = [
  { value: 'todo',     label: 'To Do'       },
  { value: 'progress', label: 'In Progress' },
  { value: 'review',   label: 'In Review'   },
  { value: 'done',     label: 'Done'        },
]

interface Props {
  project: Project
  onEdit: () => void
  onDelete: () => void
  onClick: () => void
  onStatusChange: (status: ProjectStatus) => void
}

export function ProjectCard({ project, onEdit, onDelete, onClick, onStatusChange }: Props) {
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Close dropdown when clicking outside
  useEffect(() => {
    if (!dropdownOpen) return
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [dropdownOpen])

  const isOverdue =
    project.due_date &&
    project.status !== 'done' &&
    new Date(project.due_date) < new Date()

  return (
    <div
      style={{
        background: 'var(--bg2)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--r2)',
        padding: '14px 14px 12px',
        cursor: 'pointer',
        transition: 'border-color 0.15s, box-shadow 0.15s',
        position: 'relative',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.borderColor = 'var(--border2)'
        e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.25)'
      }}
      onMouseLeave={e => {
        e.currentTarget.style.borderColor = 'var(--border)'
        e.currentTarget.style.boxShadow = 'none'
      }}
      onClick={onClick}
    >
      {/* Title */}
      <div
        style={{
          fontSize: 13.5,
          fontWeight: 500,
          color: 'var(--text)',
          marginBottom: 6,
          lineHeight: 1.4,
          paddingRight: 40,
        }}
      >
        {project.title}
      </div>

      {/* Client name */}
      {project.client && (
        <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 10 }}>
          {project.client.name}
        </div>
      )}

      {/* Description preview */}
      {project.description && (
        <div
          style={{
            fontSize: 12,
            color: 'var(--muted2)',
            marginBottom: 10,
            lineHeight: 1.5,
            overflow: 'hidden',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
          }}
        >
          {project.description}
        </div>
      )}

      {/* Footer row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginTop: 4,
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Status dropdown */}
        <div ref={dropdownRef} style={{ position: 'relative' }}>
          <button
            onClick={() => setDropdownOpen(o => !o)}
            title="Change status"
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <StatusBadge status={project.status} />
            <span style={{ fontSize: 10, color: 'var(--muted2)', lineHeight: 1 }}>▾</span>
          </button>

          {dropdownOpen && (
            <div
              style={{
                position: 'absolute',
                top: 'calc(100% + 4px)',
                left: 0,
                zIndex: 50,
                background: 'var(--bg3)',
                border: '1px solid var(--border2)',
                borderRadius: 'var(--r)',
                overflow: 'hidden',
                boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                minWidth: 130,
              }}
            >
              {STATUSES.map(s => (
                <button
                  key={s.value}
                  onClick={() => {
                    onStatusChange(s.value)
                    setDropdownOpen(false)
                  }}
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    padding: '8px 12px',
                    background: project.status === s.value ? 'var(--bg4)' : 'transparent',
                    border: 'none',
                    color: project.status === s.value ? 'var(--cyan)' : 'var(--text)',
                    fontSize: 12.5,
                    cursor: 'pointer',
                    fontFamily: 'var(--font-sans)',
                    transition: 'background 0.1s',
                  }}
                  onMouseEnter={e => {
                    if (project.status !== s.value) e.currentTarget.style.background = 'var(--bg4)'
                  }}
                  onMouseLeave={e => {
                    if (project.status !== s.value) e.currentTarget.style.background = 'transparent'
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Due date + action buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {project.due_date && (
            <span
              style={{
                fontSize: 11,
                color: isOverdue ? 'var(--red)' : 'var(--muted2)',
                whiteSpace: 'nowrap',
              }}
            >
              {isOverdue ? '⚠ ' : ''}
              {formatDate(project.due_date)}
            </span>
          )}

          <button
            onClick={onEdit}
            title="Edit project"
            style={actionBtnStyle}
          >
            ✎
          </button>
          <button
            onClick={onDelete}
            title="Delete project"
            style={{ ...actionBtnStyle, color: 'var(--red)' }}
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  )
}

const actionBtnStyle: React.CSSProperties = {
  background: 'var(--bg3)',
  border: '1px solid var(--border)',
  color: 'var(--muted)',
  width: 24,
  height: 24,
  borderRadius: 6,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  fontSize: 11,
  padding: 0,
  fontFamily: 'var(--font-sans)',
  flexShrink: 0,
}