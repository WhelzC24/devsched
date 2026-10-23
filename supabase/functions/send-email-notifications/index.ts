import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { runtimeWorker } from '../notification-email/runtime.ts'

Deno.serve(runtimeWorker())
