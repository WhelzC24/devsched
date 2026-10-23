import { renderEmail, type EmailConfig } from './template.ts'
import type { Job, Send, SendResult } from './worker.ts'

interface TransportOptions extends EmailConfig {
  apiKey?: string
  captureUrl?: string
  fetcher?: typeof fetch
  timeoutMs?: number
  random?: () => number
  now?: () => number
}

export function createTransport(options: TransportOptions): Send {
  const capture = options.captureUrl ? new URL(options.captureUrl) : null
  if (capture && (capture.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]', 'host.docker.internal'].includes(capture.hostname) || capture.username || capture.password || capture.hash)) throw new Error('Capture transport must target local HTTP')
  if (!capture && !options.apiKey) throw new Error('Email provider is not configured')
  const fetcher = options.fetcher ?? fetch
  const retry = (job: Job, retryAfter?: string | null): SendResult => {
    const now = (options.now ?? Date.now)()
    const seconds = retryAfter ? (/^\d+(\.\d+)?$/.test(retryAfter) ? Number(retryAfter) : (Date.parse(retryAfter) - now) / 1000) : NaN
    const backoff = Math.min(3600, 30 * 2 ** Math.min(Math.max(job.attempts - 1, 0), 7)) + Math.floor((options.random ?? Math.random)() * 30)
    // The queue expires at 24 hours. A longer provider delay must let it expire,
    // rather than retrying early and disregarding the provider's rate limit.
    return { result: 'retry', providerId: null, retrySeconds: Math.ceil(Math.min(86400, Math.max(1, Number.isFinite(seconds) ? seconds : backoff))) }
  }
  return async job => {
    let mail: ReturnType<typeof renderEmail>
    try { mail = renderEmail(job.payload, options) } catch { return { result: 'failed', providerId: null, retrySeconds: null } }
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 10000)
    try {
      const result = await fetcher(capture?.href ?? 'https://api.resend.com/emails', {
        method: 'POST', redirect: 'error', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': `notification-email/${job.id}`, ...(!capture ? { Authorization: `Bearer ${options.apiKey}` } : {}) },
        body: JSON.stringify({ from: options.from, to: [job.payload.to], subject: job.payload.title, html: mail.html, text: mail.text, tags: [{ name: 'devsched_delivery_id', value: job.id }], headers: { 'List-Unsubscribe': `<${mail.unsubscribe}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }),
      })
      if (result.status === 429 || result.status >= 500 || result.status === 408) return retry(job, result.headers.get('Retry-After'))
      if (result.status === 409) {
        const error: unknown = await result.json()
        if (error && typeof error === 'object' && 'name' in error && error.name === 'concurrent_idempotent_requests') return retry(job)
      }
      if (!result.ok) return { result: 'failed', providerId: null, retrySeconds: null }
      const body: unknown = await result.json()
      if (typeof body !== 'object' || !body || !('id' in body) || typeof body.id !== 'string' || !body.id) return retry(job)
      return { result: 'accepted', providerId: body.id, retrySeconds: null }
    } catch {
      return retry(job)
    } finally {
      clearTimeout(timeout)
    }
  }
}
