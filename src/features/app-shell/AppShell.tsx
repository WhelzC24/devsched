import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'
import useNotifications from '../../hooks/useNotifications'
import { supabase } from '../../lib/supabase'
import { getCurrentProfile } from '../../lib/profilePii'
import AuthLoading from '../../components/AuthLoading'
import DevSchedIcon from '../../components/DevSchedIcon'
import BottomNav from '../../components/BottomNav'
import { Dropdown } from '../../components/base/dropdown/dropdown'
import { Button } from '../../components/base/buttons/button'
import { AlertTriangle, Bell, HelpCircle, Info, LogOut, Menu, Settings, User } from 'lucide-react'
import { type Role } from '../../components/navConfig'
import { ACADEMIC_LINKS, ADMIN_LINKS, currentNavigationTab, INFORMATION_LINKS, INSTRUCTOR_LINKS, MAIN_LINKS } from './navigationConfig'
import { NavigationSection } from './navigation'
import { formatCourseSection, singleStudentSection, type CourseSection } from './studentSection'
import { SIDEBAR_CLOSE_ANIMATION_MS, useSidebarTransition } from './useSidebarTransition'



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
  const { isRendered: sidebarRendered, isVisible: sidebarVisible } = useSidebarTransition(sidebarOpen)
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
          const row = (data?.[0] ?? null) as { course_sections: CourseSection | CourseSection[] | null } | null
          setStudentSection(singleStudentSection(row))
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
  const currentTab = currentNavigationTab(location.pathname, location.search)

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
          <NavigationSection title="Main" links={mainLinks} search={search} currentPathname={location.pathname} onClick={onLinkClick} />
          <NavigationSection title="Academic" links={ACADEMIC_LINKS} search={search} currentPathname={location.pathname} onClick={onLinkClick} />
        </>
      )}
      {role === 'instructor' && (
        <NavigationSection title="Instructor" links={INSTRUCTOR_LINKS} search={search} currentPathname={location.pathname} currentTab={currentTab} onClick={onLinkClick} />
      )}
      {role === 'admin' && (
        <NavigationSection title="Admin" links={ADMIN_LINKS} search={search} currentPathname={location.pathname} currentTab={currentTab} onClick={onLinkClick} />
      )}
      <NavigationSection title="Information" links={INFORMATION_LINKS} search={search} currentPathname={location.pathname} onClick={onLinkClick} />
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
                        <span className="d-block text-white-50" style={{ fontSize: '0.65rem' }}>Course: {formatCourseSection(studentSection)}</span>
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
            {location.pathname === '/about' && (
              <footer className="mt-5 pt-3" style={{ borderTop: '1px solid var(--color-border-cream)' }}>
                <NavLink to="/about" className="label-eyebrow d-block text-center text-decoration-none">
                  BISU Calape Campus · BSCS Thesis 2025–2026 · Laniba &amp; Magallen
                </NavLink>
              </footer>
            )}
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
