begin;

do $$ begin
  assert not exists (
    select 1 from public.tasks where id = '269a8116-415c-4615-95b1-b59e0193d860'
  ), 'named legacy task must be removed';
  assert exists (
    select 1 from public.tasks where id = '20000000-0000-0000-0000-000000000005'
  ), 'other historical instructor-created tasks must remain';
  assert not exists (
    select 1 from public.project_members pm
    join public.profiles p on p.id = pm.user_id
    where p.role <> 'student'
  ), 'project membership must contain students only';
end $$;

set local role authenticated;

-- Instructor retains personal and course-assignment creation only.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000010', true);
insert into public.tasks(title, created_by) values ('Allowed instructor personal', auth.uid());
insert into public.tasks(title, section_id, created_by)
values ('Allowed course assignment', '30000000-0000-0000-0000-000000000001', auth.uid());

do $$ begin
  begin
    insert into public.tasks(project_id, created_by, title)
    values ('10000000-0000-0000-0000-000000000001', auth.uid(), 'Forbidden instructor task');
    raise exception 'expected instructor project-task insert to fail';
  exception when insufficient_privilege or raise_exception or check_violation then null;
  end;
end $$;
do $$ begin
  assert not exists (select 1 from public.tasks where title = 'Forbidden instructor task');
end $$;

do $$ begin
  begin
    insert into public.project_members(project_id, user_id, role)
    values ('10000000-0000-0000-0000-000000000001', auth.uid(), 'manager');
    raise exception 'expected instructor membership to fail';
  exception when insufficient_privilege or raise_exception or check_violation then null;
  end;
end $$;
do $$ begin
  assert not exists (
    select 1 from public.project_members
    where project_id = '10000000-0000-0000-0000-000000000001'
      and user_id = '00000000-0000-0000-0000-000000000010'
  );
end $$;

-- Course-project visibility follows the current instructor, not the original creator.
reset role;
update public.course_sections
set instructor_id = '00000000-0000-0000-0000-000000000040'
where id = '30000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000010', true);
do $$ begin
  assert not exists (
    select 1 from public.projects where id = '10000000-0000-0000-0000-000000000001'
  ), 'former course instructor must lose project visibility';
end $$;
reset role;
update public.course_sections
set instructor_id = '00000000-0000-0000-0000-000000000010'
where id = '30000000-0000-0000-0000-000000000001';
set local role authenticated;

-- Instructor course-project creation writes the project and validated roster atomically.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000010', true);
select public.create_course_project(
  '30000000-0000-0000-0000-000000000001',
  'Atomic course group',
  'group',
  '2026-10-01',
  array[
    '00000000-0000-0000-0000-000000000020'::uuid,
    '00000000-0000-0000-0000-000000000021'::uuid
  ],
  '00000000-0000-0000-0000-000000000020'
);
do $$ begin
  assert exists (
    select 1
    from public.projects as project
    join public.project_members as leader on leader.project_id = project.id
    where project.name = 'Atomic course group'
      and leader.user_id = '00000000-0000-0000-0000-000000000020'
      and leader.role = 'manager'
  ), 'atomic creation must include the student leader';
end $$;

-- Even an administrator cannot bypass the validated course-roster RPC.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000040', true);
do $$ begin
  begin
    insert into public.project_members(project_id, user_id, role)
    values (
      '10000000-0000-0000-0000-000000000001',
      '00000000-0000-0000-0000-000000000030',
      'manager'
    );
    raise exception 'expected direct admin course-roster write to fail';
  exception when insufficient_privilege or raise_exception then
    if sqlerrm = 'expected direct admin course-roster write to fail' then raise; end if;
  end;
end $$;
do $$ begin
  assert not exists (
    select 1 from public.project_members
    where project_id = '10000000-0000-0000-0000-000000000001'
      and user_id = '00000000-0000-0000-0000-000000000030'
  );
end $$;

