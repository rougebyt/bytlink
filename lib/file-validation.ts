export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024 // 50 MB

interface AllowedExtensionConfig {
  mimeTypes: readonly string[]
  canonicalMime: string
  magicBytes?: readonly number[]
}

const ALLOWED_EXTENSIONS: Record<string, AllowedExtensionConfig> = {
  // Images (raster only — SVG is excluded to prevent active script payloads)
  '.png':  { mimeTypes: ['image/png'],  canonicalMime: 'image/png',  magicBytes: [0x89, 0x50, 0x4e, 0x47] },
  '.jpg':  { mimeTypes: ['image/jpeg'], canonicalMime: 'image/jpeg', magicBytes: [0xff, 0xd8, 0xff] },
  '.jpeg': { mimeTypes: ['image/jpeg'], canonicalMime: 'image/jpeg', magicBytes: [0xff, 0xd8, 0xff] },
  '.webp': { mimeTypes: ['image/webp'], canonicalMime: 'image/webp', magicBytes: [0x52, 0x49, 0x46, 0x46] },
  '.gif':  { mimeTypes: ['image/gif'],  canonicalMime: 'image/gif',  magicBytes: [0x47, 0x49, 0x46, 0x38] },

  // Documents
  '.pdf':  { mimeTypes: ['application/pdf'], canonicalMime: 'application/pdf', magicBytes: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  '.txt':  { mimeTypes: ['text/plain'], canonicalMime: 'text/plain' },
  '.csv':  { mimeTypes: ['text/csv', 'application/csv', 'text/plain'], canonicalMime: 'text/csv' },
  '.doc':  { mimeTypes: ['application/msword'], canonicalMime: 'application/msword' },
  '.docx': {
    mimeTypes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    canonicalMime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    magicBytes: [0x50, 0x4b, 0x03, 0x04],
  },
  '.xls':  { mimeTypes: ['application/vnd.ms-excel'], canonicalMime: 'application/vnd.ms-excel' },
  '.xlsx': {
    mimeTypes: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    canonicalMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    magicBytes: [0x50, 0x4b, 0x03, 0x04],
  },
  '.ppt':  { mimeTypes: ['application/vnd.ms-powerpoint'], canonicalMime: 'application/vnd.ms-powerpoint' },
  '.pptx': {
    mimeTypes: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
    canonicalMime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    magicBytes: [0x50, 0x4b, 0x03, 0x04],
  },

  // Archives
  '.zip': {
    mimeTypes: ['application/zip', 'application/x-zip-compressed', 'multipart/x-zip'],
    canonicalMime: 'application/zip',
    magicBytes: [0x50, 0x4b],
  },
  '.gz':  { mimeTypes: ['application/gzip', 'application/x-gzip'], canonicalMime: 'application/gzip', magicBytes: [0x1f, 0x8b] },
  '.tar': { mimeTypes: ['application/x-tar'], canonicalMime: 'application/x-tar' },

  // Media
  '.mp4':  { mimeTypes: ['video/mp4'], canonicalMime: 'video/mp4' },
  '.mov':  { mimeTypes: ['video/quicktime'], canonicalMime: 'video/quicktime' },
  '.webm': { mimeTypes: ['video/webm'], canonicalMime: 'video/webm', magicBytes: [0x1a, 0x45, 0xdf, 0xa3] },
  '.mp3':  { mimeTypes: ['audio/mpeg'], canonicalMime: 'audio/mpeg' },
  '.wav':  { mimeTypes: ['audio/wav', 'audio/x-wav'], canonicalMime: 'audio/wav', magicBytes: [0x52, 0x49, 0x46, 0x46] },
}

export interface FileValidationResult {
  valid: boolean
  error?: string
  contentType?: string
}

function getExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.')
  if (idx <= 0 || idx === fileName.length - 1) return ''
  return fileName.slice(idx).toLowerCase()
}

/** Validates file size, extension, declared MIME type, and leading magic bytes. */
export function validateUploadFile(params: {
  fileName: string
  fileSize: number
  declaredType: string
  bytes: Uint8Array
}): FileValidationResult {
  const { fileName, fileSize, declaredType, bytes } = params

  if (fileSize <= 0) {
    return { valid: false, error: 'Empty files are not allowed' }
  }
  if (fileSize > MAX_FILE_SIZE_BYTES) {
    return { valid: false, error: 'File exceeds the 50 MB limit' }
  }

  const ext = getExtension(fileName)
  const config = ALLOWED_EXTENSIONS[ext]
  if (!config) {
    return {
      valid: false,
      error: `File type "${ext || 'unknown'}" is not allowed. Upload standard documents, images, archives, or media files.`,
    }
  }

  const normalizedType = declaredType.trim().toLowerCase()
  const isGenericBrowserMime = normalizedType === '' || normalizedType === 'application/octet-stream'
  if (!isGenericBrowserMime && !config.mimeTypes.includes(normalizedType)) {
    return {
      valid: false,
      error: `File MIME type "${declaredType}" does not match extension "${ext}"`,
    }
  }

  if (config.magicBytes) {
    if (bytes.length < config.magicBytes.length) {
      return { valid: false, error: 'File content is corrupted or invalid' }
    }
    for (let i = 0; i < config.magicBytes.length; i++) {
      if (bytes[i] !== config.magicBytes[i]) {
        return { valid: false, error: `File content does not match "${ext}" format` }
      }
    }
  }

  return { valid: true, contentType: config.canonicalMime }
}
