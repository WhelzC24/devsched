import { describe, expect, it, vi } from 'vitest'
import { createGmailTransport, gmailSmtpOptions, type GmailMail } from './gmail.ts'
import { createWorker, type Job, type Rpc } from './worker.ts'

const id = '12345678-1234-4234-8234-123456789abc'
const job: Job = { id, lease_token: id, attempts: 1, payload: { to: 'recipient@example.test', title: 'Task assigned', message: '<b>A task</b>', link: '/tasks', created_at: '2026-10-23T00:00:00Z', unsubscribe_token: id } }
const config = { user: 'sender@example.test', appPassword: 'a'.repeat(16), siteUrl: 'https://devsched.dcsbisu.com', unsubscribeUrl: 'https://project.supabase.co/functions/v1/unsubscribe-email-notifications' }
const request = () => new Request('http://localhost/worker', { method: 'POST', headers: { 'X-Webhook-Secret': 'a'.repeat(40) } })

describe('Gmail notification transport', () => {
  it('uses implicit TLS on Gmail port 465 and rejects missing or injected credentials', () => {
    expect(gmailSmtpOptions(config.user, config.appPassword)).toMatchObject({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: config.user, pass: config.appPassword }, disableFileAccess: true, disableUrlAccess: true })
    expect(() => gmailSmtpOptions('bad\r\nBcc: other@example.test', config.appPassword)).toThrow()
    expect(() => gmailSmtpOptions(config.user, 'normal password')).toThrow()
    expect(gmailSmtpOptions(config.user, 'aaaa aaaa aaaa aaaa').auth.pass).toBe(config.appPassword)
  })
  it('sends one recipient with a stable Message-ID, bound sender and unsubscribe headers', async () => {
    let mail: GmailMail | undefined
    const send = createGmailTransport({ ...config, client: { sendMail: async value => { mail = value; return { accepted: [job.payload.to], rejected: [] } } } })
    const result = await send(job)
    expect(result.result).toBe('accepted')
    expect(mail).toMatchObject({ from: { name: 'DevSched', address: config.user }, to: job.payload.to, subject: job.payload.title, messageId: `<devsched-${id}@example.test>` })
    expect(mail?.html).toContain('&lt;b&gt;A task&lt;/b&gt;')
    expect(mail?.headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click')
    expect(mail?.headers['List-Unsubscribe']).toContain(`/unsubscribe-email-notifications?token=${id}`)
    expect(result.providerId).toBe(mail?.messageId)
  })
  it.each([421, 450, 451, 452, 454])('retries explicit SMTP %s non-acceptance', async responseCode => {
    const send = createGmailTransport({ ...config, client: { sendMail: async () => { throw { responseCode, command: 'DATA', response: 'Temporary rejection' } } } })
    expect(await send(job)).toMatchObject({ result: 'retry', providerId: null, retrySeconds: 900 })
  })
  it('defers a documented daily quota rejection for a day', async () => {
    const send = createGmailTransport({ ...config, client: { sendMail: async () => { throw { responseCode: 550, response: '5.4.5 Daily user sending limit exceeded', command: 'DATA' } } } })
    expect(await send(job)).toMatchObject({ result: 'retry', retrySeconds: 86400 })
  })
  it('fails explicit permanent rejection without exposing server or account details', async () => {
    const send = createGmailTransport({ ...config, client: { sendMail: async () => { throw { responseCode: 535, response: 'private credentials', command: 'AUTH PLAIN' } } } })
    expect(await send(job)).toEqual({ result: 'failed', providerId: null, retrySeconds: null })
  })
  it.each([{ code: 'ETIMEDOUT', command: 'DATA' }, new Error('private payload'), { accepted: [], rejected: [] }])('does not replay ambiguous acceptance', async error => {
    const send = createGmailTransport({ ...config, client: { sendMail: async () => { if ('accepted' in error) return error; throw error } } })
    expect(await send(job)).toEqual({ result: 'uncertain', providerId: null, retrySeconds: null })
  })
  it('does not infer safe retries from a library CONN error label', async () => {
    const send = createGmailTransport({ ...config, client: { sendMail: async () => { throw { code: 'ECONNECTION', command: 'CONN' } } } })
    expect(await send(job)).toMatchObject({ result: 'uncertain', retrySeconds: null })
  })
  it('rejects header injection without connecting to SMTP', async () => {
    const sendMail = vi.fn()
    const send = createGmailTransport({ ...config, client: { sendMail } })
    expect((await send({ ...job, payload: { ...job.payload, to: 'a@example.test\r\nBcc:b@example.test' } })).result).toBe('failed')
    expect(sendMail).not.toHaveBeenCalled()
  })
})

describe('non-idempotent worker reservation', () => {
  it('uses the atomic Gmail reservation and finalizes an uncertain SMTP outcome without retry', async () => {
    const calls: string[] = []
    const rpc: Rpc = vi.fn(async name => { calls.push(name); return { data: name === 'claim_email_deliveries' ? [job] : true, error: null } })
    const send = vi.fn(async () => { calls.push('smtp'); throw new Error('response lost') })
    const handler = createWorker({ rpc, send, transport: 'gmail', enabled: true, secret: 'a'.repeat(40) })
    expect((await handler(request())).status).toBe(200)
    expect(calls).toEqual(['claim_email_deliveries', 'begin_gmail_email_delivery', 'smtp', 'finish_gmail_email_delivery'])
    expect(rpc).toHaveBeenLastCalledWith('finish_gmail_email_delivery', { p_id: id, p_lease: id, p_result: 'uncertain', p_provider_id: null, p_retry_seconds: null })
  })
  it('validates configuration before claiming work', async () => {
    const rpc = vi.fn<Rpc>()
    const handler = createWorker({ rpc, send: vi.fn(), transport: 'gmail', prepare: async () => { throw new Error('missing secrets') }, enabled: true, secret: 'a'.repeat(40) })
    expect((await handler(request())).status).toBe(503)
    expect(rpc).not.toHaveBeenCalled()
  })
  it('does not call SMTP if reservation fails', async () => {
    const send = vi.fn()
    const rpc: Rpc = async name => ({ data: name === 'claim_email_deliveries' ? [job] : false, error: null })
    const handler = createWorker({ rpc, send, transport: 'gmail', enabled: true, secret: 'a'.repeat(40) })
    expect((await handler(request())).status).toBe(200)
    expect(send).not.toHaveBeenCalled()
  })
})
