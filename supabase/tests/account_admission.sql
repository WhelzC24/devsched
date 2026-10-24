-- Synthetic identities only. The runner always rolls this transaction back.
do $$ begin
  if to_regprocedure('public.get_account_admission()') is null then
    raise exception 'Account admission API is not implemented';
  end if;
end $$;

insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('ad000000-0000-4000-8000-000000000001','admission-admin@example.test',now(),'{}'),
 ('ad000000-0000-4000-8000-000000000002','admission-faculty@bisu.edu.ph',now(),'{}'),
 ('ad000000-0000-4000-8000-000000000003','admission-student@example.test',now(),'{}'),
 ('ad000000-0000-4000-8000-000000000004','admission-unconfirmed@bisu.edu.ph',null,'{}'),
 ('ad000000-0000-4000-8000-000000000005','admission-rejected@bisu.edu.ph',now(),'{}'),
 ('ad000000-0000-4000-8000-000000000006','admission-withdraw@bisu.edu.ph',now(),'{}'),
 ('ad000000-0000-4000-8000-000000000007','admission-active-student@bisu.edu.ph',now(),'{}');
update public.profiles set role='admin',onboarding_completed=true where id='ad000000-0000-4000-8000-000000000001';
update private.account_admissions set state='active' where user_id='ad000000-0000-4000-8000-000000000001';
update private.account_admission_config set enabled=true where id;
set local role authenticated;
select set_config('request.jwt.claim.sub','ad000000-0000-4000-8000-000000000002',true);
do $$ declare snapshot jsonb; begin
  snapshot:=public.get_account_admission();
  assert snapshot->>'state'='setup_required','new account needs setup';
  snapshot:=public.submit_instructor_request('Synthetic Faculty','Computer Science');
  assert snapshot->>'state'='instructor_pending','submission must not grant portal access';
  assert (public.submit_instructor_request('Synthetic Faculty','Computer Science')->'request'->>'id')=(snapshot->'request'->>'id'),'double submit must be idempotent';
  assert (select count(*) from public.tasks)=0,'pending applicant cannot read tasks';
  assert (select count(*) from public.course_sections)=0,'pending applicant cannot browse courses';
  assert (select count(*) from public.profiles)=1,'only own minimum profile is visible';
  insert into public.audit_logs(user_id,event_type) values(auth.uid(),'login');
  assert (select count(*) from public.audit_logs)=0,'pending login audit insert must not expose audit history';
  assert (select count(*) from public.get_profiles_decrypted(array['ad000000-0000-4000-8000-000000000001'::uuid]))=0,'profile RPC cannot leak another identity';
  begin perform public.join_course_by_code('WRONG');raise exception 'pending RPC bypass';
  exception when insufficient_privilege then null;end;
  begin
    insert into public.tasks(title,created_by) values('Forbidden','ad000000-0000-4000-8000-000000000002');
    raise exception 'pending task insert unexpectedly succeeded';
  exception when insufficient_privilege then null; end;
  begin insert into storage.objects(bucket_id,name) values('resources','ad000000-0000-4000-8000-000000000002/forbidden');raise exception 'pending storage upload succeeded';
  exception when insufficient_privilege then null;end;
  begin perform public.complete_student_setup('123456');raise exception 'instructor can bypass review';
  exception when check_violation then null;end;
  begin perform public.list_instructor_requests();raise exception 'applicant can inspect admin queue';
  exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role service_role;
do $$begin
  assert (select count(*) from public.filter_active_notification_recipients(array['ad000000-0000-4000-8000-000000000002'::uuid]))=0,'service-role push excludes pending applicant';
  assert (select count(*) from public.filter_active_notification_recipients(array['ad000000-0000-4000-8000-000000000002'::uuid],true))=1,'private status notice may reach its applicant';
