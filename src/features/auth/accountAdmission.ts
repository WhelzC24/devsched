import { supabase } from '../../lib/supabase'

export type InstructorRequestSummary = {
  id: string
  version: number
  status: 'pending' | 'approved' | 'rejected' | 'withdrawn'
  submittedAt: string
  reason: string | null
}
export type AccountAdmissionSnapshot = {
  state: 'setup_required' | 'instructor_pending' | 'active'
  request: InstructorRequestSummary | null
}
export type InstructorRequestRow = InstructorRequestSummary & {
  userId: string
  fullName: string | null
  email: string | null
  department: string | null
  conflicts: string[]
  evidenceSource: string
  history: Array<{ decision: string; decidedAt: string; reason: string | null }>
}

function snapshot(value: unknown): AccountAdmissionSnapshot {
  if (!value || typeof value !== 'object') throw new Error('Account status is unavailable. Try again online.')
  const data = value as Record<string, unknown>
  if (!['setup_required', 'instructor_pending', 'active'].includes(String(data.state)) || !('request' in data)) {
    throw new Error('Account status is unavailable. Try again online.')
  }
  if (data.request !== null) {
    const request = data.request as Partial<InstructorRequestSummary> | undefined
    if (!request || typeof request.id !== 'string' || !Number.isInteger(request.version)
      || !['pending', 'approved', 'rejected', 'withdrawn'].includes(String(request.status))
      || typeof request.submittedAt !== 'string' || (request.reason !== null && typeof request.reason !== 'string')) {
      throw new Error('Account request status is unavailable. Try again online.')
    }
  }
  return data as AccountAdmissionSnapshot
}

async function command(name: string, args?: Record<string, unknown>) {
  if (!navigator.onLine) throw new Error('Connect to the internet to manage your account request.')
  const result = args ? await supabase.rpc(name, args) : await supabase.rpc(name)
  if (result.error) throw result.error
  return result.data
}
export async function getAccountAdmission(): Promise<AccountAdmissionSnapshot> {
  return snapshot(await command('get_account_admission'))
}
export async function completeStudentSetup(studentId: string) {
  return snapshot(await command('complete_student_setup', { p_student_id: studentId }))
}
export async function submitInstructorRequest(fullName: string, department: string) {
  return snapshot(await command('submit_instructor_request', { p_full_name: fullName, p_department: department }))
}
export async function withdrawInstructorRequest(requestId: string, expectedVersion: number) {
  return snapshot(await command('withdraw_instructor_request', { p_request_id: requestId, p_expected_version: expectedVersion }))
}
export async function listInstructorRequests(): Promise<InstructorRequestRow[]> {
  const result = await command('list_instructor_requests')
  if (!Array.isArray(result)) throw new Error('Instructor requests are unavailable.')
  return result as InstructorRequestRow[]
}
export async function decideInstructorRequest(input: { requestId: string; expectedVersion: number; decision: 'approved' | 'rejected'; reason: string }) {
  return command('decide_instructor_request', {
    p_request_id: input.requestId, p_expected_version: input.expectedVersion,
    p_decision: input.decision, p_reason: input.reason || null,
  }) as Promise<InstructorRequestSummary>
}
