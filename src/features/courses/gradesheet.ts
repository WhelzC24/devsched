import type { AssignmentSubmission } from './courseWorkspaceTypes'
export type GradeAssignment = { id: string; title: string; max_points: number | null }
export type GradeStudent = { id: string; name: string; email: string }
export type GradeCell = { assignmentId: string; submissionId: string | null; status: 'not_submitted' | AssignmentSubmission['status']; score: number | null; maxPoints: number | null }
export type GradeRow = { student: GradeStudent; cells: GradeCell[]; earned: number | null; possible: number | null; excludedLegacy: number }
export function buildGradesheet(assignments: GradeAssignment[], students: GradeStudent[], work: AssignmentSubmission[]): GradeRow[] {
  const index = new Map(work.map(submission => [`${submission.student_id}:${submission.task_id}`, submission]))
  return students.map(student => {
    const cells = assignments.map(assignment => {
      const submission = index.get(`${student.id}:${assignment.id}`)
      return { assignmentId: assignment.id, submissionId: submission?.id ?? null, status: submission?.status ?? 'not_submitted', score: submission?.status === 'graded' ? submission.grade : null, maxPoints: assignment.max_points } satisfies GradeCell
    })
    const comparable = cells.filter(cell => cell.status === 'graded' && cell.score !== null && cell.maxPoints !== null && cell.maxPoints > 0)
    return { student, cells, earned: comparable.length ? comparable.reduce((sum, cell) => sum + Math.round(cell.score! * 100), 0) / 100 : null, possible: comparable.length ? comparable.reduce((sum, cell) => sum + Math.round(cell.maxPoints! * 100), 0) / 100 : null, excludedLegacy: cells.filter(cell => cell.status === 'graded' && cell.maxPoints === null).length }
  })
}
export function gradeCellLabel(cell: GradeCell): string {
  if (cell.status === 'graded' && cell.score !== null) return `${cell.score} / ${cell.maxPoints ?? 'maximum not set'}`
  return { not_submitted: 'Not submitted', submitted: 'Submitted', returned: 'Returned', graded: 'Graded' }[cell.status]
}
export function exportGradesheetCsv(rows: GradeRow[], assignments: GradeAssignment[]): string {
  const quote = (input: string) => `"${(/^[\s]*[=+@-]|^[\t\r\n]/.test(input) ? `'${input}` : input).replaceAll('"', '""')}"`
  const lines = [['Student', 'Email', ...assignments.map(a => a.title), 'Graded earned', 'Graded possible', 'Legacy scores excluded'], ...rows.map(row => [row.student.name, row.student.email, ...row.cells.map(gradeCellLabel), row.earned?.toString() ?? '', row.possible?.toString() ?? '', String(row.excludedLegacy)])]
  return '\uFEFF' + lines.map(line => line.map(quote).join(',')).join('\r\n')
}
