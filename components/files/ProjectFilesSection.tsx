'use client'

import { useState } from 'react'
import { FileUpload } from '@/components/files/FileUpload'
import { FileList } from '@/components/files/FileList'
import type { ProjectFile } from '@/types'

interface Props {
  projectId: string
  initialFiles: ProjectFile[]
  usedBytes: number
  limitBytes: number
}

export function ProjectFilesSection({ projectId, initialFiles, usedBytes, limitBytes }: Props) {
  const [files, setFiles] = useState<ProjectFile[]>(initialFiles)
  const [currentUsed, setCurrentUsed] = useState(usedBytes)

  function handleUploaded(file: ProjectFile) {
    setFiles(prev => [file, ...prev])
    setCurrentUsed(prev => prev + (file.file_size ?? 0))
  }

  function handleDeleted(id: string) {
    const deleted = files.find(f => f.id === id)
    setFiles(prev => prev.filter(f => f.id !== id))
    setCurrentUsed(prev => Math.max(0, prev - (deleted?.file_size ?? 0)))
  }

  const usedPct = Math.min((currentUsed / limitBytes) * 100, 100)
  const limitMB = limitBytes / 1024 / 1024
  const usedMB = currentUsed / 1024 / 1024
  const barColor = usedPct > 90 ? 'var(--red)' : usedPct > 70 ? 'var(--amber)' : 'var(--cyan)'

  return (
    <div
      style={{
        background: 'var(--bg2)', border: '1px solid var(--border)',
        borderRadius: 'var(--r2)', overflow: 'hidden', marginBottom: 16,
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '14px 20px',
          borderBottom: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', margin: 0 }}>
            Files
          </h3>
          <span
            style={{
              fontSize: 11.5, background: 'var(--bg3)', color: 'var(--muted2)',
              borderRadius: 10, padding: '2px 8px',
            }}
          >
            {files.length}
          </span>
        </div>

        {/* Mini storage bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11.5, color: 'var(--muted2)' }}>
          <div style={{
            width: 80, height: 4, background: 'var(--bg3)',
            borderRadius: 2, overflow: 'hidden',
          }}>
            <div style={{
              height: '100%', width: `${usedPct}%`,
              background: barColor, borderRadius: 2,
              transition: 'width 0.3s ease',
            }} />
          </div>
          <span>
            {usedMB.toFixed(1)} / {limitMB >= 1024 ? `${(limitMB / 1024).toFixed(0)} GB` : `${limitMB} MB`}
          </span>
        </div>
      </div>

      {/* Upload zone */}
      <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
        <FileUpload projectId={projectId} onUploaded={handleUploaded} />
      </div>

      {/* File list */}
      <div style={{ padding: files.length > 0 ? '12px 20px' : '0' }}>
        <FileList files={files} onDeleted={handleDeleted} />
      </div>
    </div>
  )
}