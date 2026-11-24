import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, KeyRound } from 'lucide-react'
import DevSchedIcon from '../../components/DevSchedIcon'
import useAuth from '../../hooks/useAuth'
import useOnlineStatus from '../../hooks/useOnlineStatus'
import { Button } from '../../components/base/buttons/button'
import { Input } from '../../components/base/input/input'
import { joinApprovedCourse } from '../courses/courseRosterService'
import { clearCourseJoinIntent, readCourseJoinIntent, saveCourseJoinIntent, type CourseJoinTarget } from './courseJoinIntent'
import { getCourseJoinContext, lookupCourseForJoining } from './courseJoinService'
import { authPageStyles } from './authStyles'

export default function JoinCourseScreen() {
  const { user } = useAuth()
  return <JoinCourseForm key={user?.id ?? 'visitor'} />
}
function JoinCourseForm() {
  const { user, loading, profileLoading, admission, admissionLoading, needsOnboarding } = useAuth()
  const navigate = useNavigate(), location = useLocation(), online = useOnlineStatus()
  const requested = new URLSearchParams(location.search).get('course')
  const [initial] = useState(() => { const saved = readCourseJoinIntent(); return requested && saved?.courseId !== requested ? null : saved })
  const [course, setCourse] = useState<CourseJoinTarget | null>(initial)
  const [code, setCode] = useState(initial?.code ?? '')
  const [resume, setResume] = useState(Boolean(initial || requested))
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const [contextRetry, setContextRetry] = useState(0)
  const alive = useRef(true), inFlight = useRef(false), attempted = useRef('')
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const ready = Boolean(user?.role === 'student' && !loading && !profileLoading && !admissionLoading && admission?.state === 'active' && !needsOnboarding)
  useEffect(() => {
    if (!requested || course || !user || !online || loading) return
    let current = true
    getCourseJoinContext(requested).then(value => {
      if (!current) return
      saveCourseJoinIntent(value); setCourse(value); setCode(value.code)
    }).catch(failure => { if (current) setError(failure instanceof Error ? failure.message : 'Course context is unavailable.') })
    return () => { current = false }
  }, [requested, course, user, online, loading, contextRetry])
  const join = useCallback(async () => {
    if (!ready || !online || !course || inFlight.current) return
    inFlight.current = true; setBusy(true); setError('')
    try {
      const id = await joinApprovedCourse(course.code, course.courseId)
      if (!alive.current) return
      if (id !== course.courseId) throw new Error('The course changed. Enter the class code again before joining.')
      clearCourseJoinIntent(); navigate(`/courses/${id}`, { replace: true })
    } catch (failure) { if (alive.current) setError(failure instanceof Error ? failure.message : 'Course was not joined.') }
    finally { inFlight.current = false; if (alive.current) setBusy(false) }
  }, [course, ready, online, navigate])
  useEffect(() => {
    if (!resume || !ready || !online || !course) return
    const key = `${user?.id}:${course.courseId}`
    if (attempted.current === key) return
    attempted.current = key
    void join()
  }, [resume, ready, online, course, user?.id, join])
  async function find(event: FormEvent) {
    event.preventDefault()
    if (!online || inFlight.current) return
    inFlight.current = true; setBusy(true); setError('')
    try {
      const value = await lookupCourseForJoining(code)
      if (!alive.current) return
      saveCourseJoinIntent(value); setCourse(value); setResume(false)
    } catch (failure) { if (alive.current) setError(failure instanceof Error ? failure.message : 'Course lookup is unavailable.') }
    finally { inFlight.current = false; if (alive.current) setBusy(false) }
  }
  function changeCourse() { clearCourseJoinIntent(); setCourse(null); setCode(''); setResume(false); setError(''); attempted.current = ''; navigate('/auth/join-course', { replace: true }) }
  return <main data-ds-ui="" className="auth-page tw:min-h-dvh tw:flex tw:items-center tw:justify-center tw:p-4">
    <style>{authPageStyles}</style>
    <section aria-labelledby="join-course-title" className="auth-recovery-card tw:w-full tw:max-w-lg tw:min-w-0 tw:space-y-6 tw:rounded-2xl tw:border tw:bg-card tw:p-5 tw:shadow-xl tw:sm:p-8">
      <header className="tw:space-y-4">
        <div className="tw:flex tw:items-center tw:gap-2 tw:text-sm tw:font-semibold">
          <DevSchedIcon variant="primary" size={28} /> DevSched
        </div>
        <div className="tw:flex tw:size-12 tw:items-center tw:justify-center tw:rounded-xl tw:bg-accent tw:text-accent-foreground">
          <BookOpen size={22} aria-hidden="true" />
        </div>
        <div>
          <h1 id="join-course-title" className="tw:mb-2 tw:text-3xl tw:font-semibold tw:tracking-tight">Join a course</h1>
          <p className="tw:mb-0 tw:text-sm tw:text-muted-foreground">Enter the class code from your instructor. Then sign in with your student account to join.</p>
        </div>
      </header>
      {!course ? <form onSubmit={event => void find(event)} className="tw:space-y-4">
        <Input label="Class code" aria-label="Class code" icon={KeyRound} placeholder="Enter class code" value={code} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={32} disabled={!online || busy} onChange={e => setCode(e.target.value)} />
        <Button type="submit" color="primary" className="tw:w-full" iconTrailing={ArrowRight} isDisabled={!online || busy || !code.trim()} isLoading={busy}>Find course</Button>
      </form> : <>
        <div className="tw:break-words tw:rounded-xl tw:bg-muted tw:p-4 tw:[overflow-wrap:anywhere]"><h2 className="tw:text-lg tw:font-semibold">{course.name}</h2><p className="tw:mb-2 tw:text-sm">{course.instructorName}</p><p className="tw:mb-0 tw:text-sm tw:text-muted-foreground">Sign-in and instructor roster approval are required.</p></div>
        {loading || (user && (admissionLoading || profileLoading)) ? <p role="status">Checking your account...</p> : !user ? <div className="tw:flex tw:flex-col tw:gap-3">
          <Button color="primary" onClick={() => navigate('/auth?view=signin')}>Sign in to join</Button>
          <Button color="secondary" onClick={() => navigate('/auth?view=signup')}>Register to join</Button>
          <p className="tw:text-sm tw:text-muted-foreground">Use BISU Google or your existing email account. If your instructor sent an activation link, open it from your BISU inbox first.</p>
        </div> : user.role && user.role !== 'student' ? <p role="alert">Use a student account to join this course. Instructor access does not enroll you as a student.</p>
          : !ready ? <Button color="primary" isDisabled={!online || busy} onClick={() => navigate('/account-status')}>Complete student setup</Button>
            : <><p className="tw:text-sm tw:break-all">Joining as {user.email}</p><Button color="primary" isDisabled={!online || busy} isLoading={busy} onClick={() => void join()}>{error ? 'Retry joining' : 'Join course'}</Button></>}
        <Button color="secondary" isDisabled={busy} onClick={changeCourse}>Use another class code</Button>
      </>}
      {!online && <p role="status" className="tw:mb-0 tw:rounded-lg tw:bg-warning tw:p-3 tw:text-sm tw:text-warning-foreground">Connect to join a course. Enrollment is not queued offline.</p>}
      {error && <div role="alert" className="tw:rounded-lg tw:bg-destructive/10 tw:p-3 tw:text-sm"><p className="tw:mb-0 tw:[overflow-wrap:anywhere]">{error}</p>{requested && !course && user && <Button color="secondary" isDisabled={!online || busy} onClick={() => setContextRetry(n => n + 1)}>Retry course confirmation</Button>}</div>}
      <Button href="/auth?view=intro" color="secondary" iconLeading={ArrowLeft}
        className="tw:w-full tw:justify-center tw:!text-secondary-foreground"
        onClick={() => clearCourseJoinIntent()}>Cancel course join</Button>
    </section>
  </main>
}
