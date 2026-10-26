import { supabase } from '../../lib/supabase'
import { ASSIGNMENT_FILE_TYPES, validateAssignmentFiles, type AssignmentAttachment } from './assignmentAttachments'

export async function uploadAssignmentFile(taskId: string, file: File, signal: AbortSignal, progress: (loaded: number, total: number) => void, purpose: 'submission' | 'instruction' = 'submission'): Promise<AssignmentAttachment> {
  const invalid = validateAssignmentFiles([file])
  if (invalid) throw new Error(invalid)
  signal.throwIfAborted()
  const contentType = ASSIGNMENT_FILE_TYPES[file.name.split('.').pop()?.toLowerCase() ?? '']
  const { data: candidate, error } = await supabase.rpc(purpose === 'instruction' ? 'begin_assignment_instruction_upload' : 'begin_assignment_upload', {
    p_task_id: taskId, p_name: file.name, p_content_type: contentType, p_size: file.size,
  })
  if (error) throw new Error(error.message)
  signal.throwIfAborted()
  const upload = candidate as AssignmentAttachment
  const signed = await supabase.storage.from('assignment-files').createSignedUploadUrl(upload.storage_path)
  if (signed.error) throw new Error(signed.error.message)
  signal.throwIfAborted()
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    const abort = () => { xhr.abort(); reject(new DOMException('Upload cancelled', 'AbortError')) }
    const finish = () => signal.removeEventListener('abort', abort)
    xhr.open('PUT', signed.data.signedUrl)
    xhr.setRequestHeader('Content-Type', contentType)
    xhr.setRequestHeader('x-upsert', 'false')
    xhr.timeout = 120000
    xhr.upload.onprogress = event => progress(event.loaded, file.size)
    xhr.onload = () => { finish(); if (xhr.status >= 200 && xhr.status < 300) resolve(); else reject(new Error('File upload failed. Please retry.')) }
    xhr.onerror = xhr.ontimeout = () => { finish(); reject(new Error('File upload failed. Check your connection and retry.')) }
    xhr.onabort = () => { finish(); reject(new DOMException('Upload cancelled', 'AbortError')) }
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) abort()
    else xhr.send(file)
  })
  return upload
}

export function uploadInstructionFile(taskId: string, file: File, signal: AbortSignal, progress: (loaded: number, total: number) => void) {
  return uploadAssignmentFile(taskId, file, signal, progress, 'instruction')
}

export async function saveInstructionFiles(input: { taskId: string; expectedUpdatedAt: string; attachmentIds: string[]; operationId: string }): Promise<{ updated_at: string }> {
  const { data, error } = await supabase.rpc('set_assignment_instruction_files', {
    p_task_id: input.taskId, p_expected_updated_at: input.expectedUpdatedAt, p_attachment_ids: input.attachmentIds, p_operation_id: input.operationId,
  })
  if (error) throw new Error(error.message)
  if (!data?.updated_at) throw new Error('File confirmation is unavailable. Retry the same save when connected.')
  return data as { updated_at: string }
}

export async function getAssignmentDownload(attachmentId: string): Promise<string> {
  const { data, error } = await supabase.from('assignment_uploads').select('storage_path, original_name').eq('id', attachmentId).single()
  if (error) throw new Error('File access is unavailable. Check your course access and retry.')
  const result = await supabase.storage.from('assignment-files').createSignedUrl(data.storage_path, 60, { download: data.original_name })
  if (result.error) throw new Error(result.error.message)
  return result.data.signedUrl
}
