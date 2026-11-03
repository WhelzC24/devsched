import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
const db = new PGlite()
const teacher = '00000000-0000-0000-0000-000000000010', secondTeacher = '00000000-0000-0000-0000-000000000030'
const course = '30000000-0000-0000-0000-000000000001'
const assignment = '10000000-0000-0000-0000-000000000099'
try {
  await db.exec(await readFile(new URL('../supabase/tests/fixtures/project_authority_schema.sql', import.meta.url), 'utf8'))
  await db.exec(`alter table course_sections add archived_at timestamptz;
    alter table notifications add source_task_id uuid,add source_section_id uuid;
    create table assignment_submissions(task_id uuid,student_id uuid,status text,grade numeric,unique(task_id,student_id));
    create function private.is_active_account(u uuid) returns boolean language sql stable as $$select u is not null$$;
    create schema cron;
    create function cron.schedule(text,text,text) returns bigint language sql as $$select 1::bigint$$;`)
  await db.query("insert into tasks(id,title,created_by,section_id,status,due_date) values($1,'Follow-up QA',$2,$3,'todo',now()-interval '1 minute')", [assignment, teacher, course])
  await db.exec(await readFile(new URL('../supabase/migrations/20261103030000_assignment_followups.sql', import.meta.url), 'utf8'))
  const count = async () => Number((await db.query("select count(*) n from notifications where type='assignment_follow_up'")).rows[0].n)
  await db.exec('select private.check_assignment_followups()')
  assert.equal(await count(), 0, 'Disabled rollout sends nothing')
  await db.exec("update private.assignment_followup_config set enabled=true,starts_at=now()-interval '1 day';")
  await db.exec('select private.check_assignment_followups();select private.check_assignment_followups();')
  assert.equal(await count(), 1)
  const notice = (await db.query("select * from notifications where type='assignment_follow_up'")).rows[0]
  assert.equal(notice.user_id, teacher)
  assert.match(notice.message, /3 enrolled students/)
  assert.ok(notice.link.endsWith(`#assignment-${assignment}`))
  await db.query('update tasks set due_date=now()+interval \'1 day\' where id=$1', [assignment])
  await db.exec('select private.check_assignment_followups()')
  assert.equal(await count(), 1, 'Future deadlines do not send')
  await db.query("update tasks set due_date=now()-interval '2 minutes' where id=$1", [assignment])
  await db.query("insert into assignment_submissions select $1,student_id,'graded',0 from enrollments where section_id=$2", [assignment, course])
  await db.exec('select private.check_assignment_followups()')
  assert.equal(await count(), 1, 'Zero grades suppress missing alerts')
  await db.query("update assignment_submissions set status='submitted',grade=null where task_id=$1", [assignment])
  await db.exec('select private.check_assignment_followups()')
  assert.equal(await count(), 1, 'Submitted work suppresses follow-up')
  await db.query("update assignment_submissions set status='returned' where task_id=$1", [assignment])
  await db.query('update course_sections set archived_at=now() where id=$1', [course])
  await db.exec('select private.check_assignment_followups()')
  assert.equal(await count(), 1)
  await db.query('update course_sections set archived_at=null,instructor_id=$1 where id=$2', [secondTeacher, course])
  await db.query("update profiles set role='instructor' where id=$1", [secondTeacher])
  await db.exec('select private.check_assignment_followups();select private.check_assignment_followups();')
  assert.equal(await count(), 2)
  assert.equal((await db.query("select user_id from notifications where type='assignment_follow_up' order by created_at desc limit 1")).rows[0].user_id, secondTeacher)
  await db.exec("update private.assignment_followup_config set starts_at=now()+interval '1 day';")
  await db.query("update tasks set due_date=now()-interval '3 minutes' where id=$1", [assignment])
  await db.exec('select private.check_assignment_followups()')
  assert.equal(await count(), 2, 'Activation cutoff prevents historical catch-up spam')
  await db.exec('set role authenticated')
  await assert.rejects(db.exec('select private.check_assignment_followups()'), /permission/i)
  console.log('PASS: current missing/returned counts, zero-grade/submission suppression, deadline/recipient dedup, reassignment, archive, rollout cutoff and private scheduler')
} catch (error) { console.error(error.code === 'ERR_ASSERTION' ? error.stack : error.message); process.exitCode = 1 }
finally { await db.close() }
