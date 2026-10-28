import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from 'react'
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'
import useNotifications from '../../hooks/useNotifications'
import useTasks from '../../hooks/useTasks'
import { isTaskInRoleWorkload } from '../tasks/taskScope'
import { getCurrentProfile } from '../../lib/profilePii'
import AuthLoading from '../../components/AuthLoading'
import DevSchedIcon from '../../components/DevSchedIcon'
import BottomNav from '../../components/BottomNav'
import { Button } from '../../components/base/buttons/button'
import { AlertTriangle, X } from 'lucide-react'
import { type Role } from '../../components/navConfig'
import { ACADEMIC_LINKS, ADMIN_ACADEMIC_LINKS, ADMIN_MAIN_LINKS, ADMIN_MANAGEMENT_LINKS, currentNavigationTab, INFORMATION_LINKS, INSTRUCTOR_ACADEMIC_LINKS, INSTRUCTOR_MAIN_LINKS, MAIN_LINKS } from './navigationConfig'
import { NavigationSection } from './navigation'
import { AppHeader } from './AppHeader'
import { Sheet, SheetClose, SheetContent, SheetTitle } from '@/components/ui/sheet'
import './app-shell.css'
import useDesktopDrawer from './useDesktopDrawer'
import useCloseMobileDrawerOnDesktop from './useCloseMobileDrawerOnDesktop'
import { desktopNavigationAccessibility, mobileDrawerReturnFocusTarget, navbarAccessibility } from './navigationAccessibility'
import { useGuidance } from '../guidance/useGuidance'



