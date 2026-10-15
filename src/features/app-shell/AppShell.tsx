import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from 'react'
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
import { useSidebarTransition } from './useSidebarTransition'
import useDesktopDrawer from './useDesktopDrawer'
import useCloseMobileDrawerOnDesktop from './useCloseMobileDrawerOnDesktop'
import { desktopNavigationAccessibility, mobileDrawerAccessibility, mobileDrawerReturnFocusTarget, navbarAccessibility } from './navigationAccessibility'
import { isTaskInRoleWorkload } from '../tasks/taskScope'
import { useGuidance } from '../guidance/useGuidance'



/** Notifications bell + unread badge — rendered once in the top navbar. */
function NotificationsButton({ unreadCount, onClick }: { unreadCount: number; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      type="button"
      className="btn btn-link position-relative text-white p-2 d-flex align-items-center justify-content-center"
      style={{ minWidth: 40, minHeight: 40 }}
      aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
      data-tour-target="notification-center"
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
  const closeMobileDrawer = useCallback(() => setSidebarOpen(false), [])
  useCloseMobileDrawerOnDesktop(sidebarOpen, closeMobileDrawer)
  const { isRendered: sidebarRendered, isVisible: sidebarVisible } = useSidebarTransition(sidebarOpen)
  const desktopDrawer = useDesktopDrawer()
  const [desktopDrawerReady, setDesktopDrawerReady] = useState(false)
  const { isGuidanceVisible } = useGuidance()
  const desktopNavigation = desktopNavigationAccessibility(desktopDrawer.isOpen, desktopDrawerReady)
  const mobileNavigation = mobileDrawerAccessibility(sidebarOpen)
  const navbarNavigation = navbarAccessibility(sidebarOpen, isGuidanceVisible)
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
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const mobileCloseButtonRef = useRef<HTMLButtonElement>(null)
  const appContentRef = useRef<HTMLDivElement>(null)
  const desktopRailRef = useRef<HTMLElement>(null)
  const desktopDrawerRef = useRef<HTMLElement>(null)
  const desktopDrawerReturnHref = useRef<string | null>(null)
  const suppressNextDesktopRailOpen = useRef(false)
  const wasSidebarOpen = useRef(false)

  useEffect(() => {
    let cancelled = false
    if (!user?.id) return
    const query = supabase.from('tasks').select('project_id,section_id,created_by,assigned_to')
    query.then(({ data, error }) => {
      if (cancelled || error) return
      setTaskCount((data ?? []).filter(task => isTaskInRoleWorkload(task, {
        id: user.id,
        role: user.role ?? 'student',
      })).length)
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
      if (isGuidanceVisible) return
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
  }, [isGuidanceVisible, navigate, search])

  // Keep a keyboard user's focus in the expanded desktop drawer before the
  // duplicate compact rail becomes inert. Escape returns focus to its matching rail link.
  useLayoutEffect(() => {
    const rail = desktopRailRef.current
    if (!desktopDrawer.isOpen) {
      const returnHref = desktopDrawerReturnHref.current
      if (!returnHref || !rail) return
      desktopDrawerReturnHref.current = null
      const railLinks = Array.from(rail.querySelectorAll<HTMLAnchorElement>('a[href]'))
      const destination = railLinks.find(link => link.getAttribute('href') === returnHref) ?? railLinks[0]
      suppressNextDesktopRailOpen.current = true
      destination?.focus()
      return
    }

    const focusedRailLink = document.activeElement instanceof HTMLElement
      && rail?.contains(document.activeElement)
      ? document.activeElement.closest<HTMLAnchorElement>('a[href]')
      : null
    if (focusedRailLink) {
      const href = focusedRailLink.getAttribute('href')
      const drawerLinks = Array.from(desktopDrawerRef.current?.querySelectorAll<HTMLAnchorElement>('a[href]') ?? [])
      const destination = drawerLinks.find(link => link.getAttribute('href') === href) ?? drawerLinks[0]
      destination?.focus()
    }
    const completeHandoff = window.requestAnimationFrame(() => setDesktopDrawerReady(true))
    return () => window.cancelAnimationFrame(completeHandoff)
  }, [desktopDrawer.isOpen])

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

  // The mobile navigation is a modal drawer: move focus to its close control,
  // keep Tab in the panel, and return focus to the trigger after closing.
  useEffect(() => {
    if (!sidebarOpen || !sidebarRendered) return
    mobileCloseButtonRef.current?.focus()
  }, [sidebarOpen, sidebarRendered])

  useEffect(() => {
    if (!sidebarOpen || !sidebarRendered) return
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const panel = offcanvasRef.current
      if (!panel) return
      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter(element => !element.hasAttribute('hidden'))
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', trapFocus)
    return () => window.removeEventListener('keydown', trapFocus)
  }, [sidebarOpen, sidebarRendered])

  useEffect(() => {
    const content = appContentRef.current
    if (!content) return
    if (sidebarOpen) content.setAttribute('inert', '')
    else content.removeAttribute('inert')
    return () => content.removeAttribute('inert')
  }, [sidebarOpen])

  useEffect(() => {
    if (wasSidebarOpen.current && !sidebarOpen) {
      const desktopNavigationLink = desktopRailRef.current?.querySelector<HTMLAnchorElement>('a[href]') ?? null
      const returnTarget = mobileDrawerReturnFocusTarget(
        window.matchMedia('(min-width: 768px)').matches,
        menuButtonRef.current,
        desktopNavigationLink,
      )
      returnTarget?.focus()
    }
    wasSidebarOpen.current = sidebarOpen
  }, [sidebarOpen])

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
      <nav className="navbar navbar-dark bg-dark fixed-top px-3" {...navbarNavigation} style={{ height: 56, zIndex: 1040, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        <button
          ref={menuButtonRef}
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

      <div className="d-flex flex-grow-1 overflow-hidden position-relative" style={{ marginTop: 56 }}>
        <aside
          ref={desktopRailRef}
          aria-label="Compact primary navigation"
          {...desktopNavigation.rail}
          data-tour-target="global-navigation"
          className="d-none d-md-flex flex-column bg-dark overflow-x-hidden overflow-y-auto pt-3 pb-2 px-2 sidebar-desktop-rail position-absolute top-0 start-0 h-100"
          onPointerEnter={() => {
            setDesktopDrawerReady(false)
            desktopDrawer.onPointerEnter()
          }}
          onPointerLeave={desktopDrawer.onPointerLeave}
          onFocusCapture={() => {
            if (suppressNextDesktopRailOpen.current) {
              suppressNextDesktopRailOpen.current = false
              return
            }
            setDesktopDrawerReady(false)
            desktopDrawer.onFocusCapture()
          }}
          onBlurCapture={desktopDrawer.onBlurCapture}
          tabIndex={-1}
        >
          {navSections()}
        </aside>
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- this non-modal drawer owns keyboard focus and pointer intent while it is open. */}
        <aside
          ref={desktopDrawerRef}
          aria-label="Primary navigation"
          {...desktopNavigation.drawer}
          className={`d-none d-md-flex flex-column bg-dark overflow-x-hidden overflow-y-auto pt-3 pb-2 px-2 sidebar-desktop-drawer position-absolute top-0 start-0 h-100${desktopDrawer.isOpen ? ' is-open' : ''}`}
          onPointerEnter={desktopDrawer.onPointerEnter}
          onPointerLeave={desktopDrawer.onPointerLeave}
          onFocusCapture={desktopDrawer.onFocusCapture}
          onBlurCapture={desktopDrawer.onBlurCapture}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              const source = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href]')
              desktopDrawerReturnHref.current = source?.getAttribute('href')
                ?? desktopDrawerRef.current?.querySelector<HTMLAnchorElement>('a[href]')?.getAttribute('href')
                ?? null
            }
            desktopDrawer.onKeyDown(event)
          }}
        >
          {navSections()}
        </aside>

        {/* Mobile offcanvas nav */}
        {sidebarRendered && (
          <>
            {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- decorative backdrop; mouse-only convenience close, keyboard/AT users have the equivalent close button in the offcanvas panel */}
            <div
              className={`offcanvas-backdrop d-md-none mobile-nav-backdrop${sidebarVisible ? ' is-visible' : ''}`}
              onClick={() => setSidebarOpen(false)}
            />
            <div
              ref={offcanvasRef}
              className={`offcanvas offcanvas-start d-md-none bg-dark text-white mobile-nav-drawer${sidebarVisible ? ' is-visible' : ''}`}
              role="dialog"
              aria-modal={sidebarOpen || undefined}
              aria-label="Primary navigation"
              {...mobileNavigation}
              tabIndex={-1}
            >
              <div className="offcanvas-header" style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                <div className="d-flex align-items-center gap-2">
                  <DevSchedIcon size={26} variant="white" />
                  <div>
                    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, letterSpacing: '-0.01em' }}>DevSched</div>
                    <span className="label-eyebrow" style={{ color: 'rgba(255,255,255,0.5)' }}>{roleSubtitle}</span>
                  </div>
                </div>
                <button ref={mobileCloseButtonRef} type="button" className="btn-close btn-close-white" aria-label="Close navigation menu" onClick={() => setSidebarOpen(false)} />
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
        <div ref={appContentRef} className="app-content-shell d-flex flex-column flex-grow-1 overflow-auto" aria-hidden={sidebarOpen || undefined}>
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
