export type CourseSection = {
  name: string
  code: string | null
  year_level: string | null
  section: string | null
}

type StudentSectionRow = {
  course_sections: CourseSection | CourseSection[] | null
}

export function singleStudentSection(row: StudentSectionRow | null): CourseSection | null {
  const section = row?.course_sections ?? null
  return Array.isArray(section) ? section[0] ?? null : section
}

export function formatCourseSection(section: CourseSection) {
  return section.code ? `${section.code} - ${section.name}` : section.name
}