end$$;
reset role;
do $$begin
  assert not private.email_can_access('ad000000-0000-4000-8000-000000000002','/'),'email audience excludes pending applicant';
  assert private.email_can_access('ad000000-0000-4000-8000-000000000002','/account-status'),'own decision email retains status-link access';
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','ad000000-0000-4000-8000-000000000001',true);
do $$ declare r jsonb;outcome jsonb;begin
  select value into r from jsonb_array_elements(public.list_instructor_requests()) where value->>'userId'='ad000000-0000-4000-8000-000000000002';
  assert r->>'userId'='ad000000-0000-4000-8000-000000000002','admin can inspect pending request';
  outcome:=public.decide_instructor_request((r->>'id')::uuid,(r->>'version')::integer,'approved',null);
  assert outcome->>'status'='approved','admin approves same identity';
  assert public.decide_instructor_request((r->>'id')::uuid,(r->>'version')::integer,'approved',null)=outcome,'retry must be idempotent';
end $$;
select set_config('request.jwt.claim.sub','ad000000-0000-4000-8000-000000000002',true);
do $$ begin
  assert public.get_account_admission()->>'state'='active','approved account becomes active';
  assert (select role from public.profiles where id=auth.uid())='instructor','approved account has instructor role';
end $$;
select set_config('request.jwt.claim.sub','ad000000-0000-4000-8000-000000000004',true);
do $$ begin
  begin perform public.submit_instructor_request('Unconfirmed Faculty','CS');raise exception 'unconfirmed email accepted';
  exception when check_violation then null;end;
end $$;
select set_config('request.jwt.claim.sub','ad000000-0000-4000-8000-000000000003',true);
do $$ begin
  assert public.complete_student_setup('123456')->>'state'='active','student setup is atomic';
  begin perform public.submit_instructor_request('Other Domain','CS');raise exception 'foreign instructor domain accepted';
  exception when check_violation then null;end;
end $$;
select set_config('request.jwt.claim.sub','ad000000-0000-4000-8000-000000000005',true);
select public.submit_instructor_request('Rejected Faculty','CS');
select set_config('request.jwt.claim.sub','ad000000-0000-4000-8000-000000000001',true);
do $$ declare r jsonb;begin
  select value into r from jsonb_array_elements(public.list_instructor_requests()) where value->>'userId'='ad000000-0000-4000-8000-000000000005';
  begin perform public.decide_instructor_request((r->>'id')::uuid,9,'approved',null);raise exception 'stale decision accepted';
  exception when serialization_failure then null;end;
  begin perform public.decide_instructor_request((r->>'id')::uuid,1,'rejected','');raise exception 'empty rejection accepted';
  exception when check_violation then null;end;
  perform public.decide_instructor_request((r->>'id')::uuid,1,'rejected','Please confirm department with the school.');
  begin perform public.decide_instructor_request((r->>'id')::uuid,1,'approved',null);raise exception 'conflicting terminal decision accepted';
  exception when serialization_failure then null;end;
end $$;
select set_config('request.jwt.claim.sub','ad000000-0000-4000-8000-000000000005',true);
do $$ begin
  assert public.get_account_admission()->>'state'='setup_required','rejected applicant needs setup';
  assert public.get_account_admission()->'request'->>'reason'='Please confirm department with the school.','private reason retained';
  assert (select count(*) from public.notifications where link='/account-status')=1,'private decision notice visible';
  begin perform public.complete_student_setup('123456');raise exception 'rejected applicant bypasses review';
  exception when check_violation then null;end;
  begin perform public.submit_instructor_request('Rejected Faculty','CS');raise exception 'resubmission rate limit bypassed';
  exception when check_violation then null;end;
end $$;
select set_config('request.jwt.claim.sub','ad000000-0000-4000-8000-000000000006',true);
do $$ declare r jsonb;begin
  r:=public.submit_instructor_request('Withdraw Faculty','CS')->'request';
  perform public.withdraw_instructor_request((r->>'id')::uuid,1);
  assert public.get_account_admission()->'request'->>'status'='withdrawn','withdrawal closes request';
  begin perform public.complete_student_setup('123456');raise exception 'withdrawn applicant bypasses review';
  exception when check_violation then null;end;
end $$;
reset role;
insert into public.course_sections(id,name,instructor_id) values('ad100000-0000-4000-8000-000000000001','Synthetic admission conflict','ad000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','ad000000-0000-4000-8000-000000000007',true);
select public.complete_student_setup('123457');
do $$ begin
  begin update public.profiles set role='instructor' where id=auth.uid();raise exception 'client role escalation succeeded';
  exception when insufficient_privilege then null;end;
  assert public.submit_instructor_request('Active Student Applicant','CS')->>'state'='active','active student keeps portal access while pending';
