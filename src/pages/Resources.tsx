import { useState, useRef, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import useAuth from '../hooks/useAuth'
import { Upload, FileText, ExternalLink, Trash2, Loader2, Image, Archive, FileSpreadsheet } from 'lucide-react'
import { toast } from 'sonner'
import { ListSkeleton } from '../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { Pill, type PillColor } from '@/components/base/badges/pill'
import { Button } from '@/components/base/buttons/button'
import { Modal } from '@/components/base/modal/modal'
import { PageLayout } from '../components/PageLayout'
import { PageSidebar } from '../components/PageSidebar'

interface UploadedFile {
  id: string
  name: string
  size: number
  type: string
  created_at: string
}

function formatSize(bytes: number) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / 1048576).toFixed(1) + ' MB'
}

/** Categorizes an uploaded file by its stored MIME type — a lightweight, data-driven stand-in
 * for a resource "library" grouping since files carry no separate category metadata. */
function categorize(mimeType: string): { label: string; color: PillColor; icon: typeof FileText } {
  if (mimeType.startsWith('image/')) return { label: 'Image', color: 'gold', icon: Image }
  if (mimeType.includes('zip') || mimeType.includes('compressed')) return { label: 'Archive', color: 'coral', icon: Archive }
  if (mimeType.includes('csv') || mimeType.includes('json') || mimeType.includes('sheet')) return { label: 'Data', color: 'info', icon: FileSpreadsheet }
  if (mimeType.includes('pdf') || mimeType.includes('word') || mimeType.includes('text')) return { label: 'Document', color: 'purple', icon: FileText }
  return { label: 'File', color: 'neutral', icon: FileText }
}

/**
 * Picks the storage key for an upload, keeping the name the user recognises.
 *
 * Uploads used to be stored as `<timestamp>-<random>.<ext>`, and the list renders the
 * storage key, so a file sent as `report.pdf` came back as `1787…-x7k2m.pdf`. The name is
 * now kept verbatim wherever Supabase permits it.
 *
 * It does not permit everything. Probing the live bucket, object keys accept spaces,
 * parentheses, `&`, `+`, `,`, `'`, `=`, `@`, `!`, `;` and `:`, but reject any non-ASCII
 * character (`í`, `ü`, `ñ`, emoji) with `Invalid key`, along with `[`, `]`, `~`, `%` and
 * `?`. Accented letters are therefore folded to their base letter — `Señor.pdf` becomes
 * `Senor.pdf` rather than failing the upload — and anything still unsupported becomes a
 * hyphen. `#` is dropped too: the bucket accepts it, but it would truncate the retrieval
 * URL at the fragment.
 *
 * A same-named file gets an OS-style ` (2)` suffix instead of overwriting, because these
 * are the user's only copy and silently replacing one would be data loss.
 */
function storageFileName(originalName: string, taken: Set<string>) {
  const cleaned = originalName
    // Split accented characters into base letter + combining mark, then drop the marks.
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^A-Za-z0-9 ._\-()&+,'!@=;:$*]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[.-]+/, '')
    || 'file'

  if (!taken.has(cleaned)) {
    return { name: cleaned, sanitized: cleaned !== originalName, deduped: false }
  }

  const dot = cleaned.lastIndexOf('.')
  const base = dot > 0 ? cleaned.slice(0, dot) : cleaned
  const extension = dot > 0 ? cleaned.slice(dot) : ''

  let counter = 2
  let candidate = `${base} (${counter})${extension}`
  while (taken.has(candidate)) {
    counter += 1
    candidate = `${base} (${counter})${extension}`
  }
  return { name: candidate, sanitized: cleaned !== originalName, deduped: true }
}