-- Direct role updates cannot bypass the accepted leader-transfer operation.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000020', true);
insert into public.project_members(project_id, user_id, role)
values (
  '10000000-0000-0000-0000-000000000003',
  '00000000-0000-0000-0000-000000000021',
  'member'
);
update public.project_members set role = 'manager'
where project_id = '10000000-0000-0000-0000-000000000003'
  and user_id = '00000000-0000-0000-0000-000000000021';
do $$ begin
  assert not exists (
    select 1 from public.project_members
    where project_id = '10000000-0000-0000-0000-000000000003'
      and user_id = '00000000-0000-0000-0000-000000000021'
      and role = 'manager'
  ), 'direct membership writes must not grant project leadership';
end $$;

-- The per-student course-project batch succeeds or rolls back as one operation.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000010', true);
select public.create_individual_course_projects(
  '30000000-0000-0000-0000-000000000001',
  array['Individual - Student 20', 'Individual - Student 21'],
  null,
  array[
    '00000000-0000-0000-0000-000000000020'::uuid,
    '00000000-0000-0000-0000-000000000021'::uuid
  ]
);
do $$ begin
  assert (select count(*) from public.projects where name like 'Individual - Student %') = 2;
  begin
    perform public.create_individual_course_projects(
      '30000000-0000-0000-0000-000000000001',
      array['Should roll back', 'Invalid owner'],
      null,
      array[
        '00000000-0000-0000-0000-000000000020'::uuid,
        '00000000-0000-0000-0000-000000000030'::uuid
      ]
    );
    raise exception 'expected invalid batch to fail';
  exception when raise_exception or insufficient_privilege then
    if sqlerrm = 'expected invalid batch to fail' then raise; end if;
  end;
  assert not exists (select 1 from public.projects where name = 'Should roll back'),
    'a failed individual-project batch must not leave partial projects';
end $$;

-- Stale instructor writes must affect no project task.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000010', true);
update public.tasks set status = 'completed'
where id = '20000000-0000-0000-0000-000000000003';
do $$ begin
  assert (select status from public.tasks where id = '20000000-0000-0000-0000-000000000003') = 'todo',
    'instructor cannot move a project task';
end $$;

-- Student leader can create and assign same-project work.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000020', true);
insert into public.tasks(project_id, created_by, assigned_to, title)
values (
  '10000000-0000-0000-0000-000000000001',
  auth.uid(),
  '00000000-0000-0000-0000-000000000021',
  'Allowed member task'
);

do $$ begin
  begin
    insert into public.tasks(project_id, created_by, assigned_to, title)
    values (
      '10000000-0000-0000-0000-000000000001',
      auth.uid(),
      '00000000-0000-0000-0000-000000000030',
      'Forbidden outsider task'
    );
    raise exception 'expected outsider assignment to fail';
  exception when insufficient_privilege or raise_exception or check_violation then null;
  end;
end $$;
do $$ begin
  assert not exists (select 1 from public.tasks where title = 'Forbidden outsider task');
end $$;

