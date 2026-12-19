-- The public invoker exposes only the bounded, read-only API below.
-- The function owner cannot log in, own tables, bypass RLS or change any data.
create role wimo_pod_reader nologin noinherit;
grant wimo_pod_reader to postgres;
grant usage, create on schema private to wimo_pod_reader;

grant select (user_id, public_id, display_name, image_url) on private.accounts to wimo_pod_reader;
grant select (id, name, image_url) on private.organizations to wimo_pod_reader;
grant select (id, organization_id, user_id, approved_at, closed_at)
  on private.organization_access to wimo_pod_reader;
grant select (id, created_by, organization_id, access_id, title, description, neighborhood,
  place, starts_at, recruit_deadline, status, participant_points, min_participants,
  max_participants, age_type, age_min, age_max, age_reason, target_info, safety_notice, wishlist_enabled)
  on private.pods to wimo_pod_reader;
grant select (id, pod_id, user_id, status) on private.applications to wimo_pod_reader;

create policy pod_author_display on private.accounts for select to wimo_pod_reader using (true);
create policy pod_org_display on private.organizations for select to wimo_pod_reader using (true);
create policy pod_read on private.pods for select to wimo_pod_reader using (true);
create policy pod_active_applications on private.applications for select to wimo_pod_reader
  using (status = 'APPLIED');
create policy pod_my_active_membership on private.organization_access for select to wimo_pod_reader
  using (user_id = (select auth.uid()) and closed_at is null and approved_at is not null);

create function private.read_pods(
  p_region text, p_organizer text, p_status text, p_after timestamptz,
  p_after_id uuid, p_limit integer, p_id uuid
) returns setof jsonb
language sql stable security definer set search_path = ''
begin atomic
  with viewer as (select auth.uid() as uid),
  selected as (
    select p.id, p.created_by, p.organization_id, p.access_id, p.title, p.description,
      p.neighborhood, p.place, p.starts_at, p.recruit_deadline, p.status,
      p.participant_points, p.min_participants, p.max_participants,
      p.age_type, p.age_min, p.age_max, p.age_reason, p.target_info,
      p.safety_notice, p.wishlist_enabled
    from private.pods p
    where case when p_id is not null then p.id = p_id else
      p.status = p_status and (p.status <> 'RECRUITING' or p.recruit_deadline > now())
      and (p_region is null or p.neighborhood = p_region)
      and (p_organizer is null
        or (p_organizer = 'INDIVIDUAL' and p.organization_id is null)
        or (p_organizer = 'ORGANIZATION' and p.organization_id is not null))
      and (p_after is null or (p.starts_at, p.id) > (p_after, p_after_id))
    end
    order by p.starts_at, p.id
    limit least(greatest(p_limit, 1), 51)
  )
  select jsonb_build_object(
    'id', p.id, 'title', p.title, 'neighborhood', p.neighborhood,
    'organizerType', case when p.organization_id is null then 'INDIVIDUAL' else 'ORGANIZATION' end,
    'startsAt', p.starts_at, 'recruitDeadline', p.recruit_deadline, 'status', p.status,
    'minParticipants', p.min_participants, 'applicantCount', stats.total,
    'remainingSeats', case when p.max_participants is not null then greatest(p.max_participants - stats.total, 0) end,
    'hasApplied', stats.mine is not null
  ) || case when p_id is null then '{}'::jsonb else jsonb_build_object(
    'description', p.description, 'place', p.place, 'maxParticipants', p.max_participants,
    'depositPoints', p.participant_points, 'myApplicationId', stats.mine,
    'targetInfo', p.target_info, 'safetyNotice', p.safety_notice, 'wishlistEnabled', p.wishlist_enabled,
    'organizer', case when p.organization_id is null then
      jsonb_build_object('id', 'u_' || a.public_id, 'nickname', a.display_name, 'profileImageUrl', a.image_url)
      else jsonb_build_object('id', 'o_' || o.id, 'nickname', o.name, 'profileImageUrl', o.image_url) end,
    'ageLimit', jsonb_strip_nulls(jsonb_build_object('type', p.age_type, 'min', p.age_min, 'max', p.age_max, 'reason', p.age_reason)),
    'canManageAttendance', coalesce(p.created_by = v.uid and
      (p.organization_id is null or access.id is not null), false),
    'eligibility', case
      when stats.mine is not null then 'ALREADY_APPLIED'
      when v.uid = p.created_by then 'ORGANIZER'
      when p.status <> 'RECRUITING' or p.recruit_deadline <= now() then 'CLOSED'
      when stats.total >= p.max_participants then 'FULL'
      when v.uid is null then 'LOGIN_REQUIRED'
      -- No verified participants until the S4 identity flow is enabled.
      else 'NEEDS_VERIFICATION' end,
    'eligibilityReason', case
      when stats.mine is not null then '이미 신청한 봉사팟이에요.'
      when v.uid = p.created_by then '내가 모집한 봉사팟이에요.'
      when p.status <> 'RECRUITING' or p.recruit_deadline <= now() then '모집이 끝났어요.'
      when stats.total >= p.max_participants then '남은 자리가 없어요.'
      else null end
  ) end
  from selected p cross join viewer v
  join lateral (
    select count(*)::integer as total,
      max(app.id::text) filter (where app.user_id = v.uid) as mine
    from private.applications app
    where app.pod_id = p.id and app.status = 'APPLIED'
  ) stats on true
  left join private.accounts a on p_id is not null and a.user_id = p.created_by
  left join private.organizations o on p_id is not null and o.id = p.organization_id
  left join private.organization_access access on p_id is not null and access.id = p.access_id
    and access.organization_id = p.organization_id and access.user_id = v.uid
    and access.approved_at is not null and access.closed_at is null
  order by p.starts_at, p.id;
end;

alter function private.read_pods(text,text,text,timestamptz,uuid,integer,uuid) owner to wimo_pod_reader;
revoke create on schema private from wimo_pod_reader;
revoke all on function private.read_pods(text,text,text,timestamptz,uuid,integer,uuid) from public, anon, authenticated;
grant usage on schema private to anon, authenticated;
grant execute on function private.read_pods(text,text,text,timestamptz,uuid,integer,uuid) to anon, authenticated;

create function public.read_pods(
  p_region text default null, p_organizer text default null,
  p_status text default 'RECRUITING', p_after timestamptz default null,
  p_after_id uuid default null, p_limit integer default 20, p_id uuid default null
) returns setof jsonb
language sql stable security invoker set search_path = ''
as $$
  select * from private.read_pods(p_region,p_organizer,p_status,p_after,p_after_id,p_limit,p_id)
$$;

revoke all on function public.read_pods(text,text,text,timestamptz,uuid,integer,uuid) from public, anon, authenticated, service_role;
grant execute on function public.read_pods(text,text,text,timestamptz,uuid,integer,uuid) to anon, authenticated;
