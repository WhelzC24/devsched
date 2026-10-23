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
 ('ad000000-0000-4000-8000-000000000006','admission-withdraw@bisu.edu.ph',now(),'{}');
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
  assert (select count(*) from public.get_profiles_decrypted(array['ad000000-0000-4000-8000-000000000001'::uuid]))=0,'profile RPC cannot leak another identity';
  begin perform public.join_course_by_code('WRONG');raise exception 'pending RPC bypass';
  exception when insufficient_privilege then null;end;
  begin
    insert into public.tasks(title,created_by) values('Forbidden','ad000000-0000-4000-8000-000000000002');
    raise exception 'pending task insert unexpectedly succeeded';
  exception when insufficient_privilege then null; end;
  begin perform public.complete_student_setup('123456');raise exception 'instructor can bypass review';
  exception when check_violation then null;end;
  begin perform public.list_instructor_requests();raise exception 'applicant can inspect admin queue';
  exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','ad000000-0000-4000-8000-000000000001',true);
do $$ declare r jsonb;outcome jsonb;begin
  r:=public.list_instructor_requests()->0;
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
do $$ begin
  assert (select count(*) from private.instructor_request_history)=3,'one immutable history entry per terminal decision';
  assert (select count(*) from public.audit_logs where event_type='instructor_request_approved')=1,'one audit per decision';
  assert (select count(*) from public.audit_logs where event_type='instructor_request_rejected')=1,'one rejection audit';
  assert not has_table_privilege('authenticated','private.instructor_requests','SELECT'),'private requests denied';
  assert not has_function_privilege('anon','public.get_account_admission()','EXECUTE'),'anonymous status denied';
end $$;
