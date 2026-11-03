import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '../../components/base/buttons/button'
import { importCourseRoster, listCourseRoster, type CourseRosterEntry, type RosterSourceCourse } from './courseRosterService'

const message = (error: unknown) => error instanceof Error ? error.message : 'Import unavailable. Please try again.'
export function CourseRosterImport({ courseId, sources, online, onImported }: {
  courseId: string; sources: RosterSourceCourse[]; online: boolean; onImported: () => Promise<void>
}) {
  const label = useId()
  const [source, setSource] = useState('')
  const [rows, setRows] = useState<CourseRosterEntry[] | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  const mounted = useRef(true)
  const inFlight = useRef(false)
  const operation = useRef<{ fingerprint: string; id: string } | null>(null)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => {
    let current = true
    if (!source || !online) return
    listCourseRoster(source).then(value => { if (current) { setRows(value); setLoading(false) } })
      .catch(failure => { if (current) { setError(message(failure)); setLoading(false) } })
    return () => { current = false }
  }, [source, online, reload])
  function choose(value: string) { setSource(value); setRows(null); setSelected([]); setError(''); setNotice(''); setLoading(Boolean(value)); operation.current = null }
  async function confirm() {
    if (!online || inFlight.current || !source || !selected.length) return
    inFlight.current = true; setBusy(true); setError(''); setNotice('')
    const ids = [...selected].sort()
    const fingerprint = JSON.stringify([courseId, source, ids])
    if (operation.current?.fingerprint !== fingerprint) operation.current = { fingerprint, id: crypto.randomUUID() }
    try {
      const result = await importCourseRoster({ sourceCourseId: source, destinationCourseId: courseId, rosterEntryIds: ids, operationId: operation.current.id })
      if (!mounted.current) return
      setNotice(`${result.added} approved student${result.added === 1 ? '' : 's'} imported; ${result.skipped} already approved.`)
      await onImported()
      if (mounted.current) setSelected([])
    } catch (failure) { if (mounted.current) setError(message(failure)) }
    finally { inFlight.current = false; if (mounted.current) setBusy(false) }
  }
  return <section aria-labelledby={`${label}-title`} className="tw:min-w-0 tw:rounded-lg tw:border tw:p-4 tw:space-y-3">
    <h3 id={`${label}-title`} className="tw:font-semibold">Import roster from another course</h3>
    <p className="tw:text-sm tw:text-muted-foreground">Copy approved students only. Passwords, enrollments, groups, grades and work are not copied.</p>
    <label htmlFor={`${label}-source`} className="tw:block tw:text-sm tw:font-medium">Import from course</label>
    <select id={`${label}-source`} className="ds-native-select tw:w-full tw:min-w-0" value={source} disabled={!online || busy} onChange={e => choose(e.target.value)}>
      <option value="">Choose a course you handle</option>
      {sources.filter(item => item.id !== courseId).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
    {loading && <p role="status">Loading source roster...</p>}
    {rows && !loading && <>
      {rows.length === 0 ? <p>No approved students in this source course.</p> : <>
        <label className="tw:flex tw:items-center tw:gap-2"><input className="ds-native-check" type="checkbox" disabled={!online || busy} checked={selected.length === rows.length} onChange={e => setSelected(e.target.checked ? rows.map(row => row.id) : [])} />Select all students</label>
        <ul className="tw:max-h-64 tw:overflow-y-auto tw:space-y-2 tw:p-0 tw:list-none">
          {rows.map(row => <li key={row.id}><label className="tw:flex tw:items-start tw:gap-2 tw:min-w-0">
            <input className="ds-native-check tw:mt-1" type="checkbox" aria-label={`Select ${row.full_name || row.email}`} disabled={!online || busy} checked={selected.includes(row.id)} onChange={e => setSelected(ids => e.target.checked ? [...ids, row.id] : ids.filter(id => id !== row.id))} />
            <span className="tw:min-w-0 tw:break-words">{row.full_name || row.email}<span className="tw:block tw:text-sm tw:text-muted-foreground tw:break-all">{row.email}</span></span>
          </label></li>)}
        </ul>
        <Button color="primary" isDisabled={!online || busy || !selected.length} isLoading={busy} onClick={() => void confirm()}>Import {selected.length} selected student{selected.length === 1 ? '' : 's'}</Button>
      </>}
    </>}
    {error && <div role="alert"><p>{error}</p>{!rows && source && <Button color="secondary" isDisabled={!online || busy} onClick={() => { setLoading(true); setError(''); setReload(n => n + 1) }}>Retry source roster</Button>}</div>}
    {notice && <p role="status">{notice}</p>}
  </section>
}
