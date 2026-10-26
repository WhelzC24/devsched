import { expect, it } from 'vitest'
import { ASSIGNMENT_FILE_TYPES, validateAssignmentFiles } from './assignmentAttachments'

const file = (name: string, size: number, type = 'application/pdf') => ({ name, size, type }) as File
it('accepts supported files at the exact size limit', () => {
  expect(validateAssignmentFiles([file('answer.pdf', 10 * 1024 * 1024)])).toBeNull()
})
it.each(Object.entries(ASSIGNMENT_FILE_TYPES))('accepts the supported %s format', (extension, mime) => {
  expect(validateAssignmentFiles([file(`work.${extension}`, 8, mime)])).toBeNull()
})
it('rejects empty, excessive, oversized and unsupported uploads', () => {
  expect(validateAssignmentFiles([file('empty.pdf', 0)])).toMatch(/empty/i)
  expect(validateAssignmentFiles([file('large.pdf', 10 * 1024 * 1024 + 1)])).toMatch(/10 MB/)
  expect(validateAssignmentFiles(Array.from({ length: 6 }, () => file('a.pdf', 1)))).toMatch(/five/i)
  expect(validateAssignmentFiles([file('bad.html', 1, 'text/html')])).toMatch(/supported/i)
  expect(validateAssignmentFiles([file('bad.pdf', 1, 'text/html')])).toMatch(/supported/i)
})
