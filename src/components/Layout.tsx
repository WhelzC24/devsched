import { useState, useEffect, useCallback, useRef, memo } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Button as AriaButton } from 'react-aria-components'
import useAuth from '../hooks/useAuth'
import useNotifications from '../hooks/useNotifications'
import { supabase } from '../lib/supabase'
import { getCurrentProfile } from '../lib/profilePii'
import AuthLoading from './AuthLoading'
import DevSchedIcon from './DevSchedIcon'
import AnimateHeight from './AnimateHeight'
import BottomNav from './BottomNav'
import { Dropdown } from './base/dropdown/dropdown'
import { AlertTriangle, BellDot, Calendar, CalendarDays, LayoutDashboard, CheckSquare, Briefcase, BookOpen, BarChart3, Grid3X3, Settings, LogOut, Folder, HelpCircle, Menu, Megaphone, Users, Shield, Upload, User, X } from 'lucide-react'
import { type Role, resolveNavTo, getCurrentTab, ROLE_ACCENT } from './navConfig'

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

type CourseSection = {
  name: string
  code: string | null
  year_level: string | null
  section: string | null
}

type StudentSectionRow = {
  course_sections: CourseSection | CourseSection[] | null
}

function singleSection(section: StudentSectionRow['course_sections']): CourseSection | null {
  return Array.isArray(section) ? section[0] ?? null : section
}

function courseName(section: CourseSection) {
  return section.code ? `${section.code} - ${section.name}` : section.name
}

// ── Off-canvas panel link (labeled row, dark ink surface) ──────────────────

interface SidebarLinkProps {
  to: string;
  label: string;
  icon: React.ElementType;
  badge?: number;
  search: string;
  currentPathname: string;
  onClick?: () => void;
  currentTab?: string | null;
  accent: { solidBg: string; solidFg: string };
}

