import './course-presentation.css'
import { useId, useRef, useState, type RefObject } from 'react'
import { Archive, Copy, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import { Button } from '../../components/base/buttons/button'
import { Input } from '../../components/base/input/input'
import { Modal } from '../../components/base/modal/modal'

export type ManagedCourse = {
  id: string; name: string; year_level: string | null; section: string | null
  archived_at?: string | null; management_revision?: number
}
export type CourseManagementResult = { id?: string; deleted?: boolean; file_cleanup_queued?: boolean; course?: ManagedCourse }
type Action = 'edit' | 'archive' | 'restore' | 'delete'
type Preview = { name: string; revision: number; counts: Record<string, number> }
const message = (error: unknown) => error && typeof error === 'object' && 'message' in error ? String(error.message) : 'Please try again.'

export function ClassCodeCopy({ code }: { code: string | null }) {
  const [copying, setCopying] = useState(false)
  async function copy() {
    if (!code || copying) return
    setCopying(true)
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(code)
      toast.success('Class code copied to clipboard.')
    } catch {
      toast.error('Class code was not copied.', { description: 'Select the displayed code and copy it manually, or allow clipboard access.' })
    } finally { setCopying(false) }
  }
  return <Button size="sm" color="secondary" iconLeading={Copy} onClick={() => void copy()} isDisabled={!code || copying} aria-label={code ? `Copy class code ${code}` : 'Class code unavailable'} className="tw:font-mono tw:[overflow-wrap:anywhere]">Class Code: {code || 'Unavailable'}</Button>
}