export default function Layout() {
  const { user, logout } = useAuth()
  const { unreadCount } = useNotifications()
  const location = useLocation()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const closeMobileDrawer = useCallback(() => setSidebarOpen(false), [])
  useCloseMobileDrawerOnDesktop(sidebarOpen, closeMobileDrawer)
  const desktopDrawer = useDesktopDrawer()
  const [desktopDrawerReady, setDesktopDrawerReady] = useState(false)
  const { isGuidanceVisible } = useGuidance()
  const desktopNavigation = desktopNavigationAccessibility(desktopDrawer.isOpen, desktopDrawerReady)
  const navbarNavigation = navbarAccessibility(sidebarOpen, isGuidanceVisible)
  const workload = useTasks()
  const taskCount = workload.tasks.filter(task => isTaskInRoleWorkload(task, { id: user?.id ?? '', role: user?.role ?? 'student' })).length
  const taskSubtitle = workload.loading && !taskCount ? 'Loading tasks…' : workload.error && !taskCount ? 'Task count unavailable' : `${taskCount} task${taskCount === 1 ? '' : 's'} in your workload`
  const [signingOut, setSigningOut] = useState(false)
  const [missingStudentId, setMissingStudentId] = useState(false)
  const search = location.search
  const mainLinks = useMemo(
    () => MAIN_LINKS.map(link => (link.to === '/tasks' ? { ...link, badge: taskCount } : link)),
    [taskCount],
  )
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const mobileDrawerTrigger = useRef<HTMLElement | null>(null)
  const openMobileDrawer = useCallback((trigger?: HTMLElement | null) => {
    mobileDrawerTrigger.current = trigger ?? menuButtonRef.current
    setSidebarOpen(true)
  }, [])
  const desktopRailRef = useRef<HTMLElement>(null)
  const desktopDrawerRef = useRef<HTMLElement>(null)
  const desktopDrawerReturnHref = useRef<string | null>(null)
  const suppressNextDesktopRailOpen = useRef(false)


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


  const role: Role = (user?.role as Role) || 'student'
  const currentTab = currentNavigationTab(location.pathname, location.search)

  const displayName = user?.full_name || user?.email?.split('@')[0] || 'User'
  const roleSubtitle = role === 'instructor' ? 'Instructor' : role === 'admin' ? 'Administrator' : 'Student'

  const pageTitles: Record<string, { title: string; subtitle?: string }> = {
    '/': { title: role === 'admin' ? 'Admin Dashboard' : role === 'instructor' ? 'Instructor Dashboard' : 'Overview' },
    '/dashboard': { title: 'Overview' },
    '/tasks': { title: 'Task Board', subtitle: taskSubtitle },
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
        <>
          <NavigationSection title="Main" links={INSTRUCTOR_MAIN_LINKS} search={search} currentPathname={location.pathname} currentTab={currentTab} onClick={onLinkClick} />
          <NavigationSection title="Academic" links={INSTRUCTOR_ACADEMIC_LINKS} search={search} currentPathname={location.pathname} currentTab={currentTab} onClick={onLinkClick} />
        </>
      )}
      {role === 'admin' && (
        <>
          <NavigationSection title="Main" links={ADMIN_MAIN_LINKS} search={search} currentPathname={location.pathname} currentTab={currentTab} onClick={onLinkClick} />
          <NavigationSection title="Academic" links={ADMIN_ACADEMIC_LINKS} search={search} currentPathname={location.pathname} currentTab={currentTab} onClick={onLinkClick} />
          <NavigationSection title="Administration" links={ADMIN_MANAGEMENT_LINKS} search={search} currentPathname={location.pathname} currentTab={currentTab} onClick={onLinkClick} />
        </>
      )}
      <NavigationSection title="Information" links={INFORMATION_LINKS} search={search} currentPathname={location.pathname} onClick={onLinkClick} />
    </>
  )

  return (
    <div className="ds-app">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <AppHeader displayName={displayName} roleSubtitle={roleSubtitle} avatarUrl={user?.avatar_url}
        email={user?.email} unreadCount={unreadCount} menuOpen={sidebarOpen} menuButtonRef={menuButtonRef}
        navigationAccessibility={navbarNavigation} onOpenMenu={() => openMobileDrawer(menuButtonRef.current)}
        onHome={() => navigate('/dashboard' + search)} onNotifications={() => navigate('/notifications' + search)}
        onNavigate={navigate} onSignOut={() => void handleSignOut()} signingOut={signingOut} />
      <div className="ds-app-frame">
        <aside ref={desktopRailRef} data-ds-ui="" aria-label="Compact primary navigation"
          {...desktopNavigation.rail} data-tour-target="global-navigation" className="ds-desktop-rail"
          onPointerEnter={() => { setDesktopDrawerReady(false); desktopDrawer.onPointerEnter() }}
          onPointerLeave={desktopDrawer.onPointerLeave}
          onFocusCapture={() => {
            if (suppressNextDesktopRailOpen.current) { suppressNextDesktopRailOpen.current = false; return }
            setDesktopDrawerReady(false)
            desktopDrawer.onFocusCapture()
          }} onBlurCapture={desktopDrawer.onBlurCapture} tabIndex={-1}>
          {navSections()}
        </aside>
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- this non-modal drawer owns focus and pointer intent. */}
        <aside ref={desktopDrawerRef} data-ds-ui="" aria-label="Primary navigation" {...desktopNavigation.drawer}
          className={`ds-desktop-drawer${desktopDrawer.isOpen ? ' is-open' : ''}`}
          onPointerEnter={desktopDrawer.onPointerEnter} onPointerLeave={desktopDrawer.onPointerLeave}
          onFocusCapture={desktopDrawer.onFocusCapture} onBlurCapture={desktopDrawer.onBlurCapture}
          onKeyDown={event => {
            if (event.key === 'Escape') desktopDrawerReturnHref.current = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href]')?.getAttribute('href')
              ?? desktopDrawerRef.current?.querySelector<HTMLAnchorElement>('a[href]')?.getAttribute('href') ?? null
            desktopDrawer.onKeyDown(event)
          }}>
          {navSections()}
        </aside>
        <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetContent side="left" showCloseButton={false} className="ds-mobile-drawer tw:gap-0" style={{ width: 'min(85vw, 320px)' }} aria-label="Primary navigation"
            aria-labelledby={undefined} aria-describedby={undefined} aria-modal="true"
            onCloseAutoFocus={event => {
              event.preventDefault()
              const railLink = desktopRailRef.current?.querySelector<HTMLAnchorElement>('a[href]') ?? null
              const mobileTarget = mobileDrawerTrigger.current?.isConnected ? mobileDrawerTrigger.current : menuButtonRef.current
              mobileDrawerReturnFocusTarget(window.matchMedia('(min-width: 768px)').matches, mobileTarget, railLink)?.focus()
            }}>
            <div className="ds-mobile-drawer-header">
              <div className="ds-brand"><span className="ds-brand-mark"><DevSchedIcon size={26} variant="white" /></span>
                <div><SheetTitle>DevSched</SheetTitle><span className="ds-drawer-role">{roleSubtitle}</span></div>
              </div>
              <SheetClose asChild><button type="button" className="ds-icon-button" aria-label="Close navigation menu"><X size={20} aria-hidden="true" /></button></SheetClose>
            </div>
            <nav className="ds-mobile-drawer-body">{navSections(() => setSidebarOpen(false))}</nav>
          </SheetContent>
        </Sheet>
        <div className="ds-content-shell" aria-hidden={sidebarOpen || undefined}>
          <header data-ds-ui="" className="ds-page-heading">
            <h1>{currentPage.title}</h1>
            {currentPage.subtitle && <p>{currentPage.subtitle}</p>}
          </header>
          <main id="main-content" tabIndex={-1} className="ds-main-content">
            {role === 'student' && missingStudentId && <div data-ds-ui="" className="ds-student-id-notice">
              <AlertTriangle size={20} aria-hidden="true" />
              <div><p className="tw:font-semibold">Set up your Student ID</p><p className="tw:text-sm">Add your official 6-digit Student ID in Profile so your account is ready for course and data-gathering workflows.</p></div>
              <Button color="secondary" size="sm" onClick={() => navigate('/profile')}>Open Profile</Button>
            </div>}
            <Outlet />
            {location.pathname === '/about' && <footer className="ds-app-footer"><NavLink to="/about">BISU Calape Campus / BSCS Thesis 2025-2026 / Laniba &amp; Magallen</NavLink></footer>}
            <div className="ds-mobile-nav-spacer" aria-hidden="true" />
          </main>
        </div>
      </div>
      <BottomNav role={role} taskCount={taskCount} moreOpen={sidebarOpen} onOpenMore={openMobileDrawer} />
      {signingOut && <AuthLoading messages={['Signing you out...', 'Clearing your session...']} />}
    </div>
  )
}
