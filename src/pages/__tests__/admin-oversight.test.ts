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

  it('summarizes native project workspace data for administrators', () => {
    const projects = source('src/pages/admin/ProjectsOversightTab.tsx')

    expect(projects).toContain('Project Oversight')
    expect(projects).toContain("supabase.from('projects')")
    expect(projects).toContain("supabase.from('project_members')")
    expect(projects).toContain("supabase.from('project_comments')")
    expect(projects).toContain("supabase.from('project_activity')")
    expect(projects).toContain('Open Workspace')
  })
})
