// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/react'
const mock = vi.hoisted(() => ({ rpc: vi.fn(), sign: vi.fn(), lookup: vi.fn(), download: vi.fn() }))
vi.mock('../../lib/supabase', () => ({ supabase: { rpc: mock.rpc, from: () => ({ select: () => ({ eq: () => ({ single: mock.lookup }) }) }), storage: { from: () => ({ createSignedUploadUrl: mock.sign, createSignedUrl: mock.download }) } } }))
import { getAssignmentDownload, uploadAssignmentFile, uploadInstructionFile } from './assignmentFileService'
const current: { request?: FakeRequest } = {}
class FakeRequest {
  upload = { onprogress: null as ((event: { loaded: number }) => void) | null }
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  ontimeout: (() => void) | null = null
  onabort: (() => void) | null = null
  status = 200
  open() {}
  setRequestHeader() {}
  send() { current.request = this }
  abort() { this.onabort?.() }
}
beforeEach(() => {
  current.request = undefined
  mock.rpc.mockReset().mockResolvedValue({ data: { id: 'file', storage_path: 'opaque' }, error: null })
  mock.sign.mockReset().mockResolvedValue({ data: { signedUrl: 'http://localhost/upload' }, error: null })
  vi.stubGlobal('XMLHttpRequest', FakeRequest)
})
afterEach(() => vi.unstubAllGlobals())
const file = () => new File(['%PDF-1.4'], 'work.pdf', { type: 'application/pdf' })
it('downloads private files with their original usable filename', async () => {
  mock.lookup.mockResolvedValue({ data: { storage_path: 'opaque', original_name: 'activity-sheet.pdf' }, error: null })
  mock.download.mockResolvedValue({ data: { signedUrl: 'http://localhost/download' }, error: null })
  await getAssignmentDownload('file')
  expect(mock.download).toHaveBeenCalledWith('opaque', 60, { download: 'activity-sheet.pdf' })
})
it('uses the instructor-only reservation endpoint for activity sheets', async () => {
  const pending = uploadInstructionFile('task', file(), new AbortController().signal, vi.fn())
  await waitFor(() => expect(current.request).toBeDefined())
  expect(mock.rpc).toHaveBeenCalledWith('begin_assignment_instruction_upload', expect.objectContaining({ p_task_id: 'task' }))
  current.request!.onload?.()
  expect((await pending).id).toBe('file')
})
it('reports byte progress and resolves only after successful storage confirmation', async () => {
  const progress = vi.fn()
  const pending = uploadAssignmentFile('task', file(), new AbortController().signal, progress)
  await waitFor(() => expect(current.request).toBeDefined())
  current.request!.upload.onprogress?.({ loaded: 4 })
  expect(progress).toHaveBeenCalledWith(4, 8)
  current.request!.onload?.()
  expect((await pending).id).toBe('file')
})
it('rejects storage failures instead of returning an attachment id', async () => {
  const pending = uploadAssignmentFile('task', file(), new AbortController().signal, vi.fn())
  const failed = expect(pending).rejects.toThrow(/upload failed/i)
  await waitFor(() => expect(current.request).toBeDefined())
  current.request!.status = 403; current.request!.onload?.()
  await failed
})
it('aborts an in-flight upload and rejects rather than submitting it', async () => {
  const abort = new AbortController()
  const pending = uploadAssignmentFile('task', file(), abort.signal, vi.fn())
  const failed = expect(pending).rejects.toThrow(/cancelled/i)
  await waitFor(() => expect(current.request).toBeDefined())
  abort.abort()
  await failed
})
