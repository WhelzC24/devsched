import { Input as UiInput } from '@/components/ui/input'
import './course-presentation.css'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/base/buttons/button'
import { saveInstructionFiles, uploadInstructionFile } from './assignmentFileService'
import { validateAssignmentFiles, type AssignmentAttachment } from './assignmentAttachments'

type SaveRequest = { taskId: string; expectedUpdatedAt: string; attachmentIds: string[]; operationId: string }
type Props = { assignment: { id: string; updated_at?: string }; files: AssignmentAttachment[]; online: boolean; readOnly?: boolean; initialFiles?: File[]; onDraftChange?: (files: File[]) => void; onSaved: () => void | Promise<void> }

export default function AssignmentInstructionFiles({ assignment, files: published, online, readOnly = false, initialFiles, onDraftChange, onSaved }: Props) {
  const [open, setOpen] = useState(Boolean(initialFiles?.length))
  const [base, setBase] = useState({ version: assignment.updated_at, files: published })
  const [kept, setKept] = useState(published)
  const [files, setFiles] = useState<File[]>(initialFiles ?? [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [progress, setProgress] = useState('')
  const [retry, setRetry] = useState<SaveRequest | null>(null)
  const uploaded = useRef(new Map<File, AssignmentAttachment>())
  const controller = useRef<AbortController | null>(null)
  const alive = useRef(true)
  const dirty = files.length > 0 || kept.map(file => file.id).join() !== base.files.map(file => file.id).join()
  const changed = base.version !== assignment.updated_at || base.files.map(file => file.id).join() !== published.map(file => file.id).join()
  useEffect(() => { alive.current = true; return () => { alive.current = false; controller.current?.abort() } }, [])
  function updateSelectedFiles(next: File[]) {
    setFiles(next)
    onDraftChange?.(next)
  }

  function reload() {
    setBase({ version: assignment.updated_at, files: published }); setKept(published); updateSelectedFiles([]); setRetry(null); setError(''); setNotice(''); uploaded.current.clear()
  }
  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!online || readOnly || busy || !base.version || (!dirty && !retry) || (changed && !retry)) return
    setBusy(true); setError('')
    const abort = new AbortController(); controller.current = abort
    let confirmed = false
    try {
      let request = retry
      if (!request) {
        const selected = [...kept]
        for (const file of files) {
          abort.signal.throwIfAborted()
          let candidate = uploaded.current.get(file)
          if (!candidate) {
            candidate = await uploadInstructionFile(assignment.id, file, abort.signal, (loaded, total) => {
              if (alive.current) setProgress(`Uploading ${file.name}: ${Math.round(loaded / total * 100)}%`)
            })
            uploaded.current.set(file, candidate)
          }
          selected.push(candidate)
        }
        abort.signal.throwIfAborted()
        request = { taskId: assignment.id, expectedUpdatedAt: base.version, attachmentIds: selected.map(file => file.id), operationId: crypto.randomUUID() }
        if (alive.current) setRetry(request)
      }
      if (alive.current) setProgress('Saving files...')
      await saveInstructionFiles(request)
      confirmed = true
    } catch (cause) {
      if (alive.current) setError(abort.signal.aborted ? 'Upload cancelled. Your selection is kept for retry.' : cause instanceof Error ? cause.message : 'Files were not confirmed. Retry when connected.')
    } finally { if (alive.current) { setBusy(false); setProgress('') } }
    if (!confirmed || !alive.current) return
    // A replay confirms the prior operation, then fetches current files instead
    // of overwriting a newer remote selection with the old operation's payload.
    setRetry(null); updateSelectedFiles([]); setBase({ version: assignment.updated_at, files: published }); setKept(published); uploaded.current.clear(); setOpen(false); setNotice('Activity sheet changes confirmed.')
    try { await onSaved() }
    catch { if (alive.current) setError('Files were saved. Refresh the assignment to see the latest list.') }
  }
  return <div data-ds-ui="" className="tw:mt-4">
    <Button className="tw:max-w-full tw:whitespace-normal tw:[overflow-wrap:anywhere] tw:text-left tw:h-auto tw:py-2" color="secondary" size="sm" onClick={() => { if (!open && !dirty && !retry) reload(); setOpen(value => !value) }} isDisabled={!online || readOnly || busy} title={readOnly ? 'Restore the course to manage assignment files.' : undefined}>{open ? 'Hide File Editor' : 'Manage Activity Sheets'}</Button>
    {readOnly && open && dirty && <p role="status" className="tw:text-sm tw:mt-2 tw:mb-0">The course is archived. Your unsaved file selection stays in this view; restore the course before saving it.</p>}
    {open && <form aria-label="Assignment activity sheets" onSubmit={event => void save(event)} className="tw:border tw:rounded-lg tw:p-4 tw:mt-2 tw:flex tw:flex-col tw:gap-2">
      <p className="tw:text-sm tw:mb-0">Publish activity sheets, instructions or templates for enrolled students. Changes take effect only after Save Files.</p>
      {changed && <div role="status" className="tw:text-sm tw:border tw:rounded-md tw:p-2"><p>A newer assignment or file selection is available. Your unsaved files are kept.{retry ? ' Retry to confirm the earlier save, then load the latest list.' : ''}</p><Button className="tw:max-w-full tw:whitespace-normal tw:[overflow-wrap:anywhere] tw:text-left tw:h-auto tw:py-2" color="secondary" size="sm" onClick={reload} isDisabled={busy}>Reload Latest and Discard Draft</Button></div>}
      <label htmlFor={`instruction-files-${assignment.id}`}>Activity sheets / templates</label>
      <UiInput id={`instruction-files-${assignment.id}`} className="" type="file" multiple accept=".pdf,.docx,.xlsx,.pptx,.jpg,.jpeg,.png" disabled={!online || readOnly || busy} onChange={event => {
        const selected = [...files, ...Array.from(event.target.files ?? [])]
        const invalid = validateAssignmentFiles(selected)
        if (invalid || selected.length + kept.length > 5) setError(invalid ?? 'Choose at most five files.')
        else { updateSelectedFiles(selected); setRetry(null); setError('') }
        event.target.value = ''
      }} />
      <p className="tw:text-sm tw:mb-0">Up to five files, 10 MB each. PDF, Office documents, JPG or PNG. Uploads require internet.</p>
      {kept.map(file => <div key={file.id} className="tw:flex tw:flex-wrap tw:items-center tw:gap-2"><span className="tw:text-sm tw:text-muted-foreground">Published</span><span className="tw:[overflow-wrap:anywhere]">{file.original_name}</span><Button className="tw:max-w-full tw:whitespace-normal tw:[overflow-wrap:anywhere] tw:text-left tw:h-auto tw:py-2" size="sm" color="secondary" isDisabled={readOnly || busy} onClick={() => { setKept(current => current.filter(item => item.id !== file.id)); setRetry(null) }}>Remove {file.original_name}</Button></div>)}
      {files.map((file, index) => <div key={index} className="tw:flex tw:flex-wrap tw:items-center tw:gap-2"><span className="tw:text-sm tw:text-muted-foreground">Selected</span><span className="tw:[overflow-wrap:anywhere]">{file.name}</span><Button className="tw:max-w-full tw:whitespace-normal tw:[overflow-wrap:anywhere] tw:text-left tw:h-auto tw:py-2" size="sm" color="secondary" isDisabled={readOnly || busy} onClick={() => { updateSelectedFiles(files.filter((_, i) => i !== index)); setRetry(null) }}>Remove {file.name}</Button></div>)}
      {progress && <p role="status" className="tw:text-sm tw:mb-0 tw:[overflow-wrap:anywhere]">{progress}</p>}
      <div className="tw:flex tw:flex-wrap tw:gap-2">
        <Button className="tw:max-w-full tw:whitespace-normal tw:[overflow-wrap:anywhere] tw:text-left tw:h-auto tw:py-2" type="submit" size="sm" isLoading={busy} isDisabled={!online || readOnly || busy || !base.version || (!dirty && !retry) || (changed && !retry)}>{retry ? 'Retry Save Files' : 'Save Files'}</Button>
        {busy && progress !== 'Saving files...' && <Button className="tw:max-w-full tw:whitespace-normal tw:[overflow-wrap:anywhere] tw:text-left tw:h-auto tw:py-2" size="sm" color="secondary" onClick={() => controller.current?.abort()}>Cancel Upload</Button>}
      </div>
    </form>}
    {error && <p role="alert" className="tw:text-destructive tw:text-sm tw:mt-2 tw:mb-0">{error}</p>}
    {notice && <p role="status" className="tw:text-sm tw:mt-2 tw:mb-0">{notice}</p>}
  </div>
}