end $$;
reset role;
insert into public.enrollments(student_id,section_id) values('ad000000-0000-4000-8000-000000000007','ad100000-0000-4000-8000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub','ad000000-0000-4000-8000-000000000001',true);
do $$ declare r jsonb;begin
  select value into r from jsonb_array_elements(public.list_instructor_requests()) where value->>'userId'='ad000000-0000-4000-8000-000000000007';
  assert jsonb_array_length(r->'conflicts')>0,'administrator sees promotion blockers';
  begin perform public.decide_instructor_request((r->>'id')::uuid,1,'approved',null);raise exception 'enrolled student promotion succeeded';
  exception when check_violation then null;end;
end $$;
reset role;
do $$ begin
  assert (select count(*) from private.instructor_request_history h join private.instructor_requests r on r.id=h.request_id where r.user_id::text like 'ad000000-%')=3,'one immutable history entry per terminal decision';
  assert (select count(*) from public.audit_logs where user_id='ad000000-0000-4000-8000-000000000001' and event_type='instructor_request_approved')=1,'one audit per decision';
  assert (select count(*) from public.audit_logs where user_id='ad000000-0000-4000-8000-000000000001' and event_type='instructor_request_rejected')=1,'one rejection audit';
  assert not has_table_privilege('authenticated','private.instructor_requests','SELECT'),'private requests denied';
  assert not has_function_privilege('anon','public.get_account_admission()','EXECUTE'),'anonymous status denied';
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','ad000000-0000-4000-8000-000000000001',true);
do $$declare r jsonb;begin
  select value into r from jsonb_array_elements(public.list_instructor_requests()) where value->>'userId'='ad000000-0000-4000-8000-000000000005';
  perform public.resolve_instructor_account_type((r->>'id')::uuid,(r->>'version')::integer,'Applicant requested student setup.');
end$$;
select set_config('request.jwt.claim.sub','ad000000-0000-4000-8000-000000000005',true);
do $$begin
  assert public.get_account_admission()->'request'='null'::jsonb,'administrator resolution unlocks student setup without deleting history';
  assert public.complete_student_setup('123458')->>'state'='active','resolved applicant can complete validated student setup';
end$$;
reset role;

-- Confirmed evidence must come from Auth, never the editable profile mirror.
update public.profiles set email_encrypted=convert_to('victim.faculty@bisu.edu.ph','UTF8') where id='ad000000-0000-4000-8000-000000000007';
set local role authenticated;
select set_config('request.jwt.claim.sub','ad000000-0000-4000-8000-000000000001',true);
do $$declare r jsonb;begin
  select value into r from jsonb_array_elements(public.list_instructor_requests()) where value->>'userId'='ad000000-0000-4000-8000-000000000007';
  assert r->>'email' <> 'victim.faculty@bisu.edu.ph','editable profile email must not impersonate confirmed identity';
end$$;
reset role;
-- Legacy sectionless membership is also student work: promotion must block.
delete from public.enrollments where student_id='ad000000-0000-4000-8000-000000000007';
insert into public.projects(id) values('ad100000-0000-4000-8000-000000000002');
insert into public.project_members(project_id,user_id,role) values('ad100000-0000-4000-8000-000000000002','ad000000-0000-4000-8000-000000000007','owner');
set local role authenticated;
select set_config('request.jwt.claim.sub','ad000000-0000-4000-8000-000000000001',true);
do $$declare r jsonb;begin
  select value into r from jsonb_array_elements(public.list_instructor_requests()) where value->>'userId'='ad000000-0000-4000-8000-000000000007';
  assert jsonb_array_length(r->'conflicts')>0,'legacy sectionless membership blocks promotion';
  begin perform public.decide_instructor_request((r->>'id')::uuid,1,'approved',null);raise exception 'legacy student owner promotion succeeded';
  exception when check_violation then null;end;
end$$;
reset role;