export default function Resources() {
  const { user } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [files, setFiles] = useState<UploadedFile[]>([])
  const [loading, setLoading] = useState(true)
  /** Name of the file awaiting delete confirmation — deletes are permanent, so never fire on first click. */
  const [fileToDelete, setFileToDelete] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const userId = user?.id

  const loadFiles = useCallback(async () => {
    if (!userId) { setLoading(false); return }
    const { data, error } = await supabase.storage
      .from('resources')
      .list(userId, { sortBy: { column: 'created_at', order: 'desc' } })
    if (error) {
      setFiles([])
    } else {
      setFiles((data ?? [])
        .filter(f => f.name && f.name !== '.emptyFolderPlaceholder')
        .map(f => ({
          id: f.id ?? f.name ?? '',
          name: f.name ?? '',
          size: f.metadata?.size || 0,
          type: f.metadata?.mimetype || 'application/octet-stream',
          created_at: f.created_at ?? '',
        })))
    }
    setLoading(false)
  }, [userId])

  useEffect(() => {
    queueMicrotask(() => void loadFiles())
  }, [loadFiles])

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !user?.id) return
    setUploading(true)

    // Listing immediately before upload rather than trusting `files` state, which can be
    // stale if another tab or device added something since this page loaded.
    const { data: existing } = await supabase.storage.from('resources').list(user.id)
    const taken = new Set((existing ?? []).map(f => f.name).filter(Boolean))
    const stored = storageFileName(file.name, taken)

    const { error } = await supabase.storage
      .from('resources')
      .upload(`${user.id}/${stored.name}`, file, { contentType: file.type || undefined })
    if (error) {
      toast.error('Upload failed', { description: error.message })
    } else if (stored.name === file.name) {
      toast.success(`"${file.name}" uploaded`)
    } else {
      // Two different reasons the name can change, and saying the wrong one is worse than
      // saying nothing: a duplicate got a numbered suffix, or file storage refused a
      // character. Duplicate wins the message when both happened, since it is the one the
      // user can act on by renaming their copy.
      toast.success(`"${file.name}" uploaded as "${stored.name}"`, {
        description: stored.deduped
          ? 'A file with that name already existed.'
          : 'Some characters in that name are not supported by file storage.',
      })
    }
    if (!error) {
      await loadFiles()
    }
    setUploading(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleOpen(name: string) {
    const userId = user?.id
    if (!userId) {
      toast.error('Please sign in again to open this file.')
      return
    }
    const { data, error } = await supabase.storage
      .from('resources')
      .createSignedUrl(`${userId}/${name}`, 60)
    if (error || !data?.signedUrl) {
      toast.error('Could not open file', { description: error?.message })
      return
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }

  async function handleDelete() {
    const name = fileToDelete
    const userId = user?.id
    if (!name) return
    if (!userId) {
      toast.error('Please sign in again to delete this file.')
      return
    }
    setDeleting(true)
    const { error } = await supabase.storage.from('resources').remove([`${userId}/${name}`])
    setDeleting(false)
    if (error) {
      toast.error('Delete failed', { description: error.message })
      return
    }
    toast.success('File deleted')
    setFiles(prev => prev.filter(f => f.name !== name))
    setFileToDelete(null)
  }

  return (
    <PageLayout
      sidebar={
        <PageSidebar title="Resource tools">
          <div className="d-flex flex-column gap-3">
            <Card className="border-2 border-dashed text-center" style={{ borderColor: 'var(--color-border-warm)' }}>
              <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx,.txt,.zip,.csv,.json,.png,.jpg,.svg" className="d-none" onChange={handleUpload} />
              <button onClick={() => fileInputRef.current?.click()} disabled={uploading} aria-label="Upload a resource file" className="d-flex flex-column align-items-center gap-2 mx-auto btn btn-link text-decoration-none" style={{ color: 'var(--color-deep-400)' }}>
                {uploading ? <Loader2 size={32} className="text-primary" style={{ animation: 'spinner-border 0.75s linear infinite' }} /> : <div className="d-flex align-items-center justify-content-center rounded-circle bg-primary-subtle" style={{ width: 56, height: 56 }}><Upload size={24} className="text-primary" /></div>}
                <span className="fw-semibold" style={{ fontSize: '14px', color: 'var(--color-deep-100)' }}>{uploading ? 'Uploading...' : 'Upload a file'}</span>
                <span style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>PDF, Docs, ZIP, CSV, JSON, or images</span>
              </button>
            </Card>
            <Card>
              <p className="label-eyebrow mb-2">Private library</p>
              <p className="mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-300)' }}>{files.length} uploaded file{files.length === 1 ? '' : 's'}</p>
            </Card>
          </div>
        </PageSidebar>
      }
    >
      <div>

      {/* Uploaded files */}
      <div>
        <div className="d-flex align-items-center gap-2 mb-3">
          <h3 className="d-flex align-items-center gap-2 fw-bold text-uppercase mb-0" style={{ fontSize: '11px', letterSpacing: '0.06em', color: 'var(--color-deep-400)' }}>
            <FileText size={14} />
            Uploaded Files
          </h3>
          <Pill size="sm" color="neutral">{files.length}</Pill>
        </div>
        {loading ? (
          <ListSkeleton items={3} />
        ) : files.length === 0 ? (
          <Card className="border-2 border-dashed text-center py-4" style={{ borderColor: 'var(--color-border-warm)' }}>
            <p className="fw-semibold mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-100)' }}>No files uploaded yet</p>
            <p className="mt-1 mb-0" style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>Upload PDFs, documents, and other academic resources above.</p>
          </Card>
        ) : (
          <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-3 g-3">
            {files.map((f) => {
              const category = categorize(f.type)
              const CategoryIcon = category.icon
              return (
                <div className="col" key={f.id}>
                  <Card noPadding interactive className="p-3">
                    <div className="d-flex align-items-start justify-content-between gap-2">
                      <div className="d-flex align-items-center gap-2 text-truncate" style={{ minWidth: 0 }}>
                        <CategoryIcon size={16} className="flex-shrink-0 text-primary" />
                        <span className="fw-medium text-truncate" style={{ fontSize: '12px', color: 'var(--color-deep-100)' }}>{f.name}</span>
                      </div>
                      <div className="d-flex align-items-center gap-1 flex-shrink-0">
                        <button
                          onClick={() => handleOpen(f.name)}
                          className="btn btn-link p-0 rounded-2 d-inline-flex align-items-center justify-content-center"
                          style={{ width: 32, height: 32, color: 'var(--color-deep-400)' }}
                          aria-label={`Open ${f.name}`}
                        >
                          <ExternalLink size={14} />
                        </button>
                        <button
                          onClick={() => setFileToDelete(f.name)}
                          className="btn btn-link p-0 rounded-2 text-danger d-inline-flex align-items-center justify-content-center"
                          style={{ width: 32, height: 32 }}
                          aria-label={`Delete ${f.name}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 d-flex align-items-center gap-2">
                      <Pill size="sm" color={category.color}>{category.label}</Pill>
                      <span style={{ fontSize: '10px', color: 'var(--color-deep-400)' }}>{formatSize(f.size)}</span>
                    </div>
                  </Card>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Permanent-delete confirmation */}
      <Modal
        isOpen={!!fileToDelete}
        onClose={() => setFileToDelete(null)}
        maxWidth={400}
        ariaLabelledBy="resources-delete-file-title"
      >
        <div className="d-flex align-items-start gap-3 mb-4">
          <div className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0 bg-danger-subtle" style={{ width: 36, height: 36 }}>
            <Trash2 size={18} className="text-danger" />
          </div>
          <div>
            <h2 id="resources-delete-file-title" className="h6 mb-1" style={{ color: 'var(--color-deep-50)' }}>Delete &ldquo;{fileToDelete}&rdquo;?</h2>
            <p className="small mb-0" style={{ color: 'var(--color-deep-300)' }}>
              This file will be permanently removed from your private storage. This cannot be undone.
            </p>
          </div>
        </div>
        <div className="d-flex gap-2">
          <Button type="button" color="secondary" size="sm" className="flex-grow-1" onClick={() => setFileToDelete(null)}>Cancel</Button>
          <Button type="button" color="primary-destructive" size="sm" className="flex-grow-1" isDisabled={deleting} onClick={handleDelete}>
            {deleting ? 'Deleting...' : 'Delete File'}
          </Button>
        </div>
      </Modal>
      </div>
    </PageLayout>
  )
}
