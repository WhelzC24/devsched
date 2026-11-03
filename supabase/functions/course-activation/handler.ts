export type ActivationReservation = { status: 'reserved' | 'pending' | 'existing-account'; request_id?: string; email?: string; full_name?: string }
type Input = { courseId: string; entryId: string; operationId: string }
type Dependencies = {
  origin: string
  reserve: (token: string, input: Input) => Promise<ActivationReservation>
  invite: (email: string, fullName: string, redirect: string) => Promise<void>
  finish: (requestId: string, sent: boolean) => Promise<void>
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function createActivationHandler(deps: Dependencies) {
  const allowedOrigin = new URL(deps.origin).origin
  return async (request: Request): Promise<Response> => {
    const origin = request.headers.get('Origin')
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': allowedOrigin, 'Vary': 'Origin', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
    const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers })
    if (origin && origin !== allowedOrigin) return reply({ error: 'Origin not allowed.' }, 403)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    if (request.method !== 'POST') return reply({ error: 'Use POST.' }, 405)
    const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1]
    if (!token) return reply({ error: 'Sign in first.' }, 401)
    let input: Input
    try {
      if (Number(request.headers.get('content-length') ?? 0) > 4096) return reply({ error: 'Request too large.' }, 413)
      input = await request.json()
      if (!input || ![input.courseId, input.entryId, input.operationId].every(value => typeof value === 'string' && uuid.test(value))) throw new Error('Invalid request')
    } catch { return reply({ error: 'Course, roster entry and operation identities are required.' }, 400) }
    let reservation: ActivationReservation
    try { reservation = await deps.reserve(token, { courseId: input.courseId, entryId: input.entryId, operationId: input.operationId }) }
    catch { return reply({ error: 'Activation is unavailable. Check course permissions or try again later.' }, 403) }
    if (reservation.status !== 'reserved') return reply({ status: reservation.status })
    if (!reservation.request_id || !reservation.email || !/^[^@\s]+@bisu\.edu\.ph$/.test(reservation.email)) return reply({ error: 'Activation confirmation unavailable.' }, 503)
    try {
      await deps.invite(reservation.email, reservation.full_name ?? '', `${allowedOrigin}/auth/activate?course=${input.courseId}`)
    } catch {
      await deps.finish(reservation.request_id, false).catch(() => {})
      return reply({ error: 'The activation email could not be confirmed. Check again before retrying.' }, 503)
    }
    // An email can already be sent if acknowledgment fails. The reservation and
    // existing Auth identity prevent retries from creating/resetting an account.
    await deps.finish(reservation.request_id, true).catch(() => {})
    return reply({ status: 'sent' })
  }
}
