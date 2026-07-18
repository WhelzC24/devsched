import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const testDir = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(testDir, '../../..')

function source(path: string) {
  return readFileSync(resolve(projectRoot, path), 'utf8')
}

describe('native course workspace', () => {
  it('routes course cards into a native Course Workspace', () => {
    const app = source('src/App.tsx')
    const courses = source('src/pages/Courses.tsx')
    const layout = source('src/components/Layout.tsx')

    expect(app).toContain("const CourseWorkspace = lazy(() => import('./pages/CourseWorkspace'))")
    expect(app).toContain('path="courses/:courseId"')
    expect(courses).toContain('Open Workspace')
    expect(courses).toContain('to={`/courses/${course.id}`}')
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

    expect(workspace).not.toContain('classroom.googleapis.com')
    expect(workspace).not.toContain('VITE_GOOGLE_CLIENT_ID')
  })

  it('keeps instructor course creation flows inside the native workspace', () => {
    const workspace = source('src/pages/CourseWorkspace.tsx')

    expect(workspace).toContain('Publish Post')
    expect(workspace).toContain('Add Material')
    expect(workspace).toContain('Create Assignment')
    expect(workspace).toContain('Assignment title')
    expect(workspace).toContain('Assignment instructions')
    expect(workspace).toContain('Assignment due date')
  })
})
