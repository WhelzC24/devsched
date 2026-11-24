import { supabase } from '../../lib/supabase'
import { insertCreatedRecord } from '../../lib/createRecord'
import { ASSIGNMENT_FILE_TYPES, validateAssignmentFiles } from './assignmentAttachments'

const bucketId = 'course-material-files'

export function materialLink(value: string | null, base?: string) {
  if (!value) return null
  try {
    const url = new URL(value, base)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null
  } catch {
    return null
  }
}

export async function createCourseMaterial(input: {
  id: string; sectionId: string; userId: string; title: string; description: string; url: string | null; file: File | null
}) {
  const { id, sectionId, userId, title, description, url, file } = input
  let path = null
  if (file) {
    const bucket = supabase.storage.from(bucketId)
    const invalid = validateAssignmentFiles([file])
    if (invalid) throw new Error(invalid)
    const extension = file.name.split('.').pop()!.toLowerCase()
    path = [sectionId, userId, id, extension].join('/')
    const { error } = await bucket.upload(path, file, { contentType: ASSIGNMENT_FILE_TYPES[extension], upsert: false })
    if (error) {
      // A previous request may have stored the same immutable file before its response was lost.
      const existing = await bucket.info(path)
      if (existing.error) throw new Error(error.message)
    }
  }

  await insertCreatedRecord('course_materials', {
    id, section_id: sectionId, created_by: userId, title, description: description || null,
    url, file_path: path, file_name: file?.name ?? null,
  })
}

export async function downloadCourseMaterial(path: string, filename: string) {
  const { data, error } = await supabase.storage.from(bucketId).createSignedUrl(path, 60, { download: filename })
  if (error) throw new Error(error.message)
  const link = document.createElement('a')
  link.href = data.signedUrl
  link.click()
}
