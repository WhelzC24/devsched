import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/base/buttons/button'
import { uploadAssignmentFile } from './assignmentFileService'
import { validateAssignmentFiles, type AssignmentAttachment } from './assignmentAttachments'
import type { AssignmentSubmission } from './courseWorkspaceTypes'
import type { SubmissionUpdate } from './courseworkService'

type Props = { taskId: string; online: boolean; initial?: AssignmentSubmission; attachments?: AssignmentAttachment[]; onSubmit: (input: SubmissionUpdate) => Promise<unknown> }
export default function AssignmentSubmissionEditor({ taskId, online, initial, attachments = [], onSubmit }: Props) {
  const [base, setBase] = useState(initial)
  const [content, setContent] = useState(initial?.content ?? '')
  const [existing, setExisting] = useState(attachments)
  const [files, setFiles] = useState<File[]>([])
  const uploaded = useRef(new Map<File, AssignmentAttachment>())
  const operation = useRef<string | null>(null)
  const controller = useRef<AbortController | null>(null)
  const alive = useRef(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState('')
  useEffect(() => { alive.current = true; return () => { alive.current = false; controller.current?.abort() } }, [])
  const prefix = `submission-${taskId}`
  const changedRemotely = initial?.updated_at !== base?.updated_at
  const graded = initial?.status === 'graded'
  const dirty = content !== (base?.content ?? '') || files.length > 0 || existing.map(file => file.id).join() !== attachments.map(file => file.id).join()
  if (graded && !dirty) return null
  return <form aria-label="Submit assignment work" className="d-flex flex-column gap-2" onSubmit={async event => {
    event.preventDefault()
    if (!online || busy || graded || (!content.trim() && !files.length && !existing.length)) return
    const abort = new AbortController()
    controller.current = abort
    setBusy(true); setError('')
    operation.current ??= crypto.randomUUID()
    try {
      const ids = existing.map(file => file.id)
      for (const file of files) {
        if (!uploaded.current.has(file)) {
          const saved = await uploadAssignmentFile(taskId, file, abort.signal, (loaded, total) => {
            if (alive.current) setProgress(`${file.name}: ${Math.round(loaded / total * 100)}%`)
          })
          uploaded.current.set(file, saved)
        }
        ids.push(uploaded.current.get(file)!.id)
      }
      abort.signal.throwIfAborted()
      if (!alive.current) return
      setProgress('Confirming submission…')
      const saved = await onSubmit({ taskId, expectedUpdatedAt: base?.updated_at ?? null, content: content.trim(), attachmentIds: ids, operationId: operation.current })
      if (alive.current && saved && typeof saved === 'object' && 'updated_at' in saved) {
        setBase(saved as AssignmentSubmission)
        setFiles([]); setExisting([...existing, ...files.map(file => uploaded.current.get(file)!)]); operation.current = null
      }
    } catch (cause) {
      if (alive.current) setError(cause instanceof Error ? cause.message : 'Submission failed. Please retry.')
    } finally { if (alive.current) { setBusy(false); setProgress('') } }
  }}>
    {changedRemotely && <div role="status" className="border rounded p-2">
      <p>A newer submission or review is available. Your unsent draft is kept here.{graded ? ' The instructor must return graded work before you can submit it again.' : ''}</p>
      <Button color="secondary" size="sm" isDisabled={busy} onClick={() => { setBase(initial); setContent(initial?.content ?? ''); setExisting(attachments); setFiles([]); uploaded.current.clear(); operation.current = null }}>Reload latest and discard draft</Button>
    </div>}
    <label htmlFor={`${prefix}-answer`}>Assignment submission</label>
    <textarea id={`${prefix}-answer`} className="form-control" rows={3} value={content} readOnly={graded} disabled={busy} placeholder="Write your answer or paste a submission link…" onChange={event => { setContent(event.target.value); operation.current = null }} />
    <label htmlFor={`${prefix}-files`}>Attach files</label>
    <input id={`${prefix}-files`} className="form-control" type="file" multiple accept=".pdf,.docx,.xlsx,.pptx,.jpg,.jpeg,.png" disabled={busy || !online || graded} onChange={event => {
      const selected = [...files, ...Array.from(event.target.files ?? [])]
      const invalid = validateAssignmentFiles(selected)
      if (invalid || selected.length + existing.length > 5) setError(invalid ?? 'Choose at most five files.')
      else { setFiles(selected); setError(''); operation.current = null }
      event.target.value = ''
    }} />
    <p className="small mb-0">PDF, Office documents, JPG or PNG. Up to five files, 10 MB each. Uploads require internet.</p>
    {existing.map(file => <div key={file.id} className="d-flex flex-wrap gap-2 align-items-center"><span className="text-break">{file.original_name}</span><Button color="secondary" size="sm" isDisabled={busy} onClick={() => { setExisting(current => current.filter(item => item.id !== file.id)); operation.current = null }}>Remove {file.original_name}</Button></div>)}
    {files.map((file, index) => <div key={index} className="d-flex flex-wrap gap-2 align-items-center"><span className="text-break">{file.name} ({Math.ceil(file.size / 1024)} KB)</span><Button color="secondary" size="sm" isDisabled={busy} onClick={() => { setFiles(current => current.filter((_, i) => i !== index)); operation.current = null }}>Remove {file.name}</Button></div>)}
    {progress && <p role="status" aria-live="polite" className="text-break">{progress}</p>}
    {error && <p role="alert" className="text-danger-emphasis">{error}</p>}
    {!online && <p role="status">Connect to the internet to submit work.</p>}
    <div className="d-flex flex-wrap gap-2">
      <Button type="submit" size="sm" isLoading={busy} isDisabled={!online || busy || graded || (!content.trim() && !files.length && !existing.length)}>Submit work</Button>
      {busy && progress !== 'Confirming submission…' && <Button color="secondary" size="sm" onClick={() => controller.current?.abort()}>Cancel upload</Button>}
    </div>
  </form>
}
