import { expect, it } from 'vitest'
import { availableProjectStages, canEditProjectTask, canMoveProjectTask, projectCapabilities } from './projectPermissions'

it('locks submitted task work while allowing only the current student manager to unsubmit', () => {
  const input = { actorRole: 'student' as const, isResponsibleInstructor: false, isLegacyInstructorCreator: false, isStudentLeader: true, isStudentMember: true, isIndividualOwner: false, isCourseProject: true, archived: false, inactive: false, submissionState: 'submitted' as const }
  expect(projectCapabilities(input)).toMatchObject({ canCreateTask: false, canAssignTask: false, canMoveAnyTask: false, canMoveAssignedTask: false, canSubmit: false, canUnsubmit: true, canComment: true })
  expect(projectCapabilities({ ...input, isStudentLeader: false })).toMatchObject({ canUnsubmit: false, canMoveAssignedTask: false })
  expect(projectCapabilities({ ...input, actorRole: 'instructor', isStudentLeader: false, isStudentMember: false, isResponsibleInstructor: true })).toMatchObject({ canUnsubmit: false, canAnnounce: true, canComment: true })
  expect(projectCapabilities({ ...input, actorRole: 'admin', isStudentLeader: false, isStudentMember: false })).toMatchObject({ canUnsubmit: false, canAdministerFromCourse: true })
  expect(projectCapabilities({ ...input, archived: true })).toMatchObject({ canUnsubmit: false })
  expect(projectCapabilities({ ...input, submissionState: 'in_progress' })).toMatchObject({ canSubmit: true, canUnsubmit: false, canCreateTask: true })
})

it('gives an instructor oversight without project-work authority', () => {
  expect(projectCapabilities({ actorRole: 'instructor', isResponsibleInstructor: true, isLegacyInstructorCreator: false, isStudentLeader: false, isStudentMember: false, isIndividualOwner: false, isCourseProject: true, archived: false, inactive: false })).toEqual(expect.objectContaining({
    canView: true,
    canComment: true,
    canAnnounce: true,
    canCreateTask: false,
    canAssignTask: false,
    canMoveAnyTask: false,
    canMoveAssignedTask: false,
    canManageMembersInWorkspace: false,
    canTransferLeadership: false,
  }))
})

it('limits project task movement and editing to student authority', () => {
  const manager = projectCapabilities({ actorRole: 'student', isResponsibleInstructor: false, isLegacyInstructorCreator: false, isStudentLeader: true, isStudentMember: true, isIndividualOwner: false, isCourseProject: true, archived: false, inactive: false })
  const member = projectCapabilities({ actorRole: 'student', isResponsibleInstructor: false, isLegacyInstructorCreator: false, isStudentLeader: false, isStudentMember: true, isIndividualOwner: false, isCourseProject: true, archived: false, inactive: false })
  const instructor = projectCapabilities({ actorRole: 'instructor', isResponsibleInstructor: true, isLegacyInstructorCreator: false, isStudentLeader: false, isStudentMember: false, isIndividualOwner: false, isCourseProject: true, archived: false, inactive: false })
  const owned = { created_by: 'leader', assigned_to: 'member' }
  const historical = { created_by: 'instructor', assigned_to: 'member' }

  expect(canEditProjectTask(owned, 'leader', manager)).toBe(true)
  expect(canEditProjectTask(historical, 'leader', manager)).toBe(false)
  expect(canMoveProjectTask(owned, 'leader', manager)).toBe(true)
  expect(canMoveProjectTask(historical, 'leader', manager)).toBe(true)
  expect(availableProjectStages('completed', manager.canMoveAnyTask)).toContain('todo')
  expect(availableProjectStages('under_review', member.canMoveAnyTask)).toEqual(['under_review', 'completed'])
  expect(availableProjectStages('completed', member.canMoveAnyTask)).toEqual(['completed'])
  expect(canMoveProjectTask(historical, 'member', member)).toBe(true)
  expect(canMoveProjectTask(owned, 'instructor', instructor)).toBe(false)
})

it('lets a course project leader manage project work but not the official roster', () => {
  expect(projectCapabilities({ actorRole: 'student', isResponsibleInstructor: false, isLegacyInstructorCreator: false, isStudentLeader: true, isStudentMember: true, isIndividualOwner: false, isCourseProject: true, archived: false, inactive: false })).toEqual(expect.objectContaining({
    canCreateTask: true,
    canAssignTask: true,
    canManageMembersInWorkspace: false,
    canTransferLeadership: true,
    canAnnounce: false,
  }))
})

it('lets a standalone group leader add student members in the project workspace', () => {
  expect(projectCapabilities({ actorRole: 'student', isResponsibleInstructor: false, isLegacyInstructorCreator: false, isStudentLeader: true, isStudentMember: true, isIndividualOwner: false, isCourseProject: false, archived: false, inactive: false })).toEqual(expect.objectContaining({
    canManageMembersInWorkspace: true,
    canTransferLeadership: true,
  }))
})

it('keeps archived projects readable and commentable while disabling work changes', () => {
  const capabilities = projectCapabilities({ actorRole: 'student', isResponsibleInstructor: false, isLegacyInstructorCreator: false, isStudentLeader: true, isStudentMember: true, isIndividualOwner: false, isCourseProject: true, archived: true, inactive: false })
  expect(capabilities).toEqual(expect.objectContaining({
    canView: true,
    canComment: true,
    canCreateTask: false,
    canAssignTask: false,
    canMoveAnyTask: false,
    canMoveAssignedTask: false,
    canTransferLeadership: false,
  }))
  expect(canMoveProjectTask({ created_by: 'leader', assigned_to: 'member' }, 'member', capabilities)).toBe(false)
})

it('gives a legacy instructor creator oversight without student-work authority', () => {
  expect(projectCapabilities({ actorRole: 'instructor', isResponsibleInstructor: false, isLegacyInstructorCreator: true, isStudentLeader: false, isStudentMember: false, isIndividualOwner: false, isCourseProject: false, archived: false, inactive: false })).toEqual(expect.objectContaining({
    canView: true,
    canComment: true,
    canAnnounce: true,
    canCreateTask: false,
    canAssignTask: false,
    canMoveAnyTask: false,
  }))
})

it('keeps inactive project work read-only', () => {
  const capabilities = projectCapabilities({ actorRole: 'student', isResponsibleInstructor: false, isLegacyInstructorCreator: false, isStudentLeader: true, isStudentMember: true, isIndividualOwner: false, isCourseProject: true, archived: false, inactive: true })
  expect(capabilities).toEqual(expect.objectContaining({
    canView: true,
    canComment: true,
    canCreateTask: false,
    canAssignTask: false,
    canMoveAnyTask: false,
    canMoveAssignedTask: false,
  }))
  expect(canMoveProjectTask({ created_by: 'leader', assigned_to: 'member' }, 'member', capabilities)).toBe(false)
})
