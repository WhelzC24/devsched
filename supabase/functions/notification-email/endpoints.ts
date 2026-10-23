import { response, timingSafeEqual, type Rpc } from './worker.ts'
import { safeLink } from './template.ts'

export function createWebhookHandler(options: { secret?: string; rpc: Rpc; now?: () => number }) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') return response(405, { error: 'Method not allowed' })
    if (!options.secret) return response(503, { error: 'Webhook unavailable' })
    const id = request.headers.get('svix-id') ?? ''
    const timestamp = request.headers.get('svix-timestamp') ?? ''
    const signatures = request.headers.get('svix-signature') ?? ''
    if (!id || !/^\d+$/.test(timestamp) || Math.abs((options.now ?? Date.now)() / 1000 - Number(timestamp)) > 300) return response(401, { error: 'Invalid signature' })
    const body = await request.text()
    try {
      const bytes = Uint8Array.from(atob(options.secret.replace(/^whsec_/, '')), char => char.charCodeAt(0))
      const key = await crypto.subtle.importKey('raw', bytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
      const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${timestamp}.${body}`))
      const expected = btoa(String.fromCharCode(...new Uint8Array(digest)))
      if (!signatures.split(/\s+/).some(signature => signature.startsWith('v1,') && timingSafeEqual(signature.slice(3), expected))) return response(401, { error: 'Invalid signature' })
    } catch { return response(401, { error: 'Invalid signature' }) }
    let event: { type?: string; data?: { email_id?: string; tags?: Record<string, unknown> } }
    try { event = JSON.parse(body) } catch { return response(400, { error: 'Invalid event' }) }
    if (!event || typeof event !== 'object') return response(400, { error: 'Invalid event' })
    const kinds: Record<string, string> = { 'email.delivered': 'delivered', 'email.bounced': 'bounced', 'email.complained': 'complained', 'email.failed': 'failed' }
    const kind = typeof event.type === 'string' && Object.hasOwn(kinds, event.type) ? kinds[event.type] : undefined
    if (!kind) return response(200, { ignored: true })
    if (typeof event.data?.email_id !== 'string' || !event.data.email_id) return response(400, { error: 'Invalid event' })
    const deliveryId = event.data.tags?.devsched_delivery_id
    const correlation = typeof deliveryId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(deliveryId) ? { p_delivery_id: deliveryId } : {}
    try {
      const result = await options.rpc('record_email_provider_event', { p_event_id: id, p_provider_id: event.data.email_id, p_kind: kind, ...correlation })
      if (result.error) return response(503, { error: 'Event persistence unavailable' })
      return response(200, { received: true })
    } catch { return response(503, { error: 'Event persistence unavailable' }) }
  }
}

export function createUnsubscribeHandler(options: { rpc: Rpc; siteUrl?: string }) {
  return async (request: Request): Promise<Response> => {
    const headers = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' }
    if (request.method !== 'GET' && request.method !== 'POST') return response(405, { error: 'Method not allowed' })
    const token = new URL(request.url).searchParams.get('token') ?? ''
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) return response(400, { error: 'Invalid unsubscribe link' })
    if (request.method === 'GET') {
      // Hosted Supabase rewrites HTML to plain text. Confirm on the app host;
      // keep the capability in a fragment so it is absent from server logs.
      const target = new URL(safeLink('/email-unsubscribe', options.siteUrl ?? 'https://devsched.dcsbisu.com'))
      target.hash = new URLSearchParams({ token }).toString()
      return new Response(null, { status: 303, headers: { ...headers, Location: target.href } })
    }
    try {
      const result = await options.rpc('unsubscribe_notification_email', { p_token: token })
      if (result.error) return response(503, { error: 'Unable to save. Please retry.' })
      return new Response('Request received. If this link is active, notification email is now disabled. Manage email in DevSched Preferences.', { headers })
    } catch { return response(503, { error: 'Unable to save. Please retry.' }) }
  }
}
