import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const testDir = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(testDir, '../../..')

function source(path: string) {
  return readFileSync(resolve(projectRoot, path), 'utf8').replace(/\r\n/g, '\n')
}

describe('native course workspace', () => {
  it('routes course cards into a native Course Workspace', () => {
    const app = source('src/App.tsx')
    const courses = source('src/pages/Courses.tsx')
    const layout = source('src/components/Layout.tsx')

    expect(app).toContain("const CourseWorkspace = lazy(() => import('./pages/CourseWorkspace'))")
    expect(app).toContain('path="courses/:courseId"')
    expect(courses).toContain('Open Workspace')
    expect(courses).toContain('navigate(`/courses/${course.id}`)')
    expect(layout).toContain("label: 'Courses'")
  })

  it('implements Classroom-style course stream, materials, assignments, submissions, and roster natively', () => {
    const workspace = source('src/pages/CourseWorkspace.tsx')
    const migration = source('supabase/migrations/20260718_003_course_workspace.sql')
    const privateHelperMigration = source('supabase/migrations/20260718_004_private_course_workspace_rls_helper.sql')

    expect(workspace).toContain('Course Stream')
    expect(workspace).toContain('Materials')
    expect(workspace).toContain('Assignments')
    expect(workspace).toContain('Create Assignment')
    expect(workspace).toContain("supabase.from('tasks').insert")
    expect(workspace).toContain('section_id: courseId')
    expect(workspace).toContain('Submit Assignment')
    expect(workspace).toContain('Roster')
    expect(workspace).toContain('Native Classroom Module')
    expect(migration).toContain('create table if not exists public.course_posts')
    expect(migration).toContain('create table if not exists public.course_materials')
    expect(migration).toContain('create table if not exists public.assignment_submissions')
    expect(migration).toContain('students_view_enrolled_section_tasks')
    expect(privateHelperMigration).toContain('create schema if not exists private')
    expect(privateHelperMigration).toContain('private.is_enrolled_in_section')
    expect(privateHelperMigration).toContain('drop function if exists public.is_enrolled_in_section')
  })

  it('does not rely on Google Classroom API integration', () => {
    const workspace = source('src/pages/CourseWorkspace.tsx')
    const courses = source('src/pages/Courses.tsx')

    expect(workspace).not.toContain('classroom.googleapis.com')
    expect(workspace).not.toContain('VITE_GOOGLE_CLIENT_ID')
    expect(courses).not.toContain('classroom.googleapis.com')
  })

  it('supports native class-code enrollment without external classroom APIs', () => {
    const courses = source('src/pages/Courses.tsx')
    const workspace = source('src/pages/CourseWorkspace.tsx')

    expect(courses).toContain('Join Course')
    expect(courses).toContain("supabase.rpc('join_course_by_code'")
    expect(workspace).toContain("supabase.rpc('get_course_class_code'")
    expect(workspace).toContain('Class Code:')
    expect(workspace).not.toContain('id, name, code, year_level, section, class_code, instructor_id')
  })

  it('lets instructors create handled course workspaces natively', () => {
    const courses = source('src/pages/Courses.tsx')
    const migration = source('supabase/migrations/20260724_004_instructor_created_course_workspaces.sql')
    const dedupeMigration = source('supabase/migrations/20260724_005_deduplicate_course_workspace_insert_policy.sql')

    expect(courses).toContain('Create Course Workspace')
    expect(courses).toContain('DevSched generates the course code and class code automatically')
    expect(courses).toContain("source: 'instructor'")
    expect(courses).toContain('created_by: user.id')
    expect(courses).toContain("const SECTION_OPTIONS = ['Block A', 'Block B'] as const")
    expect(courses).not.toContain('workspaceForm.code')
    expect(courses).not.toContain('placeholder="Course code"')
    expect(source('supabase/migrations/20260724_006_generate_course_code_for_new_sections.sql')).toContain("new.code = 'DSC-' || new.class_code")
    expect(dedupeMigration).toContain('course_sections_insert_admin_or_instructor_workspace')
    expect(dedupeMigration).toContain('drop policy if exists instructors_insert_course_workspaces')
    expect(migration).toContain("source = 'instructor'")
    expect(dedupeMigration).toContain('instructor_id = (select auth.uid())')
  })

  it('keeps instructor course creation flows inside the native workspace', () => {
    const workspace = source('src/pages/CourseWorkspace.tsx')
    const layout = source('src/components/Layout.tsx')
    const instructorDashboard = source('src/pages/InstructorDashboard.tsx')

    expect(workspace).toContain('Publish Post')
    expect(workspace).toContain('Add Material')
    expect(workspace).toContain('Create Assignment')
    expect(workspace).toContain('Create for All Enrolled Students')
    expect(workspace).toContain('Create Group Project')
    expect(workspace).toContain('Assignment title')
    expect(workspace).toContain('Assignment instructions')
    expect(workspace).toContain('Assignment due date')
    expect(workspace).toContain('Project title')
    expect(workspace).toContain('Creates one separate individual workspace for each enrolled student')
    expect(workspace).toContain('Students are assigned as Owner automatically')
    expect(workspace).toContain('Select Group Leader')
    expect(workspace).toContain('project_type: projectForm.projectType')
    expect(workspace).toContain("section_id: courseId")
    expect(workspace).toContain("role: studentId === projectForm.leaderId ? 'manager' : 'member'")
    expect(workspace).toContain('roster.map(enrollment => ({')
    expect(workspace).toContain('project_type: \'individual\' as const')
    expect(workspace).toContain("role: 'manager'")
    expect(layout).not.toContain("label: 'Assignments'")
    expect(layout).not.toContain("label: 'Group Projects'")
    expect(instructorDashboard).toContain('Assignments and group projects are now managed inside each handled course')
  })

  it('shows course-scoped project progress and instructor priority signals', () => {
    const workspace = source('src/pages/CourseWorkspace.tsx')

    expect(workspace).toContain("select('project_id, status, due_date, assigned_to')")
    expect(workspace).toContain("select('project_id, user_id, role')")
    expect(workspace).toContain('getProfiles(projectMembers.map(member => member.user_id))')
    expect(workspace).toContain("select('project_id, summary, created_at')")
    expect(workspace).toContain('Priority Matrix')
    expect(workspace).toContain('Urgent course work and project progress signals')
    expect(workspace).toContain('project.progress')
    expect(workspace).toContain('project.completedTaskCount')
    expect(workspace).toContain('project.overdueTaskCount')
    expect(workspace).toContain('Owner: {project.ownerName}')
    expect(workspace).toContain('Group Leader: {project.groupLeader}')
    expect(workspace).toContain('Open Project →')
  })

  it('shows instructor-only per-student progress inside course workspace', () => {
    const workspace = source('src/pages/CourseWorkspace.tsx')

    expect(workspace).toContain('Student Progress')
    expect(workspace).toContain('Per-student assignment, project, and overdue work status')
    expect(workspace).toContain('{canTeach && (')
    expect(workspace).toContain('submittedAssignments')
    expect(workspace).toContain('missingAssignments')
    expect(workspace).toContain('averageGrade')
    expect(workspace).toContain('ownedIndividualProjects')
    expect(workspace).toContain('groupProjects')
    expect(workspace).toContain('assignedProjectTasks')
    expect(workspace).toContain('overdueProjectTasks')
    expect(workspace).toContain('Needs attention')
    expect(workspace).toContain('On track')
  })

  it('restricts course assignment task creation to handled sections', () => {
    const taskPolicyMigration = source('supabase/migrations/20260721_003_restrict_course_task_creation_to_handled_sections.sql')

    const securityFixMigration = source('supabase/migrations/20260724_001_fix_high_priority_authorization_bugs.sql')

    expect(taskPolicyMigration).toContain('section_id is null')
    expect(taskPolicyMigration).toContain('cs.instructor_id = (select auth.uid())')
    expect(taskPolicyMigration).toContain("p.role = 'admin'")
    expect(securityFixMigration).toContain('project_id is not null')
    expect(securityFixMigration).toContain('and private.can_manage_project(project_id)')
  })

  it('clears stale course workspace state before loading another course', () => {
    const workspace = source('src/pages/CourseWorkspace.tsx')

    expect(workspace).toContain('const clearWorkspace = useCallback')
    expect(workspace).toContain('setCourse(null)')
    expect(workspace).toContain('setAssignments([])')
    expect(workspace).toContain('setProjects([])')
  })

  it('refreshes course workspace data through Supabase Realtime', () => {
    const workspace = source('src/pages/CourseWorkspace.tsx')
    const hook = source('src/hooks/useRealtimeRefresh.ts')
    const migration = source('supabase/migrations/20260724_008_course_workspace_realtime.sql')

    expect(migration).toContain("'course_posts'")
    expect(migration).toContain("'course_materials'")
    expect(migration).toContain("'assignment_submissions'")
    expect(migration).toContain("'enrollments'")
    expect(migration).toContain('alter publication supabase_realtime add table public.%I')
    expect(workspace).toContain('useRealtimeRefresh({')
    expect(workspace).toContain('course-workspace:${courseId}')
    expect(workspace).toContain("table: 'course_posts'")
    expect(workspace).toContain("table: 'course_materials'")
    expect(workspace).toContain("table: 'assignment_submissions'")
    expect(workspace).toContain("table: 'enrollments'")
    expect(workspace).toContain('onRefresh: () => loadWorkspace(true)')
    expect(hook).toContain(".on(\n        'postgres_changes'")
    expect(hook).toContain('supabase.removeChannel(channel)')
  })
})
