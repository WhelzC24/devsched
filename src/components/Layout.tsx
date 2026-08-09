import { useState, useEffect, useCallback, memo } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import useNotifications from '../hooks/useNotifications'
import { supabase } from '../lib/supabase'
import { getCurrentProfile } from '../lib/profilePii'
import AuthLoading from './AuthLoading'
import DevSchedIcon from './DevSchedIcon'
import AnimateHeight from './AnimateHeight'
import { AlertTriangle, BellDot, Calendar, CalendarDays, LayoutDashboard, CheckSquare, Briefcase, BookOpen, BarChart3, Grid3X3, Settings, LogOut, Folder, HelpCircle, Menu, Megaphone, Users, Shield, Upload, User } from 'lucide-react'

const MotionNavLink = motion(NavLink)

// Navigation config matching mockup sidebar exactly
const MAIN_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/tasks', label: 'My Tasks', icon: CheckSquare },
  { to: '/calendar', label: 'Calendar', icon: Calendar },
  { to: '/projects', label: 'Projects', icon: Briefcase },
]

const ACADEMIC_LINKS = [
  { to: '/courses', label: 'My Courses', icon: BookOpen },
  { to: '/progress', label: 'Progress', icon: BarChart3 },
  { to: '/priority-matrix', label: 'Priority Matrix', icon: Grid3X3 },
  { to: '/resources', label: 'Resources', icon: Folder },
]

const SETTINGS_LINKS = [
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/preferences', label: 'Preferences', icon: Settings },
  { to: '/help', label: 'Help', icon: HelpCircle },
]

const INSTRUCTOR_LINKS = [
  { to: '/instructor-dashboard?tab=dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/courses', label: 'Courses', icon: BookOpen },
  { to: '/instructor-dashboard?tab=students', label: 'My Students', icon: BookOpen },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/instructor-dashboard?tab=schedule', label: 'Course Schedule', icon: Calendar },
]

const ADMIN_LINKS = [
  { to: '/admin-dashboard?tab=calendar', label: 'Institutional Calendar', icon: CalendarDays },
  { to: '/admin-dashboard?tab=schedule', label: 'Class Schedules', icon: Upload },
  { to: '/admin-dashboard?tab=announcements', label: 'Announcements', icon: Megaphone },
  { to: '/admin-dashboard?tab=courses', label: 'Course Oversight', icon: BookOpen },
  { to: '/admin-dashboard?tab=projects', label: 'Project Oversight', icon: Briefcase },
  { to: '/admin-dashboard?tab=overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin-dashboard?tab=users', label: 'Users', icon: Users },
  { to: '/admin-dashboard?tab=audit', label: 'Audit Log', icon: Shield },
]

type StudentSectionRow = {
  course_sections: {
    name: string
    code: string | null
    year_level: string | null
    section: string | null
  } | Array<{
    name: string
    code: string | null
    year_level: string | null
    section: string | null
  }> | null
}

function singleSection(section: StudentSectionRow['course_sections']) {
  return Array.isArray(section) ? section[0] ?? null : section
}

function courseName(section: NonNullable<ReturnType<typeof singleSection>>) {
  return section.code ? `${section.code} - ${section.name}` : section.name
}

interface SidebarLinkProps {
  to: string;
  label: string;
  icon: React.ElementType;
  badge?: number;
  search: string;
  currentPathname: string;
  onClick?: () => void;
  currentTab?: string | null;
}

