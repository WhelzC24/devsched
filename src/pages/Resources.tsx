import { useState, useRef, useEffect } from 'react'
import React from 'react'
import { supabase } from '../lib/supabase'
import useAuth from '../hooks/useAuth'
import { Upload, Link2, FileText, ExternalLink, Trash2, Loader2, Plus, BookOpen, Wrench, GraduationCap, Brain, Code, Database, Palette, Terminal, Globe, Package, Landmark, Search, Files, Award, Swords, Video, Folder } from 'lucide-react'
import { toast } from 'sonner'

type ResourceLink = {
  title: string
  url: string
  description: string
  icon: string
}

type ResourceCategory = {
  name: string
  icon: string
  color: string
  items: ResourceLink[]
}

interface UploadedFile {
  id: string
  name: string
  size: number
  type: string
  url: string
  task_id: string | null
  created_at: string
}

const categoryIcons: Record<string, React.ElementType> = {
  Documentation: BookOpen,
  Tools: Wrench,
  Academic: GraduationCap,
  Learning: Brain,
}

const itemIcons: Record<string, React.ElementType> = {
  code: Code,
  database: Database,
  palette: Palette,
  terminal: Terminal,
  github: ExternalLink,
  globe: Globe,
  package: Package,
  landmark: Landmark,
  search: Search,
  'file-text': FileText,
  files: Files,
  award: Award,
  swords: Swords,
  video: Video,
  folder: Folder,
}

