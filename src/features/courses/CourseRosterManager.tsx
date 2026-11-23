import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Button } from '../../components/base/buttons/button'
import { Input } from '../../components/base/input/input'
import { CourseRosterImport } from './CourseRosterImport'
import { listCourseRoster, listRosterSourceCourses, removeCourseRosterEntry, requestCourseActivation, saveCourseRosterEntry, type CourseRosterEntry, type RosterSourceCourse } from './courseRosterService'

const EXISTING_ACCOUNT_FEEDBACK_MS = 4000

export function CourseRosterManager({ courseId, active, online, readOnly = false }: { courseId: string; active: boolean; online: boolean; readOnly?: boolean }) {
  const label = useId()
  const [rows, setRows] = useState<CourseRosterEntry[] | null>(null)
  const [sources, setSources] = useState<RosterSourceCourse[]>([])
  const [draft, setDraft] = useState({ email: '', fullName: '', studentId: '' })
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [existingAccountRow, setExistingAccountRow] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const loaded = useRef(false)
  const request = useRef(0)
  const inFlight = useRef(false)
  const activationOperations = useRef<Record<string, string>>({})
  const writable = online && !readOnly
  useEffect(() => {
    if (!existingAccountRow) return
    const timeout = window.setTimeout(() => setExistingAccountRow(null), EXISTING_ACCOUNT_FEEDBACK_MS)
    return () => window.clearTimeout(timeout)
  }, [existingAccountRow])

  useEffect(() => { const lifecycle = request; return () => { ++lifecycle.current } }, [])
  useEffect(() => {
    if (!active || !online || loaded.current) return
    const lifecycle = request
    const id = ++lifecycle.current
    setLoading(true); setError('')
    Promise.all([listCourseRoster(courseId), listRosterSourceCourses()]).then(([entries, available]) => {
      if (id !== request.current) return
      setRows(entries); setSources(available); loaded.current = true
    }).catch(failure => { if (id === request.current) setError(failure instanceof Error ? failure.message : 'Roster unavailable.') })
      .finally(() => { if (id === request.current) setLoading(false) })
    return () => { ++lifecycle.current }
  }, [courseId, active, online, revision])
  const refresh = useCallback(async () => {
    loaded.current = false; setRevision(n => n + 1)
  }, [])
  async function mutate(action: () => Promise<unknown>, success: string | ((result: unknown) => string)) {
    if (!writable || inFlight.current) return
    inFlight.current = true; setBusy(true); setError(''); setNotice('')
    const id = request.current
    try {
      const result = await action()
      if (id !== request.current) return
      setNotice(typeof success === 'string' ? success : success(result)); await refresh()
    } catch (failure) { if (id === request.current) setError(failure instanceof Error ? failure.message : 'Roster change failed.') }
    finally { inFlight.current = false; setBusy(false) }
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    await mutate(() => saveCourseRosterEntry(courseId, draft), 'Student approved to join. Existing enrollment was not changed.')
  }
  async function activate(row: CourseRosterEntry) {
    const operation = activationOperations.current[row.id] ??= crypto.randomUUID()
    await mutate(() => requestCourseActivation(courseId, row.id, operation), result => {
      delete activationOperations.current[row.id]
      const status = (result as { status: string }).status
      if (status === 'existing-account') {
        setExistingAccountRow(row.id)
        return ''
      }
      return status === 'sent' ? 'Activation link sent to the BISU inbox.'
        : 'An activation request was already made. Ask the student to check their BISU inbox; wait five minutes before requesting again.'
    })
  }
  return <section aria-labelledby={`${label}-title`} className="tw:min-w-0 tw:rounded-xl tw:border tw:bg-card tw:p-4 tw:sm:p-6 tw:space-y-4 tw:mb-6">
    <h2 id={`${label}-title`} className="tw:text-lg tw:font-semibold">Approved course roster</h2>
    <p className="tw:text-sm tw:text-muted-foreground">Approval allows joining after sign-in. This list is separate from enrolled students and does not create accounts or send invitations.</p>
    {!online && <p role="status">Connect to manage the approved roster.</p>}
    {readOnly && <p>Archived course: roster changes are unavailable.</p>}
    {loading && <p role="status">Loading approved roster...</p>}
    {error && <div role="alert"><p>{error}</p><Button color="secondary" isDisabled={!online || busy} onClick={() => void refresh()}>Retry roster</Button></div>}
    {notice && <p role="status">{notice}</p>}
    <span role="status" className="tw:sr-only">{existingAccountRow ? 'Already has an account' : ''}</span>
    {rows && <>
      {rows.length === 0 ? <p>No approved students yet.</p> : <ul className="tw:list-none tw:p-0 tw:space-y-3">
        {rows.map(row => {
          const showingExistingAccount = existingAccountRow === row.id
          return <li key={row.id} className="tw:flex tw:flex-col tw:items-stretch tw:gap-3 tw:border-b tw:pb-3 tw:sm:flex-row tw:sm:items-center">
            <div className="tw:min-w-0 tw:flex-1"><strong className="tw:break-words">{row.full_name || 'Student'}</strong><div className="tw:text-sm tw:text-muted-foreground tw:break-all">{row.email}</div>{row.student_id && <div className="tw:text-sm">ID: {row.student_id}</div>}</div>
            <div className="tw:flex tw:flex-col tw:gap-2 tw:sm:flex-row tw:sm:flex-wrap">
              <Button
                color="secondary"
                size="sm"
                aria-label={showingExistingAccount ? undefined : `Send activation link to ${row.email}`}
                aria-disabled={showingExistingAccount || undefined}
                isDisabled={!writable || busy}
                style={showingExistingAccount ? { backgroundColor: 'var(--info)', color: 'var(--info-foreground)' } : undefined}
                onClick={() => { if (!showingExistingAccount) void activate(row) }}
              >
                {showingExistingAccount ? 'Already has an account' : 'Send activation link'}
              </Button>
              <Button color="secondary" size="sm" aria-label={`Remove approval for ${row.email}`} isDisabled={!writable || busy} onClick={() => void mutate(() => removeCourseRosterEntry(courseId, row.id), 'Approval removed. Existing enrollment and work remain unchanged.')}>Remove approval</Button>
            </div>
          </li>
        })}
      </ul>}
      <Button color="secondary" size="sm" isDisabled={!online || busy} onClick={() => void refresh()}>Refresh roster</Button>
    </>}
    <form onSubmit={event => void save(event)} className="tw:grid tw:gap-3 tw:lg:grid-cols-2">
      <Input label="Student name" value={draft.fullName} maxLength={200} disabled={!writable || busy} onChange={e => setDraft(value => ({ ...value, fullName: e.target.value }))} />
      <Input label="BISU email" aria-label="BISU email" type="email" value={draft.email} isRequired maxLength={254} disabled={!writable || busy} onChange={e => setDraft(value => ({ ...value, email: e.target.value }))} />
      <Input label="Student ID (optional)" value={draft.studentId} maxLength={50} disabled={!writable || busy} onChange={e => setDraft(value => ({ ...value, studentId: e.target.value }))} />
      <div className="tw:flex tw:items-end"><Button type="submit" color="primary" isDisabled={!writable || busy || !draft.email.trim()} isLoading={busy}>Approve student</Button></div>
    </form>
    {!readOnly && <CourseRosterImport courseId={courseId} sources={sources} online={online && !busy} onImported={refresh} />}
  </section>
}
