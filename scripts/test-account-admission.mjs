import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'

const db = new PGlite()
const read = file => readFile(new URL(`../${file}`, import.meta.url), 'utf8')
try {
  await db.exec(await read('supabase/tests/fixtures/account_admission_schema.sql'))
  await db.exec(await read('supabase/migrations/20261023151445_account_admission.sql'))
  await db.exec(await read('supabase/migrations/20261023151448_account_admission_enforcement.sql'))
  await db.exec(await read('supabase/tests/account_admission.sql'))
  console.log('PASS: account admission, pending isolation, manual decisions, retries, rejection, withdrawal, institutional identity and privilege denial')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally { await db.close() }
