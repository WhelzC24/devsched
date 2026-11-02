type IntentStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export type CourseJoinTarget = { courseId: string; name: string; instructorName: string; code: string }
export type CourseJoinIntent = CourseJoinTarget & { createdAt: number }
const key = 'devsched.course-join.v1'
const lifetime = 60 * 60 * 1000
function browserStorage(): IntentStorage | undefined {
  try { return globalThis.localStorage } catch { return undefined }
}
export function clearCourseJoinIntent(storage = browserStorage()) { try { storage?.removeItem(key) } catch { /* It never grants access. */ } }
export function readCourseJoinIntent(storage = browserStorage(), now = Date.now()): CourseJoinIntent | null {
  try {
    const value = JSON.parse(storage?.getItem(key) ?? 'null') as Partial<CourseJoinIntent> | null
    if (value && typeof value.createdAt === 'number' && Number.isFinite(value.createdAt) && now >= value.createdAt && now - value.createdAt <= lifetime
      && typeof value.courseId === 'string' && /^[a-f0-9-]{36}$/i.test(value.courseId)
      && typeof value.code === 'string' && /^[a-z0-9-]{4,32}$/i.test(value.code)
      && typeof value.name === 'string' && value.name.length <= 500
      && typeof value.instructorName === 'string' && value.instructorName.length <= 500) {
      return { courseId: value.courseId, name: value.name, instructorName: value.instructorName, code: value.code, createdAt: value.createdAt }
    }
  } catch { /* Invalid/unavailable context must not become authorization. */ }
  clearCourseJoinIntent(storage)
  return null
}
export function saveCourseJoinIntent(course: CourseJoinTarget, storage = browserStorage(), now = Date.now()) {
  try {
    if (!storage) throw new Error('No storage')
    storage.setItem(key, JSON.stringify({ courseId: course.courseId, name: course.name, instructorName: course.instructorName, code: course.code, createdAt: now }))
  } catch { throw new Error('This browser could not remember the course. Allow site storage, or sign in first and join from Courses.') }
}
export function postAuthDestination(storage = browserStorage(), now = Date.now()) {
  return readCourseJoinIntent(storage, now) ? '/auth/join-course' : '/'
}