function SidebarLink_({ to, label, icon: Icon, badge, search, currentPathname, onClick, currentTab, accent }: SidebarLinkProps) {
  const navigate = useNavigate()
  const prefersReduced = useReducedMotion()
  const finalTo = resolveNavTo(to, currentPathname, search)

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
        return `sidebar-link group relative flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-all duration-200 ${
          displayActive
            ? `${accent.solidBg} ${accent.solidFg}`
            : 'text-white/60 hover:text-white hover:bg-white/8'
        }`
      }}
    >
      {({ isActive }) => {
        const linkTab = to.includes('?') ? new URLSearchParams(to.split('?')[1]).get('tab') : null
        const displayActive = linkTab ? linkTab === currentTab : isActive
        return (
          <>
            <motion.span
              className="h-[18px] w-[18px] shrink-0 flex items-center justify-center"
              animate={{ scale: displayActive && !prefersReduced ? 1.08 : 1 }}
              transition={{ duration: 0.15 }}
            >
              <Icon className="h-full w-full" />
            </motion.span>
            <span className="flex-1">{label}</span>
            {badge !== undefined && badge > 0 && (
              <span className={`flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-bold leading-none ${
                displayActive ? 'bg-black/10' : 'bg-white/10 text-white/70'
              }`}>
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
  accent: { solidBg: string; solidFg: string };
}

function SidebarSection_({ title, links, search, currentPathname, onClick, currentTab, accent }: SidebarSectionProps) {
  return (
    <div>
      <div className="flex items-center gap-2 px-3 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/35">{title}</span>
        <div className="flex-1 h-px bg-white/10" />
      </div>
      <div className="mt-0.5 space-y-0.5 px-1">
        {links.map((link) => (
          <SidebarLink key={link.to} {...link} search={search} currentPathname={currentPathname} currentTab={currentTab} onClick={onClick} accent={accent} />
        ))}
      </div>
    </div>
  )
}

const SidebarSection = memo(SidebarSection_)

// ── Icon rail (desktop, ~76px, always dark ink) ─────────────────────────────

function NavTooltip({ label }: { label: string }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 scale-95 whitespace-nowrap rounded-md bg-ink px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg ring-1 ring-white/10 transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
    >
      {label}
    </span>
  )
}

interface RailLinkProps {
  to: string;
  label: string;
  icon: React.ElementType;
  badge?: number;
  search: string;
  currentPathname: string;
  onClick?: () => void;
  currentTab?: string | null;
  accent: { solidBg: string; solidFg: string };
  expanded: boolean;
}

function RailLink_({ to, label, icon: Icon, badge, search, currentPathname, onClick, currentTab, accent, expanded }: RailLinkProps) {
  const navigate = useNavigate()
  const prefersReduced = useReducedMotion()
  const finalTo = resolveNavTo(to, currentPathname, search)
  const linkTab = to.includes('?') ? new URLSearchParams(to.split('?')[1]).get('tab') : null

  const handleClick = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    navigate(finalTo)
    onClick?.()
  }, [navigate, finalTo, onClick])

  return (
    <NavLink
      to={finalTo}
      onClick={handleClick}
      aria-label={label}
      className="sidebar-link group relative flex h-11 w-56 shrink-0 rounded-lg outline-none"
    >
      {({ isActive }) => {
        const displayActive = linkTab ? linkTab === currentTab : isActive
        return (
          <>
            <motion.span
              className={`relative flex h-11 w-full items-center gap-3 rounded-lg transition-colors duration-150 ${
                displayActive ? `${accent.solidBg} ${accent.solidFg}` : 'text-white/55 hover:bg-white/10 hover:text-white'
              }`}
              whileHover={prefersReduced ? undefined : { scale: expanded ? 1 : 1.05 }}
              whileTap={prefersReduced ? undefined : { scale: 0.97 }}
            >
              <span className="relative flex h-11 w-11 shrink-0 items-center justify-center">
                <Icon className="h-5 w-5" />
                {badge !== undefined && badge > 0 && (
                  <span className="badge-pulse absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose px-1 text-[9px] font-bold leading-none text-white">
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
              </span>
              <span className={`overflow-hidden whitespace-nowrap text-sm font-medium ${expanded ? 'opacity-100' : 'opacity-0'}`}>{label}</span>
            </motion.span>
            {!expanded && <NavTooltip label={label} />}
          </>
        )
      }}
    </NavLink>
  )
}

const RailLink = memo(RailLink_)

interface RailGroupProps {
  title?: string;
  links: { to: string; label: string; icon: React.ElementType; badge?: number }[];
  search: string;
  currentPathname: string;
  onClick?: () => void;
  currentTab?: string | null;
  accent: { solidBg: string; solidFg: string };
  divider?: boolean;
  expanded: boolean;
}

function RailGroup_({ title, links, divider, expanded, ...rest }: RailGroupProps) {
  return (
    <>
      {title && (
        <div
          className={`w-full overflow-hidden px-3 transition-[max-height,opacity] duration-200 ${
            expanded ? 'mt-1 mb-0.5 max-h-6 opacity-100' : 'max-h-0 opacity-0'
          }`}
        >
          <span className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.12em] text-white/35">{title}</span>
        </div>
      )}
      {links.map((link) => (
        <RailLink key={link.to} {...link} {...rest} expanded={expanded} />
      ))}
      {divider && (
        <div
          className={`my-1.5 h-px shrink-0 bg-white/10 transition-all duration-200 ${expanded ? 'w-full' : 'w-7'}`}
          aria-hidden="true"
        />
      )}
    </>
  )
}

const RailGroup = memo(RailGroup_)

function RailIconButton({ icon: Icon, label, onClick, disabled, expanded }: { icon: React.ElementType; label: string; onClick: () => void; disabled?: boolean; expanded: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="group relative flex h-11 w-56 shrink-0 items-center gap-3 rounded-lg text-white/55 transition-colors duration-150 hover:bg-white/10 hover:text-white disabled:opacity-50"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center">
        <Icon className="h-5 w-5" />
      </span>
      <span className={`overflow-hidden whitespace-nowrap text-sm font-medium ${expanded ? 'opacity-100' : 'opacity-0'}`}>{label}</span>
      {!expanded && <NavTooltip label={label} />}
    </button>
  )
}

/** Notifications bell + unread badge, rendered in both the desktop top bar
 *  and the mobile-only per-page header — same content, different DOM spot
 *  per breakpoint, so it's a small shared component rather than duplicated
 *  JSX in two places. */
function NotificationsButton({ unreadCount, onClick, dark }: { unreadCount: number; onClick: () => void; dark?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`relative flex h-10 w-10 items-center justify-center rounded-full transition-all active:scale-95 ${
        dark ? 'text-white/55 hover:bg-white/10 hover:text-white' : 'text-deep-300 hover:bg-surface-warm/60 hover:text-deep-100'
      }`}
      aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
    >
      <BellDot className="h-[18px] w-[18px]" />
      {unreadCount > 0 && (
        <span className="badge-pulse absolute top-1 right-1 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-rose text-[10px] font-bold text-white leading-none px-1">
          {unreadCount > 99 ? '99+' : unreadCount}
        </span>
      )}
    </button>
  )
}

/** Profile avatar + dropdown account menu, rendered in both the desktop top
 *  bar and the mobile-only per-page header — same content/actions, different
 *  DOM spot and color treatment per breakpoint, mirroring NotificationsButton. */
function ProfileMenu({ displayName, roleSubtitle, initials, email, dark, onNavigate, onSignOut, signingOut }: {
  displayName: string;
  roleSubtitle: string;
  initials: string;
  email?: string;
  dark?: boolean;
  onNavigate: (path: string) => void;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  return (
    <Dropdown.Root>
      <AriaButton
        className={`flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 outline-hidden transition-all active:scale-[0.98] ${
          dark
            ? 'hover:bg-white/10'
            : 'border border-border-cream bg-surface hover:border-accent/30 hover:bg-surface-warm/60'
        }`}
        aria-label={`Open profile menu — ${displayName}, ${roleSubtitle}`}
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-white">
          {initials}
        </div>
        <div className="hidden flex-col items-start leading-tight sm:flex">
          <span className={`text-xs font-semibold ${dark ? 'text-white' : 'text-deep-100'}`}>{displayName}</span>
          <span className={`text-[10px] font-semibold uppercase tracking-wide ${dark ? 'text-white/50' : 'text-deep-400'}`}>{roleSubtitle}</span>
        </div>
      </AriaButton>
      <Dropdown.Popover placement="bottom right" className="w-64">
        <div className="border-b border-border-secondary px-3.5 py-3">
          <p className="truncate text-sm font-semibold text-primary">{displayName}</p>
          <p className="truncate text-xs text-tertiary">{email}</p>
        </div>
        <Dropdown.Menu
          onAction={(key) => {
            if (key === 'profile') onNavigate('/profile')
            else if (key === 'preferences') onNavigate('/preferences')
            else if (key === 'help') onNavigate('/help')
            else if (key === 'signout') onSignOut()
          }}
        >
          <Dropdown.Item id="profile" icon={User}>
            <span className="pr-4">Profile</span>
          </Dropdown.Item>
          <Dropdown.Item id="preferences" icon={Settings}>
            <span className="pr-4">Preferences</span>
          </Dropdown.Item>
          <Dropdown.Item id="help" icon={HelpCircle}>
            <span className="pr-4">Help</span>
          </Dropdown.Item>
          <Dropdown.Separator />
          <Dropdown.Item id="signout" icon={LogOut} isDisabled={signingOut}>
            <span className="pr-4">Sign out</span>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown.Root>
  )
}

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
  const [railExpanded, setRailExpanded] = useState(false)
  const [taskCount, setTaskCount] = useState(0)
  const [signingOut, setSigningOut] = useState(false)
  const [studentSection, setStudentSection] = useState<CourseSection | null>(null)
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

  // Close the off-canvas nav panel on Escape (it's now reachable from the desktop rail too)
  useEffect(() => {
    if (!sidebarOpen) return
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setSidebarOpen(false)
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [sidebarOpen])

  const role: Role = (user?.role as Role) || 'student'
  const accent = ROLE_ACCENT[role]
  const currentTab = getCurrentTab(location.pathname, location.search)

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

  const handleSignOut = useCallback(async () => {
    setSigningOut(true)
    await new Promise<void>((resolve) => setTimeout(resolve, 1200))
    await logout()
  }, [logout])

  const hoverCloseTimeoutRef = useRef<number | null>(null)

  const clearHoverCloseTimeout = useCallback(() => {
    if (hoverCloseTimeoutRef.current !== null) {
      window.clearTimeout(hoverCloseTimeoutRef.current)
      hoverCloseTimeoutRef.current = null
    }
  }, [])

  const closePanel = useCallback(() => setSidebarOpen(false), [])
  const openPanel = useCallback(() => setSidebarOpen(true), [])

  // Desktop-only hover-to-expand: hovering anywhere on the collapsed 76px icon
  // rail widens it in place (to 240px, revealing icon labels/section titles) —
  // the rail itself expands, not a separate flyout panel. It's `position: fixed`
  // so the extra width overlays the page instead of reflowing it (main content
  // keeps its `md:ml-[76px]` reservation regardless of hover state). Close is
  // debounced (not instant) so briefly crossing a gap or moving diagonally
  // within the rail never causes a flicker; open is immediate for a responsive
  // feel. No-op on touch devices, which don't fire mouseenter/mouseleave the
  // way desktop hover does — mobile uses the separate hamburger/BottomNav
  // "More" triggers into the off-canvas drawer (openPanel/closePanel above).
  const handleRailHoverEnter = useCallback(() => {
    clearHoverCloseTimeout()
    setRailExpanded(true)
  }, [clearHoverCloseTimeout])

  const handleRailHoverLeave = useCallback(() => {
    clearHoverCloseTimeout()
    hoverCloseTimeoutRef.current = window.setTimeout(() => {
      setRailExpanded(false)
      hoverCloseTimeoutRef.current = null
    }, 250)
  }, [clearHoverCloseTimeout])

  useEffect(() => clearHoverCloseTimeout, [clearHoverCloseTimeout])

  return (
    <div className="flex h-screen overflow-hidden bg-canvas">
      {/* Top bar — full-width, fixed above everything (including the rail),
          desktop-only. Stays constant regardless of the rail's collapsed/
          expanded state, matching the reference: Supabase's own dashboard
          keeps one persistent top bar while its left rail collapses/expands
          independently beneath it. */}
      <div className="fixed inset-x-0 top-0 z-40 hidden h-14 items-center justify-between border-b border-white/10 bg-ink px-4 md:flex">
        <button
          onClick={() => navigate('/dashboard' + search)}
          aria-label="DevSched home"
          className="flex h-10 shrink-0 items-center gap-2.5 rounded-lg px-2 transition-colors hover:bg-white/10"
        >
          <DevSchedIcon size={24} variant="white" />
          <span className="font-display text-sm font-bold tracking-tight text-white">
            Dev<span className="text-accent">Sched</span>
          </span>
        </button>
        <div className="flex items-center gap-1">
          <NotificationsButton unreadCount={unreadCount} onClick={() => navigate('/notifications' + search)} dark />
          <ProfileMenu
            displayName={displayName}
            roleSubtitle={roleSubtitle}
            initials={initials}
            email={user?.email}
            onNavigate={navigate}
            onSignOut={() => void handleSignOut()}
            signingOut={signingOut}
            dark
          />
        </div>
      </div>

      {/* Desktop icon rail — persistent, always dark ink. Fixed positioning so
          the hover-driven expand (76px -> 240px) overlays the page instead of
          reflowing it; the main content area below reserves a permanent
          md:ml-[76px] regardless of hover state. Starts below the top bar
          (md:top-14) rather than the very top of the viewport. */}
      <aside
        data-role={role}
        aria-label="Primary navigation"
        onMouseEnter={handleRailHoverEnter}
        onMouseLeave={handleRailHoverLeave}
        className={`fixed top-14 bottom-0 left-0 z-30 hidden overflow-hidden md:flex md:flex-col bg-ink py-4 transition-[width] duration-200 ease-[cubic-bezier(0.2,0,0,1)] will-change-[width] ${
          railExpanded ? 'md:w-[240px]' : 'md:w-[76px]'
        }`}
      >
        <nav className="flex flex-1 flex-col items-start gap-1 overflow-y-auto overflow-x-hidden scrollbar-hide px-2 py-1">
          {role === 'student' && (
            <>
              <RailGroup title="Main" links={mainLinks} search={search} currentPathname={location.pathname} accent={accent} divider expanded={railExpanded} />
              <RailGroup title="Academic" links={ACADEMIC_LINKS} search={search} currentPathname={location.pathname} accent={accent} divider expanded={railExpanded} />
              <RailGroup title="Settings" links={SETTINGS_LINKS} search={search} currentPathname={location.pathname} accent={accent} expanded={railExpanded} />
            </>
          )}
          {role === 'instructor' && (
            <>
              <RailGroup title="Instructor" links={INSTRUCTOR_LINKS} search={search} currentPathname={location.pathname} currentTab={currentTab} accent={accent} divider expanded={railExpanded} />
              <RailGroup title="Settings" links={SETTINGS_LINKS} search={search} currentPathname={location.pathname} accent={accent} expanded={railExpanded} />
            </>
          )}
          {role === 'admin' && (
            <>
              <RailGroup title="Admin" links={ADMIN_LINKS} search={search} currentPathname={location.pathname} currentTab={currentTab} accent={accent} divider expanded={railExpanded} />
              <RailGroup title="Settings" links={SETTINGS_LINKS} search={search} currentPathname={location.pathname} accent={accent} expanded={railExpanded} />
            </>
          )}
        </nav>

        <div className="flex shrink-0 flex-col items-start gap-1 border-t border-white/10 pt-2 px-2">
          <RailIconButton icon={LogOut} label="Sign out" onClick={handleSignOut} disabled={signingOut} expanded={railExpanded} />
        </div>
      </aside>

      {/* Backdrop: mobile drawer only — the desktop hover-flyout has no full-screen
          takeover, it stays out of the way of the rest of the page. */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] md:hidden"
          onClick={closePanel}
          aria-hidden="true"
        />
      )}

      <aside
        id="nav-panel"
        aria-label="All navigation destinations"
        aria-hidden={!sidebarOpen}
        className={`fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col bg-ink shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.2,0,0,1)] md:hidden ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 pt-5 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <DevSchedIcon size={36} variant="white" />
            <div className="min-w-0">
              <div className="font-display text-base font-bold tracking-tight text-white">
                Dev<span className="text-accent">Sched</span>
              </div>
              <span className="tag-pill mt-0.5 bg-white/10 text-[10px] text-white/70">{roleSubtitle}</span>
            </div>
          </div>
          <button
            onClick={closePanel}
            aria-label="Close navigation menu"
            className="shrink-0 rounded-lg p-2 text-white/50 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto space-y-2 px-2 py-4">
          {role === 'student' && (
            <>
              <SidebarSection title="Main" links={mainLinks} search={search} currentPathname={location.pathname} onClick={closePanel} accent={accent} />
              <SidebarSection title="Academic" links={ACADEMIC_LINKS} search={search} currentPathname={location.pathname} onClick={closePanel} accent={accent} />
              <SidebarSection title="Settings" links={SETTINGS_LINKS} search={search} currentPathname={location.pathname} onClick={closePanel} accent={accent} />
            </>
          )}
          {role === 'instructor' && (
            <>
              <SidebarSection title="Instructor" links={INSTRUCTOR_LINKS} search={search} currentPathname={location.pathname} currentTab={currentTab} onClick={closePanel} accent={accent} />
              <SidebarSection title="Settings" links={SETTINGS_LINKS} search={search} currentPathname={location.pathname} onClick={closePanel} accent={accent} />
            </>
          )}
          {role === 'admin' && (
            <>
              <SidebarSection title="Admin" links={ADMIN_LINKS} search={search} currentPathname={location.pathname} currentTab={currentTab} onClick={closePanel} accent={accent} />
              <SidebarSection title="Settings" links={SETTINGS_LINKS} search={search} currentPathname={location.pathname} onClick={closePanel} accent={accent} />
            </>
          )}
        </nav>

        {/* User card */}
        <div className="mx-3 mb-3 rounded-lg border border-white/10 bg-white/5 p-3">
          <button
            onClick={() => { navigate('/profile'); closePanel() }}
            className="group flex w-full items-center gap-3 text-left"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-white transition-all group-hover:ring-2 group-hover:ring-accent/40">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-white transition-colors group-hover:text-accent">{displayName}</div>
              <div className="truncate text-[11px] text-white/50">{roleSubtitle}</div>
              {role === 'student' && studentSection && (
                <div className="mt-1 space-y-0.5 text-[10px] text-white/40">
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
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label="Sign out of DevSched"
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-white/50 transition-all hover:bg-rose/10 hover:text-rose disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main area — md:ml-[76px] reserves the space the fixed rail's
          collapsed width occupies, so its hover-expand overlays rather than
          reflows this content. */}
      <div className="flex flex-1 flex-col min-w-0 md:ml-[76px] md:mt-14">
        {/* Per-page header: title/subtitle + notifications/profile (mobile only, desktop has both in the top bar) */}
        <header className="flex items-center justify-between gap-3 border-b border-border-cream bg-canvas/90 backdrop-blur-sm px-4 py-3 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              className="md:hidden flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-deep-300 transition-all hover:bg-surface-warm/60 hover:text-deep-100 active:scale-95"
              onClick={openPanel}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display truncate text-base font-bold tracking-tight text-deep-50">{currentPage.title}</h1>
              {currentPage.subtitle && (
                <p className="truncate text-xs text-deep-300 mt-0.5">{currentPage.subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3 md:hidden">
            <NotificationsButton unreadCount={unreadCount} onClick={() => navigate('/notifications' + search)} />
            <ProfileMenu
              displayName={displayName}
              roleSubtitle={roleSubtitle}
              initials={initials}
              email={user?.email}
              onNavigate={navigate}
              onSignOut={() => void handleSignOut()}
              signingOut={signingOut}
            />
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <div className="min-h-full px-4 py-5 pb-24 md:px-8 md:py-6 md:pb-10">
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

      {/* Mobile bottom nav */}
      <BottomNav role={role} taskCount={taskCount} unreadCount={unreadCount} onOpenMore={openPanel} />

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
