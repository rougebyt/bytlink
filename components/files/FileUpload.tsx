'use client'
// TODO Phase 3 — drag-and-drop upload to Supabase Storage with progress bar
export function FileUpload({ projectId }: { projectId: string }) {
  return (
    <div
      style={{
        border: '2px dashed var(--border2)',
        borderRadius: 'var(--r2)',
        padding: 32,
        textAlign: 'center',
        color: 'var(--muted)',
        fontSize: 13,
      }}
    >
      File upload — Phase 3 (project: {projectId})
    </div>
  )
}
