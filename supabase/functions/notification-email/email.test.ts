import { describe, expect, it, vi } from 'vitest'
import { renderEmail, safeLink } from './template.ts'
import { createTransport } from './transport.ts'
import { createWorker, type Job, type Rpc } from './worker.ts'
import { createUnsubscribeHandler, createWebhookHandler } from './endpoints.ts'

const site = 'https://devsched.dcsbisu.com'
const token = '12345678-1234-4234-8234-123456789abc'
const job: Job = { id: token, lease_token: token, attempts: 1, payload: { to: 'test@example.invalid', title: '<script>&"', message: 'Hello <b>world</b>', link: '/tasks?x=1', created_at: '2026-10-22T00:00:00Z', unsubscribe_token: token } }
const config = { siteUrl: site, unsubscribeUrl: 'https://project.supabase.co/functions/v1/unsubscribe-email-notifications', from: 'DevSched <notifications@example.invalid>' }
const request = () => new Request('http://localhost/worker', { method: 'POST', headers: { 'X-Webhook-Secret': 'a'.repeat(40) } })

describe('notification email content', () => {
  it('escapes HTML while preserving the original plain text and scoped unsubscribe URL', () => {
    const mail = renderEmail(job.payload, config)
    expect(mail.html).toContain('&lt;script&gt;&amp;&quot;')
    expect(mail.html).not.toContain('<b>world</b>')
    expect(mail.text).toContain('Hello <b>world</b>')
    expect(mail.html).toContain(`${config.unsubscribeUrl}?token=${token}`)
    expect(mail.text).toContain(`${site}/preferences`)
  })
  it.each(['https://evil.invalid/tasks', '//evil.invalid', '//devsched.dcsbisu.com/tasks', '/ta\nsks', '/tasks%0a', '/tasks\\more', 'javascript:alert(1)', '/tasks?access_token=secret', '/tasks#access_token=secret'])('uses safe fallback for %s', link => {
    expect(safeLink(link, site)).toBe(`${site}/`)
  })
  it('accepts canonical internal links only and rejects misconfigured site URLs', () => {
    expect(safeLink('/tasks?project=123', site)).toBe(`${site}/tasks?project=123`)
    expect(() => safeLink('/tasks', 'https://evil.invalid')).toThrow()
  })
})

describe('provider transport', () => {
  it('sends stable idempotency keys, one recipient and one-click unsubscribe headers', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ id: 'provider-1' }))
    const transport = createTransport({ ...config, apiKey: 'fake-test-key', fetcher })
    expect(await transport(job)).toEqual({ result: 'accepted', providerId: 'provider-1', retrySeconds: null })
    await transport(job)
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.resend.com/emails')
    expect(new Headers(init.headers).get('Idempotency-Key')).toBe(`notification-email/${token}`)
    expect(fetcher.mock.calls[1]?.[1]?.body).toBe(init.body)
    expect(fetcher.mock.calls[1]?.[1]?.headers).toEqual(init.headers)
    const body = JSON.parse(String(init.body))
    expect(body.to).toEqual([job.payload.to])
    expect(body.tags).toEqual([{ name: 'devsched_delivery_id', value: job.id }])
    expect(body.headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click')
    expect(body).toMatchObject({ subject: job.payload.title })
  })
  it.each([429, 500, 503])('retries HTTP %s with bounded Retry-After', async status => {
    const send = createTransport({ ...config, apiKey: 'fake', fetcher: async () => new Response('', { status, headers: { 'Retry-After': '999999' } }) })
    expect(await send(job)).toEqual({ result: 'retry', providerId: null, retrySeconds: 86400 })
  })
  it('honors a two-hour provider Retry-After without retrying early', async () => {
    const send = createTransport({ ...config, apiKey: 'fake', fetcher: async () => new Response('', { status: 429, headers: { 'Retry-After': '7200' } }) })
    expect((await send(job)).retrySeconds).toBe(7200)
  })
  it('classifies validation errors as terminal and ambiguous success as retry', async () => {
    const send = (response: Response) => createTransport({ ...config, apiKey: 'fake', fetcher: async () => response })(job)
    expect((await send(new Response('', { status: 422 }))).result).toBe('failed')
    expect((await send(Response.json({}))).result).toBe('retry')
    expect((await send(new Response('bad json'))).result).toBe('retry')
  })
  it('retries concurrent idempotent requests but stops a conflicting immutable payload', async () => {
    const send = (name: string) => createTransport({ ...config, apiKey: 'fake', fetcher: async () => Response.json({ name }, { status: 409 }) })(job)
    expect((await send('concurrent_idempotent_requests')).result).toBe('retry')
    expect((await send('invalid_idempotent_request')).result).toBe('failed')
  })
  it('aborts timed out calls and retries without exposing provider errors', async () => {
    const send = createTransport({ ...config, apiKey: 'fake', timeoutMs: 5, fetcher: async (_url, init) => new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('private payload')))) })
    expect((await send(job)).result).toBe('retry')
  })
  it('allows explicit local capture only and never sends credentials to capture', async () => {
    expect(() => createTransport({ ...config, captureUrl: 'https://evil.invalid/capture' })).toThrow()
    expect(() => createTransport({ ...config, captureUrl: 'http://localhost.evil.invalid/capture' })).toThrow()
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ id: 'capture-1' }))
    await createTransport({ ...config, captureUrl: 'http://host.docker.internal:8026/capture', fetcher })(job)
    const init = fetcher.mock.calls[0]?.[1] as RequestInit | undefined
    expect(new Headers(init?.headers).has('Authorization')).toBe(false)
  })
})