-- Individual-project work can be assigned only to its sole owner, even if a
-- legacy or forged student membership is present.
reset role;
insert into public.project_members(project_id, user_id, role)
values (
  '10000000-0000-0000-0000-000000000002',
  '00000000-0000-0000-0000-000000000021',
  'member'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000022', true);
do $$ begin
  begin
    insert into public.tasks(project_id, created_by, assigned_to, title)
    values (
      '10000000-0000-0000-0000-000000000002',
      auth.uid(),
      '00000000-0000-0000-0000-000000000021',
      'Forbidden individual member task'
    );
    raise exception 'expected individual non-owner assignment to fail';
  exception when raise_exception or check_violation then
    if sqlerrm = 'expected individual non-owner assignment to fail' then raise; end if;
  end;
end $$;
insert into public.tasks(project_id, created_by, assigned_to, title)
values (
  '10000000-0000-0000-0000-000000000002',
  auth.uid(),
  auth.uid(),
  'Allowed individual owner task'
);

-- Administrators retain a direct repair path for project tasks without
-- becoming project members or valid assignees.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000040', true);
insert into public.tasks(project_id, created_by, assigned_to, title)
values (
  '10000000-0000-0000-0000-000000000001',
  auth.uid(),
  '00000000-0000-0000-0000-000000000020',
  'Administrator repair task'
);
update public.tasks
set title = 'Administrator repaired task'
where title = 'Administrator repair task';
delete from public.tasks where title = 'Administrator repaired task';
do $$ begin
  assert not exists (select 1 from public.tasks where title like 'Administrator % task'),
    'administrator must be able to insert, update, and delete project task repairs';
end $$;

do $$ begin
  begin
    insert into public.tasks(project_id, section_id, created_by, title)
    values (
      '10000000-0000-0000-0000-000000000001',
      '30000000-0000-0000-0000-000000000001',
      auth.uid(),
      'Mixed scope'
    );
    raise exception 'expected mixed task scope to fail';
  exception when check_violation or insufficient_privilege then null;
  end;
end $$;
do $$ begin
  assert not exists (select 1 from public.tasks where title = 'Mixed scope');
end $$;

-- Assigned members may change status but cannot forge protected fields.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000021', true);
update public.tasks set status = 'in_progress'
where id = '20000000-0000-0000-0000-000000000003';
do $$ begin
  assert (select status from public.tasks where id = '20000000-0000-0000-0000-000000000003') = 'in_progress';
  begin
    update public.tasks
    set status = 'completed', title = 'Forged title', assigned_to = auth.uid()
    where id = '20000000-0000-0000-0000-000000000003';
    raise exception 'expected protected field update to fail';
  exception when raise_exception then null;
  end;
  assert (select title from public.tasks where id = '20000000-0000-0000-0000-000000000003') = 'Member work';
  begin
    update public.tasks
    set status = 'completed', id = '20000000-0000-0000-0000-000000000099'
    where id = '20000000-0000-0000-0000-000000000003';
    raise exception 'expected task identity update to fail';
  exception when raise_exception then
    if sqlerrm = 'expected task identity update to fail' then raise; end if;
  end;
  assert exists (select 1 from public.tasks where id = '20000000-0000-0000-0000-000000000003');
  assert not exists (select 1 from public.tasks where id = '20000000-0000-0000-0000-000000000099');
end $$;
update public.tasks set status = 'completed' where title = 'Allowed member task';

-- Course instructor manages roster atomically; removal unassigns open work.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000010', true);
select public.update_course_project_roster(
  '10000000-0000-0000-0000-000000000001',
  array[
    '00000000-0000-0000-0000-000000000020'::uuid,
    '00000000-0000-0000-0000-000000000022'::uuid
  ],
  '00000000-0000-0000-0000-000000000020'
);
do $$ begin
  assert (select assigned_to is null from public.tasks where id = '20000000-0000-0000-0000-000000000003'),
    'removed member open task must be unassigned';
  assert (select assigned_to = '00000000-0000-0000-0000-000000000022'::uuid from public.tasks where id = '20000000-0000-0000-0000-000000000004'),
    'completed task history must retain its assignee';
end $$;

-- A removed assignee retained for completed-task history cannot reopen that task.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000021', true);
update public.tasks set status = 'todo' where title = 'Allowed member task';
reset role;
do $$ begin
  assert (select status from public.tasks where title = 'Allowed member task') = 'completed',
    'removed assignee must not update completed task history';
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000010', true);

-- Replacing the current leader and removing them succeeds atomically.
select public.update_course_project_roster(
  '10000000-0000-0000-0000-000000000001',
  array['00000000-0000-0000-0000-000000000022'::uuid],
  '00000000-0000-0000-0000-000000000022'
);
do $$ begin
  assert exists (
    select 1 from public.project_members
    where project_id = '10000000-0000-0000-0000-000000000001'
      and user_id = '00000000-0000-0000-0000-000000000022'
      and role = 'manager'
  ), 'retained replacement must become leader';
  assert not exists (
    select 1 from public.project_members
    where project_id = '10000000-0000-0000-0000-000000000001'
      and user_id = '00000000-0000-0000-0000-000000000020'
  ), 'replaced leader must be removable in the same atomic change';
end $$;

-- Active members cannot mutate assigned work while the project is inactive.
reset role;
update public.projects set status = 'inactive'
where id = '10000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000022', true);
update public.tasks set status = 'todo'
where id = '20000000-0000-0000-0000-000000000004';
reset role;
do $$ begin
  assert (select status from public.tasks where id = '20000000-0000-0000-0000-000000000004') = 'completed',
    'inactive project assignee must not update task status';
