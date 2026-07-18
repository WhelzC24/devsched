import { useState, useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { format, parseISO } from 'date-fns'
import { Plus, Upload, CheckCircle2, Clock, Calendar, Users, Briefcase, X } from 'lucide-react'
import { toast } from 'sonner'
import useAuth from '../hooks/useAuth'

interface ProjectTab {
  id: string
  name: string
  status?: 'active' | 'delayed'
}

export default function Projects() {
  const location = useLocation()
  const search = location.search
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState('')
  const csvInputRef = useRef<HTMLInputElement>(null)

  const [tabs, setTabs] = useState<ProjectTab[]>([])

  const [milestones, setMilestones] = useState<any[]>([])

  const [teamMembers, setTeamMembers] = useState<any[]>([])

  const [sprintTasks, setSprintTasks] = useState<any[]>([])

  const [activityLog, setActivityLog] = useState<any[]>([])

  const [showNewProject, setShowNewProject] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const [creatingProject, setCreatingProject] = useState(false)

  useEffect(() => {
    async function fetchProjects() {
      const { data } = await supabase
        .from('projects')
        .select('id, name, status')
        .order('created_at', { ascending: true })

      if (data) {
        const mapped: ProjectTab[] = data.map((p: any) => ({
          id: p.id,
          name: p.name,
          status: (p.status === 'delayed' ? 'delayed' : 'active') as 'active' | 'delayed',
        }))
        setTabs(mapped)
        if (mapped.length > 0 && !activeTab) {
          setActiveTab(mapped[0].id)
        }
      }
    }
    fetchProjects()
  }, [])

  useEffect(() => {
    if (!activeTab) return

    async function fetchMilestones() {
      const { data } = await supabase
        .from('tasks')
        .select('*')
        .eq('project_id', activeTab)
        .order('created_at', { ascending: true })

      if (data) {
        const mapped = data.map((t: any) => ({
          phase: t.title,
          status: t.status === 'completed' ? 'Completed' : t.status === 'in_progress' ? 'In Progress' : 'Not Started',
          date: t.due_date ? `Due ${format(new Date(t.due_date + 'T00:00:00'), 'MMM d')}` : '',
          progress: t.status === 'completed' ? 100 : t.status === 'in_progress' ? 50 : 0,
          color: t.status === 'completed' ? 'bg-emerald' : t.status === 'in_progress' ? 'bg-accent' : 'bg-deep-400',
          tag: t.status === 'completed' ? 'Done' : t.status === 'in_progress' ? 'On Track' : 'Upcoming',
          tagColor: t.status === 'completed' ? 'bg-emerald/8 text-emerald-dark' : t.status === 'in_progress' ? 'bg-accent/8 text-accent-dark' : 'bg-amber/8 text-amber-dark',
        }))
        setMilestones(mapped)
      } else {
        setMilestones([])
      }
    }

    async function fetchTeamMembers() {
      const { data } = await supabase
        .from('project_members')
        .select('*, profiles:user_id(id, full_name, role)')
        .eq('project_id', activeTab)

      if (data) {
        const mapped = data.map((m: any) => {
          const profile = m.profiles || {}
          const fullName: string = profile.full_name || 'Unknown'
          const initials = fullName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()
          return {
            initials,
            name: fullName,
            role: m.role || 'Member',
            progress: 50,
            tasks: '0/0 tasks',
            color: 'from-accent to-accent-dark',
          }
        })
        setTeamMembers(mapped)
      } else {
        setTeamMembers([])
      }
    }

    async function fetchSprintTasks() {
      const { data } = await supabase
        .from('tasks')
        .select('*')
        .eq('project_id', activeTab)
        .order('created_at', { ascending: false })
        .limit(10)

      if (data) {
        const mapped = data.map((t: any) => ({
          title: t.title,
          status: t.status,
          assignee: t.assigned_to ? 'User' : '—',
          due: t.due_date ? format(new Date(t.due_date + 'T00:00:00'), 'MMM d') : undefined,
          completed: t.status === 'completed' && t.updated_at ? format(parseISO(t.updated_at), 'MMM d') : undefined,
          color: t.status === 'completed' ? 'text-emerald' : t.status === 'in_progress' ? 'text-accent-light' : 'text-amber',
        }))
        setSprintTasks(mapped)
      } else {
        setSprintTasks([])
      }
    }

    async function fetchActivityLog() {
      const { data } = await supabase
        .from('tasks')
        .select('*')
        .eq('project_id', activeTab)
        .order('updated_at', { ascending: false })
        .limit(5)

      if (data) {
        const mapped = data.map((t: any) => ({
          user: 'System',
          action: `${t.status === 'completed' ? 'completed' : 'updated'} "${t.title}"`,
          time: t.updated_at ? format(parseISO(t.updated_at), 'MMM d, h:mm a') : 'Now',
          icon: t.status === 'completed' ? CheckCircle2 : Clock,
          color: t.status === 'completed' ? 'text-emerald' : 'text-accent',
        }))
        setActivityLog(mapped)
      } else {
        setActivityLog([])
      }
    }

    fetchMilestones()
    fetchTeamMembers()
    fetchSprintTasks()
    fetchActivityLog()
  }, [activeTab])

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald text-white shadow-sm">
            <Briefcase className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-deep-50">Collaborative Projects</h2>
            <p className="text-[11px] text-deep-300">Real-time team task tracking & milestone management</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input ref={csvInputRef} type="file" accept=".csv" className="hidden" onChange={e => {
            const file = e.target.files?.[0]
            if (file) toast.success(`"${file.name}" selected`, { description: 'CSV import parsing coming soon' })
            e.target.value = ''
          }} />
          <button onClick={() => csvInputRef.current?.click()} className="btn btn-ghost text-xs py-2 px-4">
            <Upload className="h-3.5 w-3.5" />
            Import CSV
          </button>
          <button onClick={() => setShowNewProject(true)} className="btn btn-primary text-xs py-2 px-4 rounded-full">
            <Plus className="h-3.5 w-3.5" />
            New Project
          </button>
        </div>
      </div>

      {/* Project tabs */}
      <div className="flex items-center gap-1 mb-5 border-b border-border-cream pb-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`relative px-4 py-2 text-xs font-medium rounded-lg transition-all ${
              activeTab === tab.id
                ? 'text-deep-50 bg-surface-warm/80'
                : 'text-deep-400 hover:text-deep-200'
            }`}
          >
            {tab.name}
            {tab.status && (
              <span className={`ml-2 tag-pill text-[8px] ${
                tab.status === 'active' ? 'bg-emerald/8 text-emerald-dark' : 'bg-amber/8 text-amber-dark'
              }`}>
                {tab.status === 'active' ? 'Active' : 'Delayed'}
              </span>
            )}
            {activeTab === tab.id && (
              <div className="absolute bottom-[-9px] left-0 right-0 h-0.5 bg-accent rounded-full" />
            )}
          </button>
        ))}
      </div>

      {/* Project overview card */}
      {tabs.length > 0 && (() => {
        const active = tabs.find(t => t.id === activeTab)
        return (
          <div className="glass-card p-5 mb-5">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="text-base font-bold text-deep-50">{active?.name || 'Project'}</h3>
                <p className="text-xs text-deep-300 mt-1">Centralized Academic Workload Optimization & Collaborative Project Tracking</p>
              </div>
              <span className="tag-pill bg-emerald/8 text-emerald-dark flex items-center gap-1.5 text-[10px]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald" />
                {active?.status === 'delayed' ? 'Delayed' : 'On Track'}
              </span>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-deep-300 mb-4">
              <span className="flex items-center gap-1"><Calendar className="h-3 w-3" /> Deadline: July 15, 2026</span>
              <span className="flex items-center gap-1"><Users className="h-3 w-3" /> Supervisor: Prof. Santos</span>
            </div>

            <div className="grid grid-cols-4 gap-3 mb-4">
              <div><div className="text-lg font-bold text-emerald-dark">68%</div><div className="text-[10px] text-deep-400">PROGRESS</div></div>
              <div><div className="text-lg font-bold text-deep-50">{milestones.length}</div><div className="text-[10px] text-deep-400">TOTAL TASKS</div></div>
              <div><div className="text-lg font-bold text-amber-dark">{sprintTasks.filter(t => t.status !== 'completed').length}</div><div className="text-[10px] text-deep-400">PENDING</div></div>
              <div><div className="text-lg font-bold text-deep-50">{teamMembers.length}</div><div className="text-[10px] text-deep-400">MEMBERS</div></div>
            </div>
            <div className="progress-bar">
              <div className="progress-bar-fill bg-emerald" style={{ width: '68%' }} />
            </div>
          </div>
        )
      })()}

      {/* Milestones + Team */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-deep-50">Project Milestones</h3>
            <button onClick={() => toast.info('Milestone editor coming soon')} className="text-xs text-accent hover:text-accent-dark font-medium">Edit Plan</button>
          </div>
          <div className="space-y-4">
            {milestones.length === 0 ? (
              <p className="text-xs text-deep-400">No milestones yet.</p>
            ) : (
              milestones.map((m, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full mt-0.5 ${
                    m.status === 'Completed' ? 'bg-emerald/15' : 'bg-surface-warm'
                  }`}>
                    {m.status === 'Completed'
                      ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald" />
                       : <Clock className={`h-3.5 w-3.5 ${m.status === 'In Progress' ? 'text-accent-light' : 'text-deep-400'}`} />
                    }
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-deep-100">{m.phase}</span>
                      <span className={`tag-pill text-[8px] ${m.tagColor}`}>{m.tag}</span>
                    </div>
                    {m.status !== 'Not Started' && (
                      <div className="mt-2 progress-bar">
                        <div className={`progress-bar-fill ${m.color}`} style={{ width: `${m.progress}%` }} />
                      </div>
                    )}
                    <div className="text-[10px] text-deep-400 mt-1">{m.status} · {m.date}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-deep-50">Team Members</h3>
            <button onClick={() => toast.info('Invite feature coming soon')} className="text-xs text-accent hover:text-accent-dark font-medium">Invite +</button>
          </div>
          <div className="space-y-4">
            {teamMembers.length === 0 ? (
              <p className="text-xs text-deep-400">No team members yet.</p>
            ) : (
              teamMembers.map((member, i) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-surface-warm">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${member.color} text-white text-sm font-bold`}>
                    {member.initials}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-semibold text-deep-100">{member.name}</div>
                    <div className="text-[10px] text-deep-400">{member.role}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] font-medium text-deep-300">{member.tasks}</div>
                    <div className="mt-1 w-16 progress-bar">
                      <div className="progress-bar-fill bg-accent" style={{ width: `${member.progress}%` }} />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-border-cream">
            <div className="text-[10px] font-semibold text-deep-400 uppercase tracking-wider mb-2">SUPERVISOR</div>
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber to-amber-dark text-white text-xs font-bold">
                PS
              </div>
              <div>
                <div className="text-xs font-semibold text-deep-100">Prof. Santos</div>
                <div className="text-[10px] text-deep-400">Thesis Adviser · Read-only</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tasks + Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-deep-50">Current Sprint Tasks</h3>
            <Link to={`/tasks${search}`} className="text-xs text-accent hover:text-accent-dark font-medium">View Board →</Link>
          </div>
          <div className="space-y-2">
            {sprintTasks.length === 0 ? (
              <p className="text-xs text-deep-400">No tasks yet.</p>
            ) : (
              sprintTasks.map((task, i) => (
                <div key={i} className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-accent/3 transition-colors">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center">
                    {task.status === 'completed'
                      ? <CheckCircle2 className="h-5 w-5 text-emerald" />
                       : <div className={`h-4 w-4 rounded-full border-2 ${task.status === 'in_progress' ? 'border-accent-light' : 'border-border-warm'}`} />
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className={`text-xs font-medium ${task.status === 'completed' ? 'text-deep-400 line-through' : 'text-deep-100'} truncate`}>
                      {task.title}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className={`flex items-center gap-1 text-[10px] ${task.color}`}>
                        <Users className="h-3 w-3" />
                        {task.assignee}
                      </span>
                      {task.due && <span className="text-[10px] text-deep-400">Due {task.due}</span>}
                      {task.completed && <span className="text-[10px] text-emerald">Completed {task.completed}</span>}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-deep-50">Team Activity Log</h3>
            <button onClick={() => toast.info('Full activity log coming soon')} className="text-xs text-accent hover:text-accent-dark font-medium">Full Log →</button>
          </div>
          <div className="space-y-3">
            {activityLog.length === 0 ? (
              <p className="text-xs text-deep-400">No recent activity.</p>
            ) : (
              activityLog.map((log, i) => (
                <div key={i} className="flex items-start gap-3 px-2 py-2">
                  <log.icon className={`h-4 w-4 mt-0.5 shrink-0 ${log.color}`} />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-deep-100">
                      <span className="font-semibold">{log.user}</span> {log.action}
                    </div>
                    <div className="text-[10px] text-deep-400 mt-0.5">{log.time}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* New Project Modal */}
      {showNewProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowNewProject(false)}>
          <div className="w-full max-w-md rounded-2xl border border-border-cream bg-surface p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-deep-50">New Project</h2>
              <button onClick={() => setShowNewProject(false)} className="rounded-lg p-1.5 text-deep-400 hover:bg-surface-warm hover:text-deep-200 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-deep-400 mb-1.5">Project Name *</label>
                <input
                  className="input-field w-full"
                  placeholder="e.g. Thesis Project"
                  value={newProjectName}
                  onChange={e => setNewProjectName(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button onClick={() => setShowNewProject(false)} className="btn btn-ghost text-xs px-4 py-2 rounded-lg">Cancel</button>
                <button
                  onClick={async () => {
                    if (!newProjectName.trim()) return
                    setCreatingProject(true)
                    const { error } = await supabase.from('projects').insert({
                      name: newProjectName.trim(),
                      created_by: user?.id,
                    })
                    if (error) {
                      toast.error('Failed to create project', { description: error.message })
                    } else {
                      toast.success('Project created', { description: newProjectName.trim() })
                      setShowNewProject(false)
                      setNewProjectName('')
                      const { data } = await supabase.from('projects').select('id, name, status').order('created_at', { ascending: true })
                      if (data) {
                        setTabs(data.map((p: any) => ({ id: p.id, name: p.name, status: p.status === 'delayed' ? 'delayed' : 'active' })))
                      }
                    }
                    setCreatingProject(false)
                  }}
                  disabled={creatingProject || !newProjectName.trim()}
                  className="btn btn-primary text-xs px-5 py-2 rounded-lg"
                >
                  {creatingProject ? 'Creating...' : 'Create Project'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
