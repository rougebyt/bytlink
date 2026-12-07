'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { FileList } from '@/components/files/FileList'
import type { Plan, ProjectFile } from '@/types'
import Link from 'next/link'

interface Props {
  initialFiles: ProjectFile[]
  usedBytes: number
  limitBytes: number
  plan: Plan
}

export function FilesPageClient({ initialFiles, usedBytes, limitBytes, plan }: Props) {
  const router = useRouter()
  const [files, setFiles] = useState<ProjectFile[]>(initialFiles)
  const [currentUsedBytes, setCurrentUsedBytes] = useState(usedBytes)
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    if (!search.trim()) return files
    const q = search.toLowerCase()
    return files.filter(f =>
      f.file_name.toLowerCase().includes(q) ||
      (f as any).project?.title?.toLowerCase().includes(q)
    )
  }, [files, search])

  function handleDeleted(id: string) {
    const deleted = files.find(f => f.id === id)
    setFiles(prev => prev.filter(f => f.id !== id))
    setCurrentUsedBytes(prev => Math.max(0, prev - (deleted?.file_size ?? 0)))
    router.refresh()
  }

  const usedMB = currentUsedBytes / 1024 / 1024
  const limitMB = limitBytes / 1024 / 1024
  const usedPct = Math.min((currentUsedBytes / limitBytes) * 100, 100)
  const barColor = usedPct > 90 ? 'var(--red)' : usedPct > 70 ? 'var(--amber)' : 'var(--cyan)'

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20, gap: 20, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 600, color: 'var(--text)', margin: 0 }}>
            Files
          </h2>
      <p style={{ fontSize: 13, color: 'var(--muted)', margin: '4px 0 0' }}>
  {files.length} file{files.length !== 1 ? 's' : ''} across all projects
</p>
        </div>

        {/* Storage bar */}
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--r2)', padding: '12px 16px', minWidth: 220,
        }}>
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            fontSize: 12, color: 'var(--muted)', marginBottom: 8,
          }}>
            <span>Storage used</span>
            <span style={{ color: 'var(--text)', fontWeight: 500 }}>
              {usedMB.toFixed(1)} / {limitMB >= 1024 ? `${(limitMB / 1024).toFixed(0)} GB` : `${limitMB} MB`}
            </span>
          </div>
          <div style={{
            height: 5, background: 'var(--bg3)',
            borderRadius: 3, overflow: 'hidden',
          }}>
            <div style={{
              height: '100%',
              width: `${usedPct}%`,
              background: barColor,
              borderRadius: 3,
              transition: 'width 0.4s ease',
            }} />
          </div>
          {plan === 'free' && (
            <div style={{ fontSize: 11, color: 'var(--muted2)', marginTop: 6 }}>
              <Link href="/settings" style={{ color: 'var(--cyan)', textDecoration: 'none' }}>
                Upgrade to Pro
              </Link>{' '}for 20 GB
            </div>
          )}
        </div>
      </div>

      {/* Search */}
      <div style={{ marginBottom: 18 }}>
        <input
          type="text"
          placeholder="Search by file name or project…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{
            width: '100%', maxWidth: 380,
            background: 'var(--bg2)', border: '1px solid var(--border2)',
            borderRadius: 'var(--r)', padding: '9px 14px',
            fontSize: 13.5, color: 'var(--text)', outline: 'none',
            fontFamily: 'var(--font-sans)',
          }}
        />
      </div>

      {/* File list */}
      {files.length === 0 ? (
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--r2)', padding: '56px 24px',
          textAlign: 'center',
        }}>
          <div style={{ fontSize: 32, marginBottom: 12, color: 'var(--muted2)' }}>📎</div>
          <div style={{ fontSize: 15, fontWeight: 500, color: 'var(--text)', marginBottom: 6 }}>
            No files yet
          </div>
 <div style={{ fontSize: 13, color: 'var(--muted)' }}>
  {`Upload files from a project's detail page.`}
</div>
        </div>
      ) : filtered.length === 0 ? (
<div style={{ fontSize: 13, color: 'var(--muted)', padding: '24px 0' }}>
  {`No files match "${search}"`}
</div>
      ) : (
        <FileList
          files={filtered}
          onDeleted={handleDeleted}
          showProject
        />
      )}
    </div>
  )
}