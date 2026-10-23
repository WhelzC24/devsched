import { renderEmail } from './template.ts'
import type { EmailConfig } from './template.ts'
import type { Send, SendResult } from './worker.ts'

const mailbox = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
export interface GmailMail {
  from: { name: string; address: string }
  to: string
  subject: string
  messageId: string
  html: string
  text: string
  headers: Record<string, string>
}
export interface GmailClient {
  sendMail(mail: GmailMail): Promise<{ accepted?: unknown[]; rejected?: unknown[] }>
}

export function gmailSmtpOptions(user: string, appPassword: string) {
  const pass = appPassword.replace(/ /g, '')
  if (!mailbox.test(user) || !/^[a-zA-Z0-9]{16}$/.test(pass)) throw new Error('Gmail App Password configuration required')
  return {
    host: 'smtp.gmail.com', port: 465, secure: true,
    auth: { user, pass }, name: 'devsched.dcsbisu.com',
    disableFileAccess: true, disableUrlAccess: true,
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    logger: false, debug: false,
  }
}

/** SMTP has no idempotency key. Unknown acceptance must not automatically retry. */
export function createGmailTransport(options: Omit<EmailConfig, 'from'> & { user: string; appPassword: string; client: GmailClient }): Send {
  gmailSmtpOptions(options.user, options.appPassword)
  const outcome = (result: SendResult['result'], retrySeconds: number | null = null): SendResult => ({ result, providerId: null, retrySeconds })
  return async job => {
    let mail: ReturnType<typeof renderEmail>
    if (!mailbox.test(job.payload.to) || /[\r\n]/.test(job.payload.title) || !/^[0-9a-f-]{36}$/i.test(job.id)) return outcome('failed')
    try { mail = renderEmail(job.payload, { ...options, from: options.user }) } catch { return outcome('failed') }
    const messageId = `<devsched-${job.id}@${options.user.split('@')[1].toLowerCase()}>`
    try {
      const result = await options.client.sendMail({
        from: { name: 'DevSched', address: options.user }, to: job.payload.to,
        subject: job.payload.title, messageId, html: mail.html, text: mail.text,
        headers: { 'List-Unsubscribe': `<${mail.unsubscribe}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      })
      if (result.accepted?.some(address => typeof address === 'string' && address.toLowerCase() === job.payload.to.toLowerCase()) && !result.rejected?.length) {
        return { result: 'accepted', providerId: messageId, retrySeconds: null }
      }
      return outcome('uncertain')
    } catch (error) {
      const failure = error && typeof error === 'object' ? error as { responseCode?: unknown; response?: unknown; command?: unknown; code?: unknown } : {}
      // Only explicit SMTP rejection proves the server did not accept DATA.
      if (typeof failure.responseCode === 'number') {
        if (failure.responseCode >= 400 && failure.responseCode < 600 && typeof failure.response === 'string' && /daily.*limit|sending limit|quota exceeded/i.test(failure.response)) return outcome('retry', 86400)
        if (failure.responseCode >= 400 && failure.responseCode < 500) return outcome('retry', 900)
        if (failure.responseCode >= 500 && failure.responseCode < 600) return outcome('failed')
      }
      // Library-level CONN/socket errors can also occur after DATA. A command
      // label alone is not evidence that delivery never reached Gmail.
      return outcome('uncertain')
    }
  }
}
