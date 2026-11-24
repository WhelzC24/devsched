// Run hourly with authorized server-side credentials; never bundle these in Vite.
import { createClient } from '@supabase/supabase-js'
const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) throw new Error('Server-side Supabase cleanup credentials are required')
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

async function cleanup(bucket, list, finish, params) {
  const { data, error } = await db.rpc(list)
  if (error) throw new Error(`Could not list cleanup candidates for ${bucket}`)
  for (const item of data) {
    const result = await db.storage.from(bucket).remove([item.storage_path])
    if (result.error) throw new Error(`Object cleanup failed for ${bucket}; metadata retained for retry`)
    const done = await db.rpc(finish, params(item))
    if (done.error) throw new Error(`Metadata cleanup failed for ${bucket}; retry on next run`)
  }
  console.log(`${bucket} cleanup processed ${data.length} candidates`)
}

const results = await Promise.allSettled([
  cleanup('assignment-files', 'expired_assignment_uploads', 'finish_assignment_upload_cleanup', item => ({ p_id: item.id })),
  cleanup('course-material-files', 'queued_course_material_files', 'finish_course_material_file_cleanup', item => ({ p_path: item.storage_path })),
])
for (const result of results) {
  if (result.status === 'rejected') {
    console.error(result.reason.message)
    process.exitCode = 1
  }
}