function SidebarLink_({ to, label, icon: Icon, badge, search, currentPathname, onClick, currentTab }: SidebarLinkProps) {
  const navigate = useNavigate()
  const prefersReduced = useReducedMotion()
  const linkPath = to.split('?')[0]
  const sameBase = linkPath === currentPathname
  const finalTo = to.includes('?') ? to : (sameBase ? `${to}${search}` : to)

  const handleClick = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    navigate(finalTo)
    onClick?.()
  }, [navigate, finalTo, onClick])

  const LinkComponent = prefersReduced ? NavLink : MotionNavLink
  const motionProps = !prefersReduced ? { whileHover: { x: 2 }, transition: { duration: 0.12, ease: [0.2, 0, 0, 1] as const } } : {}

  return (
    <LinkComponent
      to={finalTo}
      onClick={handleClick}
      {...motionProps}
      className={({ isActive }) => {
        const linkTab = to.includes('?') ? new URLSearchParams(to.split('?')[1]).get('tab') : null
        const displayActive = linkTab ? linkTab === currentTab : isActive
        return `sidebar-link group relative flex items-center gap-3 px-4 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 ${
          displayActive
            ? 'bg-[var(--sidebar-accent)]/10 text-[var(--sidebar-accent-dark)]'
            : 'text-deep-300 hover:text-deep-100 hover:bg-surface-warm/50'
        }`
      }}
    >
      {({ isActive }) => {
        const linkTab = to.includes('?') ? new URLSearchParams(to.split('?')[1]).get('tab') : null
        const displayActive = linkTab ? linkTab === currentTab : isActive
        return (
          <>
            {displayActive && (
              <motion.div
                layoutId="sidebar-active-indicator"
                className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] bg-[var(--sidebar-accent)] rounded-r-full"
                transition={prefersReduced ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 35, mass: 0.8 }}
              />
            )}
            <motion.span
              className="h-[18px] w-[18px] shrink-0 flex items-center justify-center"
              animate={{ scale: displayActive && !prefersReduced ? 1.08 : 1 }}
              transition={{ duration: 0.15 }}
            >
              <Icon className="h-full w-full" />
            </motion.span>
            <span className="flex-1">{label}</span>
            {badge !== undefined && badge > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--sidebar-accent)]/10 px-1.5 text-[11px] font-bold text-[var(--sidebar-accent-dark)] leading-none">
                {badge}
              </span>
            )}
          </>
        )
      }}
    </LinkComponent>
  )
}

const SidebarLink = memo(SidebarLink_)

interface SidebarSectionProps {
  title: string;
  links: { to: string; label: string; icon: React.ElementType; badge?: number }[];
  search: string;
  currentPathname: string;
  onClick?: () => void;
  currentTab?: string | null;
}

function SidebarSection_({ title, links, search, currentPathname, onClick, currentTab }: SidebarSectionProps) {
  return (
    <div>
      <div className="flex items-center gap-2 px-4 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-deep-400">{title}</span>
        <div className="flex-1 h-px bg-gradient-to-r from-border-warm/60 to-transparent" />
      </div>
      <div className="mt-0.5 space-y-0.5 px-2">
        {links.map((link) => (
          <SidebarLink key={link.to} {...link} search={search} currentPathname={currentPathname} currentTab={currentTab} onClick={onClick} />
        ))}
      </div>
    </div>
  )
}

const SidebarSection = memo(SidebarSection_)

