import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const testDir = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(testDir, '../../..')

function source(path: string) {
  return readFileSync(resolve(projectRoot, path), 'utf8')
}

describe('native project workspace', () => {
  it('routes project lists into a Monday-style Project Workspace', () => {
    const app = source('src/App.tsx')
    const studentProjects = source('src/pages/Projects.tsx')
    const instructorProjects = source('src/pages/instructor/ProjectsTab.tsx')

    expect(app).toContain("const ProjectWorkspace = lazy(() => import('./pages/ProjectWorkspace'))")
    expect(app).toContain('path="projects/:projectId"')
    expect(studentProjects).toContain('Open Workspace')
    expect(studentProjects).toContain('to={`/projects/${activeTab}`}')
    expect(instructorProjects).toContain('to={`/projects/${p.id}`}')
  })

  it('implements board, assignees, comments, activity, and workload natively', () => {
    const workspace = source('src/pages/ProjectWorkspace.tsx')
    const migration = source('supabase/migrations/20260718_005_project_workspace.sql')

    expect(workspace).toContain('Project Board')
    expect(workspace).toContain('Backlog')
    expect(workspace).toContain('Doing')
    expect(workspace).toContain('Review')
    expect(workspace).toContain('Done')
    expect(workspace).toContain('Project Comments')
    expect(workspace).toContain('Team Workload')
    expect(workspace).toContain('Invite')
    expect(workspace).toContain('Add Member')
    expect(workspace).toContain("supabase.from('project_members').insert")
    expect(workspace).toContain('Activity Feed')
    expect(migration).toContain('create table if not exists public.project_comments')
    expect(migration).toContain('create table if not exists public.project_activity')
    expect(migration).toContain('private.is_project_member')
    expect(source('supabase/migrations/20260718_006_private_project_owner_trigger.sql')).toContain('private.add_project_owner_membership')
  })

  it('keeps external Monday.com API integration out of the native workspace', () => {
    const workspace = source('src/pages/ProjectWorkspace.tsx')

    expect(workspace).not.toContain('monday.com')
    expect(workspace).not.toContain('api.monday.com')
  })

  it('replaces stale project coming-soon actions with workspace links', () => {
    const studentProjects = source('src/pages/Projects.tsx')
    const instructorProjects = source('src/pages/instructor/ProjectsTab.tsx')

    expect(studentProjects).toContain('Open Board')
    expect(studentProjects).toContain('Manage Team')
    expect(studentProjects).toContain('Full Log →')
    expect(instructorProjects).toContain('Activity')
    expect(instructorProjects).toContain('to={`/projects/${p.id}`}')

    expect(studentProjects).not.toContain('CSV import parsing coming soon')
    expect(studentProjects).not.toContain('Milestone editor coming soon')
    expect(studentProjects).not.toContain('Invite feature coming soon')
    expect(studentProjects).not.toContain('Full activity log coming soon')
    expect(instructorProjects).not.toContain('Activity feed coming soon')
  })
})
