import { useState, useRef, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import useAuth from '../hooks/useAuth'
import { Upload, FileText, ExternalLink, Trash2, Loader2, Image, Archive, FileSpreadsheet } from 'lucide-react'
import { toast } from 'sonner'
import { ListSkeleton } from '../components/Skeleton'
import { Card } from '@/components/base/card/card'
import { Pill, type PillColor } from '@/components/base/badges/pill'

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

export default function Resources() {
  const { user } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [files, setFiles] = useState<UploadedFile[]>([])
  const [loading, setLoading] = useState(true)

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
    const ext = file.name.split('.').pop()
    const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
    const { error } = await supabase.storage.from('resources').upload(path, file)
    if (error) {
      toast.error('Upload failed', { description: error.message })
    } else {
      toast.success(`"${file.name}" uploaded`)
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

  async function handleDelete(name: string) {
    const userId = user?.id
    if (!userId) {
      toast.error('Please sign in again to delete this file.')
      return
    }
    const { error } = await supabase.storage.from('resources').remove([`${userId}/${name}`])
    if (error) {
      toast.error('Delete failed', { description: error.message })
    } else {
      toast.success('File deleted')
      setFiles(prev => prev.filter(f => f.name !== name))
    }
  }

  return (
    <div className="d-flex flex-column gap-4">
      {/* Header */}
      <div>
        <h2 className="fw-bold mb-0" style={{ fontSize: '18px', color: 'var(--color-deep-50)' }}>Resources</h2>
        <p className="mt-1 mb-0" style={{ fontSize: '12px', color: 'var(--color-deep-300)' }}>Upload and manage your private academic files</p>
      </div>

      {/* Upload area */}
      <Card className="border-2 border-dashed text-center" style={{ borderColor: 'var(--color-border-warm)' }}>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx,.txt,.zip,.csv,.json,.png,.jpg,.svg"
          className="d-none"
          onChange={handleUpload}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          aria-label="Upload a resource file"
          className="d-flex flex-column align-items-center gap-2 mx-auto btn btn-link text-decoration-none"
          style={{ color: 'var(--color-deep-400)' }}
        >
          {uploading ? (
            <Loader2 size={32} className="text-primary" style={{ animation: 'spinner-border 0.75s linear infinite' }} />
          ) : (
            <div className="d-flex align-items-center justify-content-center rounded-circle bg-primary-subtle" style={{ width: 56, height: 56 }}>
              <Upload size={24} className="text-primary" />
            </div>
          )}
          <span className="fw-semibold" style={{ fontSize: '14px', color: 'var(--color-deep-100)' }}>{uploading ? 'Uploading...' : 'Upload a file'}</span>
          <span style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>PDF, Docs, ZIP, CSV, JSON, or images</span>
          <span style={{ fontSize: '11px', color: 'var(--color-deep-400)' }}>Files are stored privately in your own space — only you can open them.</span>
        </button>
      </Card>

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
                        <button onClick={() => handleOpen(f.name)} className="btn btn-link p-1 rounded-2" style={{ color: 'var(--color-deep-400)' }} aria-label={`Open ${f.name}`}>
                          <ExternalLink size={14} />
                        </button>
                        <button onClick={() => handleDelete(f.name)} className="btn btn-link p-1 rounded-2 text-danger" aria-label={`Delete ${f.name}`}>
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
    </div>
  )
}
