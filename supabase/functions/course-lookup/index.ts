import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from 'jsr:@supabase/supabase-js@2'

const origin = new URL(Deno.env.get('APP_URL') ?? 'https://devsched.dcsbisu.com').origin
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } })
Deno.serve(async request => {
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers })
  if (request.headers.get('Origin') && request.headers.get('Origin') !== origin) return reply({ error: 'Origin not allowed.' }, 403)
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return reply({ error: 'Use POST.' }, 405)
  let code: string
  try {
    const input = await request.json()
    if (typeof input?.code !== 'string' || !/^[a-z0-9-]{4,32}$/i.test(input.code.trim())) throw new Error('Invalid code')
    code = input.code.trim().toUpperCase()
  } catch { return reply({ error: 'Enter the class code your instructor shared.' }, 400) }
  // The last forwarded hop cannot be replaced by a client-supplied JSON key.
  // Missing connection metadata shares one conservative bucket.
  const address = request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'unknown-gateway'
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(address))
  const key = [...new Uint8Array(hash)].map(value => value.toString(16).padStart(2, '0')).join('')
  const { data, error } = await admin.rpc('resolve_course_join_code', { p_class_code: code, p_client_key: key })
  if (error) return reply({ error: error.code === 'P0429' ? 'Too many attempts. Wait a minute and try again.' : 'Course lookup is unavailable. Try again.' }, error.code === 'P0429' ? 429 : 503)
  if (!data) return reply({ error: 'Course not found or unavailable. Check the class code.' }, 404)
  return reply(data)
})
