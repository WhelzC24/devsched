import { createClient } from 'npm:@supabase/supabase-js@2.107.0'
import { createTransport } from './transport.ts'
import { createWorker, response, type Rpc, type Send } from './worker.ts'

// Only runtime entrypoints import this file. Pure handlers run under Vitest.
export function serviceRpc(): Rpc {
  let client: ReturnType<typeof createClient> | undefined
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
  const send: Send = async job => {
    if (!transport) {
      const from = Deno.env.get('EMAIL_FROM')
      const siteUrl = Deno.env.get('SITE_URL') ?? 'https://devsched.dcsbisu.com'
      const supabaseUrl = Deno.env.get('SUPABASE_URL')
      if (!from || !supabaseUrl) throw new Error('Email is not configured')
      transport = createTransport({
        from, siteUrl,
        unsubscribeUrl: Deno.env.get('EMAIL_UNSUBSCRIBE_URL') ?? new URL('/functions/v1/unsubscribe-email-notifications', supabaseUrl).href,
        apiKey: Deno.env.get('RESEND_API_KEY'),
        captureUrl: Deno.env.get('EMAIL_CAPTURE_URL'),
      })
    }
    return await transport(job)
  }
  const handler = createWorker({ rpc: serviceRpc(), send, enabled, secret: Deno.env.get('EMAIL_WORKER_SECRET') })
  return async (request: Request) => {
    try { return await handler(request) } catch { return response(503, { error: 'Worker unavailable' }) }
  }
}
