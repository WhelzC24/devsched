import { useState, useEffect, useCallback, useMemo, useRef, memo } from 'react'
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import useNotifications from '../hooks/useNotifications'
import { supabase } from '../lib/supabase'
import { getCurrentProfile } from '../lib/profilePii'
import AuthLoading from './AuthLoading'
import DevSchedIcon from './DevSchedIcon'
import BottomNav from './BottomNav'
import { Dropdown } from './base/dropdown/dropdown'
import { Button } from './base/buttons/button'
import { AlertTriangle, Bell, Calendar, CalendarDays, LayoutDashboard, CheckSquare, Briefcase, BookOpen, BarChart3, Grid3X3, Settings, LogOut, Folder, HelpCircle, Info, Menu, Megaphone, Users, Shield, Upload, User } from 'lucide-react'
import { type Role, resolveNavTo, getCurrentTab } from './navConfig'

// Navigation config, per role.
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

const INFORMATION_LINKS = [
  { to: '/about', label: 'About', icon: Info },
]

const INSTRUCTOR_LINKS = [
  { to: '/instructor-dashboard?tab=dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/courses', label: 'Courses', icon: BookOpen },
  { to: '/instructor-dashboard?tab=students', label: 'My Students', icon: Users },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/instructor-dashboard?tab=schedule', label: 'Course Schedule', icon: Calendar },
  { to: '/priority-matrix', label: 'Priority Matrix', icon: Grid3X3 },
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

/** How long the offcanvas transform/backdrop-opacity transitions get to play before the panel actually unmounts (matches Bootstrap's own --bs-offcanvas-transition duration). */
const SIDEBAR_CLOSE_ANIMATION_MS = 300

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

// ── Sidebar nav link (shared by the desktop sidebar and the mobile offcanvas) ──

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
  const finalTo = resolveNavTo(to, currentPathname, search)
  const linkTab = to.includes('?') ? new URLSearchParams(to.split('?')[1]).get('tab') : null

  const handleClick = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    // Keep keyboard focus in the rail so :focus-within exposes labels for
    // keyboard navigation. Pointer activation should not pin it open after the
    // pointer leaves: the destination is already visible in the main content.
    const pointerActivation = e.detail !== 0
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) {
      if (pointerActivation) e.currentTarget.blur()
      onClick?.()
      return
    }
    e.preventDefault()
    navigate(finalTo)
    if (pointerActivation) e.currentTarget.blur()
    onClick?.()
  }, [navigate, finalTo, onClick])

  return (
    <NavLink
      to={finalTo}
      onClick={handleClick}
      className={({ isActive }) => {
        const displayActive = linkTab ? linkTab === currentTab : isActive
        // The active row reads as a tab cut into the rail: a flat wash, a bright
        // leading rule, and the label at full weight. A filled pill made the
        // loudest element on the rail a navigation state rather than anything
        // about the user's work.
        return `nav-link sidebar-menu-button sidebar-row d-flex align-items-center gap-2 ps-3 pe-2 py-2 mb-1 ${displayActive ? 'active text-white fw-semibold' : 'text-white-50'}`
      }}
    >
      <Icon size={18} className="flex-shrink-0" />
      <span className="sidebar-label flex-grow-1 text-truncate">{label}</span>
      {badge !== undefined && badge > 0 && (
        <span className="badge rounded-pill bg-white bg-opacity-25 text-white">{badge}</span>
      )}
    </NavLink>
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
    <section className="sidebar-group mb-4">
      <div className="sidebar-group-label sidebar-section-label label-eyebrow px-3 mb-2" style={{ color: 'rgba(255,255,255,0.42)' }}>{title}</div>
      <ul className="sidebar-menu list-unstyled mb-0">
        {links.map((link) => (
          <li key={link.to} className="sidebar-menu-item">
            <SidebarLink {...link} search={search} currentPathname={currentPathname} currentTab={currentTab} onClick={onClick} />
          </li>
        ))}
      </ul>
    </section>
  )
}

const SidebarSection = memo(SidebarSection_)

