import { describe, expect, it } from 'vitest'
import { isTaskInRoleWorkload, taskScope, taskScopeLabel } from './taskScope'

const personal = { project_id: null, section_id: null, created_by: 'instructor-1', assigned_to: null }
const assignment = { project_id: null, section_id: 'section-1', created_by: 'instructor-1', assigned_to: null }
const project = { project_id: 'project-1', section_id: null, created_by: 'leader-1', assigned_to: 'student-1' }

describe('taskScope', () => {
  it.each([
    [personal, 'personal', 'Personal Task'],
    [assignment, 'course_assignment', 'Course Assignment'],
    [project, 'project', 'Project Task'],
  ] as const)('classifies one scope', (task, scope, label) => {
    expect(taskScope(task)).toBe(scope)
    expect(taskScopeLabel(task)).toBe(label)
  })

  it('keeps an instructor personal workload private and personal-only', () => {
    const actor = { id: 'instructor-1', role: 'instructor' as const }
    expect(isTaskInRoleWorkload(personal, actor)).toBe(true)
    expect(isTaskInRoleWorkload(assignment, actor)).toBe(false)
    expect(isTaskInRoleWorkload(project, actor)).toBe(false)
  })

  it('includes student work only when owned or assigned', () => {
    const actor = { id: 'student-1', role: 'student' as const }
    expect(isTaskInRoleWorkload({ ...personal, created_by: 'student-1' }, actor)).toBe(true)
    expect(isTaskInRoleWorkload(assignment, actor)).toBe(true)
    expect(isTaskInRoleWorkload(project, actor)).toBe(true)
    expect(isTaskInRoleWorkload({ ...project, assigned_to: 'student-2' }, actor)).toBe(false)
  })
})