/** Render only for the current assigned instructor/admin; the RPC repeats authority checks. */
export function CourseManagement({ course, online, onChanged, focusFallbackRef }: {
  course: ManagedCourse; online: boolean; onChanged: (result: CourseManagementResult) => void
  focusFallbackRef?: RefObject<HTMLElement | null>
}) {
  const id = useId()
  const [action, setAction] = useState<Action | null>(null)
  const [draft, setDraft] = useState(course)
  const [typed, setTyped] = useState('')
  const [preview, setPreview] = useState<Preview | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const operation = useRef<{ fingerprint: string; id: string } | null>(null)
  const previewRequest = useRef(0)
  function close() { if (!busy) { ++previewRequest.current; setAction(null) } }
  async function open(next: Action) {
    setDraft({ ...course }); setTyped(''); setError(''); setPreview(null); setAction(next)
    const request = ++previewRequest.current
    if (next !== 'delete') return
    setPreviewLoading(true)
    try {
      const result = await supabase.rpc('course_deletion_preview', { p_id: course.id })
      if (request !== previewRequest.current) return
      if (result.error) throw result.error
      setPreview(result.data as Preview)
    } catch (error) { if (request === previewRequest.current) setError(message(error)) }
    finally { if (request === previewRequest.current) setPreviewLoading(false) }
  }
  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!online || busy || !action || (action === 'delete' && (!preview || typed !== preview.name))) return
    const details = action === 'edit' ? { name: draft.name.trim(), year_level: draft.year_level, section: draft.section }
      : action === 'delete' ? { name: typed } : {}
    const revision = action === 'delete' ? preview!.revision : draft.management_revision ?? 0
    const fingerprint = JSON.stringify([course.id, action, revision, details])
    if (operation.current?.fingerprint !== fingerprint) operation.current = { fingerprint, id: crypto.randomUUID() }
    setBusy(true); setError('')
    try {
      const result = await supabase.rpc('manage_course', { p_id: course.id, p_revision: revision, p_operation_id: operation.current.id, p_action: action, p_details: details })
      if (result.error) throw result.error
      setAction(null)
      operation.current = null
      toast.success(action === 'delete' ? 'Course permanently deleted. Private file cleanup is queued.' : action === 'archive' ? 'Course archived' : action === 'restore' ? 'Course restored' : 'Course updated')
      onChanged(result.data as CourseManagementResult)
    } catch (error) { setError(message(error)) }
    finally { setBusy(false) }
  }
  const title = action === 'edit' ? 'Edit Course' : action === 'archive' ? 'Archive Course' : action === 'restore' ? 'Restore Course' : 'Permanently Delete Course'
  return <div data-ds-ui="" className="ds-course-controls">
    <div className="tw:flex tw:flex-wrap tw:gap-2">
      <Button size="sm" color="secondary" iconLeading={Pencil} onClick={() => void open('edit')} isDisabled={!online || busy}>Edit Course</Button>
      <Button size="sm" color="secondary" iconLeading={course.archived_at ? RotateCcw : Archive} onClick={() => void open(course.archived_at ? 'restore' : 'archive')} isDisabled={!online || busy}>{course.archived_at ? 'Restore Course' : 'Archive Course'}</Button>
      {course.archived_at && <Button size="sm" color="tertiary-destructive" iconLeading={Trash2} onClick={() => void open('delete')} isDisabled={!online || busy}>Permanently Delete</Button>}
    </div>
    {!online && <p className="tw:text-sm tw:text-muted-foreground tw:mb-0">Reconnect to manage this course.</p>}
    {action && <Modal isOpen onClose={close} ariaLabel={title} maxWidth={520} focusFallbackRef={focusFallbackRef}>
      <form onSubmit={event => void save(event)} className="tw:flex tw:flex-col tw:gap-4">
        <h2 className="h5 tw:mb-0">{title}</h2>
        {action === 'edit' ? <>
          <Input id={`${id}-name`} label="Course name" value={draft.name} maxLength={200} onChange={e => setDraft({ ...draft, name: e.target.value })} />
          <Input id={`${id}-year`} label="Year level" value={draft.year_level ?? ''} maxLength={80} onChange={e => setDraft({ ...draft, year_level: e.target.value })} />
          <Input id={`${id}-section`} label="Section / Block" value={draft.section ?? ''} maxLength={80} onChange={e => setDraft({ ...draft, section: e.target.value })} />
        </> : action === 'archive' ? <p className="tw:mb-0">Archive {course.name}? Existing work stays available to read. New enrollments, academic changes and chat messages stop until you restore it.</p>
          : action === 'restore' ? <p className="tw:mb-0">Restore {course.name} to Active Courses? Separately submitted or archived projects keep their current state.</p>
            : <>
              <p className="tw:mb-0">This permanently removes this course, enrollments, assignments, grades, course projects, discussions and chats. It cannot be undone. Personal work and shared Resources originals stay intact. Private file cleanup is queued after deletion.</p>
              {previewLoading && <p role="status">Counting course-owned work...</p>}
              {preview && <><dl className="ds-course-grid tw:mb-0">{Object.entries(preview.counts).map(([label, count]) => <div className="ds-course-half" key={label}><dt className="tw:text-sm tw:capitalize">{label.replaceAll('_', ' ')}</dt><dd>{count}</dd></div>)}</dl>
                <p className="tw:mb-0">Type <strong>{preview.name}</strong> to confirm.</p>
                <Input id={`${id}-confirm`} label="Type the course name" value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" />
              </>}
            </>}
        {error && <p role="alert" className="tw:text-destructive tw:mb-0">{error}</p>}
        <div className="tw:flex tw:flex-wrap tw:justify-end tw:gap-2">
          <Button color="secondary" onClick={close} isDisabled={busy}>Cancel</Button>
          <Button type="submit" color={action === 'delete' ? 'tertiary-destructive' : 'primary'} isLoading={busy} isDisabled={!online || busy || (action === 'edit' && !draft.name.trim()) || (action === 'delete' && (!preview || typed !== preview.name))}>
            {action === 'edit' ? 'Save Course' : action === 'delete' ? 'Delete Course Permanently' : title}
          </Button>
        </div>
      </form>
    </Modal>}
  </div>
}
