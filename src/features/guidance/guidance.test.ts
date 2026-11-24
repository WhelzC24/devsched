import { describe, expect, it } from 'vitest'
import {
  markWelcomeSeen,
  readWelcomeState,
  safeGuidanceReturnTo,
  tourStepsForRole,
  welcomeStorageKey,
} from './guidance'

function createStorage(initial: Record<string, string> = {}): Storage {
  const values = new Map(Object.entries(initial))
  return {
    get length() { return values.size },
    clear: () => values.clear(),
    getItem: key => values.get(key) ?? null,
    key: index => Array.from(values.keys())[index] ?? null,
    removeItem: key => { values.delete(key) },
    setItem: (key, value) => { values.set(key, value) },
  }
}

const throwingStorage: Storage = {
  get length(): number { throw new Error('Storage blocked') },
  clear: (): void => { throw new Error('Storage blocked') },
  getItem: (): string | null => { throw new Error('Storage blocked') },
  key: (): string | null => { throw new Error('Storage blocked') },
  removeItem: (): void => { throw new Error('Storage blocked') },
  setItem: (): void => { throw new Error('Storage blocked') },
}

describe('welcome storage', () => {
  it('persists the welcome independently for each account', () => {
    const storage = createStorage()

    expect(welcomeStorageKey('student-1')).toBe('devsched.welcome.v1.student-1')
    expect(readWelcomeState('student-1', storage)).toEqual({ seen: false, persistent: true })

    expect(markWelcomeSeen('student-1', storage)).toEqual({ seen: true, persistent: true })
    expect(readWelcomeState('student-1', storage)).toEqual({ seen: true, persistent: true })
    expect(readWelcomeState('student-2', storage)).toEqual({ seen: false, persistent: true })
  })

  it('reports unavailable storage without throwing', () => {
    expect(readWelcomeState('student-1', throwingStorage)).toEqual({ seen: false, persistent: false })
    expect(markWelcomeSeen('student-1', throwingStorage)).toEqual({ seen: true, persistent: false })
  })
})

describe('safeGuidanceReturnTo', () => {
  it('keeps a role-allowed internal route and drops unsafe task creation query state', () => {
    expect(safeGuidanceReturnTo('/tasks?new=1', 'student')).toBe('/tasks')
    expect(safeGuidanceReturnTo('/tasks?view=personal&mode=priority&new=1', 'instructor')).toBe('/tasks?view=personal&mode=priority')
    expect(safeGuidanceReturnTo('/tasks?view=unknown&mode=priority', 'student')).toBe('/tasks?mode=priority')
    expect(safeGuidanceReturnTo('/admin-dashboard?tab=users', 'admin')).toBe('/admin-dashboard?tab=users')
  })

  it('keeps direct project and course destinations while dropping their mutation query state', () => {
    expect(safeGuidanceReturnTo('/projects/project-1?new=1', 'student')).toBe('/projects/project-1')
    expect(safeGuidanceReturnTo('/courses/course-1', 'instructor')).toBe('/courses/course-1')
    expect(safeGuidanceReturnTo('/projects/project-1/unsafe', 'student')).toBe('/dashboard')
  })

  it('retains task deep links through welcome while dropping unrelated query state', () => {
    expect(safeGuidanceReturnTo('/tasks?task=task-1&new=1', 'student')).toBe('/tasks?task=task-1')
    expect(safeGuidanceReturnTo('/projects/project-1?task=task-2&new=1', 'instructor')).toBe('/projects/project-1?task=task-2')
    expect(safeGuidanceReturnTo('/courses/course-1?task=task-3', 'student')).toBe('/courses/course-1')
  })

  it('falls back to the role dashboard for external, recursive, and unauthorized destinations', () => {
    expect(safeGuidanceReturnTo('https://outside.example', 'student')).toBe('/dashboard')
    expect(safeGuidanceReturnTo('//outside.example', 'student')).toBe('/dashboard')
    expect(safeGuidanceReturnTo('/welcome', 'student')).toBe('/dashboard')
    expect(safeGuidanceReturnTo('/admin-dashboard?tab=users', 'student')).toBe('/dashboard')
    expect(safeGuidanceReturnTo('/dashboard', 'instructor')).toBe('/instructor-dashboard')
  })
})

describe('tourStepsForRole', () => {
  it('provides five read-only, role-specific instructor steps', () => {
    expect(tourStepsForRole('instructor').map(step => step.id)).toEqual([
      'navigation', 'dashboard', 'courses', 'projects-and-announcements', 'notifications',
    ])
    expect(tourStepsForRole('instructor').every(step => !step.route.search.includes('new=') && !step.route.search.includes('delete='))).toBe(true)
  })

  it('provides the approved student and administrator step sets', () => {
    expect(tourStepsForRole('student').map(step => step.id)).toEqual([
      'navigation', 'tasks', 'courses', 'projects', 'notifications',
    ])
    expect(tourStepsForRole('admin').map(step => step.id)).toEqual([
      'navigation', 'overview', 'courses-and-users', 'projects', 'announcements',
    ])
  })
})
