import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { createActivationHandler, type ActivationReservation } from './handler.ts'

const url = Deno.env.get('SUPABASE_URL')!
const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } })
Deno.serve(createActivationHandler({
  origin: Deno.env.get('APP_URL') ?? 'https://devsched.dcsbisu.com',
  async reserve(token, input) {
    const caller = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } })
    const { data: identity, error: failure } = await caller.auth.getUser(token)
    if (failure || !identity.user) throw new Error('Authentication required')
    const { data, error } = await caller.rpc('begin_course_activation', { p_course_id: input.courseId, p_entry_id: input.entryId, p_operation_id: input.operationId })
    if (error || !data) throw new Error('Not authorized')
    return data as ActivationReservation
  },
  async invite(email, fullName, redirectTo) {
    const { error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo, data: { full_name: fullName, account_type_intent: 'student' } })
    if (error) throw new Error('Mail delivery unavailable')
  },
  async finish(requestId, sent) {
    const { error } = await admin.rpc('finish_course_activation', { p_request_id: requestId, p_sent: sent })
    if (error) throw new Error('Acknowledgment unavailable')
  },
}))
