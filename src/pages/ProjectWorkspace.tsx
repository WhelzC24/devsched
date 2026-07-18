import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Activity, ArrowLeft, CalendarDays, CheckCircle2, Clock, Loader2, MessageSquare, Plus, Send, Users } from 'lucide-react'
import { toast } from 'sonner'
import useAuth from '../hooks/useAuth'
import { supabase } from '../lib/supabase'

type Profile = {
  id: string
  full_name: string | null
  email: string | null
  role?: string | null
}

type Project = {
  id: string
  name: string
  description: string | null
  status: string | null
  due_date: string | null
  created_by: string
  profiles: Profile | null
}

type ProjectMember = {
  id: string
  project_id: string
  user_id: string
  role: string | null
  joined_at: string
  profiles: Profile | null
}

type ProjectTask = {
  id: string
  title: string
  description: string | null
  status: 'todo' | 'in_progress' | 'under_review' | 'completed' | 'cancelled'
  priority: 'low' | 'medium' | 'high' | 'critical'
  due_date: string | null
  assigned_to: string | null
  created_by: string | null
  updated_at: string
  profiles: Profile | null
}

type ProjectComment = {
  id: string
  body: string
  created_at: string
  profiles: Profile | null
}

type ProjectActivity = {
  id: string
  action: string
  summary: string
  created_at: string
  profiles: Profile | null
}

type TaskForm = {
  title: string
  description: string
  dueDate: string
  priority: ProjectTask['priority']
  assignedTo: string
}

type InviteForm = {
  userId: string
  role: 'member' | 'manager'
}

const boardColumns: Array<{ id: ProjectTask['status']; label: string; hint: string }> = [
  { id: 'todo', label: 'Backlog', hint: 'Planned work' },
  { id: 'in_progress', label: 'Doing', hint: 'In progress' },
  { id: 'under_review', label: 'Review', hint: 'Needs checking' },
  { id: 'completed', label: 'Done', hint: 'Completed' },
]

const priorityClasses: Record<ProjectTask['priority'], string> = {
  low: 'bg-emerald/10 text-emerald-dark',
  medium: 'bg-amber/10 text-amber-dark',
  high: 'bg-rose/10 text-rose',
  critical: 'bg-rose/15 text-rose',
}

function normalizeProfile<T extends { profiles: Profile | Profile[] | null }>(row: T) {
  return {
    ...row,
    profiles: Array.isArray(row.profiles) ? row.profiles[0] ?? null : row.profiles,
  }
}

