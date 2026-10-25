-- Online-only course/group coordination. Message bodies are never copied to
-- operation receipts, reports, notification jobs or moderation events.
create table public.chat_rooms (
  id uuid primary key default gen_random_uuid(),
  course_id uuid unique references public.course_sections(id) on delete cascade,
  project_id uuid unique references public.projects(id) on delete cascade,
  last_sequence bigint not null default 0 check(last_sequence >= 0),
  created_at timestamptz not null default clock_timestamp(),
  check(num_nonnulls(course_id,project_id)=1)
);
create table public.chat_messages (
  id uuid primary key,
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  room_sequence bigint not null check(room_sequence > 0),
  author_id uuid references public.profiles(id) on delete set null,
  body text not null,
  reply_to_id uuid references public.chat_messages(id) on delete set null,
  revision bigint not null default 1 check(revision > 0),
  created_at timestamptz not null default clock_timestamp(),
  edited_at timestamptz,
  deleted_at timestamptz,
  unique(room_id,room_sequence),
  check((deleted_at is null and char_length(btrim(body)) between 1 and 4000)
    or (deleted_at is not null and body=''))
);
create index chat_message_author_idx on public.chat_messages(author_id);
create index chat_message_reply_idx on public.chat_messages(reply_to_id);
create table public.chat_room_reads (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_sequence bigint not null default 0 check(last_read_sequence >= 0),
  muted boolean not null default false,
  unique(room_id,user_id)
);
create index chat_reads_user_idx on public.chat_room_reads(user_id);
create table public.chat_reports (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  reporter_id uuid references public.profiles(id) on delete set null,
  reason text not null check(char_length(btrim(reason)) between 1 and 1000),
  status text not null default 'open' check(status in ('open','reviewed','dismissed','content_removed')),
  revision bigint not null default 1,
  created_at timestamptz not null default clock_timestamp(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id) on delete set null,
  unique(reporter_id,message_id)
);
create index chat_reports_room_idx on public.chat_reports(room_id,created_at desc);
create table public.chat_report_events (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.chat_reports(id) on delete cascade,
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  resolution text not null check(resolution in ('reviewed','dismissed','content_removed')),
  revision bigint not null,
  created_at timestamptz not null default clock_timestamp(),
  unique(report_id,revision)
);
create table private.chat_operations (
  actor_id uuid not null references public.profiles(id) on delete cascade,
  operation_id uuid not null,
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  action text not null,
  target_id uuid not null,
  request_hash bytea not null,
  primary key(actor_id,operation_id)
);
create table private.chat_send_events (
  actor_id uuid not null references public.profiles(id) on delete cascade,
  operation_id uuid not null,
  sent_at timestamptz not null default clock_timestamp(),
  primary key(actor_id,operation_id)
);
create index chat_send_quota_idx on private.chat_send_events(actor_id,sent_at);
revoke all on private.chat_operations,private.chat_send_events from public,anon,authenticated;

-- Match human-visible text checks across SQL locales, including Unicode spaces.
create function private.chat_has_text(p_text text)
returns boolean language sql immutable strict set search_path='' as $$
  select char_length(btrim(p_text, E' \t\n\r\f\v'||U&'\0085\00a0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200a\2028\2029\202f\205f\3000\feff'))>0
$$;
revoke all on function private.chat_has_text(text) from public,anon,authenticated;

-- Existing project visibility is broader than chat: a stale membership alone
-- must not keep access after enrollment removal, nor grant individual chat.
create function private.chat_scope_access(p_kind text,p_scope uuid,p_moderate boolean default false)
returns boolean language sql stable security definer set search_path='' as $$
  select private.is_active_account(auth.uid()) and (
    (p_kind='course' and exists (
      select 1 from public.course_sections c join public.profiles a on a.id=auth.uid()
      where c.id=p_scope and (a.role='admin' or (a.role='instructor' and c.instructor_id=a.id)
        or (not p_moderate and a.role='student' and exists (
          select 1 from public.enrollments e where e.section_id=c.id and e.student_id=a.id)))))
    or (p_kind='project' and exists (
      select 1 from public.projects p join public.profiles a on a.id=auth.uid()
      where p.id=p_scope and p.project_type='group' and (
        (a.role in ('instructor','admin') and private.can_announce_project(p.id))
        or (not p_moderate and a.role='student' and exists (
          select 1 from public.project_members m where m.project_id=p.id and m.user_id=a.id)
          and (p.section_id is null or exists (
            select 1 from public.enrollments e where e.section_id=p.section_id and e.student_id=a.id))))))
  )
