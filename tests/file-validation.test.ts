import { describe, it, expect } from 'vitest'
import { validateUploadFile, MAX_FILE_SIZE_BYTES } from '@/lib/file-validation'

describe('validateUploadFile', () => {
  it('accepts valid PDF files with matching magic bytes', () => {
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34])
    const result = validateUploadFile({
      fileName: 'contract.pdf',
      fileSize: pdfBytes.length,
      declaredType: 'application/pdf',
      bytes: pdfBytes,
    })
    expect(result).toEqual({ valid: true, contentType: 'application/pdf' })
  })

  it('accepts generic browser MIME when extension and magic bytes are valid', () => {
    const zipBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00])
    const result = validateUploadFile({
      fileName: 'deliverables.zip',
      fileSize: zipBytes.length,
      declaredType: 'application/octet-stream',
      bytes: zipBytes,
    })
    expect(result).toEqual({ valid: true, contentType: 'application/zip' })
  })

  it('rejects empty or oversized files', () => {
    expect(
      validateUploadFile({
        fileName: 'empty.txt',
        fileSize: 0,
        declaredType: 'text/plain',
        bytes: new Uint8Array(),
      }).valid
    ).toBe(false)

    expect(
      validateUploadFile({
        fileName: 'huge.txt',
        fileSize: MAX_FILE_SIZE_BYTES + 1,
        declaredType: 'text/plain',
        bytes: new Uint8Array([0x61]),
      }).valid
    ).toBe(false)
  })

  it('rejects dangerous extensions such as svg, html, and exe', () => {
    for (const [fileName, declaredType] of [
      ['xss.svg', 'image/svg+xml'],
      ['page.html', 'text/html'],
      ['malware.exe', 'application/x-msdownload'],
      ['script.js', 'application/javascript'],
    ]) {
      const result = validateUploadFile({
        fileName,
        fileSize: 10,
        declaredType,
        bytes: new Uint8Array([0x3c, 0x73, 0x76, 0x67]),
      })
      expect(result.valid).toBe(false)
    }
  })

  it('rejects spoofed files whose magic bytes do not match extension', () => {
    const htmlBytes = new TextEncoder().encode('<html><script>alert(1)</script></html>')
    const result = validateUploadFile({
      fileName: 'avatar.png',
      fileSize: htmlBytes.length,
      declaredType: 'image/png',
      bytes: htmlBytes,
    })
    expect(result.valid).toBe(false)
  })
})
