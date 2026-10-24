import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.107.0'
import { createTransport } from './transport.ts'
import { createGmailTransport, gmailSmtpOptions } from './gmail.ts'
import { createWorker, response, type Rpc, type Send } from './worker.ts'

// Only runtime entrypoints import this file. Pure handlers run under Vitest.
export function serviceRpc(): Rpc {
  let client: SupabaseClient | undefined
  return async (name, args) => {
    if (!client) {
      const url = Deno.env.get('SUPABASE_URL')
      const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
      if (!url || !key) throw new Error('Database is not configured')
      client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    }
    return await client.rpc(name, args)
  }
}

export function runtimeWorker() {
  const enabled = Deno.env.get('EMAIL_SENDING_ENABLED') === 'true'
  // Initialize the provider lazily so disabled workers need no provider key.
  let transport: Send | undefined
  let verify: (() => Promise<unknown>) | undefined
  const captureUrl = Deno.env.get('EMAIL_CAPTURE_URL')
  const prepare = async () => {
    if (!transport) {
      const siteUrl = Deno.env.get('SITE_URL') ?? 'https://devsched.dcsbisu.com'
      const supabaseUrl = Deno.env.get('SUPABASE_URL')
      if (!supabaseUrl) throw new Error('Email is not configured')
      const config = {
        siteUrl,
        unsubscribeUrl: Deno.env.get('EMAIL_UNSUBSCRIBE_URL') ?? new URL('/functions/v1/unsubscribe-email-notifications', supabaseUrl).href,
      }
      if (captureUrl) {
        transport = createTransport({ ...config, from: Deno.env.get('EMAIL_FROM') ?? 'DevSched <capture@example.test>', captureUrl })
      } else {
        const user = Deno.env.get('GMAIL_SMTP_USER') ?? ''
        const appPassword = Deno.env.get('GMAIL_SMTP_APP_PASSWORD') ?? ''
        const smtpOptions = gmailSmtpOptions(user, appPassword)
        const { default: nodemailer } = await import('npm:nodemailer@10.2.1')
        const client = nodemailer.createTransport(smtpOptions)
        verify = () => client.verify()
        transport = createGmailTransport({ ...config, user, appPassword, client })
      }
    }
    // Authentication/connection failures must leave all queued jobs untouched.
    await verify?.()
  }
  const send: Send = async job => {
    if (!transport) throw new Error('Email is not configured')
    return await transport(job)
  }
  const handler = createWorker({ rpc: serviceRpc(), send, prepare, transport: captureUrl ? 'resend' : 'gmail', enabled, secret: Deno.env.get('EMAIL_WORKER_SECRET') })
  return async (request: Request) => {
    try { return await handler(request) } catch { return response(503, { error: 'Worker unavailable' }) }
  }
}
