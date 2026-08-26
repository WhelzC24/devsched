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
      { id: 'project-a', name: 'Capstone Board', progress: 50, color: 'coral', members: 2, memberFaces: [] },
      { id: 'project-b', name: 'Research Sprint', progress: 0, color: 'warning', members: 1, memberFaces: [] },
    ])
  })

  it('resolves member faces from profiles, and keeps the count when one cannot be read', () => {
    const [project] = getDashboardGroupProjects(
      [{ id: 'project-a', name: 'Capstone Board' }],
      [],
      [
        { project_id: 'project-a', user_id: 'user-1' },
        { project_id: 'project-a', user_id: 'user-2' },
        // No profile for this one — RLS can hide a member's profile from a peer.
        { project_id: 'project-a', user_id: 'user-3' },
      ],
      new Map([
        ['user-1', { full_name: 'Rasie Magallen', avatar_url: 'https://example.test/rasie.jpg' }],
        // Falls back to the email local part having no name, and to no picture.
        ['user-2', { full_name: null, email: 'wlaniba330@bisu.edu.ph', avatar_url: null }],
      ]),
    )

    // The unreadable member still counts, so "3 members" stays truthful next to two faces.
    expect(project.members).toBe(3)
    expect(project.memberFaces).toEqual([
      { name: 'Rasie Magallen', initials: 'RM', avatarUrl: 'https://example.test/rasie.jpg' },
      { name: 'wlaniba330@bisu.edu.ph', initials: 'W', avatarUrl: null },
    ])
  })

  it('handles projects with no tasks as zero progress', () => {
    const [project] = getDashboardGroupProjects(
      [{ id: 'empty-project', name: 'Empty Project' }],
      [],
      [],
    )

    expect(project).toMatchObject({ progress: 0, color: 'warning', members: 0 })
  })
})
