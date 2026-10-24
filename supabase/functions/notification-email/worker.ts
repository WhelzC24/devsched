export interface Payload {
  to: string
  title: string
  message: string
  link: string | null
  created_at: string
  unsubscribe_token: string
}
export interface Job { id: string; lease_token: string; attempts: number; payload: Payload }
export type Rpc = (name: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>
export interface SendResult { result: 'accepted' | 'retry' | 'failed' | 'uncertain'; providerId: string | null; retrySeconds: number | null }
export type Send = (job: Job) => Promise<SendResult>

export function response(status: number, value: Record<string, unknown>) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } })
}

export function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder()
  const x = encoder.encode(a), y = encoder.encode(b)
  let diff = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length, 1); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diff === 0
}

export function createWorker(options: { rpc: Rpc; send: Send; secret?: string; enabled?: boolean; transport?: 'gmail' | 'resend'; prepare?: () => Promise<void>; sleep?: (ms: number) => Promise<void> }) {
  const sleep = options.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)))
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') return response(405, { error: 'Method not allowed' })
    if (!options.secret || options.secret.length < 32) return response(503, { error: 'Worker unavailable' })
    if (!timingSafeEqual(request.headers.get('X-Webhook-Secret') ?? '', options.secret)) return response(401, { error: 'Unauthorized' })
    if (!options.enabled) return response(200, { disabled: true })
    try {
      await options.prepare?.()
      const claimed = await options.rpc('claim_email_deliveries', { p_limit: 10 })
      if (claimed.error || !Array.isArray(claimed.data)) return response(503, { error: 'Queue unavailable' })
      let accepted = 0
      for (const [index, job] of (claimed.data as Job[]).entries()) {
        if (index > 0) await sleep(600)
        // This check must remain AFTER waiting and immediately before every send.
        const gmail = options.transport === 'gmail'
        const authorization = await options.rpc(gmail ? 'begin_gmail_email_delivery' : 'authorize_email_delivery', { p_id: job.id, p_lease: job.lease_token })
        if (authorization.error) return response(503, { error: 'Authorization unavailable' })
        if (authorization.data !== true) continue
        let result: SendResult
        try { result = await options.send(job) } catch { result = { result: gmail ? 'uncertain' : 'retry', providerId: null, retrySeconds: gmail ? null : 60 } }
        const finished = await options.rpc(gmail ? 'finish_gmail_email_delivery' : 'finish_email_delivery', { p_id: job.id, p_lease: job.lease_token, p_result: result.result, p_provider_id: result.providerId, p_retry_seconds: result.retrySeconds })
        if (finished.error || finished.data !== true) return response(503, { error: 'Delivery persistence unavailable' })
        if (result.result === 'accepted') accepted++
      }
      return response(200, { processed: claimed.data.length, accepted })
    } catch {
      return response(503, { error: 'Worker unavailable' })
    }
  }
}
