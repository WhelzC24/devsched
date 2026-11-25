import { LoaderCircle } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { Toaster } from 'sonner'
import ProtectedRoute from './components/ProtectedRoute'
import PageTransition from './components/PageTransition'
import UpdateToast from './components/UpdateToast'
import useAuth, { AuthProvider } from './hooks/useAuth'
import { useCreatedItemFocus } from './hooks/useCreationNavigation'
import { DashboardSkeleton, KanbanSkeleton, CalendarSkeleton } from './components/Skeleton'
import RouteErrorBoundary from './components/RouteErrorBoundary'
import { GuidanceProvider } from './features/guidance/GuidanceProvider'
import { useGuidance } from './features/guidance/useGuidance'
import WelcomeGate from './features/guidance/WelcomeGate'
import { readWelcomeState } from './features/guidance/guidance'
import { hasWelcomeCompletionInSession } from './features/guidance/welcomeSession'
import { toastOffset } from './components/toastOffset'
import { readCourseJoinIntent } from './features/auth/courseJoinIntent'

// Lazy loaded pages — each becomes its own chunk
const Layout = lazy(() => import('./features/app-shell/AppShell'))
const StatusSurfaceStack = lazy(() => import('./components/StatusSurfaceStack'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Tasks = lazy(() => import('./pages/Tasks'))
const Projects = lazy(() => import('./pages/Projects'))
const ProjectWorkspace = lazy(() => import('./features/projects/ProjectWorkspaceScreen'))
const Auth = lazy(() => import('./features/auth/AuthScreen'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const ResetPasswordScreen = lazy(() => import('./features/auth/ResetPasswordScreen'))
const ConfirmRecoveryScreen = lazy(() => import('./features/auth/ConfirmRecoveryScreen'))
const ActivateAccountScreen = lazy(() => import('./features/auth/ActivateAccountScreen'))
const JoinCourseScreen = lazy(() => import('./features/auth/JoinCourseScreen'))
const Calendar = lazy(() => import('./features/academic-calendar/AcademicCalendar'))
const Notifications = lazy(() => import('./pages/Notifications'))
const Courses = lazy(() => import('./pages/Courses'))
const CourseWorkspace = lazy(() => import('./features/courses/CourseWorkspaceScreen'))
const PriorityMatrix = lazy(() => import('./pages/PriorityMatrix'))
const Resources = lazy(() => import('./pages/Resources'))
const Preferences = lazy(() => import('./pages/Preferences'))
const Help = lazy(() => import('./pages/Help'))
const About = lazy(() => import('./pages/About'))
const InstructorDashboard = lazy(() => import('./pages/InstructorDashboard'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const Progress = lazy(() => import('./pages/Progress'))
const Profile = lazy(() => import('./pages/Profile'))
const Offline = lazy(() => import('./pages/Offline'))
const WelcomeScreen = lazy(() => import('./features/guidance/WelcomeScreen'))
const EmailUnsubscribeScreen = lazy(() => import('./features/notifications/EmailUnsubscribeScreen'))
const AccountSetupScreen = lazy(() => import('./features/auth/AccountSetupScreen'))

function CatchAllRedirect() {
  const location = useLocation()
  if (typeof navigator !== 'undefined' && !navigator.onLine) return <Navigate to="/offline" replace />
  return <Navigate to={`/auth${location.search}`} replace />
}

/** Redirect index route based on user role */
function IndexRedirect() {
  const { user, loading } = useAuth()
  if (loading) return null
  const role = user?.role || 'student'

  if (readCourseJoinIntent()) return <Navigate to="/auth/join-course" replace />

  if (role === 'admin') return <Navigate to="/admin-dashboard?tab=overview" replace />
  if (role === 'instructor') return <Navigate to="/instructor-dashboard" replace />
  return <Navigate to="/dashboard" replace />
}

/** Wraps the PWA install/notification-permission banners in a shared bottom-right stack, hidden on routes where they'd collide with in-flight page chrome (the unguarded /auth flow, the /offline fallback). */
export function ChromeOverlays() {
  const { pathname } = useLocation()
  const { user, loading, admission } = useAuth()
  const { isGuidanceVisible } = useGuidance()
  const isPublicRoute = pathname.startsWith('/auth') || pathname === '/offline' || pathname === '/email-unsubscribe' || pathname === '/account-status'
  const welcomePending = Boolean(
    user
    && !isPublicRoute
    && pathname !== '/welcome'
    && !readWelcomeState(user.id).seen
    && !hasWelcomeCompletionInSession(user.id),
  )
  const suppressed = loading || !user || admission?.state !== 'active' || isPublicRoute || pathname === '/welcome' || welcomePending || isGuidanceVisible
  useCreatedItemFocus(!loading && admission?.state === 'active' ? user?.id : null)

  return (
    <>
      <UpdateToast suppressed={suppressed} />
      {!isPublicRoute && <RouteErrorBoundary surface="app status"><Suspense fallback={null}><StatusSurfaceStack suppressed={suppressed} /></Suspense></RouteErrorBoundary>}
    </>
  )
}

/**
 * Page-level wrapper: `Suspense` covers the lazy chunk loading, `RouteErrorBoundary`
 * covers it throwing once loaded. Keying the boundary on the current pathname is what
 * clears a stuck error when the user navigates away and back — without it React would
 * reuse this same `LazyPage`/boundary instance across sibling routes and keep the
 * recovery panel on screen.
 */
function LazyPage({
  component: Component,
  skeleton,
  surface,
}: {
  component: React.LazyExoticComponent<React.ComponentType>
  skeleton: React.ReactNode
  surface: string
}) {
  const { pathname } = useLocation()
  return (
    <RouteErrorBoundary key={pathname} surface={surface}>
      <Suspense fallback={skeleton}>
        <PageTransition><Component /></PageTransition>
      </Suspense>
    </RouteErrorBoundary>
  )
}

/** Shared Suspense fallback for the two unauthenticated (`/auth*`) routes. */
const AuthRouteFallback = (
  <div className="tw:flex tw:min-h-dvh tw:items-center tw:justify-center" style={{ backgroundColor: 'var(--background)' }}>
    <div className="tw:flex tw:items-center tw:gap-4">
      <LoaderCircle className="tw:size-5 tw:animate-spin tw:text-primary" aria-hidden="true" />
      <span className="tw:text-sm" style={{ color: 'var(--muted-foreground)' }}>Loading…</span>
    </div>
  </div>
)


export function AppContent() {
  const { user, recoveryAccountId, admission } = useAuth()
  const location = useLocation()
  const role = user?.role ?? 'student'

  if (recoveryAccountId && !['/auth/reset-password', '/auth/forgot-password', '/auth/confirm-recovery'].includes(location.pathname)) return <Navigate to="/auth/reset-password" replace />
  if (user && admission?.requiresPassword && location.pathname !== '/auth/activate') return <Navigate to="/auth/activate" replace />

  return (
    <GuidanceProvider role={role} accountId={user?.id ?? null}>
      <ChromeOverlays />
      <Routes>
        <Route path="/account-status" element={<RouteErrorBoundary surface="account status"><Suspense fallback={AuthRouteFallback}><AccountSetupScreen /></Suspense></RouteErrorBoundary>} />
        <Route path="/email-unsubscribe" element={<RouteErrorBoundary surface="email preferences"><Suspense fallback={AuthRouteFallback}><EmailUnsubscribeScreen /></Suspense></RouteErrorBoundary>} />
        <Route path="/auth/reset-password" element={<RouteErrorBoundary key="/auth/reset-password" surface="password recovery"><Suspense fallback={AuthRouteFallback}><ResetPasswordScreen /></Suspense></RouteErrorBoundary>} />
        <Route path="/auth/confirm-recovery" element={<RouteErrorBoundary key="/auth/confirm-recovery" surface="email recovery"><Suspense fallback={AuthRouteFallback}><ConfirmRecoveryScreen /></Suspense></RouteErrorBoundary>} />
        <Route path="/auth/activate" element={<RouteErrorBoundary surface="account activation"><Suspense fallback={AuthRouteFallback}><ActivateAccountScreen /></Suspense></RouteErrorBoundary>} />
        <Route path="/auth/join-course" element={<RouteErrorBoundary surface="course entry"><Suspense fallback={AuthRouteFallback}><JoinCourseScreen /></Suspense></RouteErrorBoundary>} />
        <Route path="/offline" element={
          <Suspense fallback={null}>
            <Offline />
          </Suspense>
        } />
        <Route path="/auth" element={
          <RouteErrorBoundary key="/auth" surface="the sign-in page">
            <Suspense fallback={AuthRouteFallback}>
              <PageTransition><Auth /></PageTransition>
            </Suspense>
          </RouteErrorBoundary>
        } />
        <Route path="/auth/forgot-password" element={
          <RouteErrorBoundary key="/auth/forgot-password" surface="the password reset page">
            <Suspense fallback={AuthRouteFallback}>
              <PageTransition><ForgotPassword /></PageTransition>
            </Suspense>
          </RouteErrorBoundary>
        } />
        <Route
          path="/welcome"
          element={
            <ProtectedRoute>
              <LazyPage
                component={WelcomeScreen}
                skeleton={<div className="welcome-screen" aria-busy="true" />}
                surface="Welcome"
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <WelcomeGate>
                <RouteErrorBoundary surface="your workspace">
                  <Suspense fallback={<DashboardSkeleton />}><Layout /></Suspense>
                </RouteErrorBoundary>
              </WelcomeGate>
            </ProtectedRoute>
          }
        >
          <Route index element={<IndexRedirect />} />
          <Route path="dashboard" element={<LazyPage component={Dashboard} skeleton={<DashboardSkeleton />} surface="Dashboard" />} />
          <Route path="tasks" element={<LazyPage component={Tasks} skeleton={<KanbanSkeleton />} surface="My Tasks" />} />
          <Route path="projects" element={<LazyPage component={Projects} skeleton={<DashboardSkeleton />} surface="Projects" />} />
          <Route path="projects/:projectId" element={<LazyPage component={ProjectWorkspace} skeleton={<DashboardSkeleton />} surface="this project" />} />
          <Route path="calendar" element={<LazyPage component={Calendar} skeleton={<CalendarSkeleton />} surface="the Academic Calendar" />} />
          <Route path="notifications" element={<LazyPage component={Notifications} skeleton={<KanbanSkeleton />} surface="Notifications" />} />
          <Route path="courses" element={<LazyPage component={Courses} skeleton={<DashboardSkeleton />} surface="My Courses" />} />
          <Route path="courses/:courseId" element={<LazyPage component={CourseWorkspace} skeleton={<DashboardSkeleton />} surface="this course" />} />
          <Route path="priority-matrix" element={<LazyPage component={PriorityMatrix} skeleton={<DashboardSkeleton />} surface="the Priority Matrix" />} />
          <Route path="resources" element={<LazyPage component={Resources} skeleton={<DashboardSkeleton />} surface="Resources" />} />
          <Route path="preferences" element={<LazyPage component={Preferences} skeleton={<DashboardSkeleton />} surface="Preferences" />} />
          <Route path="help" element={<LazyPage component={Help} skeleton={<DashboardSkeleton />} surface="Help" />} />
          <Route path="about" element={<LazyPage component={About} skeleton={<DashboardSkeleton />} surface="About DevSched" />} />
          <Route path="profile" element={<LazyPage component={Profile} skeleton={<DashboardSkeleton />} surface="your Profile" />} />
          <Route path="instructor-dashboard" element={
            <ProtectedRoute roles={['instructor', 'admin']}>
              <LazyPage component={InstructorDashboard} skeleton={<DashboardSkeleton />} surface="the Instructor Dashboard" />
            </ProtectedRoute>
          } />
          <Route path="admin-dashboard" element={
            <ProtectedRoute roles={['admin']}>
              <LazyPage component={AdminDashboard} skeleton={<DashboardSkeleton />} surface="the Admin Panel" />
            </ProtectedRoute>
          } />
          <Route path="progress" element={
            <LazyPage component={Progress} skeleton={<DashboardSkeleton />} surface="Progress" />
          } />
        </Route>
        <Route path="*" element={<CatchAllRedirect />} />
      </Routes>
      <Toaster
        position="top-right"
        offset={toastOffset}
        mobileOffset={{ ...toastOffset, left: '1rem' }}
        toastOptions={{
          style: {
            background: 'var(--card)',
            color: 'var(--foreground)',
            border: '1px solid var(--border)',
            fontSize: '.875rem',
          },
        }}
      />
    </GuidanceProvider>
  )
}

export default function App() {
  return <AuthProvider><AppContent /></AuthProvider>
}