$$;
create function private.can_access_chat(p_room uuid,p_moderate boolean default false)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.chat_rooms r where r.id=p_room
    and private.chat_scope_access(case when r.course_id is not null then 'course' else 'project' end,
      coalesce(r.course_id,r.project_id),p_moderate))
$$;
revoke all on function private.chat_scope_access(text,uuid,boolean),private.can_access_chat(uuid,boolean) from public,anon;
grant execute on function private.chat_scope_access(text,uuid,boolean),private.can_access_chat(uuid,boolean) to authenticated;

alter table public.chat_rooms enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_room_reads enable row level security;
alter table public.chat_reports enable row level security;
alter table public.chat_report_events enable row level security;
revoke all on public.chat_rooms,public.chat_messages,public.chat_room_reads,public.chat_reports,public.chat_report_events from public,anon,authenticated;
grant select on public.chat_rooms,public.chat_messages,public.chat_room_reads,public.chat_reports,public.chat_report_events to authenticated;
create policy chat_rooms_read on public.chat_rooms for select to authenticated using(private.can_access_chat(id));
create policy chat_messages_read on public.chat_messages for select to authenticated using(private.can_access_chat(room_id));
create policy chat_reads_own on public.chat_room_reads for select to authenticated using(user_id=auth.uid() and private.can_access_chat(room_id));
create policy chat_reports_private on public.chat_reports for select to authenticated using(private.can_access_chat(room_id)
  and (reporter_id=auth.uid() or private.can_access_chat(room_id,true)));
create policy chat_moderation_private on public.chat_report_events for select to authenticated using(private.can_access_chat(room_id,true));

create function private.require_chat_room(p_room uuid,p_writing boolean default false,p_moderate boolean default false)
returns public.chat_rooms language plpgsql security definer set search_path='' as $$
declare r public.chat_rooms;
begin
  if p_writing then select * into r from public.chat_rooms where id=p_room for update;
  else select * into r from public.chat_rooms where id=p_room; end if;
  if r.id is null or not private.can_access_chat(p_room,p_moderate) then
    raise exception 'Current room access permission is required.' using errcode='42501';
  end if;
  if p_writing and r.project_id is not null and exists (
    select 1 from public.projects p where p.id=r.project_id and (p.archived_at is not null or p.status='inactive')) then
    raise exception 'Archived or inactive project chat is read-only.' using errcode='42501';
  end if;
  return r;
