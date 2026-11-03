import { expect, it } from 'vitest'
import { previewGroups, validateGroupDrafts } from './automaticGrouping'
const students = Array.from({ length: 11 }, (_, i) => ({ id: `student-${i}`, name: `Student ${i}` }))
it('balances uneven groups deterministically without duplicating students', () => {
  const settings = { mode: 'count' as const, value: 3, seed: 'class' }
  const groups = previewGroups(students, settings)
  expect(groups.map(group => group.studentIds.length)).toEqual([4, 4, 3])
  expect(groups).toEqual(previewGroups([...students].reverse(), settings))
  expect(new Set(groups.flatMap(group => group.studentIds)).size).toBe(11)
  expect(groups.every(group => group.studentIds.includes(group.leaderId))).toBe(true)
})
it('uses target size as an upper bound and balances leftovers', () => {
  expect(previewGroups(students, { mode: 'size', value: 4 }).map(group => group.studentIds.length)).toEqual([4, 4, 3])
})
it('rejects invalid sizes, duplicate identities and impossible counts', () => {
  expect(() => previewGroups(students, { mode: 'count', value: 12 })).toThrow()
  expect(() => previewGroups(students, { mode: 'size', value: 0 })).toThrow()
  expect(() => previewGroups(students, { mode: 'size', value: 1.5 })).toThrow()
  expect(() => previewGroups([...students, students[0]], { mode: 'count', value: 2 })).toThrow()
  expect(previewGroups([], { mode: 'count', value: 1 })).toEqual([])
})
it('validates manually adjusted membership and requires a selected eligible leader', () => {
  const groups = previewGroups(students, { mode: 'count', value: 2 })
  expect(validateGroupDrafts(groups, students)).toBeNull()
  expect(validateGroupDrafts([{ ...groups[0], leaderId: 'teacher' }], students)).toMatch(/leader/i)
  expect(validateGroupDrafts([groups[0], groups[0]], students)).toMatch(/once/i)
  expect(validateGroupDrafts([{ ...groups[0], studentIds: ['outsider'], leaderId: 'outsider' }], students)).toMatch(/eligible/i)
})
