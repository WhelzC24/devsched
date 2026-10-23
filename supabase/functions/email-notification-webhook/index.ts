import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createWebhookHandler } from '../notification-email/endpoints.ts'
import { serviceRpc } from '../notification-email/runtime.ts'

Deno.serve(createWebhookHandler({ secret: Deno.env.get('RESEND_WEBHOOK_SECRET'), rpc: serviceRpc() }))