end $$;
create function private.chat_retry(p_operation uuid,p_room uuid,p_action text,p_target uuid,p_payload jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare previous private.chat_operations;
begin
  if p_operation is null then raise exception 'Operation ID is required.' using errcode='22023'; end if;
  select * into previous from private.chat_operations where actor_id=auth.uid() and operation_id=p_operation;
  if not found then return false; end if;
  if previous.room_id<>p_room or previous.action<>p_action or previous.target_id<>p_target
    or previous.request_hash<>sha256(convert_to(p_payload::text,'UTF8')) then
    raise exception 'Operation ID was used for a different request.' using errcode='22023';
  end if;
  return true;
end $$;
create function private.record_chat_operation(p_operation uuid,p_room uuid,p_action text,p_target uuid,p_payload jsonb)
returns void language sql security definer set search_path='' as $$
  insert into private.chat_operations(actor_id,operation_id,room_id,action,target_id,request_hash)
  values(auth.uid(),p_operation,p_room,p_action,p_target,sha256(convert_to(p_payload::text,'UTF8')))
$$;
revoke all on function private.require_chat_room(uuid,boolean,boolean),private.chat_retry(uuid,uuid,text,uuid,jsonb),
  private.record_chat_operation(uuid,uuid,text,uuid,jsonb) from public,anon,authenticated;

create function public.get_or_create_chat_room(p_kind text,p_scope_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.chat_rooms;
begin
  if not private.chat_scope_access(p_kind,p_scope_id) then
    raise exception 'Current scope access permission is required.' using errcode='42501';
  end if;
  if p_kind='course' then
    insert into public.chat_rooms(course_id) values(p_scope_id) on conflict(course_id) do nothing;
    select * into r from public.chat_rooms where course_id=p_scope_id;
  else
    insert into public.chat_rooms(project_id) values(p_scope_id) on conflict(project_id) do nothing;
    select * into r from public.chat_rooms where project_id=p_scope_id;
  end if;
  return to_jsonb(r);
end $$;

create function public.list_chat_messages(p_room_id uuid,p_before_sequence bigint default null,p_after_sequence bigint default null)
returns setof public.chat_messages language plpgsql security definer set search_path='' as $$
begin
  perform private.require_chat_room(p_room_id);
  if (p_before_sequence is not null and p_after_sequence is not null)
    or p_before_sequence<0 or p_after_sequence<0 then
    raise exception 'Use one valid paging cursor.' using errcode='22023';
  end if;
  if p_after_sequence is not null then
    return query select * from public.chat_messages where room_id=p_room_id and room_sequence>p_after_sequence order by room_sequence asc limit 50;
  else
    return query select * from public.chat_messages where room_id=p_room_id and (p_before_sequence is null or room_sequence<p_before_sequence) order by room_sequence desc limit 50;
  end if;
end $$;

create function public.get_chat_room_state(p_room_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.chat_rooms; cursor_value bigint; is_muted boolean; unread bigint; writable boolean;
begin
  r:=private.require_chat_room(p_room_id);
  select last_read_sequence,muted into cursor_value,is_muted from public.chat_room_reads where room_id=r.id and user_id=auth.uid();
  cursor_value:=coalesce(cursor_value,0); is_muted:=coalesce(is_muted,false);
  select count(*) into unread from public.chat_messages where room_id=r.id and room_sequence>cursor_value
    and author_id is distinct from auth.uid() and deleted_at is null;
  writable:=r.project_id is null or not exists(select 1 from public.projects p where p.id=r.project_id and (p.archived_at is not null or p.status='inactive'));
  return jsonb_build_object('room_id',r.id,'last_sequence',r.last_sequence,'last_read_sequence',cursor_value,
    'muted',is_muted,'unread_count',unread,'badge_count',case when is_muted then 0 else unread end,
    'can_moderate',private.can_access_chat(r.id,true),'writable',writable);
end $$;

create function public.mutate_chat_message(p_room_id uuid,p_action text,p_message_id uuid,p_body text,p_reply_to_id uuid,p_expected_revision bigint,p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.chat_rooms; m public.chat_messages; payload jsonb; seq bigint;
begin
  -- One account lock serializes quota checks across rooms and operation retries.
  perform pg_advisory_xact_lock(hashtextextended('chat-account:'||auth.uid()::text,0));
  r:=private.require_chat_room(p_room_id,true);
  if p_message_id is null or p_action is null or p_action not in ('send','edit','delete') then
    raise exception 'Valid message and action are required.' using errcode='22023';
  end if;
  payload:=jsonb_build_array(p_action,p_message_id,p_body,p_reply_to_id,p_expected_revision);
  if private.chat_retry(p_operation_id,r.id,p_action,p_message_id,payload) then
    select * into m from public.chat_messages where id=p_message_id and room_id=r.id;
    return to_jsonb(m);
  end if;
  if p_action='send' or p_action='edit' then
    if p_body is null or char_length(p_body)>4000 or not private.chat_has_text(p_body) then
      raise exception 'Message body must contain text and at most 4000 Unicode code points.' using errcode='22023';
    end if;
  end if;
  if p_action='send' then
    if p_expected_revision is not null then raise exception 'A new send has no revision.' using errcode='22023'; end if;
    if p_reply_to_id is not null and not exists(select 1 from public.chat_messages where id=p_reply_to_id and room_id=r.id and deleted_at is null) then
      raise exception 'Reply target is missing, deleted or outside this room.' using errcode='22023';
    end if;
    if (select count(*) from private.chat_send_events where actor_id=auth.uid() and sent_at>clock_timestamp()-interval '1 minute')>=30 then
      raise exception 'Rate limit: at most 30 new messages per minute across rooms.' using errcode='PT429';
    end if;
    update public.chat_rooms set last_sequence=last_sequence+1 where id=r.id returning last_sequence into seq;
    insert into public.chat_messages(id,room_id,room_sequence,author_id,body,reply_to_id)
      values(p_message_id,r.id,seq,auth.uid(),p_body,p_reply_to_id) returning * into m;
    insert into private.chat_send_events(actor_id,operation_id) values(auth.uid(),p_operation_id);
  else
    select * into m from public.chat_messages where id=p_message_id and room_id=r.id for update;
    if not found or (m.author_id is distinct from auth.uid() and not (p_action='delete' and private.can_access_chat(r.id,true))) then
      raise exception 'Only the author can edit; authorized moderators can remove messages.' using errcode='42501';
    end if;
    if p_reply_to_id is not null or (p_action='delete' and p_body is not null) then
      raise exception 'Message replies cannot be changed.' using errcode='22023';
    end if;
    if p_expected_revision is null or p_expected_revision<>m.revision or m.deleted_at is not null then
      raise exception 'Message revision changed; reload before editing.' using errcode='PT409';
    end if;
    update public.chat_messages set body=case when p_action='delete' then '' else p_body end,
      revision=revision+1,edited_at=case when p_action='edit' then clock_timestamp() else edited_at end,
      deleted_at=case when p_action='delete' then clock_timestamp() else null end
      where id=m.id returning * into m;
  end if;
  perform private.record_chat_operation(p_operation_id,r.id,p_action,m.id,payload);
  return to_jsonb(m);
end $$;

create function public.update_chat_room_read(p_room_id uuid,p_through_sequence bigint,p_muted boolean,p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.chat_rooms; payload jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('chat-account:'||auth.uid()::text,0));
  r:=private.require_chat_room(p_room_id);
  payload:=jsonb_build_array(p_through_sequence,p_muted);
  if private.chat_retry(p_operation_id,r.id,'read',r.id,payload) then return public.get_chat_room_state(r.id); end if;
  if p_through_sequence<0 or p_through_sequence>r.last_sequence then raise exception 'Read cursor exceeds committed room history.' using errcode='22023'; end if;
  insert into public.chat_room_reads(room_id,user_id,last_read_sequence,muted)
    values(r.id,auth.uid(),coalesce(p_through_sequence,0),coalesce(p_muted,false))
    on conflict(room_id,user_id) do update set
      last_read_sequence=greatest(public.chat_room_reads.last_read_sequence,excluded.last_read_sequence),
      muted=coalesce(p_muted,public.chat_room_reads.muted);
  perform private.record_chat_operation(p_operation_id,r.id,'read',r.id,payload);
  return public.get_chat_room_state(r.id);
end $$;

create function public.report_chat_message(p_room_id uuid,p_message_id uuid,p_reason text,p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.chat_rooms; report public.chat_reports; payload jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('chat-account:'||auth.uid()::text,0));
  r:=private.require_chat_room(p_room_id);
  payload:=jsonb_build_array(p_message_id,p_reason);
  if private.chat_retry(p_operation_id,r.id,'report',p_message_id,payload) then
    select * into report from public.chat_reports where message_id=p_message_id and reporter_id=auth.uid(); return to_jsonb(report);
  end if;
  if p_reason is null or char_length(p_reason)>1000 or not private.chat_has_text(p_reason) then
    raise exception 'Report reason must contain text and at most 1000 Unicode code points.' using errcode='22023';
  end if;
  if not exists(select 1 from public.chat_messages where id=p_message_id and room_id=r.id and deleted_at is null) then
    raise exception 'Report target is missing or deleted.' using errcode='22023';
  end if;
  insert into public.chat_reports(room_id,message_id,reporter_id,reason) values(r.id,p_message_id,auth.uid(),p_reason)
    on conflict(reporter_id,message_id) do nothing;
  select * into report from public.chat_reports where message_id=p_message_id and reporter_id=auth.uid();
  perform private.record_chat_operation(p_operation_id,r.id,'report',p_message_id,payload);
  return to_jsonb(report);
end $$;

create function public.list_chat_reports(p_room_id uuid,p_before_created_at timestamptz default null,p_before_id uuid default null,p_status text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform private.require_chat_room(p_room_id,false,true);
  if (p_before_created_at is null) <> (p_before_id is null) then
    raise exception 'Both moderation cursor fields are required.' using errcode='22023';
  end if;
  if p_status is not null and p_status not in ('open','reviewed','dismissed','content_removed') then
    raise exception 'Valid report status is required.' using errcode='22023';
  end if;
  return coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id desc) from
    (select * from public.chat_reports where room_id=p_room_id and (p_status is null or status=p_status)
      and (p_before_created_at is null or (created_at,id)<(p_before_created_at,p_before_id))
      order by created_at desc,id desc limit 50) r),'[]'::jsonb);
end $$;
create function public.resolve_chat_report(p_room_id uuid,p_report_id uuid,p_expected_revision bigint,p_resolution text,p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.chat_rooms; report public.chat_reports; payload jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('chat-account:'||auth.uid()::text,0));
  r:=private.require_chat_room(p_room_id,false,true);
  payload:=jsonb_build_array(p_report_id,p_expected_revision,p_resolution);
  if private.chat_retry(p_operation_id,r.id,'resolve',p_report_id,payload) then
    select * into report from public.chat_reports where id=p_report_id and room_id=r.id; return to_jsonb(report);
  end if;
  if p_resolution is null or p_resolution not in ('reviewed','dismissed','content_removed') then
    raise exception 'Valid moderation resolution required.' using errcode='22023';
  end if;
  select * into report from public.chat_reports where id=p_report_id and room_id=r.id for update;
  if not found or p_expected_revision is null or report.revision<>p_expected_revision then
    raise exception 'Report revision changed; reload before resolving.' using errcode='PT409';
  end if;
  if p_resolution='content_removed' and not exists(select 1 from public.chat_messages where id=report.message_id and deleted_at is not null) then
    raise exception 'Remove the message before resolving as Content removed.' using errcode='22023';
  end if;
  update public.chat_reports set status=p_resolution,revision=revision+1,resolved_at=clock_timestamp(),resolved_by=auth.uid()
    where id=report.id returning * into report;
  insert into public.chat_report_events(report_id,room_id,actor_id,resolution,revision) values(report.id,r.id,auth.uid(),p_resolution,report.revision);
  perform private.record_chat_operation(p_operation_id,r.id,'resolve',report.id,payload);
  return to_jsonb(report);
end $$;

revoke all on function public.get_or_create_chat_room(text,uuid),public.list_chat_messages(uuid,bigint,bigint),public.get_chat_room_state(uuid),
  public.mutate_chat_message(uuid,text,uuid,text,uuid,bigint,uuid),public.update_chat_room_read(uuid,bigint,boolean,uuid),
  public.report_chat_message(uuid,uuid,text,uuid),public.list_chat_reports(uuid,timestamptz,uuid,text),public.resolve_chat_report(uuid,uuid,bigint,text,uuid) from public,anon;
grant execute on function public.get_or_create_chat_room(text,uuid),public.list_chat_messages(uuid,bigint,bigint),public.get_chat_room_state(uuid),
  public.mutate_chat_message(uuid,text,uuid,text,uuid,bigint,uuid),public.update_chat_room_read(uuid,bigint,boolean,uuid),
  public.report_chat_message(uuid,uuid,text,uuid),public.list_chat_reports(uuid,timestamptz,uuid,text),public.resolve_chat_report(uuid,uuid,bigint,text,uuid) to authenticated;

-- Default replica identity emits no old body on deletion, including cascades.
-- Reports never join the realtime publication. Read-state insert/update events
-- are own-only; DELETE bypasses Realtime RLS, so its PK is an opaque UUID that
-- reveals neither the room nor the account, including cascading deletions.
alter table public.chat_messages replica identity default;
do $$ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    alter publication supabase_realtime add table public.chat_messages,public.chat_room_reads;
  end if;
end $$;
