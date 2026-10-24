-- Minimal pre-migration schema for portable tests. The same behavioral SQL also
-- runs against the real local Supabase schema through the Docker-only runner.
create role anon;create role authenticated;create role service_role;
create schema auth;create schema private;create schema storage;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth,private,storage to authenticated,service_role;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb,deleted_at timestamptz,banned_until timestamptz);
create table public.profiles(id uuid primary key references auth.users(id),role text default 'student',onboarding_completed boolean default false,
  full_name text,student_id text,department text,avatar_url text,created_at timestamptz default now(),
  full_name_encrypted bytea,email_encrypted bytea,student_id_encrypted bytea,department_encrypted bytea,year_level_encrypted bytea);
create function private.decrypt_profile_value(value bytea) returns text language sql as $$select convert_from(value,'utf8')$$;
create function public.handle_new_user() returns trigger language plpgsql security definer as $$begin insert into public.profiles(id) values(new.id);return new;end$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
create table public.course_sections(id uuid primary key default gen_random_uuid(),instructor_id uuid,name text);
create table public.enrollments(id uuid primary key default gen_random_uuid(),student_id uuid,section_id uuid);
create table public.projects(id uuid primary key default gen_random_uuid(),section_id uuid);
create table public.project_members(id uuid primary key default gen_random_uuid(),project_id uuid,user_id uuid,role text);
create table public.tasks(id uuid primary key default gen_random_uuid(),title text,created_by uuid,assigned_to uuid,project_id uuid);
create table public.notifications(id uuid primary key default gen_random_uuid(),user_id uuid,type text,title text,message text,link text);
create table public.audit_logs(id uuid primary key default gen_random_uuid(),user_id uuid,event_type text,metadata jsonb,
  constraint audit_logs_event_type_check check(event_type in ('login','logout','failed_login','suspicious_login')));
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
do $$declare t text;begin
  foreach t in array array['assignment_submissions','course_calendar_events','course_materials','course_posts','institutional_events',
    'notification_reads','notification_settings','project_activity','project_announcements','project_comments','project_leader_transfer_requests','push_subscriptions'] loop
    execute format('create table public.%I(id uuid primary key default gen_random_uuid())',t);
  end loop;
  for t in select tablename from pg_tables where schemaname='public' loop
    execute format('alter table public.%I enable row level security',t);
    execute format('grant select,insert,update,delete on public.%I to authenticated',t);
    execute format('create policy fixture_existing_access on public.%I for all to authenticated using(true) with check(true)',t);
  end loop;
end$$;
alter table storage.objects enable row level security;
grant all on storage.objects to authenticated;
create policy fixture_storage on storage.objects for all to authenticated using(true) with check(true);
create function public.join_course_by_code(p_class_code text) returns uuid language sql security definer as $$select null::uuid$$;
create function public.get_admin_profiles_decrypted() returns setof public.profiles language sql security definer as $$
  select * from public.profiles p where exists (select 1 from public.profiles where id=auth.uid() and role='admin');
$$;
create function private.email_can_access(p_user uuid,p_link text) returns boolean language sql as $$select true$$;