function getInitials(name: string) {
  return name
    ?.split(' ')
    .map(w => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'U'
}

export default function Layout() {
  const { user, logout } = useAuth()
  const { unreadCount } = useNotifications()
  const location = useLocation()
  const navigate = useNavigate()
  const prefersReduced = useReducedMotion()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [taskCount, setTaskCount] = useState(0)
  const [signingOut, setSigningOut] = useState(false)
  const [studentSection, setStudentSection] = useState<ReturnType<typeof singleSection>>(null)
  const [missingStudentId, setMissingStudentId] = useState(false)
  const search = location.search
  const mainLinks = MAIN_LINKS.map(link =>
    link.to === '/tasks' ? { ...link, badge: taskCount } : link
  )

  useEffect(() => {
    let cancelled = false
    if (!user?.id) return
    const query = supabase.from('tasks').select('id', { count: 'exact', head: true })
    query.then(({ count, error }) => {
      if (cancelled || error) return
      if (count !== null) setTaskCount(count)
    })
    return () => { cancelled = true }
  }, [user?.id, user?.role])

  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      if (user?.role !== 'student' || !user.id) {
        setStudentSection(null)
        return
      }

      supabase
        .from('enrollments')
        .select('course_sections(name, code, year_level, section)')
        .eq('student_id', user.id)
        .limit(1)
        .then(({ data }) => {
          if (cancelled) return
          const row = (data?.[0] ?? null) as unknown as StudentSectionRow | null
          setStudentSection(singleSection(row?.course_sections ?? null))
        })
    })
    return () => { cancelled = true }
  }, [user?.id, user?.role])

  useEffect(() => {
    if (user?.role !== 'student' || !user.id) {
      queueMicrotask(() => setMissingStudentId(false))
      return
    }

    let cancelled = false
    const loadStudentIdStatus = () => {
      getCurrentProfile()
        .then(profile => {
          if (!cancelled) setMissingStudentId(!/^\d{6}$/.test(profile?.student_id ?? ''))
        })
        .catch(() => {
          if (!cancelled) setMissingStudentId(false)
        })
    }

    loadStudentIdStatus()
    window.addEventListener('devsched-profile-updated', loadStudentIdStatus)
    return () => {
      cancelled = true
      window.removeEventListener('devsched-profile-updated', loadStudentIdStatus)
    }
  }, [user?.id, user?.role])

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const ctrl = e.ctrlKey || e.metaKey
      if (!ctrl) return
      switch (e.key) {
        case '1':
          e.preventDefault()
          navigate('/dashboard' + search)
          break
        case '2':
          e.preventDefault()
          navigate('/tasks' + search)
          break
        case 't':
          e.preventDefault()
          navigate('/tasks?new=1' + (search ? '&' + search.slice(1) : ''))
          break
        case 'k':
          e.preventDefault()
          navigate('/tasks?focus=search' + (search ? '&' + search.slice(1) : ''))
          break
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [navigate, search])

  const role = user?.role || 'student'
  const rawTab = new URLSearchParams(location.search).get('tab')
  const tabbedPaths = ['/admin-dashboard', '/instructor-dashboard']
  const currentTab = rawTab || (tabbedPaths.includes(location.pathname) ? 'dashboard' : null)

  const displayName = user?.full_name || user?.email?.split('@')[0] || 'User'
  const initials = getInitials(displayName)
  const roleSubtitle = role === 'instructor' ? 'Instructor' : role === 'admin' ? 'Administrator' : 'Student'

  const pageTitles: Record<string, { title: string; subtitle?: string }> = {
    '/': { title: role === 'admin' ? 'Admin Dashboard' : role === 'instructor' ? 'Instructor Dashboard' : 'Overview' },
    '/dashboard': { title: 'Overview' },
    '/tasks': { title: 'Task Board', subtitle: `${taskCount} tasks across all courses` },
    '/calendar': { title: 'Academic Calendar', subtitle: 'Institutional & personal schedules' },
    '/projects': { title: 'Collaborative Projects', subtitle: 'Team task tracking & milestones' },
    '/notifications': { title: 'Notifications', subtitle: `${unreadCount} unread` },
    '/priority-matrix': { title: 'Priority Matrix', subtitle: 'Eisenhower method sorting' },
    '/instructor-dashboard': { title: 'Instructor Dashboard' },
    '/admin-dashboard': { title: 'Admin Panel', subtitle: 'BISU Calape Campus' },
    '/resources': { title: 'Resources'},
    '/courses': { title: 'My Courses'},
    '/progress': { title: 'Progress'},
    '/profile': { title: 'Profile', subtitle: 'Account settings' },
    '/preferences': { title: 'Preferences', subtitle: 'Customize your DevSched experience' },
    '/help': { title: 'Help & FAQ', subtitle: 'Common questions and how-to guides' },
  }

  const currentPage = pageTitles[location.pathname] || { title: 'DevSched' }

  return (
    <div className="flex h-screen overflow-hidden bg-canvas">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/20 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar — warm ivory */}
      <aside
        data-role={role}
        style={{
          '--sidebar-accent': role === 'admin' ? 'var(--color-emerald)' : role === 'instructor' ? 'var(--color-amber)' : 'var(--color-accent)',
          '--sidebar-accent-dark': role === 'admin' ? 'var(--color-emerald-dark)' : role === 'instructor' ? 'var(--color-amber-dark)' : 'var(--color-accent-dark)',
        } as React.CSSProperties}
        className={`
        fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-surface border-r border-border-cream
        transition-transform duration-300 md:relative md:translate-x-0
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 pt-5 pb-4 border-b-2 border-[var(--sidebar-accent)]/20">
          <DevSchedIcon size={40} variant={role as 'student' | 'instructor' | 'admin'} />
          <div>
            <div className="text-base font-bold text-deep-50 tracking-tight">
              Dev<span className="text-accent">Sched</span>
            </div>
            {role === 'instructor' && (
              <span className="tag-pill text-[10px] bg-[var(--sidebar-accent)]/10 text-[var(--sidebar-accent-dark)] mt-0.5">INSTRUCTOR</span>
            )}
            {role === 'admin' && (
              <span className="tag-pill text-[10px] bg-[var(--sidebar-accent)]/10 text-[var(--sidebar-accent-dark)] mt-0.5">ADMIN</span>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4 space-y-2 px-2 pb-24">
          {role === 'student' && (
            <>
              <SidebarSection title="Main" links={mainLinks} search={search} currentPathname={location.pathname} onClick={() => setSidebarOpen(false)} />
              <SidebarSection title="Academic" links={ACADEMIC_LINKS} search={search} currentPathname={location.pathname} onClick={() => setSidebarOpen(false)} />
              <SidebarSection title="Settings" links={SETTINGS_LINKS} search={search} currentPathname={location.pathname} onClick={() => setSidebarOpen(false)} />
            </>
          )}
          {role === 'instructor' && (
            <>
              <SidebarSection title="Instructor" links={INSTRUCTOR_LINKS} search={search} currentPathname={location.pathname} currentTab={currentTab} onClick={() => setSidebarOpen(false)} />
              <SidebarSection title="Settings" links={SETTINGS_LINKS} search={search} currentPathname={location.pathname} onClick={() => setSidebarOpen(false)} />
            </>
          )}
          {role === 'admin' && (
            <>
              <SidebarSection title="Admin" links={ADMIN_LINKS} search={search} currentPathname={location.pathname} currentTab={currentTab} onClick={() => setSidebarOpen(false)} />
              <SidebarSection title="Settings" links={SETTINGS_LINKS} search={search} currentPathname={location.pathname} onClick={() => setSidebarOpen(false)} />
            </>
          )}
        </nav>

        {/* User profile — warm surface */}
        <div className="p-3 mx-3 mb-3 rounded-xl bg-surface-warm/50 border border-border-cream">
          <button
            onClick={() => { navigate('/profile'); setSidebarOpen(false) }}
            className="flex items-center gap-3 w-full text-left group"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-white text-sm font-bold shrink-0 group-hover:ring-2 group-hover:ring-accent/30 transition-all">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-deep-100 truncate group-hover:text-accent transition-colors">{displayName}</div>
              <div className="text-[11px] text-deep-300 truncate">{roleSubtitle}</div>
              {role === 'student' && studentSection && (
                <div className="mt-1 space-y-0.5 text-[10px] text-deep-400">
                  <div className="truncate">Course: {courseName(studentSection)}</div>
                  <div className="flex gap-1">
                    <span>Year: {studentSection.year_level || 'No year'}</span>
                    <span>Section: {studentSection.section || 'No section'}</span>
                  </div>
                </div>
              )}
            </div>
          </button>
          <button
            onClick={async () => {
              setSigningOut(true)
              await new Promise(r => setTimeout(r, 1200))
              await logout()
            }}
            disabled={signingOut}
            aria-label="Sign out of DevSched"
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-deep-400 hover:text-rose hover:bg-rose/5 transition-all disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top bar — parchment */}
        <header className="flex items-center justify-between border-b border-border-cream bg-canvas/90 backdrop-blur-sm px-4 py-3 md:px-8">
          <div className="flex items-center gap-3">
            <button
              className="md:hidden p-2 -ml-2 rounded-lg text-deep-300 hover:text-deep-100 hover:bg-surface-warm/50 hover:scale-105 active:scale-95 transition-all"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold text-deep-50 tracking-tight">{currentPage.title}</h1>
              {currentPage.subtitle && (
                <p className="text-xs text-deep-300 mt-0.5">{currentPage.subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/notifications' + search)}
              className="relative p-2 rounded-lg text-deep-300 hover:text-deep-100 hover:bg-surface-warm/50 hover:scale-105 active:scale-95 transition-all"
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            >
              <BellDot className="h-[18px] w-[18px]" />
              {unreadCount > 0 && (
                <span className="badge-pulse absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-rose text-[10px] font-bold text-white leading-none px-1">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <div className="min-h-full px-4 py-5 pb-8 md:px-8 md:py-6 md:pb-10">
            {role === 'student' && missingStudentId && (
              <div className="mb-5 flex flex-col gap-3 rounded-xl border border-amber/30 bg-amber/8 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-amber">Set up your Student ID</p>
                    <p className="text-xs leading-relaxed text-amber/80">
                      Add your official 6-digit Student ID in Profile so your account is ready for course and data-gathering workflows.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/profile')}
                  className="btn btn-secondary shrink-0 justify-center text-xs"
                >
                  Open Profile
                </button>
              </div>
            )}
            <AnimateHeight>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={location.pathname}
                  initial={prefersReduced ? false : { opacity: 0, scale: 0.985 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={prefersReduced ? undefined : { opacity: 0, scale: 1.01 }}
                  transition={{ duration: prefersReduced ? 0 : 0.28, ease: [0.2, 0, 0, 1] }}
                >
                  <Outlet />
                </motion.div>
              </AnimatePresence>
            </AnimateHeight>
            <footer className="mt-8 rounded-xl border border-border-cream bg-surface px-4 py-3">
              <p className="text-center text-[11px] font-medium text-deep-400">
                BISU Calape Campus · BSCS Thesis 2025–2026 · Laniba & Magallen
              </p>
            </footer>
          </div>
        </main>
      </div>

      {/* Sign-out loading overlay */}
      {signingOut && (
        <AuthLoading messages={[
          'Signing you out\u2026',
          'Clearing your session\u2026',
        ]} />
      )}
    </div>
  )
}
