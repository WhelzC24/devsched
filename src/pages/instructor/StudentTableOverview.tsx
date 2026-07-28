import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { toast } from 'sonner'
import { getProfiles } from '../../lib/profilePii'

type StudentRow = {
  id: string
  full_name: string | null
}

type EnrollmentRow = {
  student_id: string
  course_sections: { name: string | null } | { name: string | null }[] | null
}

type TaskRow = {
  due_date: string | null
  status: string | null
  assigned_to: string | null
}

type OverviewRow = {
  id: string
  name: string
  section: string
  tasksDue7: string
  workload: number
  workloadColor: string
  completion: number
  lastActive: string
  status: string
  statusColor: string
}

function singleSection(section: EnrollmentRow['course_sections']) {
  return Array.isArray(section) ? section[0] ?? null : section
}

function StudentTableOverview() {
  const [rows, setRows] = useState<OverviewRow[]>([])
  const [loading, setLoading] = useState(true)

  function handleExportCSV() {
    if (rows.length === 0) {
      toast.info('No data to export')
      return
    }
    const headers = ['Student', 'Section', 'Tasks Due (7D)', 'Workload %', 'Completion %', 'Last Active', 'Status']
    const csvRows = rows.map(r =>
      [r.name, r.section, r.tasksDue7, r.workload, r.completion, r.lastActive, r.status].join(',')
    )
    const csv = [headers.join(','), ...csvRows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'student_workload.csv'
    a.click()
    URL.revokeObjectURL(url)
    toast.success('CSV exported', { description: 'student_workload.csv' })
  }

  useEffect(() => {
    async function loadData() {
      try {
        // Get all students
        const { data: students } = await supabase
          .from('profiles')
          .select('id')
          .eq('role', 'student')

        if (!students) { setLoading(false); return }

        // Get enrollments with section names
        const { data: enrollments } = await supabase
          .from('enrollments')
          .select('student_id, section_id, course_sections(name)')

        // Get all tasks for workload computation
        const { data: tasks } = await supabase
          .from('tasks')
          .select('due_date, status, assigned_to')
          .not('assigned_to', 'is', null)

        // Build section lookup
        const sectionByStudent: Record<string, string> = {}
        if (enrollments) {
          for (const e of enrollments as unknown as EnrollmentRow[]) {
            sectionByStudent[e.student_id] = singleSection(e.course_sections)?.name || '—'
          }
        }

        // Compute task stats per student
        const now = new Date()
        const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
        const tasksByStudent: Record<string, { due7: number; total: number; completed: number }> = {}
        if (tasks) {
          for (const t of tasks as TaskRow[]) {
            if (!t.assigned_to) continue
            if (!tasksByStudent[t.assigned_to]) {
              tasksByStudent[t.assigned_to] = { due7: 0, total: 0, completed: 0 }
            }
            tasksByStudent[t.assigned_to].total++
            if (t.status === 'completed') tasksByStudent[t.assigned_to].completed++
            if (t.due_date) {
              const dueDate = new Date(t.due_date)
              if (dueDate >= now && dueDate <= sevenDaysLater) {
                tasksByStudent[t.assigned_to].due7++
              }
            }
          }
        }

        const profilesById = await getProfiles((students as StudentRow[]).map(student => student.id))
        const computed = (students as StudentRow[]).map((s) => {
          const profile = profilesById.get(s.id)
          const taskStats = tasksByStudent[s.id] || { due7: 0, total: 0, completed: 0 }
          const workload = taskStats.total > 0 ? Math.round((taskStats.due7 / Math.max(taskStats.total, 1)) * 100) : 0
          const completion = taskStats.total > 0 ? Math.round((taskStats.completed / taskStats.total) * 100) : 0

          let status = 'On Track'
          let statusColor = 'text-emerald'
          let workloadColor = 'bg-accent'
          if (workload > 80) {
            status = 'Overdue'
            statusColor = 'text-rose'
            workloadColor = 'bg-rose'
          } else if (workload > 60) {
            status = 'At Risk'
            statusColor = 'text-amber'
            workloadColor = 'bg-amber'
          } else if (workload < 30) {
            workloadColor = 'bg-emerald'
          }

          return {
            id: s.id,
            name: profile?.full_name || profile?.email || '—',
            section: sectionByStudent[s.id] || '—',
            tasksDue7: String(taskStats.due7),
            workload,
            workloadColor,
            completion,
            lastActive: '—',
            status,
            statusColor,
          }
        })

        setRows(computed)
      } catch (err) {
        console.error('Failed to load student overview:', err)
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  return (
    <div className="glass-card p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-deep-50">Student Workload Overview</h3>
        <button onClick={handleExportCSV} className="text-xs text-accent-light hover:text-accent font-medium">Export CSV</button>
      </div>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Section</th>
              <th>Tasks Due (7D)</th>
              <th>Workload</th>
              <th>Completion</th>
              <th>Last Active</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="text-center py-8 text-deep-400 text-sm">Loading...</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-8 text-deep-400 text-sm">No students found.</td></tr>
            ) : rows.map((row, i) => (
              <tr key={row.id || i}>
                <td className="font-medium text-deep-100">{row.name}</td>
                <td className="text-deep-300">{row.section}</td>
                <td className="text-center">{row.tasksDue7}</td>
                <td>
                  <div className="flex items-center gap-2">
                    <div className="w-16 progress-bar">
                      <div className={`progress-bar-fill ${row.workloadColor}`} style={{ width: `${row.workload}%` }} />
                    </div>
                    <span className="text-[10px] text-deep-300">{row.workload}%</span>
                  </div>
                </td>
                <td>
                  <div className="flex items-center gap-2">
                    <div className="w-12 progress-bar">
                      <div className="progress-bar-fill bg-emerald" style={{ width: `${row.completion}%` }} />
                    </div>
                    <span className="text-[10px] text-deep-300">{row.completion}%</span>
                  </div>
                </td>
                <td className="text-deep-300">{row.lastActive}</td>
                <td>
                  <span className={`tag-pill text-[9px] ${row.statusColor} ${
                    row.status === 'On Track' ? 'bg-emerald-500/15' :
                    row.status === 'At Risk' ? 'bg-amber-500/15' : 'bg-rose-500/15'
                  }`}>
                    {row.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default StudentTableOverview
