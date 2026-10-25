export type ProjectActorRole = 'student' | 'instructor' | 'admin'

export type ProjectCapabilityInput = {
  actorRole: ProjectActorRole
  isResponsibleInstructor: boolean
  isLegacyInstructorCreator: boolean
  isStudentLeader: boolean
  isStudentMember: boolean
  isIndividualOwner: boolean
  isCourseProject: boolean
  archived: boolean
  inactive: boolean
  submissionState?: 'in_progress' | 'submitted'
}

export type ProjectCapabilities = {
  canView: boolean
  canComment: boolean
  canAnnounce: boolean
  canCreateTask: boolean
  canAssignTask: boolean
  canMoveAnyTask: boolean
  canMoveAssignedTask: boolean
  canManageMembersInWorkspace: boolean
  canTransferLeadership: boolean
  canAdministerFromCourse: boolean
  canSubmit: boolean
  canUnsubmit: boolean
}

type ProjectTaskAuthorityInput = {
  created_by: string | null
  assigned_to: string | null
}

export function projectCapabilities(input: ProjectCapabilityInput): ProjectCapabilities {
  const isAdmin = input.actorRole === 'admin'
  const isStudentWorkManager = input.actorRole === 'student'
    && (input.isStudentLeader || input.isIndividualOwner)
  const canView = isAdmin
    || input.isResponsibleInstructor
    || input.isLegacyInstructorCreator
    || input.isStudentMember
    || isStudentWorkManager
  const activeStudentWork = isStudentWorkManager && !input.archived && !input.inactive
  const submitted = input.submissionState === 'submitted'
  const activeAssignedStudentWork = input.actorRole === 'student'
    && input.isStudentMember
    && !input.archived
    && !input.inactive
    && !submitted

  return {
    canView,
    canComment: canView,
    canAnnounce: isAdmin || input.isResponsibleInstructor || input.isLegacyInstructorCreator,
    canCreateTask: activeStudentWork && !submitted,
    canAssignTask: activeStudentWork && !submitted,
    canMoveAnyTask: activeStudentWork && !submitted,
    canMoveAssignedTask: activeAssignedStudentWork,
    canManageMembersInWorkspace: activeStudentWork && input.isStudentLeader && !input.isIndividualOwner && !input.isCourseProject,
    canTransferLeadership: activeStudentWork && input.isStudentLeader && !input.isIndividualOwner,
    canAdministerFromCourse: isAdmin || input.isResponsibleInstructor,
    canSubmit: activeStudentWork && !submitted,
    canUnsubmit: activeStudentWork && submitted,
  }
}

export function canMoveProjectTask(task: ProjectTaskAuthorityInput, userId: string | undefined, capabilities: ProjectCapabilities) {
  if (!userId) return false
  return (capabilities.canMoveAnyTask && task.created_by === userId)
    || (capabilities.canMoveAssignedTask && task.assigned_to === userId)
}

export function canEditProjectTask(task: ProjectTaskAuthorityInput, userId: string | undefined, capabilities: ProjectCapabilities) {
  return Boolean(userId) && capabilities.canCreateTask && task.created_by === userId
}
