create or replace function public.save_course_roster_entry(p_course_id uuid,p_email text,p_full_name text,p_student_id text default null)
returns public.course_roster language plpgsql security definer set search_path='' as $$
declare c public.course_sections; r public.course_roster;
begin
  c:=private.require_course_manager(p_course_id);
  if c.archived_at is not null then raise exception 'Archived courses cannot change their roster.'; end if;
  if p_email is null or lower(trim(p_email)) !~ '^[^@[:space:]]+@bisu[.]edu[.]ph$' then
    raise exception 'Enter a BISU email address.' using errcode='22023'; end if;
  if length(coalesce(p_full_name,''))>200 or length(coalesce(p_student_id,''))>50 then raise exception 'Roster details are too long.' using errcode='22023';end if;
  insert into public.course_roster(section_id,email,full_name,student_id)
  values(p_course_id,lower(trim(p_email)),trim(coalesce(p_full_name,'')),nullif(trim(p_student_id),''))
  on conflict(section_id,email) do update
    set full_name=case when p_full_name is null then course_roster.full_name else excluded.full_name end,
        student_id=case when p_full_name is null then course_roster.student_id else excluded.student_id end
  returning * into r;
  return r;
end $$;

create or replace function public.list_course_roster(p_course_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  perform private.require_course_manager(p_course_id);
  return coalesce((
    select jsonb_agg(
      to_jsonb(r) || jsonb_build_object(
        'full_name', coalesce(linked.full_name, r.full_name),
        'student_id', case when linked.id is null then r.student_id else linked.student_id end
      ) order by coalesce(linked.full_name, r.full_name), r.email
    )
    from public.course_roster r
    left join lateral (
      select p.id,
        coalesce((
          select nullif(btrim(i.identity_data->>'name'), '')
          from auth.identities i
          where i.user_id=u.id and i.provider='google'
            and lower(btrim(i.identity_data->>'email'))=r.email
            and i.identity_data->>'email_verified'='true'
          order by i.id limit 1
        ), nullif(btrim(private.decrypt_profile_value(p.full_name_encrypted)), '')) as full_name,
        private.decrypt_profile_value(p.student_id_encrypted) as student_id
      from public.enrollments e
      join auth.users u on u.id=e.student_id
      join public.profiles p on p.id=e.student_id and p.role='student'
      where e.section_id=r.section_id and u.email_confirmed_at is not null
        and lower(btrim(u.email))=r.email and private.is_active_account(p.id)
      order by p.id limit 1
    ) linked on true
    where r.section_id=p_course_id
  ), '[]'::jsonb);
end;
$$;
