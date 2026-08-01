import { useState, useRef, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import useAuth from '../hooks/useAuth'
import { Upload, FileText, ExternalLink, Trash2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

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
    <div className="space-y-6">
      {/* Upload area */}
      <div className="rounded-2xl border-2 border-dashed border-border-warm bg-surface p-6 text-center transition-colors hover:border-accent/40">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx,.txt,.zip,.csv,.json,.png,.jpg,.svg"
          className="hidden"
          onChange={handleUpload}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          aria-label="Upload a resource file"
          className="flex flex-col items-center gap-2 mx-auto text-deep-400 hover:text-deep-100 transition-colors"
        >
          {uploading ? (
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
          ) : (
            <Upload className="h-8 w-8" />
          )}
          <span className="text-sm font-medium">{uploading ? 'Uploading...' : 'Upload a file (PDF, Docs, ZIP, CSV, JSON...)'}</span>
          <span className="text-[11px] text-deep-400">Files are stored privately in your own space — only you can open them.</span>
        </button>
      </div>

      {/* Uploaded files */}
      <div>
        <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-deep-400 mb-3">
          <FileText className="h-3.5 w-3.5" />
          Uploaded Files ({files.length})
        </h3>
        {loading ? (
          <div className="flex items-center justify-center py-8 text-deep-400 text-sm">
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
            Loading files...
          </div>
        ) : files.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-warm bg-surface px-4 py-6 text-center">
            <p className="text-xs text-deep-300">No files uploaded yet</p>
            <p className="text-[11px] text-deep-400 mt-1">Upload PDFs, documents, and other academic resources above.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {files.map((f) => (
              <div key={f.id} className="group rounded-xl border border-border-cream bg-surface p-3 hover:border-accent/30 transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 shrink-0 text-accent-dark" />
                    <span className="text-xs font-medium text-deep-100 truncate">{f.name}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => handleOpen(f.name)} className="p-1 rounded text-deep-400 hover:text-deep-100 hover:bg-surface-warm" aria-label={`Open ${f.name}`}>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => handleDelete(f.name)} className="p-1 rounded text-deep-400 hover:text-rose hover:bg-surface-warm" aria-label={`Delete ${f.name}`}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="text-[10px] text-deep-400">{formatSize(f.size)}</span>
                  <span className="text-[10px] text-deep-400">·</span>
                  <span className="text-[10px] text-deep-400 truncate">{f.type}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
