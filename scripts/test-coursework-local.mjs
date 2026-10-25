// Dedicated fixtures only. Never accepts a hosted API or production credentials.
import { execFileSync, spawn } from 'node:child_process'
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
const backend=process.env.SUPABASE_LOCAL_WORKDIR
if(!backend)throw new Error('Set SUPABASE_LOCAL_WORKDIR to the isolated Docker project')
const fixtureFile=new URL('../.superpowers/sdd/2026-10-25-coursework-feedback/local-fixture.json',import.meta.url)
if(process.argv.includes('--keep')){
  execFileSync('git',['check-ignore','--quiet',fileURLToPath(fixtureFile)],{stdio:'ignore'})
  const exists=await access(fixtureFile).then(()=>true,()=>false)
  if(exists)throw new Error('Clean up the existing retained local fixture before retaining another')
  await mkdir(new URL('./',fixtureFile),{recursive:true})
}
const container='supabase_db_devsched-agent-qa'
const label=execFileSync('docker',['inspect',container,'--format','{{index .Config.Labels "com.supabase.cli.project"}}'],{encoding:'utf8'}).trim()
assert.equal(label,'devsched-agent-qa')
const local=execFileSync('supabase',['status','--workdir',backend,'-o','env'],{encoding:'utf8',stdio:['ignore','pipe','pipe']})
const values=Object.fromEntries([...local.matchAll(/^([A-Z_]+)="([^"]*)"$/gm)].map(m=>[m[1],m[2]]))
assert.equal(values.API_URL,'http://127.0.0.1:55421','Refuse any non-QA endpoint')
const sql=text=>new Promise((resolve,reject)=>{
  const child=spawn('docker',['exec','-i',container,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres'],{stdio:['pipe','pipe','pipe']})
  let out='',err='';child.stdout.on('data',x=>{out+=x});child.stderr.on('data',x=>{err+=x})
  child.on('error',reject);child.on('close',code=>code===0?resolve(out.trim()):reject(new Error('Local SQL failed: '+err.slice(-500))));child.stdin.end(text)
})
assert.equal(await sql('select enabled from private.email_delivery_config where id;'),'f','Local email sending must stay disabled')
const migrations=[['20261025010000_coursework_editing.sql','update_course_assignment'],['20261025020000_assignment_attachments.sql','begin_assignment_upload'],['20261025030000_assignment_submission_revision.sql','submit_course_assignment'],['20261025040000_assignment_points.sql','set_assignment_max_points'],['20261025050000_assignment_file_retention.sql','expire_detached_assignment_file']]
for(const [file,name] of migrations){
  if(await sql(`select count(*) from pg_proc p where p.proname='${name}';`)==='0')await sql(await readFile(new URL(`../supabase/migrations/${file}`,import.meta.url),'utf8'))
}
await sql("notify pgrst,'reload schema';")
const admin=createClient(values.API_URL,values.SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}})
const users=[],clients=[];const course=randomUUID(), task=randomUUID();const password=`QAa1!${randomUUID()}`
let retained=false
const check=result=>{if(result.error)throw new Error(result.error.message);return result.data}
try{
  for(const role of ['instructor','student','student','instructor','admin']){
    const email=`coursework-${randomUUID()}@example.test`
    const account=check(await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:`Coursework QA ${role}`}})).user
    users.push({id:account.id,email,role})
    await sql(`update public.profiles set role='${role}',onboarding_completed=true where id='${account.id}'; insert into private.account_admissions(user_id,state) values('${account.id}','active') on conflict(user_id) do update set state='active';`)
    const client=createClient(values.API_URL,values.ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}})
    check(await client.auth.signInWithPassword({email,password}));clients.push(client)
  }
  const [teacher,student,peer,otherTeacher]=clients
  await sql(`insert into course_sections(id,name,code,instructor_id,created_by,source) values('${course}','Coursework QA','QA-${course.slice(0,6)}','${users[0].id}','${users[0].id}','instructor');
    insert into enrollments(section_id,student_id) values('${course}','${users[1].id}'),('${course}','${users[2].id}');
    insert into tasks(id,section_id,title,description,created_by,status) values('${task}','${course}','Attachment and score QA','Original instructions','${users[0].id}','todo');`)
  const pdf=new TextEncoder().encode('%PDF-1.4\nSynthetic coursework fixture\n')
  const upload=check(await student.rpc('begin_assignment_upload',{p_task_id:task,p_name:'work.pdf',p_content_type:'application/pdf',p_size:pdf.length}))
  assert.ok((await peer.storage.from('assignment-files').upload(upload.storage_path,pdf,{contentType:'application/pdf'})).error,'Peer upload must be rejected')
  check(await student.storage.from('assignment-files').upload(upload.storage_path,pdf,{contentType:'application/pdf'}))
  assert.ok((await teacher.storage.from('assignment-files').createSignedUrl(upload.storage_path,60)).error,'Unsubmitted files remain private')
  const op=randomUUID()
  const sent=check(await student.rpc('submit_course_assignment',{p_task_id:task,p_expected_updated_at:null,p_content:'File-only fixture',p_attachment_ids:[upload.id],p_operation_id:op}))
  assert.equal(check(await student.rpc('submit_course_assignment',{p_task_id:task,p_expected_updated_at:null,p_content:'Retry overwrite',p_attachment_ids:[upload.id],p_operation_id:op})).content,'File-only fixture')
  const download=check(await teacher.storage.from('assignment-files').createSignedUrl(upload.storage_path,60))
  assert.equal((await fetch(download.signedUrl)).status,200)
  assert.ok((await peer.storage.from('assignment-files').createSignedUrl(upload.storage_path,60)).error,'Classmates cannot download work')
  assert.equal(check(await peer.from('assignment_submissions').select('id').eq('task_id',task)).length,0)
  assert.ok((await student.from('assignment_submissions').update({grade:100}).eq('id',sent.id)).error,'Student grade forgery must be denied')
  assert.ok((await otherTeacher.rpc('review_course_submission',{p_id:sent.id,p_expected_updated_at:sent.updated_at,p_status:'graded',p_grade:10,p_feedback:'No access'})).error)
  const graded=check(await teacher.rpc('review_course_submission',{p_id:sent.id,p_expected_updated_at:sent.updated_at,p_status:'graded',p_grade:0,p_feedback:'Zero is a real score'}))
  assert.equal(graded.grade,0)
  await sql(`delete from enrollments where section_id='${course}' and student_id='${users[1].id}';`)
  assert.ok((await student.storage.from('assignment-files').createSignedUrl(upload.storage_path,60)).error,'Removed enrollment loses new signed URLs')
  await sql(`insert into enrollments(section_id,student_id) values('${course}','${users[1].id}'); update course_sections set instructor_id='${users[3].id}' where id='${course}';`)
  assert.ok((await teacher.storage.from('assignment-files').createSignedUrl(upload.storage_path,60)).error,'Reassigned instructor loses access')
  check(await otherTeacher.storage.from('assignment-files').createSignedUrl(upload.storage_path,60))
  await sql(`update course_sections set instructor_id='${users[0].id}' where id='${course}';`)
  const abandoned=check(await student.rpc('begin_assignment_upload',{p_task_id:task,p_name:'abandoned.pdf',p_content_type:'application/pdf',p_size:pdf.length}))
  check(await student.storage.from('assignment-files').upload(abandoned.storage_path,pdf,{contentType:'application/pdf'}))
  await sql(`update assignment_uploads set expires_at=clock_timestamp()-interval '3 hours' where id='${abandoned.id}';`)
  execFileSync(process.execPath,[new URL('./cleanup-assignment-uploads.mjs',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')],{env:{...process.env,SUPABASE_URL:values.API_URL,SUPABASE_SERVICE_ROLE_KEY:values.SERVICE_ROLE_KEY},stdio:['ignore','pipe','pipe']})
  assert.equal(check(await admin.from('assignment_uploads').select('id').eq('id',abandoned.id)).length,0,'Abandoned object metadata is removed after Storage cleanup')
  assert.ok((await admin.storage.from('assignment-files').download(abandoned.storage_path)).error,'Abandoned file was removed through the real Storage API')
  console.log('PASS: real local Auth, private Storage upload/download, retry, score privacy and access revocation')
  if(process.argv.includes('--keep')){
    await writeFile(fixtureFile,JSON.stringify({url:values.API_URL,anonKey:values.ANON_KEY,course,task,users,password},null,2),{flag:'wx'})
    retained=true;console.log('Dedicated local fixture retained for browser QA; no hosted records touched')
  }
}finally{
  for(const client of clients)await client.auth.signOut()
  if(!retained){
    const objects=await admin.from('assignment_uploads').select('id,storage_path').eq('task_id',task)
    if(objects.data?.length){check(await admin.storage.from('assignment-files').remove(objects.data.map(row=>row.storage_path)));check(await admin.from('assignment_uploads').delete().in('id',objects.data.map(row=>row.id)))}
    await sql(`delete from course_sections where id='${course}';`)
    for(const user of users)check(await admin.auth.admin.deleteUser(user.id))
  }
}
