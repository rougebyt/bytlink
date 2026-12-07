'use client'

import { useState } from 'react'
import { getSignedDownloadUrl, deleteFile } from '@/actions/files'
import { formatDate, bytesToMB } from '@/lib/utils'
import type { ProjectFile } from '@/types'

const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp']

function getExtension(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() ?? ''
}

function isImage(filename: string): boolean {
  return IMAGE_EXTENSIONS.includes(getExtension(filename))
}

function isPdf(filename: string): boolean {
  return getExtension(filename) === 'pdf'
}

function FileIcon({ filename }: { filename: string }) {
  const ext = getExtension(filename)
  const iconMap: Record<string, string> = {
    pdf: '📄', doc: '📝', docx: '📝', xls: '📊', xlsx: '📊',
    ppt: '📑', pptx: '📑', zip: '🗜', rar: '🗜', mp4: '🎬',
    mp3: '🎵', mov: '🎬', jpg: '🖼', jpeg: '🖼', png: '🖼',
    gif: '🖼', svg: '🖼', webp: '🖼',
  }
  return <span style={{ fontSize: 16 }}>{iconMap[ext] ?? '📎'}</span>
}

interface Props {
  files: ProjectFile[]
  onDeleted?: (id: string) => void
  showProject?: boolean
}

export function FileList({ files, onDeleted, showProject = false }: Props) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [previewName, setPreviewName] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (files.length === 0) {
    return (
      <div style={{
        textAlign: 'center', padding: '32px 20px',
        color: 'var(--muted)', fontSize: 13,
      }}>
        No files yet
      </div>
    )
  }

  async function handleDownload(file: ProjectFile) {
    setDownloadingId(file.id)
    setError(null)
    const pdfTab = isPdf(file.file_name) ? window.open('', '_blank') : null
    if (isPdf(file.file_name) && !pdfTab) {
      setError('Allow pop-ups to open PDFs in a new tab.')
      setDownloadingId(null)
      return
    }
    if (pdfTab) pdfTab.opener = null

    try {
      const url = await getSignedDownloadUrl(file.file_path)
      if (!url) {
        pdfTab?.close()
        setError('Could not generate download link.')
        return
      }

      if (isImage(file.file_name)) {
        setPreviewUrl(url)
        setPreviewName(file.file_name)
      } else if (isPdf(file.file_name) && pdfTab) {
        pdfTab.location.href = url
      } else {
        const a = document.createElement('a')
        a.href = url
        a.download = file.file_name
        a.click()
      }
    } catch {
      pdfTab?.close()
      setError('Could not download this file. Please try again.')
    } finally {
      setDownloadingId(null)
    }
  }

  async function handleDelete(file: ProjectFile) {
    if (!confirm(`Delete "${file.file_name}"? This cannot be undone.`)) return
    setDeletingId(file.id)
    setError(null)
    try {
      const result = await deleteFile(file.id, file.file_path)
      if (result.error) { setError(result.error); return }
      onDeleted?.(file.id)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <>
      {error && (
        <div style={{
          background: 'var(--red-dim)', border: '1px solid var(--red)',
          borderRadius: 'var(--r)', padding: '8px 13px',
          fontSize: 12.5, color: 'var(--red)', marginBottom: 12,
          display: 'flex', justifyContent: 'space-between',
        }}>
          {error}
          <button onClick={() => setError(null)} style={{ background: 'none', border: 'none', color: 'var(--red)', cursor: 'pointer' }}>×</button>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {files.map(file => (
          <div
            key={file.id}
            style={{
              display: 'flex', alignItems: 'center', gap: 12,
              padding: '10px 14px',
              background: 'var(--bg2)', border: '1px solid var(--border)',
              borderRadius: 'var(--r)',
              transition: 'border-color 0.1s',
            }}
            onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--border2)')}
            onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border)')}
          >
            <FileIcon filename={file.file_name} />

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{
                fontSize: 13.5, color: 'var(--text)', fontWeight: 500,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {file.file_name}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
                {file.file_size ? bytesToMB(file.file_size) : 'Size unavailable'}
                {showProject && (file as any).project?.title && (
                  <span style={{ marginLeft: 8, color: 'var(--muted2)' }}>
                    · {(file as any).project.title}
                  </span>
                )}
                <span style={{ marginLeft: 8, color: 'var(--muted2)' }}>
                  · {formatDate(file.created_at)}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <ActionBtn
                onClick={() => handleDownload(file)}
                loading={downloadingId === file.id}
                title={isImage(file.file_name) ? 'Preview' : isPdf(file.file_name) ? 'Open PDF' : 'Download'}
              >
                {isImage(file.file_name) ? '🔍' : '⬇'}
              </ActionBtn>
              <ActionBtn
                onClick={() => handleDelete(file)}
                loading={deletingId === file.id}
                danger
                title="Delete"
              >
                ✕
              </ActionBtn>
            </div>
          </div>
        ))}
      </div>

      {/* Image preview overlay */}
      {previewUrl && (
        <div
          onClick={() => { setPreviewUrl(null); setPreviewName(null) }}
          style={{
            position: 'fixed', inset: 0, zIndex: 1000,
            background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(4px)',
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', padding: 24,
          }}
        >
          <div style={{ marginBottom: 12, fontSize: 13, color: 'var(--muted)' }}>
            {previewName} · <span style={{ color: 'var(--muted2)', fontSize: 12 }}>click anywhere to close</span>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt={previewName ?? ''}
            onClick={e => e.stopPropagation()}
            style={{
              maxWidth: '90vw', maxHeight: '80vh',
              borderRadius: 'var(--r2)',
              boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
            }}
          />
          <a
            href={previewUrl}
            download={previewName ?? 'image'}
            onClick={e => e.stopPropagation()}
            style={{
              marginTop: 16, fontSize: 13, color: 'var(--cyan)',
              textDecoration: 'none', fontWeight: 500,
            }}
          >
            ⬇ Download
          </a>
        </div>
      )}
    </>
  )
}

function ActionBtn({
  onClick, loading, danger, title, children,
}: {
  onClick: () => void
  loading?: boolean
  danger?: boolean
  title?: string
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      title={title}
      style={{
        background: 'var(--bg3)', border: '1px solid var(--border)',
        color: danger ? 'var(--red)' : 'var(--muted)',
        width: 28, height: 28, borderRadius: 6,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: loading ? 'not-allowed' : 'pointer',
        fontSize: 12, padding: 0,
        opacity: loading ? 0.5 : 1,
        fontFamily: 'var(--font-sans)',
        transition: 'color 0.1s',
      }}
    >
      {loading ? '…' : children}
    </button>
  )
}