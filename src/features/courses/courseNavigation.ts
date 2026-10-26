import { assignmentIdFromHash } from '../tasks/taskNavigation'

export const COURSE_SECTION_IDS = ['overview', 'assignments', 'grades', 'materials', 'projects', 'people', 'chat'] as const
export type CourseSectionId = typeof COURSE_SECTION_IDS[number]
export const PROJECT_SECTION_IDS = ['overview', 'board', 'comments', 'announcements', 'activity', 'members', 'chat'] as const
export type ProjectSectionId = typeof PROJECT_SECTION_IDS[number]

export function courseSectionFromLocation(search: string, hash: string): CourseSectionId {
  if (assignmentIdFromHash(hash)) return 'assignments'
  const section = new URLSearchParams(search).get('section')
  return COURSE_SECTION_IDS.find(id => id === section) ?? 'overview'
}

export function projectSectionFromLocation(search: string): ProjectSectionId {
  const params = new URLSearchParams(search)
  if (params.get('task')) return 'board'
  return PROJECT_SECTION_IDS.find(id => id === params.get('section')) ?? 'overview'
}

export function workspaceSectionHref(pathname: string, search: string, section: string) {
  const params = new URLSearchParams(search)
  params.set('section', section)
  params.delete('task')
  params.delete('message')
  return `${pathname}?${params.toString()}`
}