/** Notifications bell + unread badge — rendered once in the top navbar. */
function NotificationsButton({ unreadCount, onClick }: { unreadCount: number; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      type="button"
      className="btn btn-link position-relative text-white p-2 d-flex align-items-center justify-content-center"
      style={{ minWidth: 40, minHeight: 40 }}
      aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
    >
      <Bell size={18} />
      {unreadCount > 0 && (
        <span className="badge-pulse position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" style={{ fontSize: '0.6rem' }}>
          {unreadCount > 99 ? '99+' : unreadCount}
        </span>
      )}
    </button>
  )
}

/**
 * Navbar/offcanvas avatar. Falls back to initials when no picture is set.
 *
 * `alt=""` is deliberate: every place this renders sits directly beside the user's name,
 * so a description here would make a screen reader announce the same person twice.
 */
function NavAvatar({ initials, avatarUrl, size, fontSize }: {
  initials: string;
  avatarUrl?: string | null;
  size: number;
  fontSize?: string;
}) {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt=""
        className="rounded-circle flex-shrink-0"
        style={{ width: size, height: size, objectFit: 'cover' }}
      />
    )
  }
  return (
    <span
      className="rounded-circle bg-primary text-white fw-bold d-flex align-items-center justify-content-center flex-shrink-0"
      style={{ width: size, height: size, fontSize }}
    >
      {initials}
    </span>
  )
}

