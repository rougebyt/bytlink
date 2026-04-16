'use client'

import { useState, useRef, useCallback } from 'react'
import { uploadFile } from '@/actions/files'
import type { ProjectFile } from '@/types'

interface Props {
  projectId: string
  onUploaded: (file: ProjectFile) => void
}

export function FileUpload({ projectId, onUploaded }: Props) {
  const [isDragging, setIsDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFiles = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const file = files[0]

    if (file.size > 50 * 1024 * 1024) {
      setError('File exceeds the 50 MB limit.')
      return
    }

    setError(null)
    setUploading(true)
    setProgress(10) // Show immediate feedback

    // Fake incremental progress while server action runs
    const interval = setInterval(() => {
      setProgress(prev => (prev < 85 ? prev + 5 : prev))
    }, 200)

    const formData = new FormData()
    formData.append('file', file)

    try {
      const result = await uploadFile(projectId, formData)
      clearInterval(interval)

      if (result.error) {
        setError(result.error)
        setProgress(0)
      } else if (result.data) {
        setProgress(100)
        setTimeout(() => {
          setProgress(0)
          setUploading(false)
          onUploaded(result.data!)
        }, 400)
        return
      }
    } catch {
      clearInterval(interval)
      setError('Upload failed. Please try again.')
      setProgress(0)
    }

    setUploading(false)
  }, [projectId, onUploaded])

  function onDragOver(e: React.DragEvent) {
    e.preventDefault()
    setIsDragging(true)
  }

  function onDragLeave(e: React.DragEvent) {
    e.preventDefault()
    setIsDragging(false)
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    setIsDragging(false)
    handleFiles(e.dataTransfer.files)
  }

  return (
    <div>
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => !uploading && inputRef.current?.click()}
        style={{
          border: `2px dashed ${isDragging ? 'var(--cyan)' : 'var(--border2)'}`,
          borderRadius: 'var(--r2)',
          padding: '28px 20px',
          textAlign: 'center',
          cursor: uploading ? 'default' : 'pointer',
          background: isDragging ? 'var(--cyan-glow)' : 'transparent',
          transition: 'border-color 0.15s, background 0.15s',
        }}
      >
        <input
          ref={inputRef}
          type="file"
          style={{ display: 'none' }}
          onChange={e => handleFiles(e.target.files)}
          disabled={uploading}
        />

        {uploading ? (
          <div>
            <div style={{ fontSize: 13.5, color: 'var(--muted)', marginBottom: 12 }}>
              Uploading…
            </div>
            <div style={{
              height: 4, background: 'var(--bg3)',
              borderRadius: 2, overflow: 'hidden',
              maxWidth: 240, margin: '0 auto',
            }}>
              <div style={{
                height: '100%',
                width: `${progress}%`,
                background: 'var(--cyan)',
                borderRadius: 2,
                transition: 'width 0.2s ease',
              }} />
            </div>
            <div style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 8 }}>
              {progress}%
            </div>
          </div>
        ) : (
          <div>
            <div style={{ fontSize: 28, marginBottom: 10, color: 'var(--muted2)' }}>⬆</div>
            <div style={{ fontSize: 13.5, color: 'var(--text)', marginBottom: 4 }}>
              Drop a file here, or <span style={{ color: 'var(--cyan)' }}>browse</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--muted2)' }}>
              Max 50 MB per file
            </div>
          </div>
        )}
      </div>

      {error && (
        <div style={{
          marginTop: 10,
          background: 'var(--red-dim)', border: '1px solid var(--red)',
          borderRadius: 'var(--r)', padding: '8px 13px',
          fontSize: 12.5, color: 'var(--red)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          {error}
          <button
            onClick={() => setError(null)}
            style={{ background: 'none', border: 'none', color: 'var(--red)', cursor: 'pointer', fontSize: 15 }}
          >×</button>
        </div>
      )}
    </div>
  )
}