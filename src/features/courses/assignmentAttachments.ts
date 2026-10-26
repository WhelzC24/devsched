export const ASSIGNMENT_FILE_LIMIT = 10 * 1024 * 1024
export const ASSIGNMENT_FILE_TYPES: Record<string, string> = {
  pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
}
export function validateAssignmentFiles(files: File[]): string | null {
  if (files.length > 5) return 'Choose at most five files.'
  for (const file of files) {
    if (file.size === 0) return `${file.name} is empty.`
    if (file.size > ASSIGNMENT_FILE_LIMIT) return `${file.name} exceeds 10 MB.`
    const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
    const expected = ASSIGNMENT_FILE_TYPES[extension]
    if (!expected || (file.type && file.type !== expected)) return `${file.name} is not a supported file type.`
  }
  return null
}

export type AssignmentAttachment = {
  id: string; task_id: string; student_id: string | null; submission_id: string | null
  purpose?: 'submission' | 'instruction'; instruction_attached_at?: string | null
  storage_path: string; original_name: string; content_type: string; size_bytes: number
}
