'use client'

import { useState } from 'react'
import { getPortalSignedUrl } from '@/actions/portal'
import { formatDate, bytesToMB } from '@/lib/utils'

const STATUS_CFG: Record<string, { label: string; color: string; bg: string }> = {
  todo:     { label: 'To Do',       color: 'var(--muted)',  bg: 'rgba(122,131,148,0.15)' },
  progress: { label: 'In Progress', color: 'var(--blue)',   bg: 'var(--blue-dim)'        },
  review:   { label: 'In Review',   color: 'var(--amber)',  bg: 'var(--amber-dim)'       },
  done:     { label: 'Done',        color: 'var(--green)',  bg: 'var(--green-dim)'       },
}

const FILE_ICONS: Record<string, string> = {
  pdf: '📄', doc: '📝', docx: '📝', xls: '📊', xlsx: '📊',
  ppt: '📑', pptx: '📑', zip: '🗜', mp4: '🎬', mp3: '🎵',
  jpg: '🖼', jpeg: '🖼', png: '🖼', gif: '🖼', svg: '🖼', webp: '🖼',
}

function fileIcon(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  return FILE_ICONS[ext] ?? '📎'
}

interface Project {
  id: string
  title: string
  description: string | null
  status: string
  due_date: string | null
  created_at: string
  files: Array<{
    id: string
    file_name: string
    file_path: string
    file_size: number | null
    created_at: string
  }>
  invoices: Array<{
    id: string
    amount: number
    currency: string
    status: string
    due_date: string | null
    paid_at: string | null
  }>
}

interface Props {
  project: Project
  token: string
}