/** Profile avatar + dropdown account menu — rendered once in the top navbar. */
function ProfileMenu({ displayName, roleSubtitle, initials, avatarUrl, email, onNavigate, onSignOut, signingOut }: {
  displayName: string;
  roleSubtitle: string;
  initials: string;
  avatarUrl?: string | null;
  email?: string;
  onNavigate: (path: string) => void;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  return (
    <Dropdown.Root>
      <Dropdown.Trigger className="btn btn-link d-flex align-items-center gap-2 text-white text-decoration-none" aria-label={`Open profile menu — ${displayName}, ${roleSubtitle}`}>
        <NavAvatar initials={initials} avatarUrl={avatarUrl} size={32} fontSize="0.75rem" />
        <span className="d-none d-sm-flex flex-column align-items-start lh-sm">
          <span className="small fw-semibold">{displayName}</span>
          <span className="text-white-50 text-uppercase" style={{ fontSize: '0.65rem' }}>{roleSubtitle}</span>
        </span>
      </Dropdown.Trigger>
      <Dropdown.Popover placement="bottom right">
        <div className="px-3 py-2 border-bottom">
          <p className="mb-0 small fw-semibold text-truncate">{displayName}</p>
          <p className="mb-0 text-secondary small text-truncate">{email}</p>
        </div>
        <Dropdown.Menu
          onAction={(key) => {
            if (key === 'profile') onNavigate('/profile')
            else if (key === 'preferences') onNavigate('/preferences')
            else if (key === 'help') onNavigate('/help')
            else if (key === 'about') onNavigate('/about')
            else if (key === 'signout') onSignOut()
          }}
        >
          <Dropdown.Item id="profile" icon={User}>Profile</Dropdown.Item>
          <Dropdown.Item id="preferences" icon={Settings}>Preferences</Dropdown.Item>
          <Dropdown.Item id="help" icon={HelpCircle}>Help</Dropdown.Item>
          <Dropdown.Item id="about" icon={Info}>About</Dropdown.Item>
          <Dropdown.Separator />
          <Dropdown.Item id="signout" icon={LogOut} isDisabled={signingOut}>Sign out</Dropdown.Item>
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
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarRendered, setSidebarRendered] = useState(false)
  const [sidebarVisible, setSidebarVisible] = useState(false)
  const [taskCount, setTaskCount] = useState(0)
  const [signingOut, setSigningOut] = useState(false)
  const [studentSection, setStudentSection] = useState<CourseSection | null>(null)
  const [missingStudentId, setMissingStudentId] = useState(false)
  const search = location.search
  const mainLinks = useMemo(
    () => MAIN_LINKS.map(link => (link.to === '/tasks' ? { ...link, badge: taskCount } : link)),
    [taskCount],
  )
  const offcanvasRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    if (!user?.id) return
    // `.limit(1)` instead of `{ head: true }`: PostgREST answers a HEAD with the
    // count headers and no body, which Chrome reports as net::ERR_ABORTED on every
    // page load. The count is identical either way; this just keeps the network
    // panel clean by returning a one-row body.
    const query = supabase.from('tasks').select('id', { count: 'exact' }).limit(1)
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

  // Close the mobile offcanvas nav on route change
  useEffect(() => {
    queueMicrotask(() => setSidebarOpen(false))
  }, [location.pathname, location.search])

  // Keep the mobile panel mounted for the close transition. Opening renders the
  // final state immediately: requestAnimationFrame never runs for a backgrounded
  // tab, which otherwise left the backdrop active while the panel stayed offscreen.
  useEffect(() => {
    if (sidebarOpen) {
      queueMicrotask(() => {
        setSidebarRendered(true)
        setSidebarVisible(true)
      })
      return
    }
    queueMicrotask(() => setSidebarVisible(false))
    const timer = setTimeout(() => setSidebarRendered(false), SIDEBAR_CLOSE_ANIMATION_MS)
    return () => clearTimeout(timer)
  }, [sidebarOpen])

  // Close the mobile offcanvas nav on Escape
  useEffect(() => {
    if (!sidebarOpen) return
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setSidebarOpen(false)
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [sidebarOpen])

  // Move focus into the offcanvas panel as soon as it mounts, so keyboard users
  // land inside the menu rather than tabbing through the page behind it. Keyed on
  // `sidebarRendered` (mount) rather than `sidebarVisible` (a rAF-driven transition
  // flag that never flips in a backgrounded tab).
  useEffect(() => {
    if (!sidebarOpen || !sidebarRendered) return
    offcanvasRef.current?.focus()
  }, [sidebarOpen, sidebarRendered])

  const role: Role = (user?.role as Role) || 'student'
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
    '/resources': { title: 'Resources' },
    '/courses': { title: 'My Courses' },
    '/progress': { title: 'Progress' },
    '/profile': { title: 'Profile', subtitle: 'Account settings' },
    '/preferences': { title: 'Preferences', subtitle: 'Customize your DevSched experience' },
    '/help': { title: 'Help & FAQ', subtitle: 'Common questions and how-to guides' },
    '/about': { title: 'About DevSched', subtitle: 'Project and thesis information' },
  }

  const currentPage = location.pathname.startsWith('/projects/')
    ? { title: 'Project Workspace' }
    : location.pathname.startsWith('/courses/')
      ? { title: 'Course Workspace' }
      : pageTitles[location.pathname] || { title: 'DevSched' }

  const handleSignOut = useCallback(async () => {
    setSigningOut(true)
    await logout()
  }, [logout])

  const navSections = (onLinkClick?: () => void) => (
    <>
      {role === 'student' && (
        <>
          <SidebarSection title="Main" links={mainLinks} search={search} currentPathname={location.pathname} onClick={onLinkClick} />
          <SidebarSection title="Academic" links={ACADEMIC_LINKS} search={search} currentPathname={location.pathname} onClick={onLinkClick} />
        </>
      )}
      {role === 'instructor' && (
        <SidebarSection title="Instructor" links={INSTRUCTOR_LINKS} search={search} currentPathname={location.pathname} currentTab={currentTab} onClick={onLinkClick} />
      )}
      {role === 'admin' && (
        <SidebarSection title="Admin" links={ADMIN_LINKS} search={search} currentPathname={location.pathname} currentTab={currentTab} onClick={onLinkClick} />
      )}
      <SidebarSection title="Information" links={INFORMATION_LINKS} search={search} currentPathname={location.pathname} onClick={onLinkClick} />
    </>
  )

  return (
    <div className="d-flex flex-column vh-100 bg-body">
      {/* Top navbar — full-width, fixed, always visible */}
      <nav className="navbar navbar-dark bg-dark fixed-top px-3" style={{ height: 56, zIndex: 1040, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        <button
          className="btn btn-link text-white d-md-none p-2 d-flex align-items-center justify-content-center"
          style={{ minWidth: 40, minHeight: 40 }}
          onClick={() => setSidebarOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={sidebarOpen}
          type="button"
        >
          <Menu size={20} />
        </button>
        <button
          onClick={() => navigate('/dashboard' + search)}
          aria-label="DevSched home"
          className="btn btn-link text-decoration-none d-flex align-items-center gap-2"
        >
          <DevSchedIcon size={22} variant="white" />
          <span
            className="text-white d-none d-sm-inline"
            style={{ fontFamily: 'var(--font-display)', fontWeight: 700, letterSpacing: '-0.01em' }}
          >
            DevSched
          </span>
        </button>
        <div className="ms-auto d-flex align-items-center gap-1">
          <NotificationsButton unreadCount={unreadCount} onClick={() => navigate('/notifications' + search)} />
          <ProfileMenu
            displayName={displayName}
            roleSubtitle={roleSubtitle}
            initials={initials}
            avatarUrl={user?.avatar_url}
            email={user?.email}
            onNavigate={navigate}
            onSignOut={() => void handleSignOut()}
            signingOut={signingOut}
          />
        </div>
      </nav>

      <style>{`
        .app-content-shell { margin-left: 68px; }
        .sidebar-desktop { width: 68px; max-width: min(20rem, 40vw); z-index: 1030; transition: width 180ms ease; }
        .sidebar-desktop:hover, .sidebar-desktop:focus-within { width: max-content; }
        .sidebar-desktop .sidebar-label { flex-grow: 0 !important; flex-basis: 0; width: 0; overflow: hidden; }
        .sidebar-desktop .sidebar-label, .sidebar-desktop .sidebar-section-label, .sidebar-desktop .badge { opacity: 0; pointer-events: none; transition: opacity 120ms ease; }
        .sidebar-desktop .badge { display: none; }
        .sidebar-desktop:hover .sidebar-label, .sidebar-desktop:focus-within .sidebar-label { flex-grow: 1 !important; flex-basis: auto; width: auto; overflow: visible; }
        .sidebar-desktop:hover .sidebar-label, .sidebar-desktop:focus-within .sidebar-label, .sidebar-desktop:hover .sidebar-section-label, .sidebar-desktop:focus-within .sidebar-section-label, .sidebar-desktop:hover .badge, .sidebar-desktop:focus-within .badge { opacity: 1; pointer-events: auto; }
        .sidebar-desktop:hover .badge, .sidebar-desktop:focus-within .badge { display: inline-block; }
        .sidebar-desktop .sidebar-row { gap: 0 !important; justify-content: center; padding-left: .5rem !important; padding-right: .5rem !important; }
        .sidebar-desktop:hover .sidebar-row, .sidebar-desktop:focus-within .sidebar-row { gap: .5rem !important; justify-content: flex-start; padding-left: 1rem !important; padding-right: .5rem !important; }
        .sidebar-menu-button { min-height: 2.25rem; border-radius: .375rem; transition: background-color 120ms ease, color 120ms ease; }
        .sidebar-menu-button:hover { background-color: rgba(255,255,255,.08); color: white !important; }
        .sidebar-menu-button.active { background-color: rgba(255,255,255,.13); box-shadow: inset 2px 0 0 var(--color-accent-light); }
        @media (max-width: 767.98px) { .app-content-shell { margin-left: 0; } }
        @media (prefers-reduced-motion: reduce) { .sidebar-desktop, .sidebar-desktop .sidebar-label, .sidebar-desktop .sidebar-section-label, .sidebar-desktop .badge { transition: none; } }
      `}</style>
      <div className="d-flex flex-grow-1 overflow-hidden position-relative" style={{ marginTop: 56 }}>
        <aside aria-label="Primary navigation" className="d-none d-md-flex flex-column bg-dark overflow-x-hidden overflow-y-auto pt-3 pb-2 px-2 sidebar-desktop position-absolute top-0 start-0 h-100">
          {navSections()}
        </aside>

        {/* Mobile offcanvas nav */}
        {sidebarRendered && (
          <>
            {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- decorative backdrop; mouse-only convenience close, keyboard/AT users have the equivalent close button in the offcanvas panel */}
            <div
              className="offcanvas-backdrop d-md-none"
              onClick={() => setSidebarOpen(false)}
              style={{ zIndex: 1045, opacity: sidebarVisible ? 0.5 : 0, transition: `opacity ${SIDEBAR_CLOSE_ANIMATION_MS}ms ease-in-out` }}
            />
            <div
              ref={offcanvasRef}
              className="offcanvas offcanvas-start d-md-none bg-dark text-white"
              tabIndex={-1}
              style={{ visibility: 'visible', zIndex: 1046, width: 280, transform: sidebarVisible ? 'translateX(0)' : 'translateX(-100%)' }}
            >
              <div className="offcanvas-header" style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                <div className="d-flex align-items-center gap-2">
                  <DevSchedIcon size={26} variant="white" />
                  <div>
                    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, letterSpacing: '-0.01em' }}>DevSched</div>
                    <span className="label-eyebrow" style={{ color: 'rgba(255,255,255,0.5)' }}>{roleSubtitle}</span>
                  </div>
                </div>
                <button type="button" className="btn-close btn-close-white" aria-label="Close navigation menu" onClick={() => setSidebarOpen(false)} />
              </div>
              <div className="offcanvas-body d-flex flex-column">
                <nav className="flex-grow-1">{navSections(() => setSidebarOpen(false))}</nav>
                <button
                  onClick={() => { navigate('/profile'); setSidebarOpen(false) }}
                  className="btn btn-outline-light d-flex align-items-center gap-2 text-start mt-2"
                >
                  <NavAvatar initials={initials} avatarUrl={user?.avatar_url} size={36} />
                  <span className="text-truncate">
                    <span className="d-block small fw-semibold">{displayName}</span>
                    <span className="d-block text-white-50" style={{ fontSize: '0.7rem' }}>{roleSubtitle}</span>
                    {role === 'student' && studentSection && (
                      <>
                        <span className="d-block text-white-50" style={{ fontSize: '0.65rem' }}>Course: {courseName(studentSection)}</span>
                        <span className="d-block text-white-50" style={{ fontSize: '0.65rem' }}>Year: {studentSection.year_level || 'No year'}</span>
                        <span className="d-block text-white-50" style={{ fontSize: '0.65rem' }}>Section: {studentSection.section || 'No section'}</span>
                      </>
                    )}
                  </span>
                </button>
              </div>
            </div>
          </>
        )}

        {/* Main content */}
        <div className="app-content-shell d-flex flex-column flex-grow-1 overflow-auto">
          {/* Per-page header: title/subtitle — the single source of truth for the page heading. */}
          <header
            className="px-3 px-md-4 py-3"
            style={{ borderBottom: '1px solid var(--color-border-cream)', background: 'var(--color-surface)' }}
          >
            <h1
              className="mb-0 text-truncate"
              style={{ fontFamily: 'var(--font-display)', fontSize: '1.0625rem', fontWeight: 650, letterSpacing: 'var(--tracking-display)', color: 'var(--color-deep-50)' }}
            >
              {currentPage.title}
            </h1>
            {currentPage.subtitle && (
              <p className="mb-0 mt-1" style={{ fontSize: 'var(--text-xs)', color: 'var(--color-deep-400)' }}>{currentPage.subtitle}</p>
            )}
          </header>

          <main className="flex-grow-1 px-3 px-md-4 pt-4 pb-4">
            {role === 'student' && missingStudentId && (
              <div className="alert alert-warning d-flex flex-column flex-sm-row gap-3 align-items-sm-center justify-content-sm-between mb-4">
                <div className="d-flex align-items-start gap-2">
                  <AlertTriangle size={20} className="flex-shrink-0 mt-1" />
                  <div>
                    <p className="fw-semibold mb-1">Set up your Student ID</p>
                    <p className="small mb-0">Add your official 6-digit Student ID in Profile so your account is ready for course and data-gathering workflows.</p>
                  </div>
                </div>
                <Button color="secondary" size="sm" onClick={() => navigate('/profile')} className="flex-shrink-0">
                  Open Profile
                </Button>
              </div>
            )}
            <Outlet />
            <footer className="mt-5 pt-3" style={{ borderTop: '1px solid var(--color-border-cream)' }}>
              <NavLink to="/about" className="label-eyebrow d-block text-center text-decoration-none">
                BISU Calape Campus · BSCS Thesis 2025–2026 · Laniba &amp; Magallen
              </NavLink>
            </footer>
            {/* Clearance for the fixed mobile bottom nav; at md+ the nav isn't rendered, so neither is this. */}
            <div className="d-md-none" aria-hidden="true" style={{ height: 'calc(4.5rem + env(safe-area-inset-bottom))' }} />
          </main>
        </div>
      </div>

      {/* Mobile bottom nav */}
      <BottomNav role={role} taskCount={taskCount} moreOpen={sidebarOpen} onOpenMore={() => setSidebarOpen(true)} />

      {/* Sign-out loading overlay */}
      {signingOut && (
        <AuthLoading messages={[
          'Signing you out…',
          'Clearing your session…',
        ]} />
      )}
    </div>
  )
}
