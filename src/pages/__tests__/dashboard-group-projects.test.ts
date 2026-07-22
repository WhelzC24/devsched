import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { getDashboardGroupProjects } from '../dashboardGroupProjects'

const testDir = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(testDir, '../../..')

describe('dashboard group project progress', () => {
  it('keeps the student dashboard focused on next actions', () => {
    const dashboard = readFileSync(resolve(projectRoot, 'src/pages/Dashboard.tsx'), 'utf8')

    expect(dashboard).toContain('What Needs Attention')
    expect(dashboard).toContain('Your next course assignments and project tasks')
    expect(dashboard).toContain('Open Course')
    expect(dashboard).toContain('Open Project')
    expect(dashboard).toContain('You’re all caught up.')
  })

  it('computes progress from completed project tasks', () => {
    const projects = [
      { id: 'project-a', name: 'Capstone Board' },
      { id: 'project-b', name: 'Research Sprint' },
    ]

    const progress = getDashboardGroupProjects(
      projects,
      [
        { project_id: 'project-a', status: 'completed' },
        { project_id: 'project-a', status: 'completed' },
        { project_id: 'project-a', status: 'in_progress' },
        { project_id: 'project-a', status: 'todo' },
        { project_id: 'project-b', status: 'todo' },
      ],
      [
        { project_id: 'project-a' },
        { project_id: 'project-a' },
        { project_id: 'project-b' },
      ],
    )

    expect(progress).toEqual([
      { id: 'project-a', name: 'Capstone Board', progress: 50, color: 'bg-accent-light', members: 2 },
      { id: 'project-b', name: 'Research Sprint', progress: 0, color: 'bg-amber', members: 1 },
    ])
  })

  it('handles projects with no tasks as zero progress', () => {
    const [project] = getDashboardGroupProjects(
      [{ id: 'empty-project', name: 'Empty Project' }],
      [],
      [],
    )

    expect(project).toMatchObject({ progress: 0, color: 'bg-amber', members: 0 })
  })
})
