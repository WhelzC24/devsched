import { useMemo, useState } from 'react'
import { Button } from '@/components/base/buttons/button'
import type { AssignmentSubmission } from './courseWorkspaceTypes'
import { buildGradesheet, exportGradesheetCsv, gradeCellLabel, type GradeAssignment, type GradeStudent } from './gradesheet'

type Props = { assignments: GradeAssignment[]; students: GradeStudent[]; submissions: AssignmentSubmission[]; canExport: boolean; onOpenAssignment?: (assignmentId: string) => void }
export default function CourseGradesheet({ assignments, students, submissions, canExport, onOpenAssignment }: Props) {
  const [search, setSearch] = useState('')
  const rows = useMemo(() => buildGradesheet(assignments, students.filter(student => `${student.name} ${student.email}`.toLowerCase().includes(search.toLowerCase())), submissions), [assignments, students, submissions, search])
  const cellLink = (assignmentId: string, label: string) => <a href={`#assignment-${assignmentId}`} onClick={event => {
    if (!onOpenAssignment || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onOpenAssignment(assignmentId)
  }}>{label}</a>
  return <section aria-label="Assignment gradesheet" className="mt-4 rounded-3 border p-3" style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border-warm)' }}>
    <h3 className="h6">Assignment gradesheet</h3>
    <p className="small">Scores for DevSched assignments. Totals include graded work with known maximum points; this is not a final course grade.</p>
    {canExport && <div className="d-flex flex-wrap align-items-end gap-2 mb-3">
      <div className="flex-grow-1"><label htmlFor="gradesheet-search">Find a student</label><input id="gradesheet-search" type="search" className="form-control" value={search} onChange={event => setSearch(event.target.value)} /></div>
      <Button size="sm" color="secondary" onClick={() => {
        const url = URL.createObjectURL(new Blob([exportGradesheetCsv(rows, assignments)], { type: 'text/csv;charset=utf-8' }))
        const link = document.createElement('a'); link.href = url; link.download = 'assignment-gradesheet.csv'; link.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }}>Export filtered CSV</Button>
    </div>}
    {!assignments.length ? <p>No assignments yet.</p> : !rows.length ? <p>No students match this view.</p> : <>
      <div className="d-none d-md-block table-responsive" role="region" aria-label="Scrollable assignment scores">
        <table className="table table-sm align-middle"><caption>Assignment scores by student</caption><thead><tr><th scope="col">Student</th>{assignments.map(a => <th scope="col" key={a.id} style={{ minWidth: 150 }}>{a.title}<br /><small>Maximum: {a.max_points ?? 'not set'}</small></th>)}<th scope="col">Graded total</th></tr></thead><tbody>{rows.map(row => <tr key={row.student.id}><th scope="row">{row.student.name}</th>{row.cells.map(cell => <td key={cell.assignmentId}>{cellLink(cell.assignmentId, gradeCellLabel(cell))}</td>)}<td>{row.earned === null ? 'No comparable grades' : `${row.earned} / ${row.possible}`}{row.excludedLegacy > 0 && <div>{row.excludedLegacy} legacy score(s) excluded</div>}</td></tr>)}</tbody></table>
      </div>
      <div className="d-md-none d-flex flex-column gap-2">{rows.map(row => <details key={row.student.id} className="border rounded p-2" open={!canExport}>
        <summary className="text-break">{row.student.name} · {row.earned === null ? 'No comparable grades' : `${row.earned} / ${row.possible}`}</summary>
        <dl className="mt-2 mb-0">{row.cells.map((cell, i) => <div key={cell.assignmentId} className="border-top py-2"><dt className="text-break">{assignments[i].title}</dt><dd className="mb-0">{cellLink(cell.assignmentId, gradeCellLabel(cell))}</dd></div>)}</dl>
        {row.excludedLegacy > 0 && <p>{row.excludedLegacy} legacy score(s) excluded from totals.</p>}
      </details>)}</div>
    </>}
  </section>
}
