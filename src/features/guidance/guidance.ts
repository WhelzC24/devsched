import type { Role } from '../../components/navConfig'

export type GuidanceLocation = {
  pathname: string
  search: string
}

export type TourStep = {
  id: string
  title: string
  description: string
  route: GuidanceLocation
  targetId?: string
}

export type WelcomeStorageResult = {
  seen: boolean
  persistent: boolean
}

const WELCOME_KEY_PREFIX = 'devsched.welcome.v1.'
const WELCOME_COMPLETE_VALUE = 'seen'

const fallbackRoutes: Record<Role, string> = {
  student: '/dashboard',
  instructor: '/instructor-dashboard',
  admin: '/admin-dashboard?tab=overview',
}

const allowedPaths: Record<Role, ReadonlySet<string>> = {
  student: new Set([
    '/', '/dashboard', '/tasks', '/projects', '/calendar', '/notifications',
    '/courses', '/priority-matrix', '/resources', '/preferences', '/help',
    '/about', '/profile', '/progress',
  ]),
  instructor: new Set([
    '/', '/instructor-dashboard', '/tasks', '/projects', '/calendar',
    '/notifications', '/courses', '/resources', '/preferences', '/help',
    '/about', '/profile', '/progress',
  ]),
  admin: new Set([
    '/', '/admin-dashboard', '/instructor-dashboard', '/tasks', '/projects',
    '/calendar', '/notifications', '/courses', '/resources', '/preferences',
    '/help', '/about', '/profile', '/progress',
  ]),
}

const allowedTabs: Partial<Record<Role, ReadonlySet<string>>> = {
  instructor: new Set(['dashboard', 'students', 'assignments', 'projects', 'calendar', 'schedule']),
  admin: new Set(['calendar', 'schedule', 'announcements', 'courses', 'projects', 'overview', 'users', 'audit']),
}

const detailGuidancePath = /^\/(?:projects|courses)\/[^/]+$/

const localOrigin = 'https://devsched.local'

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

function resolveStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

function step(id: string, title: string, description: string, pathname: string, targetId: string, search = ''): TourStep {
  return { id, title, description, route: { pathname, search }, targetId }
}

const tourSteps: Record<Role, readonly TourStep[]> = {
  student: [
    step('navigation', 'Move between your workspaces', 'Use the navigation drawer to reach the parts of DevSched you use most.', '/dashboard', 'global-navigation'),
    step('tasks', 'Track your coursework', 'Coursework updates automatically after submissions and reviews. Switch to Personal to manage your private tasks.', '/tasks', 'task-board'),
    step('courses', 'Stay connected to your courses', 'Course workspaces keep class posts, materials, and assignments together.', '/courses', 'course-list'),
    step('projects', 'Work with your group', 'Project workspaces show shared tasks, progress, and discussion.', '/projects', 'project-list'),
    step('notifications', 'Keep up with updates', 'Notifications collect assignment, project, and course updates.', '/notifications', 'notification-center'),
  ],
  instructor: [
    step('navigation', 'Move between teaching workspaces', 'Use the navigation drawer to reach course, project, and oversight views.', '/instructor-dashboard', 'global-navigation'),
    step('dashboard', 'Review your teaching overview', 'The dashboard summarizes your current course workload.', '/instructor-dashboard', 'instructor-dashboard'),
    step('courses', 'Manage course workspaces', 'Course workspaces are where you publish course material and announcements.', '/courses', 'course-list'),
    step('projects-and-announcements', 'Monitor project work', 'Project workspaces let you review progress and continue project discussion.', '/projects', 'project-list'),
    step('notifications', 'Keep up with updates', 'Notifications collect activity that needs your attention.', '/notifications', 'notification-center'),
  ],
  admin: [
    step('navigation', 'Move between administrative workspaces', 'Use the navigation drawer to reach institutional oversight tools.', '/admin-dashboard', 'global-navigation', '?tab=overview'),
    step('overview', 'Review institutional oversight', 'The administrative overview gathers high-level information in one place.', '/admin-dashboard', 'admin-workspace', '?tab=overview'),
    step('courses-and-users', 'Manage courses and users', 'Course oversight and user records stay in the administrative workspace.', '/admin-dashboard', 'admin-workspace', '?tab=courses'),
    step('projects', 'Review project oversight', 'Use project oversight to understand active course project work.', '/admin-dashboard', 'admin-workspace', '?tab=projects'),
    step('announcements', 'Publish institutional announcements', 'Announcements reach the selected audience when you publish them online.', '/admin-dashboard', 'admin-workspace', '?tab=announcements'),
  ],
}

export function welcomeStorageKey(accountId: string) {
  return `${WELCOME_KEY_PREFIX}${accountId}`
}

export function readWelcomeState(accountId: string, storage?: StorageLike): WelcomeStorageResult {
  const target = resolveStorage(storage)
  if (!target) return { seen: false, persistent: false }

  try {
    return {
      seen: target.getItem(welcomeStorageKey(accountId)) === WELCOME_COMPLETE_VALUE,
      persistent: true,
    }
  } catch {
    return { seen: false, persistent: false }
  }
}

export function markWelcomeSeen(accountId: string, storage?: StorageLike): WelcomeStorageResult {
  const target = resolveStorage(storage)
  if (!target) return { seen: true, persistent: false }

  try {
    target.setItem(welcomeStorageKey(accountId), WELCOME_COMPLETE_VALUE)
    return { seen: true, persistent: true }
  } catch {
    return { seen: true, persistent: false }
  }
}

export function safeGuidanceReturnTo(candidate: string | null | undefined, role: Role) {
  if (!candidate || !candidate.startsWith('/') || candidate.startsWith('//')) return fallbackRoutes[role]

  let url: URL
  try {
    url = new URL(candidate, localOrigin)
  } catch {
    return fallbackRoutes[role]
  }

  const isAllowedPath = allowedPaths[role].has(url.pathname) || detailGuidancePath.test(url.pathname)
  if (url.origin !== localOrigin || url.pathname === '/welcome' || !isAllowedPath) {
    return fallbackRoutes[role]
  }

  const safeSearch = new URLSearchParams()
  const permittedTabs = allowedTabs[role]
  const tab = url.searchParams.get('tab')
  if (permittedTabs && tab && permittedTabs.has(tab)) safeSearch.set('tab', tab)

  if (url.pathname === '/tasks' && (role === 'student' || role === 'instructor')) {
    if (url.searchParams.get('view') === 'personal') safeSearch.set('view', 'personal')
    if (url.searchParams.get('mode') === 'priority') safeSearch.set('mode', 'priority')
  }

  const taskId = url.searchParams.get('task')
  const isTaskRoute = url.pathname === '/tasks'
    || (url.pathname.startsWith('/projects/') && detailGuidancePath.test(url.pathname))
  if (isTaskRoute && taskId) safeSearch.set('task', taskId)

  return safeSearch.size ? `${url.pathname}?${safeSearch}` : url.pathname
}

export function tourStepsForRole(role: Role) {
  return tourSteps[role]
}
