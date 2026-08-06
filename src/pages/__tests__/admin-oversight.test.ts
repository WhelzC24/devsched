import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const testDir = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(testDir, '../../..')

function source(path: string) {
  return readFileSync(resolve(projectRoot, path), 'utf8')
}

describe('admin thesis oversight', () => {
  it('adds admin navigation and dashboard tabs for course and project oversight', () => {
    const layout = source('src/components/Layout.tsx')
    const dashboard = source('src/pages/AdminDashboard.tsx')

    expect(layout).toContain('Course Oversight')
    expect(layout).toContain('Project Oversight')
    expect(dashboard).toContain("id: 'courses'")
    expect(dashboard).toContain("id: 'projects'")
    expect(dashboard).toContain('<CoursesOversightTab />')
    expect(dashboard).toContain('<ProjectsOversightTab />')
  })

  it('summarizes native course workspace data for administrators', () => {
    const courses = source('src/pages/admin/CoursesOversightTab.tsx')

    expect(courses).toContain('Course Oversight')
    expect(courses).toContain("supabase.from('course_sections')")
    expect(courses).toContain("supabase.from('enrollments')")
    expect(courses).toContain("supabase.from('course_posts')")
    expect(courses).toContain("supabase.from('course_materials')")
    expect(courses).toContain("supabase.from('assignment_submissions')")
    expect(courses).toContain('Open Workspace')
  })

  it('lets admins manage official course sections, handled instructors, and enrollment rosters', () => {
    const courses = source('src/pages/admin/CoursesOversightTab.tsx')
    const migration = source('supabase/migrations/20260721_001_official_course_section_management.sql')
    const policyMigration = source('supabase/migrations/20260721_002_deduplicate_official_course_policies.sql')
    const instructorStudents = source('src/pages/instructor/StudentsTab.tsx')

    expect(courses).toContain('Add Official Course Section')
    expect(courses).toContain('Instructor-created workspaces')
    expect(courses).toContain("const SECTION_OPTIONS = ['Block A', 'Block B'] as const")
    expect(courses).toContain('Select section')
    expect(courses).toContain('Class Code:')
    expect(courses).toContain('Handled by instructor')
    expect(courses).toContain('Save Official Details')
    expect(courses).toContain('Remove')
    expect(courses).toContain('Enroll')
    expect(courses).toContain('Student removed from section')
    expect(courses).toContain("supabase.from('course_sections').insert")
    expect(courses).toContain("supabase.from('course_sections')")
    expect(courses).toContain("supabase.from('enrollments')")
    expect(migration).toContain('year_level text')
    expect(migration).toContain('section text')
    expect(source('supabase/migrations/20260724_005_deduplicate_course_workspace_insert_policy.sql')).toContain('course_sections_insert_admin_or_instructor_workspace')
    expect(policyMigration).toContain('admins_update_course_sections')
    expect(policyMigration).toContain('admins_delete_course_sections')
    expect(policyMigration).toContain('drop policy if exists admins_manage_enrollments')
    expect(migration).toContain('drop policy if exists "Instructors can manage course sections"')
    expect(source('supabase/migrations/20260721_005_native_course_class_codes.sql')).toContain('join_course_by_code')
    expect(source('supabase/migrations/20260721_006_course_class_code_generation.sql')).toContain('set_course_section_class_code')
    expect(source('supabase/migrations/20260724_004_instructor_created_course_workspaces.sql')).toContain('source text not null default')
    expect(source('supabase/migrations/20260724_004_instructor_created_course_workspaces.sql')).toContain('created_by uuid references public.profiles')
    expect(courses).toContain("supabase.rpc('get_course_class_code'")
    expect(courses).not.toContain("select('id, code, name, instructor_id, year_level, section, class_code')")
    expect(instructorStudents).toContain('Admins manage official enrollments')
    expect(instructorStudents).not.toContain('supabase.auth.signUp')
  })

  it('keeps high-risk authorization fixes in the database layer', () => {
    const migration = source('supabase/migrations/20260724_001_fix_high_priority_authorization_bugs.sql')

    expect(migration).toContain('prevent_profile_role_escalation')
    expect(migration).toContain('Only administrators can change account roles')
    expect(migration).toContain('revoke all on function public.prevent_profile_role_escalation()')
    expect(migration).toContain('join public.course_sections cs on cs.id = p.section_id')
    expect(migration).toContain('and cs.instructor_id = (select auth.uid())')
    expect(migration).toContain('project_id is not null')
    expect(migration).toContain('and private.can_manage_project(project_id)')
    expect(migration).toContain('get_course_class_code')
    expect(migration).toContain('revoke select on public.course_sections from authenticated, anon')
    expect(migration).toContain('grant select (id, name, code, instructor_id, created_at, year_level, section)')
  })

  it('summarizes native project workspace data for administrators', () => {
    const projects = source('src/pages/admin/ProjectsOversightTab.tsx')

    expect(projects).toContain('Project Oversight')
    expect(projects).toContain("supabase.from('projects')")
    expect(projects).toContain("supabase.from('project_members')")
    expect(projects).toContain("supabase.from('project_comments')")
    expect(projects).toContain("supabase.from('project_activity')")
    expect(projects).toContain('Open Workspace')
  })

  it('imports bulk schedule CSV uploads into real institutional events', () => {
    const dashboard = source('src/pages/AdminDashboard.tsx')
    const schedule = source('src/pages/admin/ScheduleTab.tsx')

    // The upload must actually parse and persist, not just toast.
    expect(dashboard).toContain('function parseCsv')
    expect(dashboard).toContain('importScheduleFile')
    expect(dashboard).toContain("supabase.from('institutional_events').insert")
    // Passive loads use the local session, never the network-backed getUser.
    expect(dashboard).toContain('supabase.auth.getSession()')
    expect(dashboard).not.toContain('supabase.auth.getUser()')
    // Drag-and-drop must read the dropped file instead of only toasting.
    expect(schedule).toContain('e.dataTransfer.files')
    // History is real events, not fabricated upload rows.
    expect(schedule).toContain('Recently Added Events')
    expect(schedule).not.toContain('Upload History')
  })

  it('keeps the admin user directory free of fabricated course data', () => {
    const users = source('src/pages/admin/UsersTab.tsx')

    // Real decrypted profile fields, not a hardcoded role ternary.
    expect(users).toContain('departmentLabel')
    expect(users).toContain("headerName: 'Department'")
    expect(users).not.toContain('BSCS')
    expect(users).not.toContain('IT Dept')
    // The dead per-row button that opened the admin's own profile is gone.
    expect(users).not.toContain("navigate('/profile')")
    // CSV export escapes separators so names containing commas cannot corrupt columns.
    expect(users).toContain('function csvRow')
  })

  it('does not offer announcement scheduling that sends immediately', () => {
    const announcements = source('src/pages/admin/AnnouncementsTab.tsx')

    expect(announcements).toContain('Send Now')
    expect(announcements).not.toContain('scheduleDate')
    expect(announcements).not.toContain('Schedule Broadcast')
  })

  it('reports true audit log totals without a network-backed auth wrapper', () => {
    const audit = source('src/pages/admin/AuditLogsTab.tsx')

    // Total comes from a real count query, not the capped page length.
    expect(audit).toContain("count: 'exact'")
    expect(audit).toContain('totalEvents')
    // A transient auth fetch must not be able to hang the tab forever.
    expect(audit).not.toContain('supabase.auth.getUser()')
    expect(audit).toContain('.finally(')
  })

  it('derives admin overview status from real data', () => {
    const overview = source('src/pages/admin/OverviewTab.tsx')

    // "Active Students" counts real distinct enrollments, not every student profile.
    expect(overview).toContain('enrolledStudents')
    expect(overview).toContain("supabase.from('enrollments')")
    // Service worker state is probed; the unverifiable SSL row is gone.
    expect(overview).toContain('serviceWorker')
    expect(overview).not.toContain('SSL Certificate')
  })
})
