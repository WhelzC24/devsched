import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const db = new PGlite()
const fixture = name => readFile(new URL(`../supabase/${name}`, import.meta.url), 'utf8')
const instructor = '00000000-0000-0000-0000-000000000010'
const enrolled = '00000000-0000-0000-0000-000000000020'
const outsider = '00000000-0000-0000-0000-000000000021'
const section = '00000000-0000-0000-0000-000000000100'
const id = '00000000-0000-0000-0000-000000000200'
const path = `${section}/${instructor}/${id}/pdf`

async function asUser(user, run) {
  await db.exec('set role authenticated')
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user])
  try { return await run() } finally { await db.exec('reset role') }
}

try {
  await db.exec(`
    create role authenticated;
    create schema auth;
    create schema private;
    create schema storage;
    create function auth.uid() returns uuid language sql stable
      as $$ select current_setting('request.jwt.claim.sub', true)::uuid $$;
    create function storage.foldername(text) returns text[] language sql immutable
      as $$ select (string_to_array($1, '/'))[1:cardinality(string_to_array($1, '/'))-1] $$;
    create table profiles(id uuid primary key, role text);
    create table course_sections(id uuid primary key, name text, instructor_id uuid, archived_at timestamptz);
    create table enrollments(section_id uuid, student_id uuid);
    create table course_materials(id uuid primary key, section_id uuid, created_by uuid, file_path text);
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(bucket_id text, name text, owner_id text);
    alter table storage.objects enable row level security;
    alter table course_materials enable row level security;
    grant usage on schema auth, storage to authenticated;
    grant select on profiles, course_sections, enrollments to authenticated;
    grant select, insert on course_materials, storage.objects to authenticated;
    create policy visible_materials on course_materials for select to authenticated using (
      created_by=auth.uid() or exists (
        select 1 from enrollments e where e.section_id=course_materials.section_id and e.student_id=auth.uid()
      )
    );
    create policy create_material on course_materials for insert to authenticated with check (created_by=auth.uid());
    insert into profiles values ('${instructor}', 'instructor'), ('${enrolled}', 'student'), ('${outsider}', 'student');
    insert into course_sections values ('${section}', 'A course name', '${instructor}', null);
    insert into enrollments values ('${section}', '${enrolled}');
  `)
  await db.exec(await fixture('migrations/20261124150000_course_material_files.sql'))

  const upload = (name, owner) => db.query("insert into storage.objects values ('course-material-files', $1, $2)", [name, owner])
  const publish = (recordId, name) => db.query(
    "insert into course_materials (id, section_id, created_by, file_path, file_name) values ($1, $2, $3, $4, 'guide.pdf')",
    [recordId, section, instructor, name],
  )
  const visible = () => db.query("select name from storage.objects where bucket_id='course-material-files'")
  await assert.rejects(asUser(enrolled, () => upload(`${section}/${enrolled}/${id}/pdf`, enrolled)), /row-level security/)
  await assert.rejects(asUser(instructor, () => publish(id, path)), /file is unavailable/)
  await asUser(instructor, () => upload(path, instructor))
  assert.equal((await asUser(instructor, visible)).rows.length, 1, 'instructor can confirm an immutable staged upload')
  assert.equal((await asUser(enrolled, visible)).rows.length, 0, 'enrolled student cannot read an unpublished file')
  await assert.rejects(asUser(instructor, () => publish('00000000-0000-0000-0000-000000000201', path)), /file is unavailable/)
  await asUser(instructor, () => publish(id, path))
  assert.deepEqual((await asUser(enrolled, visible)).rows, [{ name: path }])
  assert.equal((await asUser(outsider, visible)).rows.length, 0)
  await db.exec('delete from enrollments; update course_sections set archived_at = now()')
  assert.equal((await asUser(enrolled, visible)).rows.length, 0, 'former student loses access')
  await assert.rejects(asUser(instructor, () => upload(path.replace('/pdf', '/jpg'), instructor)), /row-level security/)
  console.log('PASS: private course material publication, enrollment-scoped access, staged files, path binding and archive guard')
} finally {
  await db.close()
}