const categories: ResourceCategory[] = [
  {
    name: 'Documentation',
    icon: 'book-open',
    color: 'accent',
    items: [
      { title: 'React Docs', url: 'https://react.dev', description: 'Official React reference and tutorials', icon: 'code' },
      { title: 'Supabase Docs', url: 'https://supabase.com/docs', description: 'Database, auth, and storage docs', icon: 'database' },
      { title: 'Tailwind CSS', url: 'https://tailwindcss.com/docs', description: 'Utility-first CSS framework', icon: 'palette' },
      { title: 'TypeScript Handbook', url: 'https://www.typescriptlang.org/docs/', description: 'TypeScript language reference', icon: 'file-type' },
    ],
  },
  {
    name: 'Tools',
    icon: 'wrench',
    color: 'emerald',
    items: [
      { title: 'VS Code', url: 'https://code.visualstudio.com', description: 'Code editor with rich extension ecosystem', icon: 'terminal' },
      { title: 'GitHub', url: 'https://github.com', description: 'Version control and collaboration', icon: 'github' },
      { title: 'Vercel', url: 'https://vercel.com', description: 'Frontend deployment and hosting', icon: 'globe' },
      { title: 'npm', url: 'https://www.npmjs.com', description: 'Package registry and CLI', icon: 'package' },
    ],
  },
  {
    name: 'Academic',
    icon: 'graduation-cap',
    color: 'amber',
    items: [
      { title: 'BISU Portal', url: 'https://www.bisu.edu.ph', description: 'University official portal', icon: 'landmark' },
      { title: 'Google Scholar', url: 'https://scholar.google.com', description: 'Academic papers and citations', icon: 'search' },
      { title: 'IEEE Xplore', url: 'https://ieeexplore.ieee.org', description: 'Technical papers in CS and engineering', icon: 'file-text' },
      { title: 'arXiv', url: 'https://arxiv.org', description: 'Open-access research preprints', icon: 'files' },
    ],
  },
  {
    name: 'Learning',
    icon: 'brain',
    color: 'rose',
    items: [
      { title: 'freeCodeCamp', url: 'https://www.freecodecamp.org', description: 'Free coding certifications', icon: 'award' },
      { title: 'The Odin Project', url: 'https://www.theodinproject.com', description: 'Full-stack curriculum', icon: 'swords' },
      { title: 'CS50', url: 'https://cs50.harvard.edu', description: 'Harvard intro to CS', icon: 'video' },
      { title: 'DevSched Repo', url: 'https://github.com', description: 'This project source code', icon: 'folder' },
    ],
  },
]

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
  const [taskLink, setTaskLink] = useState('')

  useEffect(() => {
    supabase.storage.from('resources').list('', { sortBy: { column: 'created_at', order: 'desc' } })
      .then(({ data, error }) => {
        if (!error && data) {
          setFiles(data.map(f => ({
            id: f.id ?? '',
            name: f.name ?? '',
            size: f.metadata?.size || 0,
            type: f.metadata?.mimetype || 'application/octet-stream',
            url: supabase.storage.from('resources').getPublicUrl(f.name).data.publicUrl,
            task_id: null,
            created_at: f.created_at ?? '',
          })))
        }
        setLoading(false)
      })
  })

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    const ext = file.name.split('.').pop()
    const path = `${user?.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
    const { error } = await supabase.storage.from('resources').upload(path, file)
    if (error) {
      toast.error('Upload failed', { description: error.message })
    } else {
      toast.success(`"${file.name}" uploaded`)
      const { data } = await supabase.storage.from('resources').list('', { sortBy: { column: 'created_at', order: 'desc' } })
      if (data) {
        setFiles(data.map(f => ({
          id: f.id ?? '',
          name: f.name ?? '',
          size: f.metadata?.size || 0,
          type: f.metadata?.mimetype || 'application/octet-stream',
          url: supabase.storage.from('resources').getPublicUrl(f.name).data.publicUrl,
          task_id: null,
          created_at: f.created_at ?? '',
        })))
      }
    }
    setUploading(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleDelete(name: string) {
    const { error } = await supabase.storage.from('resources').remove([name])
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
          <span className="text-[11px] text-deep-400">Files are stored in Supabase Storage and can be linked to tasks</span>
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
                    <a href={f.url} target="_blank" rel="noopener noreferrer" className="p-1 rounded text-deep-400 hover:text-deep-100 hover:bg-surface-warm">
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button onClick={() => handleDelete(f.name)} className="p-1 rounded text-deep-400 hover:text-rose hover:bg-surface-warm">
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

      {/* Link resource to task */}
      <div className="rounded-2xl border border-border-cream bg-surface p-4">
        <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-deep-400 mb-3">
          <Link2 className="h-3.5 w-3.5" />
          Link URL to Task
        </h3>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            className="input-field flex-1"
            placeholder="https://example.com/resource.pdf"
            value={taskLink}
            onChange={e => setTaskLink(e.target.value)}
          />
          <button onClick={() => {
            if (!taskLink.trim()) return
            toast.success('Link saved', { description: taskLink })
            setTaskLink('')
          }} className="btn btn-primary py-2 px-4 text-xs shrink-0">
            <Plus className="h-3.5 w-3.5" />
            Add Link
          </button>
        </div>
        <p className="mt-2 text-[10px] text-deep-400">
          Add external URLs (Google Docs, shared PDFs, references) to reference from your tasks.
        </p>
      </div>

      {/* Resource categories */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {categories.map((cat) => (
          <div key={cat.name} className="rounded-2xl border border-border-cream bg-surface p-4">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-deep-400 mb-3">
              {React.createElement(categoryIcons[cat.name] || BookOpen, { className: 'h-3.5 w-3.5' })}
              {cat.name}
            </h3>
            <div className="space-y-2">
              {cat.items.map((item) => {
                const ItemIcon = itemIcons[item.icon] || ExternalLink
                return (
                  <a
                    key={item.title}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-surface-warm/50 transition-colors group"
                  >
                    <ItemIcon className="h-4 w-4 shrink-0 text-deep-400" />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium text-deep-100 group-hover:text-accent-dark transition-colors">{item.title}</div>
                      <div className="text-[10px] text-deep-400 truncate">{item.description}</div>
                    </div>
                    <ExternalLink className="h-3 w-3 shrink-0 text-deep-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </a>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