describe('leased worker', () => {
  it('authenticates before claiming and defaults sending off', async () => {
    const rpc = vi.fn<Rpc>()
    const handler = createWorker({ rpc, secret: 'a'.repeat(40), send: vi.fn() })
    expect((await handler(new Request('http://localhost', { method: 'POST' }))).status).toBe(401)
    expect(await (await handler(request())).json()).toMatchObject({ disabled: true })
    expect(rpc).not.toHaveBeenCalled()
  })
  it('fails closed for a missing or weak secret', async () => {
    const handler = createWorker({ rpc: vi.fn(), secret: 'short', enabled: true, send: vi.fn() })
    expect((await handler(request())).status).toBe(503)
  })
  it('rechecks authorization after throttle and skips revoked jobs', async () => {
    const events: string[] = []
    const rpc: Rpc = async (name) => { events.push(name); return { data: name === 'claim_email_deliveries' ? [job, { ...job, id: 'other' }] : name === 'authorize_email_delivery' ? events.filter(e => e === name).length === 1 : true, error: null } }
    const send = vi.fn(async () => { events.push('send'); return { result: 'accepted' as const, providerId: 'provider', retrySeconds: null } })
    const handler = createWorker({ rpc, send, enabled: true, secret: 'a'.repeat(40), sleep: async ms => { expect(ms).toBe(600); events.push('throttle') } })
    expect((await handler(request())).status).toBe(200)
    expect(send).toHaveBeenCalledTimes(1)
    expect(events).toEqual(['claim_email_deliveries', 'authorize_email_delivery', 'send', 'finish_email_delivery', 'throttle', 'authorize_email_delivery'])
  })
  it('persists retry under the same lease and does not claim success if persistence fails', async () => {
    const rpc = vi.fn<Rpc>(async name => ({ data: name === 'claim_email_deliveries' ? [job] : name === 'authorize_email_delivery', error: null }))
    const handler = createWorker({ rpc, enabled: true, secret: 'a'.repeat(40), send: async () => ({ result: 'retry', providerId: null, retrySeconds: 120 }) })
    expect((await handler(request())).status).toBe(503)
    expect(rpc).toHaveBeenLastCalledWith('finish_email_delivery', { p_id: token, p_lease: token, p_result: 'retry', p_provider_id: null, p_retry_seconds: 120 })
  })
})

