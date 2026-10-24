import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'

const db = new PGlite()
const read = file => readFile(new URL(`../${file}`, import.meta.url), 'utf8')
try {
  await db.exec(await read('supabase/tests/fixtures/account_admission_schema.sql'))
  await db.exec(`insert into auth.users(id,email,email_confirmed_at) values
    ('ae000000-0000-4000-8000-000000000001','existing-student@example.test',now()),
    ('ae000000-0000-4000-8000-000000000002','existing-instructor@example.test',now()),
    ('ae000000-0000-4000-8000-000000000003','existing-admin@example.test',now());
    update profiles set onboarding_completed=true where id='ae000000-0000-4000-8000-000000000001';
    update profiles set role='instructor' where id='ae000000-0000-4000-8000-000000000002';
    update profiles set role='admin' where id='ae000000-0000-4000-8000-000000000003';`)
  await db.exec(await read('supabase/migrations/20261023151445_account_admission.sql'))
  await db.exec(await read('supabase/migrations/20261023151448_account_admission_enforcement.sql'))
  await db.exec(`do $$begin
    assert not(select enabled from private.account_admission_config where id),'migrations must not activate enforcement';
    assert (select count(*) from private.account_admissions where state='active')=3,'existing completed students, instructors and admins retain active admission';
    assert not private.is_active_account(null),'anonymous identity must not be active';
    assert not has_function_privilege('authenticated','private.activate_account_admission()','EXECUTE'),'clients cannot activate server cutover';
  end$$;`)
  await db.exec(await read('supabase/tests/account_admission.sql'))
  console.log('PASS: account admission, pending isolation, manual decisions, retries, rejection, withdrawal, institutional identity and privilege denial')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally { await db.close() }
