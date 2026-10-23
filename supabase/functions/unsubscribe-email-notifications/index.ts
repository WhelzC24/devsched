import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createUnsubscribeHandler } from '../notification-email/endpoints.ts'
import { serviceRpc } from '../notification-email/runtime.ts'

Deno.serve(createUnsubscribeHandler({ rpc: serviceRpc(), siteUrl: Deno.env.get('SITE_URL') }))
