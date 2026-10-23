import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'

// This suite is intentionally Docker-only. Never use a hosted URL or .env password.
const container = 'supabase_db_devsched-agent-qa'
const migrationFiles = process.argv.slice(2)
const migrations = await Promise.all(migrationFiles.map(file => readFile(file, 'utf8')))
const test = await readFile(new URL('../supabase/tests/account_admission.sql', import.meta.url), 'utf8')
try {
  const result = execFileSync('docker', ['exec', '-i', container, 'psql', '-X', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q'], {
    input: `begin;\n${migrations.join('\n')}\n${test}\nrollback;`, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024,
  })
  console.log(result.trim())
  console.log('PASS: isolated account admission and instructor decision suite (transaction rolled back)')
} catch (error) {
  console.error(error.stderr?.toString() || error.message)
  process.exitCode = 1
}