async function signedRequest(body: string, timestamp = String(Math.floor(Date.now() / 1000)), signatureOverride?: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('test-webhook-secret'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signature = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`event-1.${timestamp}.${body}`)))))
  return new Request('http://localhost/webhook', { method: 'POST', headers: { 'svix-id': 'event-1', 'svix-timestamp': timestamp, 'svix-signature': signatureOverride ?? `v1,invalid v1,${signature}` }, body })
}

describe('provider callbacks', () => {
  const secret = `whsec_${btoa('test-webhook-secret')}`
  const body = JSON.stringify({ type: 'email.bounced', data: { email_id: 'provider-1' } })
  it('verifies raw signed body, accepts multiple v1 signatures and harmless duplicates', async () => {
    const rpc = vi.fn<Rpc>(async () => ({ data: false, error: null }))
    const handler = createWebhookHandler({ secret, rpc })
    expect((await handler(await signedRequest(body))).status).toBe(200)
    expect((await handler(await signedRequest(body))).status).toBe(200)
    expect(rpc).toHaveBeenLastCalledWith('record_email_provider_event', { p_event_id: 'event-1', p_provider_id: 'provider-1', p_kind: 'bounced' })
  })
  it('rejects forged, stale and malformed callbacks without invoking the database', async () => {
    const rpc = vi.fn<Rpc>()
    const handler = createWebhookHandler({ secret, rpc })
    expect((await handler(await signedRequest(body, undefined, 'v1,forged'))).status).toBe(401)
    expect((await handler(await signedRequest(body, '1'))).status).toBe(401)
    expect((await handler(await signedRequest('{'))).status).toBe(400)
    expect(rpc).not.toHaveBeenCalled()
  })
  it('passes the signed delivery tag to correlate a callback after a lost provider response', async () => {
    const rpc = vi.fn<Rpc>(async () => ({ data: true, error: null }))
    const handler = createWebhookHandler({ secret, rpc })
    const tagged = JSON.stringify({ type: 'email.bounced', data: { email_id: 'provider-lost', tags: { devsched_delivery_id: token } } })
    expect((await handler(await signedRequest(tagged))).status).toBe(200)
    expect(rpc).toHaveBeenCalledWith('record_email_provider_event', { p_event_id: 'event-1', p_provider_id: 'provider-lost', p_kind: 'bounced', p_delivery_id: token })
  })
  it('ignores unknown events including inherited object keys', async () => {
    const rpc = vi.fn<Rpc>()
    const handler = createWebhookHandler({ secret, rpc })
    expect((await handler(await signedRequest(JSON.stringify({ type: '__proto__', data: { email_id: 'provider-1' } })))).status).toBe(200)
    expect(rpc).not.toHaveBeenCalled()
  })
})

describe('unsubscribe endpoint', () => {
  it('renders GET confirmation without mutation and POST accepts one-click form without login', async () => {
    const rpc = vi.fn<Rpc>(async () => ({ data: true, error: null }))
    const handler = createUnsubscribeHandler({ rpc })
    const url = `https://project.supabase.co/functions/v1/unsubscribe-email-notifications?token=${token}`
    const confirmation = await handler(new Request(url))
    expect(confirmation.status).toBe(303)
    expect(confirmation.headers.get('Location')).toBe(`https://devsched.dcsbisu.com/email-unsubscribe#token=${token}`)
    expect(confirmation.headers.get('Referrer-Policy')).toBe('no-referrer')
    expect(rpc).not.toHaveBeenCalled()
    expect((await handler(new Request(url, { method: 'POST', body: 'List-Unsubscribe=One-Click', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }))).status).toBe(200)
    expect(rpc).toHaveBeenCalledWith('unsubscribe_notification_email', { p_token: token })
  })
  it('rejects invalid tokens and reports database failures without exposing account details', async () => {
    const rpc = vi.fn<Rpc>(async () => ({ data: null, error: new Error('private') }))
    const handler = createUnsubscribeHandler({ rpc })
    expect((await handler(new Request('http://localhost?token=bad', { method: 'POST' }))).status).toBe(400)
    expect((await handler(new Request(`http://localhost?token=${token}`, { method: 'POST' }))).status).toBe(503)
  })
})
