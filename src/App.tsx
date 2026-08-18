import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { Toaster } from 'sonner'
import Layout from './components/Layout'
import AmbientBackground from './components/AmbientBackground'
import ProtectedRoute from './components/ProtectedRoute'
import PageTransition from './components/PageTransition'
import InstallPrompt from './components/InstallPrompt'
import UpdateToast from './components/UpdateToast'
import OfflineIndicator from './components/OfflineIndicator'
import NotificationPermissionPrompt from './components/NotificationPermissionPrompt'
import useAuth from './hooks/useAuth'
import { DashboardSkeleton, KanbanSkeleton, CalendarSkeleton } from './components/Skeleton'

// Lazy loaded pages — each becomes its own chunk
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Tasks = lazy(() => import('./pages/Tasks'))
const Projects = lazy(() => import('./pages/Projects'))
const ProjectWorkspace = lazy(() => import('./pages/ProjectWorkspace'))
const Auth = lazy(() => import('./pages/Auth'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const Calendar = lazy(() => import('./pages/Calendar'))
const Notifications = lazy(() => import('./pages/Notifications'))
const Courses = lazy(() => import('./pages/Courses'))
const CourseWorkspace = lazy(() => import('./pages/CourseWorkspace'))
const PriorityMatrix = lazy(() => import('./pages/PriorityMatrix'))
const Resources = lazy(() => import('./pages/Resources'))
const Preferences = lazy(() => import('./pages/Preferences'))
const Help = lazy(() => import('./pages/Help'))
const InstructorDashboard = lazy(() => import('./pages/InstructorDashboard'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const Progress = lazy(() => import('./pages/Progress'))
const Profile = lazy(() => import('./pages/Profile'))
const Offline = lazy(() => import('./pages/Offline'))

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

  if (role === 'admin') return <Navigate to="/admin-dashboard" replace />
  if (role === 'instructor') return <Navigate to="/instructor-dashboard" replace />
  return <Navigate to="/dashboard" replace />
}

/** Wraps the PWA install/notification-permission banners in a shared bottom-right stack, hidden on routes where they'd collide with in-flight page chrome (the unguarded /auth flow, the /offline fallback). */
function ChromeOverlays() {
  const { pathname } = useLocation()
  if (pathname.startsWith('/auth') || pathname === '/offline') return null
  return (
    <div className="pwa-banner-stack">
      <InstallPrompt />
      <NotificationPermissionPrompt />
    </div>
  )
}

/** Page-level Suspense wrapper with per-route fallbacks */
function LazyPage({
  component: Component,
  skeleton,
}: {
  component: React.LazyExoticComponent<React.ComponentType>
  skeleton: React.ReactNode
}) {
  return (
    <Suspense fallback={skeleton}>
      <Component />
    </Suspense>
  )
}

/** Shared Suspense fallback for the two unauthenticated (`/auth*`) routes. */
const AuthRouteFallback = (
  <div className="d-flex vh-100 align-items-center justify-content-center" style={{ backgroundColor: 'var(--color-canvas)' }}>
    <div className="d-flex align-items-center gap-3">
      <div className="spinner-border spinner-border-sm text-primary" role="status" aria-hidden="true" />
      <span className="small" style={{ color: 'var(--color-deep-300)' }}>Loading…</span>
    </div>
  </div>
)


export default function App() {
  return (
    <>
      <AmbientBackground />
      <OfflineIndicator />
      <ChromeOverlays />
      <UpdateToast />
      <Routes>
        <Route path="/offline" element={
          <Suspense fallback={null}>
            <Offline />
          </Suspense>
        } />
        <Route path="/auth" element={
          <Suspense fallback={AuthRouteFallback}>
            <PageTransition><Auth /></PageTransition>
          </Suspense>
        } />
        <Route path="/auth/forgot-password" element={
          <Suspense fallback={AuthRouteFallback}>
            <PageTransition><ForgotPassword /></PageTransition>
          </Suspense>
        } />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<IndexRedirect />} />
          <Route path="dashboard" element={<LazyPage component={Dashboard} skeleton={<DashboardSkeleton />} />} />
          <Route path="tasks" element={<LazyPage component={Tasks} skeleton={<KanbanSkeleton />} />} />
          <Route path="projects" element={<LazyPage component={Projects} skeleton={<DashboardSkeleton />} />} />
          <Route path="projects/:projectId" element={<LazyPage component={ProjectWorkspace} skeleton={<DashboardSkeleton />} />} />
          <Route path="calendar" element={<LazyPage component={Calendar} skeleton={<CalendarSkeleton />} />} />
          <Route path="notifications" element={<LazyPage component={Notifications} skeleton={<KanbanSkeleton />} />} />
          <Route path="courses" element={<LazyPage component={Courses} skeleton={<DashboardSkeleton />} />} />
          <Route path="courses/:courseId" element={<LazyPage component={CourseWorkspace} skeleton={<DashboardSkeleton />} />} />
          <Route path="priority-matrix" element={<LazyPage component={PriorityMatrix} skeleton={<DashboardSkeleton />} />} />
          <Route path="resources" element={<LazyPage component={Resources} skeleton={<DashboardSkeleton />} />} />
          <Route path="preferences" element={<LazyPage component={Preferences} skeleton={<DashboardSkeleton />} />} />
          <Route path="help" element={<LazyPage component={Help} skeleton={<DashboardSkeleton />} />} />
          <Route path="profile" element={<LazyPage component={Profile} skeleton={<DashboardSkeleton />} />} />
          <Route path="instructor-dashboard" element={
            <ProtectedRoute roles={['instructor', 'admin']}>
              <LazyPage component={InstructorDashboard} skeleton={<DashboardSkeleton />} />
            </ProtectedRoute>
          } />
          <Route path="admin-dashboard" element={
            <ProtectedRoute roles={['admin']}>
              <LazyPage component={AdminDashboard} skeleton={<DashboardSkeleton />} />
            </ProtectedRoute>
          } />
          <Route path="progress" element={
            <LazyPage component={Progress} skeleton={<DashboardSkeleton />} />
          } />
        </Route>
        <Route path="*" element={<CatchAllRedirect />} />
      </Routes>
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: 'var(--color-surface)',
            color: 'var(--color-deep-100)',
            border: '1px solid var(--color-border-warm)',
            fontSize: 'var(--text-sm)',
          },
        }}
      />
    </>
  )
}
