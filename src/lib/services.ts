import { supabase } from '../lib/supabase'

type TaskUpdatePayload = {
  title?: string
  description?: string
  status?: string
  priority?: string
  due_date?: string
  assigned_to?: string
}

type NotificationInsert = {
  user_id: string | null
  type: string
  title: string
  message: string
  created_at: string
  read: boolean
  audience: 'all' | 'students' | 'instructors' | null
}

// Helper to get current user's ID
async function getCurrentUserId() {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) throw new Error('Not authenticated')
  return user.id
}

// Projects service
export const projectsService = {
  async createProject(name: string, description?: string, sectionId?: string) {
    const created_by = await getCurrentUserId()
    const { data, error } = await supabase.from('projects').insert([
      {
        name,
        description,
        status: 'active',
        created_by,
        section_id: sectionId || null,
      },
    ]).select().single()

    if (error) throw error
    return data
  },

  async updateProject(id: string, updates: { name?: string; description?: string; status?: string }) {
    const { data, error } = await supabase
      .from('projects')
      .update(updates)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data
  },

  async deleteProject(id: string) {
    const { error } = await supabase.from('projects').delete().eq('id', id)
    if (error) throw error
  },
}

// Tasks service
export const tasksService = {
  async createTask(
    title: string,
    options: {
      projectId?: string
      description?: string
      priority?: string
      dueDate?: string
      assignedTo?: string
      course?: string
    } = {}
  ) {
    const created_by = await getCurrentUserId()
    const { data, error } = await supabase
      .from('tasks')
      .insert([
        {
          title,
          description: options.description,
          priority: options.priority || 'medium',
          due_date: options.dueDate,
          project_id: options.projectId,
          assigned_to: options.assignedTo,
          course: options.course,
          created_by,
          status: 'todo',
        },
      ])
      .select()
      .single()

    if (error) throw error
    return data
  },

  async updateTask(
    id: string,
    updates: {
      title?: string
      description?: string
      status?: string
      priority?: string
      dueDate?: string
      assignedTo?: string
    }
  ) {
    const payload: TaskUpdatePayload = {}
    if (updates.title !== undefined) payload.title = updates.title
    if (updates.description !== undefined) payload.description = updates.description
    if (updates.status !== undefined) payload.status = updates.status
    if (updates.priority !== undefined) payload.priority = updates.priority
    if (updates.dueDate !== undefined) payload.due_date = updates.dueDate
    if (updates.assignedTo !== undefined) payload.assigned_to = updates.assignedTo

    const { data, error } = await supabase
      .from('tasks')
      .update(payload)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data
  },

  async deleteTask(id: string) {
    const { error } = await supabase.from('tasks').delete().eq('id', id)
    if (error) throw error
  },
}

// Project members service
export const projectMembersService = {
  async addMember(projectId: string, userId: string, role: string = 'member') {
    const { data, error } = await supabase
      .from('project_members')
      .insert([{ project_id: projectId, user_id: userId, role }])
      .select()
      .single()

    if (error) throw error
    return data
  },

  async removeMember(projectId: string, userId: string) {
    const { error } = await supabase
      .from('project_members')
      .delete()
      .eq('project_id', projectId)
      .eq('user_id', userId)

    if (error) throw error
  },
}

// Announcements / Broadcast service
export const announcementsService = {
  /**
   * Send a broadcast announcement.
   *
   * For 'all' audience: inserts one notification row with user_id = null
   * (the broadcast record). For role-specific audiences, inserts individual
   * notification rows per user PLUS a broadcast record (user_id = null) for
   * history tracking.
   */
  async sendBroadcast(opts: {
    type: string
    title: string
    message: string
    audience: 'all' | 'students' | 'instructors'
  }) {
    const { type, title, message, audience } = opts
    const now = new Date().toISOString()

    // Base broadcast record (user_id = null → signifies a broadcast)
    const broadcastRecord = {
      user_id: null,
      type,
      title,
      message,
      created_at: now,
      read: false,
      audience,
    }

    if (audience === 'all') {
      // Single broadcast record — every user picks it up via RLS
      const { error } = await supabase.from('notifications').insert([broadcastRecord])
      if (error) throw error
      return
    }

    // Role-specific: fetch target users
    const role = audience === 'students' ? 'student' : 'instructor'
    const { data: users, error: fetchError } = await supabase
      .from('profiles')
      .select('id')
      .eq('role', role)

    if (fetchError) throw fetchError
    if (!users || users.length === 0) {
      throw new Error(`No ${audience} found in the system`)
    }

    // Build individual notification rows + broadcast record
    const notifications: NotificationInsert[] = users.map((u: { id: string }) => ({
      user_id: u.id,
      type,
      title,
      message,
      created_at: now,
      read: false,
      audience: null,
    }))

    // Also insert a broadcast record so the history list shows it
    notifications.push(broadcastRecord)

    const { error } = await supabase.from('notifications').insert(notifications)
    if (error) throw error
  },

  /**
   * Fetch broadcast history — notifications where user_id IS NULL.
   * Returns newest first.
   */
  async getBroadcastHistory() {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .is('user_id', null)
      .order('created_at', { ascending: false })

    if (error) throw error
    return (data || []) as Array<{
      id: string
      user_id: string | null
      type: string
      title: string
      message: string
      link: string | null
      read: boolean
      created_at: string
      audience: string | null
    }>
  },
}
