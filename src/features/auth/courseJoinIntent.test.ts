import { beforeEach, expect, it } from 'vitest'
import { clearCourseJoinIntent, readCourseJoinIntent, saveCourseJoinIntent, postAuthDestination } from './courseJoinIntent'
let values: Map<string, string>
const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) }, removeItem: (key: string) => { values.delete(key) } }
const course = { courseId: '10000000-0000-4000-8000-000000000001', name: 'Capstone', instructorName: 'Instructor', code: 'ABC123' }
beforeEach(() => { values = new Map() })
it('remembers only a bounded course intention, never an authorization grant', () => {
  saveCourseJoinIntent(course, storage, 1000)
  expect(readCourseJoinIntent(storage, 2000)).toEqual({ ...course, createdAt: 1000 })
  expect(postAuthDestination(storage, 2000)).toBe('/auth/join-course')
  clearCourseJoinIntent(storage)
  expect(postAuthDestination(storage, 2000)).toBe('/')
})
it('rejects expired, future and malformed values including external redirect targets', () => {
  saveCourseJoinIntent(course, storage, 1000)
  expect(readCourseJoinIntent(storage, 3601001)).toBeNull()
  saveCourseJoinIntent(course, storage, 1000)
  expect(readCourseJoinIntent(storage, 999)).toBeNull()
  storage.setItem('devsched.course-join.v1', JSON.stringify({ ...course, courseId: 'https://attacker.test', createdAt: 1000 }))
  expect(readCourseJoinIntent(storage, 2000)).toBeNull()
})
it('reports unavailable browser storage before promising callback continuation', () => {
  const broken = { ...storage, setItem: () => { throw new Error('Blocked') } }
  expect(() => saveCourseJoinIntent(course, broken, 1000)).toThrow(/remember/i)
})
