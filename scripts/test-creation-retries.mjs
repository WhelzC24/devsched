import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const db = new PGlite()
const teacher = '00000000-0000-4000-8000-000000000001'
const student = '00000000-0000-4000-8000-000000000002'
const section = '00000000-0000-4000-8000-000000000003'
const operation = '00000000-0000-4000-8000-000000000004'
const request = { kind: 'group', name: 'Course project', projectType: 'group', dueDate: null, memberIds: [student], leaderId: student }
try {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema private;
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    create table public.profiles(id uuid primary key,role text);
    create table public.course_sections(id uuid primary key,instructor_id uuid);
    create table private.active_accounts(id uuid primary key);
    create function private.is_active_account(u uuid) returns boolean language sql as $$ select exists(select 1 from private.active_accounts where id=u) $$;
    create table public.projects(id uuid primary key default gen_random_uuid(),name text);
    create function public.create_course_project(uuid,text,text,date,uuid[],uuid) returns uuid language plpgsql as $$ declare result uuid; begin insert into public.projects(name) values($2) returning id into result; return result; end $$;
    create function public.create_individual_course_projects(uuid,text[],date,uuid[]) returns uuid[] language plpgsql as $$ declare result uuid[]; item text; item_id uuid; begin foreach item in array $2 loop insert into public.projects(name) values(item) returning id into item_id; result:=array_append(result,item_id); end loop; return result; end $$;
    insert into profiles values('${teacher}','instructor'),('${student}','student');
    insert into private.active_accounts values('${teacher}'),('${student}');
    insert into course_sections values('${section}','${teacher}');
    grant usage on schema public,auth to authenticated;
    grant execute on function auth.uid() to authenticated;
  `)
  await db.exec(await readFile(new URL('../supabase/migrations/20261025055000_creation_retries.sql', import.meta.url), 'utf8'))
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [teacher])
  const call = (id = operation, body = request) => db.query('select public.create_course_projects_once($1,$2,$3) ids', [id, section, body])
  const first = (await call()).rows[0].ids
  assert.deepEqual((await call()).rows[0].ids, first, 'retry must return the original project IDs')
  assert.equal((await db.query('select count(*)::int n from projects')).rows[0].n, 1)
  await assert.rejects(call(operation, { ...request, name: 'Different request' }), /different request/i)
  await db.exec(`update projects set name='Newer remote title' where id='${first[0]}'`)
  await call()
  assert.equal((await db.query('select name from projects')).rows[0].name, 'Newer remote title')
  const batch = { kind: 'individual', names: ['One', 'Two'], studentIds: [student, teacher], dueDate: null }
  const batchId = '00000000-0000-4000-8000-000000000005'
  const batchFirst = (await call(batchId, batch)).rows[0].ids
  assert.equal(batchFirst.length, 2)
  assert.deepEqual((await call(batchId, batch)).rows[0].ids, batchFirst)
  await db.exec(`update course_sections set instructor_id=null where id='${section}'`)
  await assert.rejects(call(), /permission|instructor/i)
  await db.exec(`update course_sections set instructor_id='${teacher}' where id='${section}'; delete from private.active_accounts where id='${teacher}'`)
  await assert.rejects(call(), /active account/i)
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [student])
  await assert.rejects(call(), /permission|instructor/i)
  await db.exec('set role authenticated')
  await assert.rejects(db.query('select * from private.course_project_creations'), /permission/i)
  await db.exec('reset role')
  console.log('PASS: project create retries retain IDs, preserve newer data, reject changed payloads and recheck authority')
} finally { await db.close() }
