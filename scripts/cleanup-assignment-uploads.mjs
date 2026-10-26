// Run hourly with authorized server-side credentials; never bundle these in Vite.
import { createClient } from '@supabase/supabase-js'
const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) throw new Error('Server-side Supabase cleanup credentials are required')
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const { data, error } = await db.rpc('expired_assignment_uploads')
if (error) throw new Error('Could not list abandoned uploads')
let cleaned = 0
for (const upload of data) {
  const result = await db.storage.from('assignment-files').remove([upload.storage_path])
  if (result.error) throw new Error('Object cleanup failed; metadata retained for retry')
  const done = await db.rpc('finish_assignment_upload_cleanup', { p_id: upload.id })
  if (done.error) throw new Error('Metadata cleanup failed; retry on next run')
  cleaned++
}
console.log(`Assignment upload cleanup processed ${cleaned} expired candidates`)
