import { Input as UiInput } from '@/components/ui/input'
import './course-presentation.css'
import { useMemo, useState } from 'react'
import { Button } from '@/components/base/buttons/button'
import type { AssignmentSubmission } from './courseWorkspaceTypes'
import { buildGradesheet, exportGradesheetCsv, gradeCellLabel, type GradeAssignment, type GradeStudent } from './gradesheet'

type Props = { assignments: GradeAssignment[]; students: GradeStudent[]; submissions: AssignmentSubmission[]; canExport: boolean; onOpenAssignment?: (assignmentId: string) => void }
export default function CourseGradesheet({ assignments, students, submissions, canExport, onOpenAssignment }: Props) {
  const [search, setSearch] = useState('')
  const rows = useMemo(() => buildGradesheet(assignments, students.filter(student => `${student.name} ${student.email}`.toLowerCase().includes(search.toLowerCase())), submissions), [assignments, students, submissions, search])
  const cellLink = (assignmentId: string, label: string) => <a className="tw:text-link tw:underline tw:underline-offset-4" href={`#assignment-${assignmentId}`} onClick={event => {
    if (!onOpenAssignment || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onOpenAssignment(assignmentId)
  }}>{label}</a>
  return <section data-ds-ui="" aria-label="Assignment gradesheet" className="tw:mt-6 tw:rounded-lg tw:border tw:p-4" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
    <h3 className="h6">Assignment gradesheet</h3>
    <p className="tw:text-sm">Scores for DevSched assignments. Totals include graded work with known maximum points; this is not a final course grade.</p>
    {canExport && <div className="tw:flex tw:flex-wrap tw:items-end tw:gap-2 tw:mb-4">
      <div className="tw:grow"><label htmlFor="gradesheet-search">Find a student</label><UiInput id="gradesheet-search" type="search" className="" value={search} onChange={event => setSearch(event.target.value)} /></div>
      <Button size="sm" color="secondary" onClick={() => {
        const url = URL.createObjectURL(new Blob([exportGradesheetCsv(rows, assignments)], { type: 'text/csv;charset=utf-8' }))
        const link = document.createElement('a'); link.href = url; link.download = 'assignment-gradesheet.csv'; link.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }}>Export filtered CSV</Button>
    </div>}
    {!assignments.length ? <p>No assignments yet.</p> : !rows.length ? <p>No students match this view.</p> : <>
      {/* Keyboard users need a focus target to scroll wide score tables. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className="tw:hidden tw:md:block ds-course-table-scroll" role="region" tabIndex={0} aria-label="Scrollable assignment scores">
        <table className="ds-course-table"><caption>Assignment scores by student</caption><thead><tr><th scope="col">Student</th>{assignments.map(a => <th scope="col" key={a.id} style={{ minWidth: 150 }}>{a.title}<br /><small>Maximum: {a.max_points ?? 'not set'}</small></th>)}<th scope="col">Graded total</th></tr></thead><tbody>{rows.map(row => <tr key={row.student.id}><th scope="row">{row.student.name}</th>{row.cells.map(cell => <td key={cell.assignmentId}>{cellLink(cell.assignmentId, gradeCellLabel(cell))}</td>)}<td>{row.earned === null ? 'No comparable grades' : `${row.earned} / ${row.possible}`}{row.excludedLegacy > 0 && <div>{row.excludedLegacy} legacy score(s) excluded</div>}</td></tr>)}</tbody></table>
      </div>
      <div className="tw:md:hidden tw:flex tw:flex-col tw:gap-2">{rows.map(row => <details key={row.student.id} className="tw:border tw:rounded-md tw:p-2" open={!canExport}>
        <summary className="tw:[overflow-wrap:anywhere]">{row.student.name} · {row.earned === null ? 'No comparable grades' : `${row.earned} / ${row.possible}`}</summary>
        <dl className="tw:mt-2 tw:mb-0">{row.cells.map((cell, i) => <div key={cell.assignmentId} className="tw:border-t tw:py-2"><dt className="tw:[overflow-wrap:anywhere]">{assignments[i].title}</dt><dd className="tw:mb-0">{cellLink(cell.assignmentId, gradeCellLabel(cell))}</dd></div>)}</dl>
        {row.excludedLegacy > 0 && <p>{row.excludedLegacy} legacy score(s) excluded from totals.</p>}
      </details>)}</div>
    </>}
  </section>
}