export function PortalProjectCard({ project, token }: Props) {
  const [expanded, setExpanded] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const cfg = STATUS_CFG[project.status] ?? STATUS_CFG.todo

  const isOverdue = project.due_date && project.status !== 'done' && new Date(project.due_date) < new Date()
  const unpaidInvoices = project.invoices.filter(i => i.status !== 'paid')
  const paidInvoices   = project.invoices.filter(i => i.status === 'paid')

  async function handleDownload(filePath: string, fileName: string) {
    setDownloadingId(filePath)
    const isPdf = fileName.split('.').pop()?.toLowerCase() === 'pdf'
    const pdfTab = isPdf ? window.open('', '_blank') : null
    if (isPdf && !pdfTab) {
      alert('Allow pop-ups to open PDFs in a new tab.')
      setDownloadingId(null)
      return
    }
    if (pdfTab) pdfTab.opener = null

    try {
      const url = await getPortalSignedUrl(token, filePath)
      if (!url) {
        pdfTab?.close()
        alert('Could not generate download link.')
        return
      }
      if (isPdf && pdfTab) {
        pdfTab.location.href = url
      } else {
        const a = document.createElement('a')
        a.href = url
        a.download = fileName
        a.click()
      }
    } catch {
      pdfTab?.close()
      alert('Could not download this file. Please try again.')
    } finally {
      setDownloadingId(null)
    }
  }

  return (
    <div style={{
      background: 'var(--bg2)', border: '1px solid var(--border)',
      borderRadius: 'var(--r2)', overflow: 'hidden',
      transition: 'border-color 0.15s',
    }}>
      {/* Header — always visible */}
      <div
        onClick={() => setExpanded(e => !e)}
        style={{
          display: 'flex', alignItems: 'center', gap: 14,
          padding: '16px 20px', cursor: 'pointer',
          userSelect: 'none',
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>
              {project.title}
            </span>
            <span style={{
              display: 'inline-flex', alignItems: 'center',
              padding: '2px 10px', borderRadius: 20,
              fontSize: 11.5, fontWeight: 500,
              color: cfg.color, background: cfg.bg,
            }}>
              {cfg.label}
            </span>
            {isOverdue && (
              <span style={{ fontSize: 11.5, color: 'var(--red)' }}>⚠ Overdue</span>
            )}
          </div>
          {project.description && (
            <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0, lineHeight: 1.5 }}>
              {project.description}
            </p>
          )}
        </div>

        {/* Summary chips */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
          {project.files.length > 0 && (
            <Chip label={`${project.files.length} file${project.files.length !== 1 ? 's' : ''}`} />
          )}
          {unpaidInvoices.length > 0 && (
            <Chip label={`${unpaidInvoices.length} unpaid`} color="var(--amber)" />
          )}
          {paidInvoices.length > 0 && (
            <Chip label={`${paidInvoices.length} paid`} color="var(--green)" />
          )}
          {project.due_date && (
            <span style={{ fontSize: 12, color: isOverdue ? 'var(--red)' : 'var(--muted2)', whiteSpace: 'nowrap' }}>
              Due {formatDate(project.due_date)}
            </span>
          )}
          <span style={{ fontSize: 14, color: 'var(--muted2)', marginLeft: 4 }}>
            {expanded ? '▲' : '▼'}
          </span>
        </div>
      </div>

      {/* Expanded content */}
      {expanded && (
        <div style={{ borderTop: '1px solid var(--border)' }}>

          {/* Files */}
          {project.files.length > 0 && (
            <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
              <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--muted2)', marginBottom: 10 }}>
                Files
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {project.files.map(file => (
                  <div key={file.id} style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    background: 'var(--bg3)', borderRadius: 'var(--r)',
                    padding: '8px 12px',
                  }}>
                    <span style={{ fontSize: 16, flexShrink: 0 }}>{fileIcon(file.file_name)}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontSize: 13.5, color: 'var(--text)', fontWeight: 500,
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      }}>
                        {file.file_name}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--muted2)' }}>
                        {file.file_size ? bytesToMB(file.file_size) : 'Size unavailable'} · {formatDate(file.created_at)}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDownload(file.file_path, file.file_name)}
                      disabled={downloadingId === file.file_path}
                      style={{
                        background: 'var(--bg2)', border: '1px solid var(--border2)',
                        color: 'var(--cyan)', padding: '5px 12px',
                        borderRadius: 'var(--r)', fontSize: 12.5, cursor: 'pointer',
                        fontFamily: 'var(--font-sans)', flexShrink: 0,
                        opacity: downloadingId === file.file_path ? 0.5 : 1,
                      }}
                    >
                      {downloadingId === file.file_path ? '…' : '⬇ Download'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Invoices */}
          {project.invoices.length > 0 && (
            <div style={{ padding: '14px 20px' }}>
              <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5, color: 'var(--muted2)', marginBottom: 10 }}>
                Invoices
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {project.invoices.map(inv => {
                  const isPaid    = inv.status === 'paid'
                  const invOverdue = !isPaid && inv.due_date && new Date(inv.due_date) < new Date()
                  const invStatus  = isPaid ? 'paid' : invOverdue ? 'overdue' : 'pending'
                  const invCfg    = {
                    pending: { label: 'Pending', color: 'var(--amber)', bg: 'var(--amber-dim)' },
                    paid:    { label: 'Paid',    color: 'var(--green)', bg: 'var(--green-dim)' },
                    overdue: { label: 'Overdue', color: 'var(--red)',   bg: 'var(--red-dim)'   },
                  }[invStatus]

                  return (
                    <div key={inv.id} style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      background: 'var(--bg3)', borderRadius: 'var(--r)',
                      padding: '10px 14px', gap: 12, flexWrap: 'wrap',
                    }}>
                      <div>
                        <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>
                          {new Intl.NumberFormat('en-US', { style: 'currency', currency: inv.currency }).format(inv.amount)}
                        </span>
                        {inv.due_date && (
                          <span style={{ fontSize: 12, color: invOverdue ? 'var(--red)' : 'var(--muted2)', marginLeft: 10 }}>
                            Due {formatDate(inv.due_date)}
                          </span>
                        )}
                        {inv.paid_at && (
                          <span style={{ fontSize: 12, color: 'var(--green)', marginLeft: 10 }}>
                            Paid {formatDate(inv.paid_at)}
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{
                          padding: '3px 10px', borderRadius: 20,
                          fontSize: 11.5, fontWeight: 500,
                          color: invCfg.color, background: invCfg.bg,
                        }}>
                          {invCfg.label}
                        </span>
                        {!isPaid && (
                          <a
                            href={`/pay/${inv.id}`}
                            style={{
                              background: 'var(--cyan)', color: '#000',
                              padding: '5px 14px', borderRadius: 'var(--r)',
                              fontSize: 12.5, fontWeight: 600, textDecoration: 'none',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            ⚡ Pay
                          </a>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {project.files.length === 0 && project.invoices.length === 0 && (
            <div style={{ padding: '20px', textAlign: 'center', fontSize: 13, color: 'var(--muted2)' }}>
              No files or invoices attached yet.
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Chip({ label, color }: { label: string; color?: string }) {
  return (
    <span style={{
      fontSize: 11.5, padding: '2px 8px', borderRadius: 10,
      background: 'var(--bg3)', color: color ?? 'var(--muted)',
      border: '1px solid var(--border)', whiteSpace: 'nowrap',
    }}>
      {label}
    </span>
  )
}