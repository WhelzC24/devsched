import { RefreshCw, Users } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/base/buttons/button'
import { Input } from '../../components/base/input/input'
import { Modal } from '../../components/base/modal/modal'
import { Select } from '../../components/base/select/select'
import { previewGroups, validateGroupDrafts, type GroupDraft, type GroupingSettings } from './automaticGrouping'
import { createAutomaticCourseGroups, loadAutomaticGroupingContext, type AutomaticGroupingContext } from './courseProjectRoster'

type Props = { courseId: string; accountId: string; online: boolean; onCreated: (projects: { id: string; name: string }[]) => void | Promise<void> }
export function AutomaticGroupingDialog(props: Props) {
  return <GroupingContent key={`${props.accountId}:${props.courseId}`} {...props} />
}

function GroupingContent({ courseId, online, onCreated }: Props) {
  const [open, setOpen] = useState(false)
  const [context, setContext] = useState<AutomaticGroupingContext | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [mode, setMode] = useState<GroupingSettings['mode']>('count')
  const [value, setValue] = useState('1')
  const [selected, setSelected] = useState<string[]>([])
  const [groups, setGroups] = useState<GroupDraft[]>([])
  const mounted = useRef(true)
  const loadVersion = useRef(0)
  const inFlight = useRef(false)
  const operation = useRef<{ fingerprint: string; id: string } | null>(null)
  const completedTarget = useRef<HTMLElement | null>(null)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])

  async function load() {
    if (!online || inFlight.current) return
    const version = ++loadVersion.current
    setLoading(true); setError(''); setContext(null); setGroups([])
    try {
      const next = await loadAutomaticGroupingContext(courseId)
      if (mounted.current && version === loadVersion.current) {
        setContext(next); setSelected(next.students.map(student => student.id))
      }
    } catch (failure) {
      if (mounted.current && version === loadVersion.current) setError(failure instanceof Error ? failure.message : 'Eligible students could not be loaded.')
    } finally { if (mounted.current && version === loadVersion.current) setLoading(false) }
  }

  function preview() {
    if (!context) return
    try {
      setGroups(previewGroups(context.students.filter(student => selected.includes(student.id)), { mode, value: Number(value), seed: crypto.randomUUID() }))
      setError('')
    } catch (failure) { setError((failure as Error).message) }
  }

  function moveStudent(studentId: string, target: string) {
    setGroups(current => current.map(group => {
      const studentIds = group.studentIds.filter(id => id !== studentId)
      if (group.key === target) studentIds.push(studentId)
      return { ...group, studentIds, leaderId: studentIds.includes(group.leaderId) ? group.leaderId : studentIds[0] ?? '' }
    }))
  }

  async function confirm() {
    if (!context || !online || inFlight.current) return
    const invalid = validateGroupDrafts(groups, context.students)
    if (invalid || !name.trim()) { setError(invalid ?? 'Enter a project name.'); return }
    const request = {
      courseId, snapshot: context.snapshot, dueDate: dueDate || null,
      groups: groups.map((group, index) => ({ name: `${name.trim()} - Group ${index + 1}`, memberIds: group.studentIds, leaderId: group.leaderId })),
    }
    if (request.groups.some(group => group.name.length > 200)) { setError('Use a shorter project name, up to 180 characters.'); return }
    const fingerprint = JSON.stringify(request)
    if (operation.current?.fingerprint !== fingerprint) operation.current = { fingerprint, id: crypto.randomUUID() }
    inFlight.current = true; setBusy(true); setError('')
    try {
      const ids = await createAutomaticCourseGroups({ ...request, operationId: operation.current.id })
      if (!mounted.current) return
      await onCreated(ids.map((id, index) => ({ id, name: request.groups[index].name })))
      completedTarget.current = document.getElementById('course-project-results')
      if (mounted.current) setOpen(false)
    } catch (failure) { if (mounted.current) setError(failure && typeof failure === 'object' && 'message' in failure ? String(failure.message) : 'Groups could not be confirmed. Retry the same preview.') }
    finally { inFlight.current = false; if (mounted.current) setBusy(false) }
  }

  function close() {
    if (busy) return
    loadVersion.current++
    setOpen(false)
  }

  return <>
    <Button color="primary" isDisabled={!online} onClick={() => { completedTarget.current = null; setOpen(true); void load() }}>Automatic grouping</Button>
    <Modal isOpen={open} onClose={close} focusReturnRef={completedTarget} maxWidth={720} ariaLabel="Automatic course grouping">
      <div className="tw:grid tw:min-w-0 tw:grid-cols-1 tw:gap-5 tw:[overflow-wrap:anywhere]">
        <header>
          <h2 className="tw:text-xl tw:font-semibold">Automatic grouping</h2>
          <p className="tw:mt-1 tw:text-sm tw:text-muted-foreground">Group enrolled students who are outside active group projects. Preview and adjust the groups before creating workspaces.</p>
        </header>

        {context && <div className="tw:grid tw:min-w-0 tw:grid-cols-1 tw:gap-4 tw:rounded-lg tw:bg-muted/40 tw:p-4 tw:sm:grid-cols-2">
          <Input label="Project name" value={name} maxLength={180} disabled={busy} onChange={event => setName(event.target.value)} />
          <Input label="Group project due date" type="date" value={dueDate} disabled={busy} onChange={event => setDueDate(event.target.value)} />
          <Select label="Group by" value={mode} disabled={busy} onChange={event => { setMode(event.target.value as GroupingSettings['mode']); setGroups([]) }}>
            <option value="count">Number of groups</option>
            <option value="size">Target students per group</option>
          </Select>
          <Input label={mode === 'count' ? 'Group count' : 'Target group size'} type="number" min={1} max={1000} value={value} disabled={busy} onChange={event => { setValue(event.target.value); setGroups([]) }} />
        </div>}

        <section className="tw:grid tw:min-w-0 tw:grid-cols-1 tw:gap-3">
          <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3">
            <div>
              <h3 className="tw:text-sm tw:font-semibold">Eligible students</h3>
              {context && <p className="tw:text-xs tw:text-muted-foreground">{context.students.length} eligible {context.students.length === 1 ? 'student' : 'students'}{context.students.length > 0 && <span> · {selected.length} selected</span>}</p>}
            </div>
            <Button color="secondary" size="sm" iconLeading={RefreshCw} isDisabled={loading || busy || !online} onClick={() => void load()}>Reload eligible students</Button>
          </div>
          {loading && <p role="status" className="tw:text-sm tw:text-muted-foreground">Loading eligible students...</p>}
          {context && (context.students.length > 0 ? (
            <fieldset disabled={busy} className="tw:min-w-0 tw:rounded-lg tw:border">
              <legend className="tw:sr-only">Select eligible students</legend>
              <div className="tw:grid tw:max-h-48 tw:gap-1 tw:overflow-y-auto tw:p-2 tw:sm:grid-cols-2">
                {context.students.map(student => <label key={student.id} className="tw:flex tw:min-h-11 tw:min-w-0 tw:items-center tw:gap-2 tw:rounded-md tw:px-2 tw:hover:bg-muted">
                  <input type="checkbox" className="ds-native-check tw:shrink-0" checked={selected.includes(student.id)} onChange={() => { setSelected(ids => ids.includes(student.id) ? ids.filter(id => id !== student.id) : [...ids, student.id]); setGroups([]) }} />
                  <span className="tw:min-w-0 tw:[overflow-wrap:anywhere]">{student.name}</span>
                </label>)}
              </div>
            </fieldset>
          ) : (
            <div className="tw:grid tw:justify-items-center tw:gap-2 tw:rounded-lg tw:border tw:border-dashed tw:p-4 tw:text-center">
              <Users size={22} className="tw:text-primary" aria-hidden="true" />
              <p className="tw:font-medium">No ungrouped students</p>
              <p className="tw:text-xs tw:text-muted-foreground">Enroll students or review existing groups.</p>
            </div>
          ))}
        </section>

        {context && groups.length > 0 && <section className="tw:grid tw:min-w-0 tw:grid-cols-1 tw:gap-3">
          <div>
            <h3 className="tw:text-sm tw:font-semibold">Group preview</h3>
            <p className="tw:mt-1 tw:text-xs tw:text-muted-foreground">Groups differ in size by at most one before adjustments. You can move students and change the proposed leader.</p>
          </div>
          <div className="tw:grid tw:min-w-0 tw:grid-cols-1 tw:items-start tw:gap-3 tw:sm:grid-cols-2">
            {groups.map((group, index) => <section key={group.key} aria-label={`Group ${index + 1} preview`} className="tw:grid tw:min-w-0 tw:grid-cols-1 tw:gap-3 tw:rounded-lg tw:border tw:p-3">
              <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-1">
                <h4 className="tw:font-semibold">Group {index + 1}</h4>
                <span className="tw:text-xs tw:text-muted-foreground">{group.studentIds.length} {group.studentIds.length === 1 ? 'student' : 'students'}</span>
              </div>
              {group.studentIds.map(id => <Select key={id} label={`Place ${context.students.find(student => student.id === id)?.name ?? 'Student'}`} value={group.key} disabled={busy} onChange={event => moveStudent(id, event.target.value)}>{groups.map((target, targetIndex) => <option key={target.key} value={target.key}>Group {targetIndex + 1}</option>)}</Select>)}
              <Select label={`Group Leader ${index + 1}`} value={group.leaderId} disabled={busy} onChange={event => setGroups(current => current.map(item => item.key === group.key ? { ...item, leaderId: event.target.value } : item))}>
                <option value="">Select Group Leader</option>
                {group.studentIds.map(id => <option key={id} value={id}>{context.students.find(student => student.id === id)?.name ?? 'Student'}</option>)}
              </Select>
            </section>)}
          </div>
        </section>}

        {error && <p role="alert" className="tw:rounded-lg tw:bg-destructive/10 tw:p-3 tw:text-sm tw:text-destructive">{error}</p>}
        {!online && <p className="tw:text-sm tw:text-muted-foreground">Connect to preview or create groups. Group creation is not queued.</p>}

        <footer className="tw:flex tw:flex-wrap tw:justify-end tw:gap-2 tw:border-t tw:pt-4">
          <Button color="secondary" className="tw:min-h-11" isDisabled={busy} onClick={close}>Close</Button>
          {context && <Button color={groups.length ? 'secondary' : 'primary'} className="tw:min-h-11" isDisabled={busy || !online || selected.length === 0} onClick={preview}>Preview groups</Button>}
          {groups.length > 0 && <Button color="primary" className="tw:min-h-11 tw:w-full tw:sm:w-auto" isLoading={busy} isDisabled={busy || !online} onClick={() => void confirm()}>Create {groups.length} {groups.length === 1 ? 'group' : 'groups'}</Button>}
        </footer>
      </div>
    </Modal>
  </>
}
