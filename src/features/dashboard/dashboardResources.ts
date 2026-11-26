import { supabase } from '../../lib/supabase'
import { getProfiles } from '../../lib/profilePii'
import { getDashboardGroupProjects } from './dashboardGroupProjectsModel'
import type { InstitutionEvent } from './dashboardModel'

// Profiles are read through the authorized profile API, not the realtime publication.
export const studentProjectSubscriptions = ['projects', 'project_members', 'tasks'].map(table => ({ table }))
export const institutionEventSubscriptions = [{ table: 'institutional_events' }]

export async function loadStudentDashboardBlock(userId: string) {
  const { data, error } = await supabase.from('student_profile_academics')
    .select('section')
    .eq('student_id', userId)
    .maybeSingle()
  if (error) throw error
  return data?.section?.trim() || null
}

export async function loadDashboardEvents(today: string) {
  const { data, error } = await supabase.from('institutional_events').select('*')
    .gte('event_date', today)
    .order('event_date', { ascending: true })
    .order('start_time', { ascending: true })
    .order('id', { ascending: true })
    .limit(10)
  if (error) throw error
  return (data ?? []) as InstitutionEvent[]
}

export async function loadStudentDashboardProjects(userId: string) {
  const [memberships, owned] = await Promise.all([
    supabase.from('project_members').select('project_id').eq('user_id', userId),
    supabase.from('projects').select('id, name').eq('created_by', userId).is('archived_at', null),
  ])
  if (memberships.error || owned.error) throw memberships.error ?? owned.error
  const ids = Array.from(new Set([
    ...(memberships.data ?? []).map(member => member.project_id).filter(Boolean),
    ...(owned.data ?? []).map(project => project.id).filter(Boolean),
  ])) as string[]
  if (!ids.length) return []
  const [projects, tasks, members] = await Promise.all([
    supabase.from('projects').select('id, name').in('id', ids).is('archived_at', null).order('created_at', { ascending: true }),
    supabase.from('tasks').select('project_id, status').in('project_id', ids),
    supabase.from('project_members').select('project_id, user_id').in('project_id', ids),
  ])
  if (projects.error || tasks.error || members.error) throw projects.error ?? tasks.error ?? members.error
  const memberRows = (members.data ?? []) as Array<{ project_id: string | null; user_id: string | null }>
  const profiles = await getProfiles(memberRows.map(member => member.user_id))
  return getDashboardGroupProjects(projects.data ?? [], tasks.data ?? [], memberRows, profiles)
}