end $$;
update public.projects set status = 'active'
where id = '10000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000010', true);

-- A group update without a retained replacement is rejected.
do $$ begin
  begin
    perform public.update_course_project_roster(
      '10000000-0000-0000-0000-000000000001',
      array['00000000-0000-0000-0000-000000000022'::uuid],
      null
    );
    raise exception 'expected group roster without leader to fail';
  exception when raise_exception then
    if sqlerrm = 'expected group roster without leader to fail' then raise; end if;
  end;
end $$;

-- Project announcements are instructor-authored and visible to current student members.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000010', true);
insert into public.project_announcements(id, project_id, author_id, title, body)
values (
  '40000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  auth.uid(),
  'Project checkpoint',
  'Bring your current build.'
);

reset role;
do $$ begin
  assert (select count(*) from public.notifications where type = 'project_announcement') = 1,
    'announcement must notify each current student member once';
  assert exists (
    select 1 from public.notifications
    where type = 'project_announcement'
      and user_id = '00000000-0000-0000-0000-000000000022'
      and link = '/projects/10000000-0000-0000-0000-000000000001'
  ), 'retained project member must receive the announcement';
  assert not exists (
    select 1 from public.notifications
    where type = 'project_announcement'
      and user_id = '00000000-0000-0000-0000-000000000010'
  ), 'announcement author must not receive their own notification';
  assert exists (
    select 1 from public.project_activity
    where action = 'posted_announcement'
      and project_id = '10000000-0000-0000-0000-000000000001'
  ), 'announcement must appear in project activity';
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000022', true);
do $$ begin
  assert exists (select 1 from public.project_announcements where id = '40000000-0000-0000-0000-000000000001');
  begin
    insert into public.project_announcements(project_id, author_id, title, body)
    values ('10000000-0000-0000-0000-000000000001', auth.uid(), 'Forbidden student post', 'No');
    raise exception 'expected student announcement insert to fail';
  exception when insufficient_privilege or raise_exception then null;
  end;
  assert not exists (select 1 from public.project_announcements where title = 'Forbidden student post');
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000030', true);
do $$ begin
  assert not exists (select 1 from public.project_announcements where id = '40000000-0000-0000-0000-000000000001'),
    'outsider must not read project announcements';
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000010', true);
update public.project_announcements set title = 'Updated checkpoint'
where id = '40000000-0000-0000-0000-000000000001';
do $$ begin
  assert exists (select 1 from public.project_announcements where title = 'Updated checkpoint');
end $$;
do $$ begin
  begin
    update public.project_announcements
    set project_id = '10000000-0000-0000-0000-000000000002'
    where id = '40000000-0000-0000-0000-000000000001';
    raise exception 'expected announcement scope update to fail';
  exception when raise_exception then
    if sqlerrm = 'expected announcement scope update to fail' then raise; end if;
  end;
end $$;
delete from public.project_announcements where id = '40000000-0000-0000-0000-000000000001';
do $$ begin
  assert not exists (select 1 from public.project_announcements where id = '40000000-0000-0000-0000-000000000001');
end $$;

rollback;
