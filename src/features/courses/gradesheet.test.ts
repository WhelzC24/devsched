import { expect, it } from 'vitest'
import { buildGradesheet, exportGradesheetCsv } from './gradesheet'
const assignments = [{ id: 'a', title: '=Unsafe, "title"', max_points: 20 }, { id: 'b', title: 'Legacy', max_points: null }, { id: 'c', title: 'Missing', max_points: 100 }]
const students = [{ id: 'student', name: '=HYPERLINK("unsafe")', email: 'student@example.test' }]
const submission = { id: 's', task_id: 'a', student_id: 'student', status: 'graded' as const, grade: 0, content: '', feedback: null, submitted_at: '', attachment_url: null, profiles: null }
it('distinguishes zero, missing and legacy unknown maximum without inventing a final grade', () => {
  const [row] = buildGradesheet(assignments, students, [submission, { ...submission, id: 'legacy', task_id: 'b', grade: 80 }])
  expect(row.cells[0].score).toBe(0)
  expect(row.cells[2].status).toBe('not_submitted')
  expect(row.earned).toBe(0)
  expect(row.possible).toBe(20)
  expect(row.excludedLegacy).toBe(1)
})
it('does not count returned work or ungraded work as zero', () => {
  const [row] = buildGradesheet(assignments, students, [{ ...submission, status: 'returned', grade: null }])
  expect(row.cells[0].status).toBe('returned')
  expect(row.earned).toBeNull()
  expect(row.possible).toBeNull()
})
it('escapes CSV content and prevents spreadsheet formulas in headings and names', () => {
  const rows = buildGradesheet(assignments, students, [submission])
  const csv = exportGradesheetCsv(rows, assignments)
  expect(csv).toContain('"\'=Unsafe, ""title""')
  expect(csv).toContain('"\'=HYPERLINK(')
  expect(csv).toContain('"0 / 20"')
  expect(csv).toContain('Not submitted')
})
it('sums two-decimal scores without floating point display artifacts', () => {
  const row=buildGradesheet([{id:'a',title:'A',max_points:1},{id:'b',title:'B',max_points:1}],students,[{...submission,grade:0.1},{...submission,id:'b',task_id:'b',grade:0.2}])[0]
  expect(row.earned).toBe(0.3)
})
