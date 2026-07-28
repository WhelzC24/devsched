import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { tasksService } from '../../lib/services'
import { toast } from 'sonner'
import { getProfiles } from '../../lib/profilePii'
import { Search, Plus, Clock, FileText, MessageSquare, ArrowUpRight, X } from 'lucide-react'

type StudentOption = { id: string; full_name: string }
type TaskRow = {
  id: string
  title: string
  course: string | null
  due_date: string | null
  description: string | null
  priority: string | null
  created_at: string | null
  assigned_to: string | null
  status: string | null
}
type Assignment = {
  id: string
  title: string
  course: string
  due: string
  due_date_raw: string | null
  submissions: number
  total: number
  status: string
  statusColor: string
  statusBg: string
  description: string | null
  priority: string | null
  created_at: string | null
  assigned_to: string | null
  raw_status: string | null
}

function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : 'An unexpected error occurred.'
}

export default function AssignmentsTab() {
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [students, setStudents] = useState<StudentOption[]>([])
  const [activeStatus, setActiveStatus] = useState('All')

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showViewModal, setShowViewModal] = useState(false)
  const [showFeedbackModal, setShowFeedbackModal] = useState(false)

  // Create assignment form
  const [createForm, setCreateForm] = useState({
    title: '',
    description: '',
    course: '',
    due_date: '',
    priority: 'medium',
    assigned_to: '',
  })
  const [creating, setCreating] = useState(false)

  // Selected assignment for view/feedback
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null)

  // Feedback text
  const [feedbackText, setFeedbackText] = useState('')
  const [submittingFeedback, setSubmittingFeedback] = useState(false)

  // Refresh counter to trigger re-fetch after creation
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    supabase
      .from('tasks')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) {
          const mapped = (data as TaskRow[]).map((t) => {
            let displayStatus = 'Active'
            let statusColor = 'text-emerald'
            let statusBg = 'bg-emerald-500/15'
            if (t.status === 'completed' || t.status === 'cancelled') {
              displayStatus = 'Graded'
              statusColor = 'text-accent-light'
              statusBg = 'bg-accent-light/15'
            } else if (t.status === 'under_review') {
              displayStatus = 'Closed'
              statusColor = 'text-deep-300'
              statusBg = 'bg-deep-600/30'
            }
            const dueDisplay = t.due_date
              ? new Date(t.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
              : '—'
            return {
              id: t.id,
              title: t.title,
              course: t.course || '—',
              due: dueDisplay,
              due_date_raw: t.due_date,
              submissions: 0,
              total: 0,
              status: displayStatus,
              statusColor,
              statusBg,
              description: t.description,
              priority: t.priority,
              created_at: t.created_at,
              assigned_to: t.assigned_to,
              raw_status: t.status,
            }
          })
          setAssignments(mapped)
        }
      })
  }, [refreshKey])

  // Fetch students for the assigned_to dropdown
  useEffect(() => {
    supabase
      .from('profiles')
      .select('id')
      .eq('role', 'student')
      .then(async ({ data }) => {
        if (data) {
          const profilesById = await getProfiles(data.map(student => student.id))
          setStudents(data.map(student => ({ id: student.id, full_name: profilesById.get(student.id)?.full_name || 'Student' })))
        }
      })
  }, [])

  // ── Create Assignment ─────────────────────────────────────
  function handleOpenCreate() {
    setCreateForm({
      title: '',
      description: '',
      course: '',
      due_date: '',
      priority: 'medium',
      assigned_to: '',
    })
    setShowCreateModal(true)
  }

  async function handleCreateAssignment() {
    if (!createForm.title.trim()) {
      toast.error('Please enter a title for the assignment')
      return
    }

    setCreating(true)
    try {
      await tasksService.createTask(createForm.title.trim(), {
        description: createForm.description.trim() || undefined,
        course: createForm.course.trim() || undefined,
        dueDate: createForm.due_date || undefined,
        priority: createForm.priority,
        assignedTo: createForm.assigned_to || undefined,
      })
      toast.success('Assignment created', { description: `"${createForm.title}" has been created.` })
      setShowCreateModal(false)
      setRefreshKey((k) => k + 1)
    } catch (err: unknown) {
      toast.error('Failed to create assignment', { description: errorMessage(err) })
    } finally {
      setCreating(false)
    }
  }

  // ── View Assignment ───────────────────────────────────────
  function handleOpenView(task: Assignment) {
    setSelectedAssignment(task)
    setShowViewModal(true)
  }

  // ── Feedback ──────────────────────────────────────────────
  function handleOpenFeedback(task: Assignment) {
    setSelectedAssignment(task)
    setFeedbackText('')
    setShowFeedbackModal(true)
  }

  async function handleSubmitFeedback() {
    if (!feedbackText.trim()) {
      toast.error('Please enter feedback text')
      return
    }

    if (!selectedAssignment?.assigned_to) {
      toast.error('No student assigned to provide feedback to')
      setShowFeedbackModal(false)
      return
    }

    setSubmittingFeedback(true)
    try {
      const { error } = await supabase.from('notifications').insert([
        {
          user_id: selectedAssignment.assigned_to,
          title: 'Feedback on ' + selectedAssignment.title,
          type: 'feedback',
          message: feedbackText.trim(),
          created_at: new Date().toISOString(),
        },
      ])
      if (error) throw error
      toast.success('Feedback submitted', { description: `Feedback on "${selectedAssignment.title}" has been sent.` })
      setShowFeedbackModal(false)
      setFeedbackText('')
    } catch (err: unknown) {
      toast.error('Failed to submit feedback', { description: errorMessage(err) })
    } finally {
      setSubmittingFeedback(false)
    }
  }

  // ── Derived data ──────────────────────────────────────────
  const filteredAssignments = assignments.filter(a =>
    activeStatus === 'All' || a.status === activeStatus
  )

  // ── Create Modal ──────────────────────────────────────────
  function renderCreateModal() {
    if (!showCreateModal) return null
    return (
      <div
        className="fixed inset-0 z-[60] flex items-center justify-center p-4"
        onClick={() => setShowCreateModal(false)}
      >
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
        <div
          className="relative w-full max-w-lg rounded-2xl border border-border-warm/40 bg-surface shadow-2xl shadow-black/40 max-h-[90vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-border-cream/30 px-5 py-4 sticky top-0 bg-surface z-10">
            <h3 className="text-sm font-bold text-deep-50">Create Assignment</h3>
            <button
              onClick={() => setShowCreateModal(false)}
              className="p-1 rounded-lg text-deep-500 hover:text-deep-50 hover:bg-surface-warm/50 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="px-5 py-4 space-y-4">
            {/* Title */}
            <div>
              <label className="text-[11px] font-semibold text-deep-400 uppercase tracking-wider">Title *</label>
              <input
                className="input-field w-full mt-1.5"
                placeholder="e.g. Midterm Lab Report"
                value={createForm.title}
                onChange={(e) => setCreateForm((f) => ({ ...f, title: e.target.value }))}
                autoFocus
              />
            </div>

            {/* Description */}
            <div>
              <label className="text-[11px] font-semibold text-deep-400 uppercase tracking-wider">Description</label>
              <textarea
                className="input-field w-full mt-1.5 min-h-[80px] resize-y"
                placeholder="Optional details..."
                value={createForm.description}
                onChange={(e) => setCreateForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>

            {/* Course + Due Date row */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-semibold text-deep-400 uppercase tracking-wider">Course</label>
                <input
                  className="input-field w-full mt-1.5"
                  placeholder="e.g. CS 301"
                  value={createForm.course}
                  onChange={(e) => setCreateForm((f) => ({ ...f, course: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-deep-400 uppercase tracking-wider">Due Date</label>
                <input
                  type="date"
                  className="input-field w-full mt-1.5"
                  value={createForm.due_date}
                  onChange={(e) => setCreateForm((f) => ({ ...f, due_date: e.target.value }))}
                />
              </div>
            </div>

            {/* Priority + Assigned To row */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-semibold text-deep-400 uppercase tracking-wider">Priority</label>
                <select
                  className="input-field w-full mt-1.5"
                  value={createForm.priority}
                  onChange={(e) => setCreateForm((f) => ({ ...f, priority: e.target.value }))}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-deep-400 uppercase tracking-wider">Assign To</label>
                <select
                  className="input-field w-full mt-1.5"
                  value={createForm.assigned_to}
                  onChange={(e) => setCreateForm((f) => ({ ...f, assigned_to: e.target.value }))}
                >
                  <option value="">— Not assigned —</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Submit */}
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowCreateModal(false)}
                className="btn text-xs py-2 px-4 text-deep-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateAssignment}
                disabled={creating}
                className="btn btn-primary text-xs py-2 px-4"
              >
                {creating ? 'Creating...' : 'Create Assignment'}
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── View Modal ────────────────────────────────────────────
  function renderViewModal() {
    if (!showViewModal || !selectedAssignment) return null
    const a = selectedAssignment

    const priorityColors: Record<string, string> = {
      low: 'text-emerald bg-emerald-500/15',
      medium: 'text-amber bg-amber-500/15',
      high: 'text-rose bg-rose-500/15',
    }
    const priorityLabel = a.priority ? a.priority.charAt(0).toUpperCase() + a.priority.slice(1) : '—'

    return (
      <div
        className="fixed inset-0 z-[60] flex items-center justify-center p-4"
        onClick={() => setShowViewModal(false)}
      >
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
        <div
          className="relative w-full max-w-lg rounded-2xl border border-deep-500/40 bg-deep-800 shadow-2xl shadow-black/40 max-h-[90vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-deep-600/30 px-5 py-4 sticky top-0 bg-deep-800 z-10">
            <h3 className="text-sm font-bold text-deep-50">Assignment Details</h3>
            <button
              onClick={() => setShowViewModal(false)}
              className="p-1 rounded-lg text-deep-400 hover:text-white hover:bg-white/5 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="px-5 py-4 space-y-4">
            {/* Title */}
            <div>
              <label className="text-[11px] font-semibold text-deep-400 uppercase tracking-wider">Title</label>
              <p className="text-sm text-deep-100 font-medium mt-0.5">{a.title}</p>
            </div>

            {/* Description */}
            <div>
              <label className="text-[11px] font-semibold text-deep-400 uppercase tracking-wider">Description</label>
              <p className="text-xs text-deep-200 mt-0.5 whitespace-pre-wrap">{a.description || 'No description provided.'}</p>
            </div>

            {/* Details grid */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-semibold text-deep-400 uppercase tracking-wider">Course</label>
                <p className="text-xs text-deep-100 mt-0.5">{a.course || '—'}</p>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-deep-400 uppercase tracking-wider">Due Date</label>
                <p className="text-xs text-deep-100 mt-0.5">
                  {a.due_date_raw
                    ? new Date(a.due_date_raw).toLocaleDateString('en-US', {
                        weekday: 'short',
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })
                    : '—'}
                </p>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-deep-400 uppercase tracking-wider">Priority</label>
                <span className={`tag-pill text-[9px] mt-1 inline-block ${a.priority ? priorityColors[a.priority] : 'text-deep-300 bg-deep-600/30'}`}>
                  {priorityLabel}
                </span>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-deep-400 uppercase tracking-wider">Status</label>
                <span className={`tag-pill text-[9px] mt-1 inline-block ${a.statusBg} ${a.statusColor}`}>
                  {a.status}
                </span>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-deep-400 uppercase tracking-wider">Created</label>
                <p className="text-xs text-deep-100 mt-0.5">
                  {a.created_at
                    ? new Date(a.created_at).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })
                    : '—'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Feedback Modal ────────────────────────────────────────
  function renderFeedbackModal() {
    if (!showFeedbackModal || !selectedAssignment) return null
    const a = selectedAssignment

    return (
      <div
        className="fixed inset-0 z-[60] flex items-center justify-center p-4"
        onClick={() => setShowFeedbackModal(false)}
      >
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
        <div
          className="relative w-full max-w-md rounded-2xl border border-deep-500/40 bg-deep-800 shadow-2xl shadow-black/40"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-deep-600/30 px-5 py-4 sticky top-0 bg-deep-800 z-10">
              <h3 className="text-sm font-bold text-deep-50">Submit Feedback</h3>
            <button
              onClick={() => setShowFeedbackModal(false)}
              className="p-1 rounded-lg text-deep-400 hover:text-white hover:bg-white/5 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="px-5 py-4 space-y-4">
            <p className="text-xs text-deep-300">
                  Providing feedback for: <span className="text-deep-100 font-medium">{a.title}</span>
            </p>

            <div>
              <label className="text-[11px] font-semibold text-deep-300 uppercase tracking-wider">Feedback</label>
              <textarea
                className="input-field w-full mt-1.5 min-h-[120px] resize-y"
                placeholder="Write your feedback here..."
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                autoFocus
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowFeedbackModal(false)}
                className="btn text-xs py-2 px-4 text-deep-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitFeedback}
                disabled={submittingFeedback}
                className="btn btn-primary text-xs py-2 px-4"
              >
                {submittingFeedback ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-deep-400" />
            <input type="text" placeholder="Search assignments..." className="input-field pl-8 py-2 w-56" />
          </div>
          <div className="flex items-center gap-1.5">
            {['All', 'Active', 'Closed', 'Graded'].map((s) => (
              <button key={s} onClick={() => setActiveStatus(s)} className={`tag-pill text-[10px] ${s === activeStatus ? 'bg-accent/20 text-accent-light' : 'bg-deep-600/30 text-deep-300 hover:text-white'}`}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <button onClick={handleOpenCreate} className="btn btn-primary text-xs py-2 px-3">
          <Plus className="h-3.5 w-3.5" />
          Create Assignment
        </button>
      </div>

      {/* Assignment cards */}
      <div className="grid grid-cols-1 gap-3">
        {filteredAssignments.map((a, i) => (
          <div key={a.id || i} className="glass-card p-4 hover:ring-1 hover:ring-accent/20 transition-all">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                   <h4 className="text-sm font-semibold text-deep-100">{a.title}</h4>
                  <span className={`tag-pill text-[8px] ${a.statusBg} ${a.statusColor}`}>{a.status}</span>
                </div>
                <p className="text-[11px] text-deep-400 mb-3">{a.course}</p>
                <div className="flex items-center gap-4 text-[10px] text-deep-300">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Due {a.due}
                  </span>
                  <span className="flex items-center gap-1">
                    <FileText className="h-3 w-3" />
                    {a.submissions}/{a.total} submitted
                  </span>
                </div>
                <div className="mt-2 progress-bar max-w-xs">
                  <div className="progress-bar-fill bg-accent" style={{ width: `${a.total > 0 ? (a.submissions / a.total) * 100 : 0}%` }} />
                </div>
              </div>
              <div className="flex items-center gap-2 ml-4">
                <button
                  onClick={() => handleOpenFeedback(a)}
                  className="btn btn-ghost text-xs py-1.5 px-3"
                >
                  <MessageSquare className="h-3 w-3" />
                  Feedback
                </button>
                <button
                  onClick={() => handleOpenView(a)}
                  className="btn btn-ghost text-xs py-1.5 px-3"
                >
                  <ArrowUpRight className="h-3 w-3" />
                  View
                </button>
              </div>
            </div>
          </div>
        ))}
        {assignments.length === 0 ? (
          <div className="text-center py-12 text-deep-400 text-sm">No assignments found. Create one to get started.</div>
        ) : filteredAssignments.length === 0 ? (
          <div className="text-center py-12 text-deep-400 text-sm">No assignments match this filter.</div>
        ) : null}
      </div>

      {/* Modals */}
      {renderCreateModal()}
      {renderViewModal()}
      {renderFeedbackModal()}
    </div>
  )
}