function formatDate(value: string | null) {
  if (!value) return 'No due date'
  return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

function initials(name: string) {
  return name.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase() || 'PM'
}

export default function ProjectWorkspace() {
  const { projectId } = useParams()
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [project, setProject] = useState<Project | null>(null)
  const [members, setMembers] = useState<ProjectMember[]>([])
  const [availableStudents, setAvailableStudents] = useState<Profile[]>([])
  const [tasks, setTasks] = useState<ProjectTask[]>([])
  const [comments, setComments] = useState<ProjectComment[]>([])
  const [activity, setActivity] = useState<ProjectActivity[]>([])
  const [commentDraft, setCommentDraft] = useState('')
  const [showTaskForm, setShowTaskForm] = useState(false)
  const [showInviteForm, setShowInviteForm] = useState(false)
  const [taskForm, setTaskForm] = useState<TaskForm>({ title: '', description: '', dueDate: '', priority: 'medium', assignedTo: '' })
  const [inviteForm, setInviteForm] = useState<InviteForm>({ userId: '', role: 'member' })
  const [saving, setSaving] = useState(false)

  const isMember = members.some(member => member.user_id === user?.id)
  const canManage = Boolean(
    user?.role === 'instructor' ||
    user?.role === 'admin' ||
    project?.created_by === user?.id ||
    members.some(member => member.user_id === user?.id && ['owner', 'manager'].includes(member.role || 'member'))
  )
  const canUseWorkspace = Boolean(canManage || isMember)
  const inviteCandidates = availableStudents.filter(student => !members.some(member => member.user_id === student.id))
  const completedCount = tasks.filter(task => task.status === 'completed').length
  const progress = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0

  const loadWorkspace = useCallback(async () => {
    if (!projectId) return
    setLoading(true)

    try {
      const { data: projectData, error: projectError } = await supabase
        .from('projects')
        .select('id, name, description, status, due_date, created_by')
        .eq('id', projectId)
        .single()

      if (projectError) throw projectError

      const ownerId = (projectData as Omit<Project, 'profiles'>).created_by

      const [ownerResult, membersResult, studentsResult, tasksResult, commentsResult, activityResult] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, full_name, email')
          .eq('id', ownerId)
          .maybeSingle(),
        supabase
          .from('project_members')
          .select('id, project_id, user_id, role, joined_at, profiles:user_id(id, full_name, email, role)')
          .eq('project_id', projectId)
          .order('joined_at', { ascending: true }),
        supabase
          .from('profiles')
          .select('id, full_name, email, role')
          .eq('role', 'student')
          .order('full_name', { ascending: true }),
        supabase
          .from('tasks')
          .select('id, title, description, status, priority, due_date, assigned_to, created_by, updated_at, profiles:assigned_to(id, full_name, email)')
          .eq('project_id', projectId)
          .order('created_at', { ascending: true }),
        supabase
          .from('project_comments')
          .select('id, body, created_at, profiles:author_id(id, full_name, email)')
          .eq('project_id', projectId)
          .order('created_at', { ascending: false })
          .limit(20),
        supabase
          .from('project_activity')
          .select('id, action, summary, created_at, profiles:actor_id(id, full_name, email)')
          .eq('project_id', projectId)
          .order('created_at', { ascending: false })
          .limit(20),
      ])

      if (ownerResult.error) throw ownerResult.error
      if (membersResult.error) throw membersResult.error
      if (studentsResult.error) throw studentsResult.error
      if (tasksResult.error) throw tasksResult.error
      if (commentsResult.error) throw commentsResult.error
      if (activityResult.error) throw activityResult.error

      setProject({ ...(projectData as Omit<Project, 'profiles'>), profiles: ownerResult.data as Profile | null })
      setMembers(((membersResult.data ?? []) as unknown as ProjectMember[]).map(normalizeProfile))
      setAvailableStudents((studentsResult.data ?? []) as Profile[])
      setTasks(((tasksResult.data ?? []) as unknown as ProjectTask[]).map(normalizeProfile))
      setComments(((commentsResult.data ?? []) as unknown as ProjectComment[]).map(normalizeProfile))
      setActivity(((activityResult.data ?? []) as unknown as ProjectActivity[]).map(normalizeProfile))
    } catch (error) {
      toast.error('Project workspace failed to load', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setLoading(false)
    }
  }, [projectId])

  useEffect(() => {
    void Promise.resolve().then(loadWorkspace)
  }, [loadWorkspace])

  async function logActivity(action: string, summary: string) {
    if (!projectId || !user?.id) return
    await supabase.from('project_activity').insert({ project_id: projectId, actor_id: user.id, action, summary })
  }

  async function createTask() {
    if (!projectId || !user?.id || !taskForm.title.trim()) return
    setSaving(true)
    try {
      const { error } = await supabase.from('tasks').insert({
        project_id: projectId,
        created_by: user.id,
        title: taskForm.title.trim(),
        description: taskForm.description.trim() || null,
        priority: taskForm.priority,
        due_date: taskForm.dueDate || null,
        assigned_to: taskForm.assignedTo || null,
        status: 'todo',
      })
      if (error) throw error
      await logActivity('added_task', `added task "${taskForm.title.trim()}"`)
      toast.success('Project task added')
      setTaskForm({ title: '', description: '', dueDate: '', priority: 'medium', assignedTo: '' })
      setShowTaskForm(false)
      await loadWorkspace()
    } catch (error) {
      toast.error('Task was not saved', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function moveTask(task: ProjectTask, status: ProjectTask['status']) {
    if (task.status === status) return
    setSaving(true)
    try {
      const { error } = await supabase.from('tasks').update({ status }).eq('id', task.id)
      if (error) throw error
      await logActivity('moved_task', `moved "${task.title}" to ${boardColumns.find(column => column.id === status)?.label || status}`)
      await loadWorkspace()
    } catch (error) {
      toast.error('Task status was not updated', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function addComment() {
    if (!projectId || !user?.id || !commentDraft.trim()) return
    setSaving(true)
    try {
      const { error } = await supabase.from('project_comments').insert({
        project_id: projectId,
        author_id: user.id,
        body: commentDraft.trim(),
      })
      if (error) throw error
      await logActivity('commented', 'posted a project comment')
      setCommentDraft('')
      await loadWorkspace()
    } catch (error) {
      toast.error('Comment was not saved', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function inviteMember() {
    if (!projectId || !user?.id || !inviteForm.userId) return
    const invitedStudent = availableStudents.find(student => student.id === inviteForm.userId)
    setSaving(true)
    try {
      const { error } = await supabase.from('project_members').insert({
        project_id: projectId,
        user_id: inviteForm.userId,
        role: inviteForm.role,
      })
      if (error) throw error
      await logActivity('added_member', `added ${invitedStudent?.full_name || invitedStudent?.email || 'a student'} as ${inviteForm.role}`)
      toast.success('Project member added')
      setInviteForm({ userId: '', role: 'member' })
      setShowInviteForm(false)
      await loadWorkspace()
    } catch (error) {
      toast.error('Member was not added', { description: error instanceof Error ? error.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-deep-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading project workspace...
      </div>
    )
  }

  if (!project) {
    return (
      <div className="rounded-xl border border-dashed border-border-warm bg-surface p-8 text-center">
        <p className="text-sm font-medium text-deep-100">Project not found</p>
        <Link to="/projects" className="mt-3 inline-flex text-xs font-semibold text-accent hover:text-accent-dark">Back to projects</Link>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <header className="rounded-2xl border border-border-cream bg-surface p-5">
        <Link to={user?.role === 'instructor' ? '/instructor-dashboard?tab=projects' : '/projects'} className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-deep-400 hover:text-accent">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to projects
        </Link>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="rounded-md border border-emerald/25 bg-emerald/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-dark">
              Native Project Workspace
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-deep-50">{project.name}</h1>
            <p className="mt-1 max-w-2xl text-sm text-deep-300">{project.description || 'Team board, milestones, comments, activity, and workload tracking.'}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-deep-400">
              <span className="rounded bg-surface-warm px-2 py-1">Owner: {project.profiles?.full_name || 'Project owner'}</span>
              <span className="rounded bg-surface-warm px-2 py-1">Due {formatDate(project.due_date)}</span>
              <span className="rounded bg-surface-warm px-2 py-1">{project.status || 'active'}</span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-surface-warm/60 px-4 py-2">
              <div className="text-lg font-bold text-deep-50">{progress}%</div>
              <div className="text-[10px] uppercase tracking-wider text-deep-400">Progress</div>
            </div>
            <div className="rounded-xl bg-surface-warm/60 px-4 py-2">
              <div className="text-lg font-bold text-deep-50">{tasks.length}</div>
              <div className="text-[10px] uppercase tracking-wider text-deep-400">Tasks</div>
            </div>
            <div className="rounded-xl bg-surface-warm/60 px-4 py-2">
              <div className="text-lg font-bold text-deep-50">{members.length}</div>
              <div className="text-[10px] uppercase tracking-wider text-deep-400">Members</div>
            </div>
          </div>
        </div>
      </header>

      {!canUseWorkspace && (
        <div className="rounded-xl border border-amber/30 bg-amber/10 px-4 py-3 text-xs text-amber-dark">
          You can view the project summary, but project collaboration actions are limited to assigned team members.
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.5fr_0.85fr]">
        <main className="space-y-5">
          <section className="glass-card p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-deep-50">Project Board</h2>
                <p className="mt-1 text-xs text-deep-400">Monday-style task flow from backlog to done.</p>
              </div>
              {canManage && (
                <button onClick={() => setShowTaskForm(value => !value)} className="btn btn-primary px-3 py-2 text-xs">
                  <Plus className="h-3.5 w-3.5" />
                  Add Task
                </button>
              )}
            </div>

            {showTaskForm && (
              <div className="mb-4 rounded-xl border border-border-cream bg-surface-warm/30 p-3">
                <div className="grid gap-2 md:grid-cols-2">
                  <input className="input-field w-full" placeholder="Task title" value={taskForm.title} onChange={event => setTaskForm(form => ({ ...form, title: event.target.value }))} />
                  <select className="input-field w-full" value={taskForm.assignedTo} onChange={event => setTaskForm(form => ({ ...form, assignedTo: event.target.value }))}>
                    <option value="">Unassigned</option>
                    {members.map(member => (
                      <option key={member.user_id} value={member.user_id}>{member.profiles?.full_name || member.profiles?.email || 'Member'}</option>
                    ))}
                  </select>
                  <input type="date" className="input-field w-full" value={taskForm.dueDate} onChange={event => setTaskForm(form => ({ ...form, dueDate: event.target.value }))} />
                  <select className="input-field w-full" value={taskForm.priority} onChange={event => setTaskForm(form => ({ ...form, priority: event.target.value as ProjectTask['priority'] }))}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <textarea className="input-field mt-2 min-h-[70px] w-full resize-y" placeholder="Task details" value={taskForm.description} onChange={event => setTaskForm(form => ({ ...form, description: event.target.value }))} />
                <div className="mt-2 flex justify-end gap-2">
                  <button onClick={() => setShowTaskForm(false)} className="btn btn-ghost px-3 py-2 text-xs">Cancel</button>
                  <button onClick={createTask} disabled={saving || !taskForm.title.trim()} className="btn btn-primary px-3 py-2 text-xs disabled:opacity-60">Save Task</button>
                </div>
              </div>
            )}

            <div className="grid gap-3 lg:grid-cols-4">
              {boardColumns.map(column => {
                const columnTasks = tasks.filter(task => task.status === column.id)
                return (
                  <div key={column.id} className="rounded-xl border border-border-cream bg-surface/80 p-3">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold text-deep-100">{column.label}</h3>
                        <p className="text-[10px] text-deep-400">{column.hint}</p>
                      </div>
                      <span className="rounded-full bg-surface-warm px-2 py-0.5 text-[10px] text-deep-400">{columnTasks.length}</span>
                    </div>
                    <div className="space-y-2">
                      {columnTasks.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-border-warm px-3 py-5 text-center text-[10px] text-deep-400">No cards</div>
                      ) : columnTasks.map(task => (
                        <article key={task.id} className="rounded-lg border border-border-cream bg-surface-warm/50 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="text-xs font-semibold leading-5 text-deep-100">{task.title}</h4>
                            <span className={`rounded px-1.5 py-0.5 text-[9px] ${priorityClasses[task.priority]}`}>{task.priority}</span>
                          </div>
                          {task.description && <p className="mt-2 line-clamp-3 text-[11px] leading-5 text-deep-400">{task.description}</p>}
                          <div className="mt-3 space-y-1 text-[10px] text-deep-400">
                            <div className="flex items-center gap-1"><CalendarDays className="h-3 w-3" />{formatDate(task.due_date)}</div>
                            <div className="flex items-center gap-1"><Users className="h-3 w-3" />{task.profiles?.full_name || 'Unassigned'}</div>
                          </div>
                          {canUseWorkspace && (
                            <select
                              className="input-field mt-3 w-full py-1.5 text-[10px]"
                              value={task.status}
                              onChange={event => moveTask(task, event.target.value as ProjectTask['status'])}
                              disabled={saving}
                            >
                              {boardColumns.map(status => <option key={status.id} value={status.id}>{status.label}</option>)}
                            </select>
                          )}
                        </article>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="glass-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-accent" />
              <div>
                <h2 className="text-sm font-bold text-deep-50">Project Comments</h2>
                <p className="mt-1 text-xs text-deep-400">Team discussion and quick status notes.</p>
              </div>
            </div>
            {canUseWorkspace && (
              <div className="mb-4 rounded-xl border border-border-cream bg-surface-warm/30 p-3">
                <textarea className="input-field min-h-[80px] w-full resize-y" placeholder="Post a project update..." value={commentDraft} onChange={event => setCommentDraft(event.target.value)} />
                <button onClick={addComment} disabled={saving || !commentDraft.trim()} className="btn btn-primary mt-2 px-3 py-2 text-xs disabled:opacity-60">
                  <Send className="h-3.5 w-3.5" />
                  Post Comment
                </button>
              </div>
            )}
            <div className="space-y-3">
              {comments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border-warm bg-surface px-4 py-6 text-center text-xs text-deep-400">No project comments yet.</div>
              ) : comments.map(comment => (
                <article key={comment.id} className="rounded-xl border border-border-cream bg-surface px-4 py-3">
                  <p className="text-xs font-semibold text-deep-100">{comment.profiles?.full_name || comment.profiles?.email || 'Team member'}</p>
                  <p className="mt-1 text-[11px] text-deep-400">{formatDateTime(comment.created_at)}</p>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-deep-300">{comment.body}</p>
                </article>
              ))}
            </div>
          </section>
        </main>

        <aside className="space-y-5">
          <section className="glass-card p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-accent" />
                <div>
                  <h2 className="text-sm font-bold text-deep-50">Team Workload</h2>
                  <p className="mt-1 text-xs text-deep-400">Assignees and task load.</p>
                </div>
              </div>
              {canManage && (
                <button onClick={() => setShowInviteForm(value => !value)} className="btn btn-ghost px-3 py-2 text-xs">
                  <Plus className="h-3.5 w-3.5" />
                  Invite
                </button>
              )}
            </div>

            {showInviteForm && canManage && (
              <div className="mb-4 rounded-xl border border-border-cream bg-surface-warm/30 p-3">
                <div className="grid gap-2">
                  <select
                    className="input-field w-full text-xs"
                    value={inviteForm.userId}
                    onChange={event => setInviteForm(form => ({ ...form, userId: event.target.value }))}
                    aria-label="Student to invite"
                  >
                    <option value="">Select a student</option>
                    {inviteCandidates.map(student => (
                      <option key={student.id} value={student.id}>{student.full_name || student.email || 'Student'}</option>
                    ))}
                  </select>
                  <select
                    className="input-field w-full text-xs"
                    value={inviteForm.role}
                    onChange={event => setInviteForm(form => ({ ...form, role: event.target.value as InviteForm['role'] }))}
                    aria-label="Project member role"
                  >
                    <option value="member">Member</option>
                    <option value="manager">Manager</option>
                  </select>
                </div>
                {inviteCandidates.length === 0 && <p className="mt-2 text-[11px] text-deep-400">All available students are already on this project.</p>}
                <button onClick={inviteMember} disabled={saving || !inviteForm.userId} className="btn btn-primary mt-2 px-3 py-2 text-xs disabled:opacity-60">
                  Add Member
                </button>
              </div>
            )}

            <div className="space-y-2">
              {members.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border-warm bg-surface px-4 py-6 text-center text-xs text-deep-400">No team members yet.</div>
              ) : members.map(member => {
                const name = member.profiles?.full_name || member.profiles?.email || 'Team member'
                const assigned = tasks.filter(task => task.assigned_to === member.user_id)
                const done = assigned.filter(task => task.status === 'completed').length
                return (
                  <div key={member.id} className="rounded-xl border border-border-cream bg-surface px-3 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald/10 text-xs font-bold text-emerald-dark">{initials(name)}</div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-deep-100">{name}</p>
                        <p className="text-[10px] capitalize text-deep-400">{member.role || 'member'}</p>
                      </div>
                      <span className="text-[10px] text-deep-400">{done}/{assigned.length}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="glass-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <Activity className="h-4 w-4 text-accent" />
              <div>
                <h2 className="text-sm font-bold text-deep-50">Activity Feed</h2>
                <p className="mt-1 text-xs text-deep-400">Recent project movement.</p>
              </div>
            </div>
            <div className="space-y-3">
              {activity.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border-warm bg-surface px-4 py-6 text-center text-xs text-deep-400">No activity yet.</div>
              ) : activity.map(item => (
                <div key={item.id} className="flex gap-3 rounded-xl border border-border-cream bg-surface px-3 py-3">
                  {item.action === 'moved_task' ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald" /> : <Clock className="mt-0.5 h-4 w-4 text-accent" />}
                  <div className="min-w-0">
                    <p className="text-xs text-deep-100">{item.profiles?.full_name || 'Team member'} {item.summary}</p>
                    <p className="mt-1 text-[10px] text-deep-400">{formatDateTime(item.created_at)}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
