import '@/styles/role-pages.css'
import { Input as UiInput } from '@/components/ui/input'
import { Button as UiButton } from '@/components/ui/button'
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
          <div className="tw:flex tw:flex-col tw:gap-4">
            <Card className="border-2 tw:border-dashed tw:text-center" style={{ borderColor: 'var(--border)' }}>
              <UiInput ref={fileInputRef} type="file" accept=".pdf,.doc,.docx,.txt,.zip,.csv,.json,.png,.jpg,.svg" className="tw:hidden" onChange={handleUpload} />
              <UiButton variant="outline" onClick={() => fileInputRef.current?.click()} disabled={uploading} aria-label="Upload a resource file" className="tw:h-auto tw:py-4 tw:flex tw:flex-col tw:items-center tw:gap-2 tw:mx-auto tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:no-underline" style={{ color: 'var(--muted-foreground)' }}>
                {uploading ? <Loader2 size={32} className="tw:text-primary tw:animate-spin" /> : <div className="tw:flex tw:items-center tw:justify-center tw:rounded-full tw:bg-secondary" style={{ width: 56, height: 56 }}><Upload size={24} className="tw:text-primary" /></div>}
                <span className="tw:font-semibold" style={{ fontSize: '14px', color: 'var(--foreground)' }}>{uploading ? 'Uploading...' : 'Upload a file'}</span>
                <span style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>PDF, Docs, ZIP, CSV, JSON, or images</span>
              </UiButton>
            </Card>
            <Card>
              <p className="ds-role-eyebrow tw:mb-2">Private library</p>
              <p className="tw:mb-0" style={{ fontSize: '12px', color: 'var(--muted-foreground)' }}>{files.length} uploaded file{files.length === 1 ? '' : 's'}</p>
            </Card>
          </div>
        </PageSidebar>
      }
    >
      <div>

      {/* Uploaded files */}
      <div>
        <div className="tw:flex tw:items-center tw:gap-2 tw:mb-4">
          <h3 className="tw:flex tw:items-center tw:gap-2 tw:font-semibold tw:uppercase tw:mb-0" style={{ fontSize: '.8125rem', letterSpacing: '0.06em', color: 'var(--muted-foreground)' }}>
            <FileText size={14} />
            Uploaded Files
          </h3>
          <Pill size="sm" color="neutral">{files.length}</Pill>
        </div>
        {loading ? (
          <ListSkeleton items={3} />
        ) : files.length === 0 ? (
          <Card className="border-2 tw:border-dashed tw:text-center tw:py-6" style={{ borderColor: 'var(--border)' }}>
            <p className="tw:font-semibold tw:mb-0" style={{ fontSize: '12px', color: 'var(--foreground)' }}>No files uploaded yet</p>
            <p className="tw:mt-1 tw:mb-0" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)' }}>Upload PDFs, documents, and other academic resources above.</p>
          </Card>
        ) : (
          <div className="ds-role-grid ds-role-cols-1 ds-role-sm-2 ds-role-lg-3 ds-role-gap-3">
            {files.map((f) => {
              const category = categorize(f.type)
              const CategoryIcon = category.icon
              return (
                <div data-ds-ui="" className="ds-role-cell" key={f.id}>
                  <Card noPadding interactive className="tw:p-4">
                    <div className="tw:flex tw:items-start tw:justify-between tw:gap-2">
                      <div className="tw:flex tw:items-center tw:gap-2 tw:truncate" style={{ minWidth: 0 }}>
                        <CategoryIcon size={16} className="tw:shrink-0 tw:text-primary" />
                        <span className="tw:font-medium tw:truncate" style={{ fontSize: '12px', color: 'var(--foreground)' }}>{f.name}</span>
                      </div>
                      <div className="tw:flex tw:items-center tw:gap-1 tw:shrink-0">
                        <UiButton variant="outline"
                          onClick={() => handleOpen(f.name)}
                          className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:p-0 tw:rounded-md tw:inline-flex tw:items-center tw:justify-center"
                          style={{ width: 32, height: 32, color: 'var(--muted-foreground)' }}
                          aria-label={`Open ${f.name}`}
                        >
                          <ExternalLink size={14} />
                        </UiButton>
                        <UiButton variant="outline"
                          onClick={() => setFileToDelete(f.name)}
                          className="tw:inline-flex tw:min-h-10 tw:items-center tw:rounded-md tw:bg-transparent tw:text-link tw:underline-offset-4 tw:hover:underline tw:p-0 tw:rounded-md tw:text-destructive tw:inline-flex tw:items-center tw:justify-center"
                          style={{ width: 32, height: 32 }}
                          aria-label={`Delete ${f.name}`}
                        >
                          <Trash2 size={14} />
                        </UiButton>
                      </div>
                    </div>
                    <div className="tw:mt-2 tw:flex tw:items-center tw:gap-2">
                      <Pill size="sm" color={category.color}>{category.label}</Pill>
                      <span style={{ fontSize: '.75rem', color: 'var(--muted-foreground)' }}>{formatSize(f.size)}</span>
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
        <div className="tw:flex tw:items-start tw:gap-4 tw:mb-6">
          <div className="tw:flex tw:items-center tw:justify-center tw:rounded-lg tw:shrink-0 tw:bg-destructive/10" style={{ width: 36, height: 36 }}>
            <Trash2 size={18} className="tw:text-destructive" />
          </div>
          <div>
            <h2 id="resources-delete-file-title" className="tw:text-base tw:font-semibold tw:mb-1" style={{ color: 'var(--foreground)' }}>Delete &ldquo;{fileToDelete}&rdquo;?</h2>
            <p className="tw:text-sm tw:mb-0" style={{ color: 'var(--muted-foreground)' }}>
              This file will be permanently removed from your private storage. This cannot be undone.
            </p>
          </div>
        </div>
        <div className="tw:flex tw:gap-2">
          <Button type="button" color="secondary" size="sm" className="tw:grow" onClick={() => setFileToDelete(null)}>Cancel</Button>
          <Button type="button" color="primary-destructive" size="sm" className="tw:grow" isDisabled={deleting} onClick={handleDelete}>
            {deleting ? 'Deleting...' : 'Delete File'}
          </Button>
        </div>
      </Modal>
      </div>
    </PageLayout>
  )
}
