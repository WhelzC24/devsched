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
    expect(text).toContain('Student demo')
    expect(text).toContain('Instructor demo')
    expect(text).toContain('Admin demo')
    expect(text).toContain('visual.student@bisu.edu.ph')
    expect(text).toContain('visual.instructor@bisu.edu.ph')
    expect(text).toContain('visual.admin@bisu.edu.ph')
  })

  it('uses the real event_date column for institutional events', () => {
    const text = source('src/pages/AdminDashboard.tsx')

    expect(text).not.toContain("order('date'")
    // CSV import inserts into the real event_date column.
    expect(text).toContain('event_date: date,')
    // The Recently Added Events history shows newest imports first.
    expect(text).toContain(".order('created_at', { ascending: false })")
  })

  it('keeps admin institutional event deletion available in calendar and RLS', () => {
    const calendar = source('src/components/AcademicCalendar.tsx')
    const migration = source('supabase/migrations/20260719_002_deduplicate_institutional_event_policies.sql')

    expect(calendar).toContain('handleDeleteEvent')
    expect(calendar).toContain("showDelete && ev.kind === 'event'")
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

  it('keeps the priority matrix honest about its deterministic sorting rule', () => {
    const matrix = source('src/pages/PriorityMatrix.tsx')

    expect(matrix).toContain("t.status !== 'completed'")
    expect(matrix).toContain("t.status !== 'cancelled'")
    expect(matrix).toContain('Due within 3 days or overdue')
    expect(matrix).toContain('High or Critical priority')
    expect(matrix).toContain('Due today')
    expect(matrix).not.toContain('drag to override')
    expect(matrix).not.toContain('Weight 40%')
    expect(matrix).not.toContain('effort hours')
    expect(matrix).not.toContain('Scoring Formula')
  })

  it('keeps Resources backed by a real private bucket with no fake link saving', () => {
    const resources = source('src/pages/Resources.tsx')
    const migration = source('supabase/migrations/20260730_003_resources_storage_bucket.sql')

    expect(migration).toContain("values ('resources', 'resources', false)")
    expect(migration).toContain("on storage.objects for select to authenticated")
    expect(migration).toContain("on storage.objects for insert to authenticated")
    expect(migration).toContain("on storage.objects for delete to authenticated")
    expect(migration).toContain("(storage.foldername(name))[1] = (select auth.uid())::text")
    expect(resources).toContain("createSignedUrl(")
    expect(resources).toContain(".list(userId")
    // Uploads must still land in the signed-in user's own folder, which is what the RLS
    // policy keys on. This previously asserted a `${Date.now()}` path; that timestamp was
    // removed because it was what the user saw in the file list — the folder prefix is the
    // part that actually matters here, and the name after it is now the user's own.
    expect(resources).toContain("`${user.id}/${stored.name}`")
    expect(resources).not.toContain("toast.success('Link saved'")
    expect(resources).not.toContain('getPublicUrl')
    expect(resources).not.toContain('Link URL to Task')
  })

  it('counts all RLS-visible tasks in student Progress', () => {
    const progress = source('src/pages/Progress.tsx')

    expect(progress).toContain("from('tasks')")
    expect(progress).not.toContain('created_by.eq.${user.id}')
    expect(progress).not.toContain("eq('created_by', user.id)")
  })

  it('keeps Preferences limited to working settings only', () => {
    const preferences = source('src/pages/Preferences.tsx')

    expect(preferences).toContain("id: 'dark'")
    expect(preferences).not.toContain("id: 'notifications'")
    expect(preferences).not.toContain("id: 'digest'")
    expect(preferences).not.toContain("id: 'compact'")
    expect(preferences).not.toContain('Email notifications')
    expect(preferences).not.toContain('Weekly digest')
  })

  it('keeps Profile free of unfinished photo upload placeholders', () => {
    const profile = source('src/pages/Profile.tsx')

    expect(profile).not.toContain('coming soon')
    expect(profile).not.toContain('Change profile photo')
    expect(profile).not.toContain('Camera')
  })

  it('scopes instructor student lists to handled sections with real stats', () => {
    const studentsTab = source('src/pages/instructor/StudentsTab.tsx')

    expect(studentsTab).toContain(".eq('instructor_id', userId)")
    expect(studentsTab).toContain('Handled Students')
    expect(studentsTab).toContain('Handled Sections')
    expect(studentsTab).toContain('overdue')
    expect(studentsTab).not.toContain("navigate('/profile')")
    expect(studentsTab).not.toContain('Use the section chips to filter')
    expect(studentsTab).not.toContain("toast.info('Use the section chips")
  })

  it('keeps the instructor workload overview honest and handled-section scoped', () => {
    const overview = source('src/pages/instructor/StudentTableOverview.tsx')

    expect(overview).toContain(".eq('instructor_id', userId)")
    expect(overview).toContain('Heavy Week')
    expect(overview).toContain('Busy')
    expect(overview).toContain('On Track')
    expect(overview).not.toContain('Last Active')
    expect(overview).not.toContain("'Overdue'")
    expect(overview).not.toContain('lastActive')
  })

  it('keeps legacy instructor assignment and project tabs out of the app', () => {
    const dashboard = source('src/pages/InstructorDashboard.tsx')

    expect(dashboard).not.toContain('AssignmentsTab')
    expect(dashboard).not.toContain('ProjectsTab')
    expect(dashboard).toContain('CourseScopedWorkNotice')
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

  it('enforces 6-digit student ID format in UI and database writes', () => {
    const auth = source('src/pages/Auth.tsx')
    const profile = source('src/pages/Profile.tsx')
    const layout = source('src/components/Layout.tsx')
    const migration = source('supabase/migrations/20260730_001_enforce_six_digit_student_ids.sql')

    expect(auth).toContain("/^\\d{6}$/.test(normalizedStudentId)")
    expect(auth).toContain('Student ID must be exactly 6 digits, e.g. 717224.')
    expect(auth).toContain('placeholder="e.g., 717224"')
    expect(auth).toContain("setStudentId(e.target.value.replace(/\\D/g, '').slice(0, 6))")
    expect(profile).toContain("/^\\d{6}$/.test(normalizedStudentId)")
    expect(profile).toContain('placeholder="e.g. 717224"')
    expect(profile).toContain('Use the official 6-digit student ID format.')
    expect(profile).toContain("window.dispatchEvent(new Event('devsched-profile-updated'))")
    expect(layout).toContain('Set up your Student ID')
    expect(layout).toContain("window.addEventListener('devsched-profile-updated', loadStudentIdStatus)")
    expect(layout).toContain("!/^\\d{6}$/.test(profile?.student_id ?? '')")
    expect(migration).toContain("new.student_id !~ '^\\d{6}$'")
    expect(migration).toContain('Student ID must be exactly 6 digits')
  })

  it('does not expose third-party API sync in the instructor portal', () => {
    const layout = source('src/components/Layout.tsx')
    const instructorDashboard = source('src/pages/InstructorDashboard.tsx')

    expect(layout).not.toContain('Google Classroom')
    expect(layout).not.toContain('tab=classroom')
    expect(instructorDashboard).not.toContain('ClassroomTab')
  })
})
