import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const testDir = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(testDir, '../../..')

function source(path: string) {
  return readFileSync(resolve(projectRoot, path), 'utf8')
}

describe('mockup data removal', () => {
  it('does not keep visible course catalog mockups in source', () => {
    const text = source('src/pages/Courses.tsx')

    expect(text).not.toContain('CS 311')
    expect(text).not.toContain('Software Engineering')
    expect(text).not.toContain('Great Books')
  })

  it('does not keep visible resource library mockups in source', () => {
    const text = source('src/pages/Resources.tsx')

    expect(text).not.toContain('React Docs')
    expect(text).not.toContain('freeCodeCamp')
    expect(text).not.toContain('DevSched Repo')
  })

  it('does not keep visible project summary mockups in source', () => {
    const text = source('src/pages/Projects.tsx')

    expect(text).not.toContain('Prof. Santos')
    expect(text).not.toContain('Deadline: July 15, 2026')
    expect(text).not.toContain('68%')
  })

  it('keeps demo credentials gated to development or explicit opt-in', () => {
    const text = source('src/pages/Auth.tsx')

    expect(text).toContain("import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_CREDENTIALS === 'true'")
    expect(text).toContain('Demo Account')
    expect(text).toContain('Instructor Demo')
    expect(text).toContain('Admin Demo')
    expect(text).toContain('visual.student@bisu.edu.ph')
    expect(text).toContain('visual.instructor@bisu.edu.ph')
    expect(text).toContain('visual.admin@bisu.edu.ph')
  })

  it('orders institutional events by the real event_date column', () => {
    const text = source('src/pages/AdminDashboard.tsx')

    expect(text).not.toContain("order('date'")
    expect(text).toContain("order('event_date'")
  })

  it('keeps admin institutional event deletion available in calendar and RLS', () => {
    const calendar = source('src/components/AcademicCalendar.tsx')
    const migration = source('supabase/migrations/20260719_002_deduplicate_institutional_event_policies.sql')

    expect(calendar).toContain('handleDeleteEvent')
    expect(calendar).toContain('showDelete && !ev.id.toString().startsWith')
    expect(migration).toContain('Users and admins can delete institutional events')
    expect(migration).toContain("profiles.role = 'admin'")
  })

  it('keeps Drizzle out of the browser task data path', () => {
    const hook = source('src/hooks/useTasks.ts')
    const pkg = source('package.json')

    expect(hook).toContain("import { supabase } from '../lib/supabase'")
    expect(hook).not.toContain('TasksRepository')
    expect(hook).not.toContain('drizzle')
    expect(pkg).not.toContain('drizzle-orm')
    expect(pkg).not.toContain('drizzle-kit')
    expect(pkg).not.toContain('postgres-js')
  })

  it('loads editable profile PII through the decrypted profile RPC', () => {
    const text = source('src/pages/Profile.tsx')
    const migration = source('supabase/migrations/20260726_001_encrypt_profile_pii_with_vault_key.sql')

    expect(text).toContain('getCurrentProfile()')
    expect(text).toContain('setFullName(profileData.full_name || userFullName)')
    expect(text).not.toContain(".select('full_name, department, student_id, year_level, created_at')")
    expect(migration).toContain('devsched_profile_pii_key')
    expect(migration).toContain('cipher-algo=aes256')
    expect(migration).toContain('full_name_encrypted bytea')
    expect(migration).toContain('email_encrypted bytea')
    expect(migration).toContain('get_current_profile_decrypted')
    expect(source('supabase/migrations/20260726_002_revoke_anon_profile_decryption_rpcs.sql')).toContain('revoke all on function public.get_profiles_decrypted(uuid[]) from public, anon')
  })

  it('keeps student profile course, year, and section labels separate', () => {
    const profile = source('src/pages/Profile.tsx')
    const layout = source('src/components/Layout.tsx')

    expect(profile).toContain("label: role === 'student' ? 'Course' : 'Department'")
    expect(profile).toContain("{ label: 'Year', value: studentSection?.year_level || yearLevel || '—' }")
    expect(profile).toContain("{ label: 'Section', value: studentSection?.section || '—' }")
    expect(profile).toContain("const SECTION_OPTIONS = ['Block A', 'Block B'] as const")
    expect(profile).toContain('Admins manage official section assignment.')
    expect(layout).toContain('Course: {courseName(studentSection)}')
    expect(layout).toContain("Year: {studentSection.year_level || 'No year'}")
    expect(layout).toContain("Section: {studentSection.section || 'No section'}")
    expect(layout).not.toContain("'3B · Computer Science'")
  })

  it('uses the shared recent alerts card on student and instructor dashboards', () => {
    const studentDashboard = source('src/pages/Dashboard.tsx')
    const instructorDashboard = source('src/pages/instructor/DashboardTab.tsx')
    const recentAlertsCard = source('src/pages/RecentAlertsCard.tsx')

    expect(studentDashboard).toContain('<RecentAlertsCard search={search} />')
    expect(instructorDashboard).toContain('<RecentAlertsCard search={search} />')
    expect(recentAlertsCard).toContain('Recent Alerts')
    expect(recentAlertsCard).toContain('getRecentAlerts(notifications)')
  })

  it('computes dashboard group project progress from real project tasks and members', () => {
    const dashboard = source('src/pages/Dashboard.tsx')
    const helper = source('src/pages/dashboardGroupProjects.ts')

    expect(dashboard).toContain(".from('project_members')")
    expect(dashboard).toContain(".from('tasks')")
    expect(dashboard).toContain('getDashboardGroupProjects')
    expect(dashboard).not.toContain('p.progress as number')
    expect(dashboard).not.toContain('member_count')
    expect(helper).toContain("task.status === 'completed'")
  })

  it('builds priority matrix filters from real task courses', () => {
    const matrix = source('src/pages/PriorityMatrix.tsx')

    expect(matrix).toContain('new Set(myTasks.map(taskContextLabel))')
    expect(matrix).toContain("return ['All Tasks', ...contexts]")
    expect(matrix).not.toContain("return ['All Courses'")
    expect(matrix).not.toContain("{ label: 'DCIT 50' }")
    expect(matrix).not.toContain("{ label: 'DCIT 23' }")
    expect(matrix).not.toContain("{ label: 'Research' }")
  })

  it('does not use loose task course text for student workload filters', () => {
    const tasks = source('src/pages/Tasks.tsx')
    const progress = source('src/pages/Progress.tsx')
    const instructorDashboard = source('src/pages/instructor/DashboardTab.tsx')

    expect(tasks).toContain('taskContextLabel')
    expect(tasks).not.toContain('formData.course')
    expect(tasks).not.toContain('options.course')
    expect(tasks).not.toContain('task.course ||')
    expect(progress).toContain('Workload Breakdown')
    expect(progress).toContain('taskContextLabel(t)')
    expect(progress).not.toContain(".select('status, course')")
    expect(instructorDashboard).toContain("'Context'")
    expect(instructorDashboard).toContain('taskContextLabel(t)')
  })

  it('creates personal tasks with the authenticated user and due date option', () => {
    const hook = source('src/hooks/useTasks.ts')
    const tasks = source('src/pages/Tasks.tsx')

    expect(hook).toContain('await supabase.auth.getSession()')
    expect(hook).toContain('const createdBy = options?.createdBy ?? session?.user.id')
    expect(hook).toContain(".insert(mapCreateOptions(title, { ...options, createdBy }))")
    expect(tasks).toContain('options.dueDate = formData.due_date')
    expect(tasks).not.toContain('options.due_date = formData.due_date')
  })

  it('keeps public registration student-only', () => {
    const auth = source('src/pages/Auth.tsx')
    const useAuth = source('src/hooks/useAuth.ts')
    const migration = source('supabase/migrations/20260729_002_force_public_signup_student_role.sql')

    expect(auth).toContain("const [signupStep, setSignupStep] = useState<'form' | 'student-id'>('form')")
    expect(auth).toContain('const updates: Record<string, unknown> = { onboarding_completed: true }')
    expect(auth).toContain('Public registration creates student accounts only')
    expect(auth).toContain('Create a student account. Admin and instructor accounts are provisioned by the school.')
    expect(useAuth).toContain("data?.role === 'student' && data?.onboarding_completed === false")
    expect(auth).not.toContain('Pick your role')
    expect(auth).not.toContain("setSignupStep('role')")
    expect(auth).not.toContain('setSelectedRole')
    expect(auth).not.toContain('role: selectedRole')
    expect(auth).not.toContain("role: 'student', onboarding_completed")
    expect(auth).not.toContain('Back to role selection')
    expect(migration).toContain("'student'")
    expect(migration).not.toContain("raw_user_meta_data->>'role'")
  })

  it('does not expose third-party API sync in the instructor portal', () => {
    const layout = source('src/components/Layout.tsx')
    const instructorDashboard = source('src/pages/InstructorDashboard.tsx')

    expect(layout).not.toContain('Google Classroom')
    expect(layout).not.toContain('tab=classroom')
    expect(instructorDashboard).not.toContain('ClassroomTab')
  })
})
