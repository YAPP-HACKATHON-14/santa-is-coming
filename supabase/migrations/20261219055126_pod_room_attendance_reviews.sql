-- S7–S9. The sheet version belongs to the pod; a correction appends just the
-- changed application. No client has direct access to the events or reviews.
create table private.attendance_events (
  application_id uuid not null references private.applications(id) on delete restrict,
  sheet_version integer not null check (sheet_version > 1),
  status text not null check (status in ('ATTENDED','ABSENT')),
  auto boolean not null,
  actor_id uuid references private.accounts(user_id) on delete restrict,
  confirmed_at timestamptz not null default now(),
  primary key (application_id,sheet_version),
  check ((auto and actor_id is null and status='ATTENDED') or (not auto and actor_id is not null))
);
create index attendance_actor on private.attendance_events (actor_id);
alter table private.attendance_events enable row level security;
revoke all on private.attendance_events from public,anon,authenticated,service_role;

create role wimo_activity nologin noinherit;
grant wimo_activity to postgres;
grant usage,create on schema private to wimo_activity;
grant execute on function private.viewer_id(), private.pod_text_ok(jsonb,int,boolean) to wimo_activity;

grant select,insert on private.attendance_events to wimo_activity;
create policy activity_events_read on private.attendance_events for select to wimo_activity using (true);
create policy activity_events_append on private.attendance_events for insert to wimo_activity
  with check (auto or actor_id=(select auth.uid()));

grant select (user_id,public_id,display_name,image_url,balance) on private.accounts to wimo_activity;
create policy activity_cards on private.accounts for select to wimo_activity using (true);

grant select (id,user_id,organization_id,approved_at,closed_at),update (closed_at)
  on private.organization_access to wimo_activity;
alter policy participant_membership on private.organization_access to wimo_participant,wimo_activity;
alter policy creator_lock_membership on private.organization_access to wimo_participant,wimo_activity;

grant select (id,created_by,organization_id,access_id,starts_at,place,status,attendance_opens_at,
  attendance_due_at,attendance_version,submitted_at),update (status,attendance_version,submitted_at)
  on private.pods to wimo_activity;
create policy activity_pods_read on private.pods for select to wimo_activity using (true);
create policy activity_pods_update on private.pods for update to wimo_activity
  using ((select auth.uid()) is not null)
  with check (status in ('AWAITING_ATTENDANCE','ATTENDANCE_CONFIRMED'));

grant select (id,pod_id,user_id,status,created_at,review_id,review_body,reviewed_at),
  update (review_id,review_body,reviewed_at) on private.applications to wimo_activity;
create policy activity_roster on private.applications for select to wimo_activity using (status='APPLIED');
create policy activity_review on private.applications for update to wimo_activity
  using (status='APPLIED' and user_id=(select auth.uid()) and review_id is null)
  with check (status='APPLIED' and user_id=(select auth.uid()) and review_id is not null
    and char_length(review_body) between 1 and 500);

grant select (id,application_id,user_id,amount,status,role), update (status,settled_at)
  on private.deposits to wimo_activity;
create policy activity_participant_deposits on private.deposits for select to wimo_activity
  using (role='PARTICIPANT');
create policy activity_outcome on private.deposits for update to wimo_activity
  using (role='PARTICIPANT' and status in ('HELD','RETURNABLE'))
  with check (role='PARTICIPANT' and status in ('RETURNABLE','FORFEITED'));
grant insert (user_id,kind,amount,balance_delta,balance_after,deposit_id,request_id)
  on private.point_ledger to wimo_activity;
create policy activity_forfeit on private.point_ledger for insert to wimo_activity
  with check (kind='DEPOSIT_FORFEIT' and balance_delta=0);

grant select,insert,update (http_status,response,completed_at) on private.write_requests to wimo_activity;
alter policy participant_requests_read on private.write_requests to wimo_participant,wimo_activity;
alter policy participant_requests_create on private.write_requests to wimo_participant,wimo_activity;
alter policy participant_requests_complete on private.write_requests to wimo_participant,wimo_activity;

-- Use the existing self-only account policy to sign replay keys without granting
-- the roster reader access to any member's request secret.
grant create on schema private to wimo_participant;
create function private.activity_fingerprint(p_input jsonb) returns text
language sql stable security definer set search_path='' as $$
  select encode(extensions.hmac(convert_to(p_input::text,'UTF8'),request_secret,'sha256'),'hex')
  from private.accounts where user_id=private.viewer_id()
$$;
alter function private.activity_fingerprint(jsonb) owner to wimo_participant;
revoke create on schema private from wimo_participant;
revoke all on function private.activity_fingerprint(jsonb) from public,anon,authenticated,service_role;
grant execute on function private.activity_fingerprint(jsonb) to wimo_activity;

-- Caller holds the pod row lock. NULL entries mean the automatic deadline,
-- never a manual submission. A mismatch rolls back the entire sheet.
create function private.record_attendance(p_pod uuid,p_entries jsonb,p_correction boolean,p_request uuid)
returns void language plpgsql set search_path='' as $$
declare
  next_version int;
  written int;
  affected int;
begin
  update private.pods set attendance_version=attendance_version+1,
    status='ATTENDANCE_CONFIRMED',submitted_at=coalesce(submitted_at,now())
  where id=p_pod returning attendance_version into strict next_version;

  insert into private.attendance_events(application_id,sheet_version,status,auto,actor_id)
    select a.id,next_version,coalesce(e.status,'ATTENDED'),p_entries is null,
      case when p_entries is not null then private.viewer_id() end
    from private.applications a
    left join jsonb_to_recordset(p_entries) e("applicationId" uuid,status text) on e."applicationId"=a.id
    where a.pod_id=p_pod and a.status='APPLIED' and (p_entries is null or e."applicationId" is not null);
  get diagnostics written = row_count;

  -- The hold already reduced available points. Forfeiture is a zero-delta entry.
  with moved as (
    update private.deposits d set
      status=case when e.status='ATTENDED' then 'RETURNABLE' else 'FORFEITED' end,
      settled_at=case when e.status='ABSENT' then now() end
    from private.attendance_events e join private.applications a on a.id=e.application_id
    where a.pod_id=p_pod and e.sheet_version=next_version and d.application_id=e.application_id
      and d.role='PARTICIPANT'
      and d.status=case when p_correction then 'RETURNABLE' else 'HELD' end
    returning d.id,d.user_id,d.amount,d.status
  ), forfeits as (
    insert into private.point_ledger(user_id,kind,amount,balance_delta,balance_after,deposit_id,request_id)
      select m.user_id,'DEPOSIT_FORFEIT',m.amount,0,c.balance,m.id,p_request
      from moved m join private.accounts c on c.user_id=m.user_id where m.status='FORFEITED'
  )
  select count(*) into affected from moved;
  if affected<>written then raise sqlstate 'W1001' using message='Settlement conflict'; end if;
end;
$$;
revoke all on function private.record_attendance(uuid,jsonb,boolean,uuid) from public,anon,authenticated,service_role;
grant execute on function private.record_attendance(uuid,jsonb,boolean,uuid) to wimo_activity;

-- Keep the existing recruitment close/refund logic. All affected list, wallet
-- and activity reads also advance open and overdue attendance, without a cron.
alter function private.close_my_due_pods() rename to close_my_recruitment;
revoke all on function private.close_my_recruitment() from wimo_participant,service_role;
grant execute on function private.close_my_recruitment() to wimo_activity;

create function private.close_my_due_pods() returns void
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := private.viewer_id();
  item record;
begin
  if actor is null then return; end if;
  perform private.close_my_recruitment();
  for item in
    select p.id,p.status,p.attendance_due_at from private.pods p
    where ((p.status='CONFIRMED' and p.attendance_opens_at<=now())
        or (p.status='AWAITING_ATTENDANCE' and p.attendance_due_at<=now()))
      and (p.created_by=actor or exists (
        select 1 from private.applications a where a.pod_id=p.id and a.user_id=actor and a.status='APPLIED'))
    order by p.id for update
  loop
    if item.attendance_due_at<=now() then
      perform private.record_attendance(item.id,null,false,null);
    else
      update private.pods set status='AWAITING_ATTENDANCE' where id=item.id;
    end if;
  end loop;
end;
$$;
alter function private.close_my_due_pods() owner to wimo_activity;
revoke all on function private.close_my_due_pods() from public,anon,authenticated,service_role;
grant execute on function private.close_my_due_pods() to wimo_participant;

-- Keep the participant projection separate from the manager's roster.
create function private.my_attendance(p_application uuid) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object(
    'status',coalesce(e.status,'PENDING'),'auto',coalesce(e.auto,false),'confirmedAt',e.confirmed_at,
    'review',case when a.review_id is not null then jsonb_build_object(
      'id',a.review_id,'podId',p.id,'body',a.review_body,'createdAt',a.reviewed_at,
      'author',jsonb_build_object('id','u_'||c.public_id,'nickname',c.display_name,'profileImageUrl',c.image_url),
      'targetProfileId',coalesce('o_'||p.organization_id,'u_'||owner_card.public_id)) end)
  from private.applications a join private.pods p on p.id=a.pod_id
    join private.accounts c on c.user_id=a.user_id
    join private.accounts owner_card on owner_card.user_id=p.created_by
    left join lateral (
      select status,auto,confirmed_at from private.attendance_events where application_id=a.id
      order by sheet_version desc limit 1
    ) e on true
  where a.id=p_application and a.user_id=private.viewer_id() and a.status='APPLIED'
$$;

create function private.attendance_sheet(p_pod uuid) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('version',p.attendance_version,'dueAt',p.attendance_due_at,
    'submittedAt',p.submitted_at,'entries',(
      select coalesce(jsonb_agg(jsonb_build_object(
        'applicationId',a.id,'nickname',c.display_name,'status',coalesce(e.status,'PENDING'),
        'auto',coalesce(e.auto,false),'confirmedAt',e.confirmed_at) order by a.created_at,a.id),'[]')
      from private.applications a join private.accounts c on c.user_id=a.user_id
      left join lateral (
        select status,auto,confirmed_at from private.attendance_events where application_id=a.id
        order by sheet_version desc limit 1
      ) e on true
      where a.pod_id=p.id and a.status='APPLIED'
    ))
  from private.pods p where p.id=p_pod
$$;
revoke all on function private.my_attendance(uuid),private.attendance_sheet(uuid)
  from public,anon,authenticated,service_role;
grant execute on function private.my_attendance(uuid),private.attendance_sheet(uuid) to wimo_activity;

create function private.pod_activity(p_action text,p_pod uuid,p_input jsonb,p_key text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := private.viewer_id();
  invalid constant jsonb := '{"error":{"code":"INVALID_FIELD"}}';
  missing constant jsonb := '{"error":{"code":"NOT_FOUND"}}';
  denied constant jsonb := '{"error":{"code":"FORBIDDEN"}}';
  not_open constant jsonb := '{"error":{"code":"ATTENDANCE_NOT_OPEN"}}';
  bad_roster constant jsonb := '{"error":{"code":"INVALID_ROSTER"}}';
  settlement_conflict constant jsonb := '{"error":{"code":"SETTLEMENT_CONFLICT"}}';
  pod record;
  manager boolean;
  own_app uuid;
  target uuid;
  members jsonb;
  entries jsonb;
  review_text text;
  verb text;
  endpoint text := '/api/pods/'||p_pod;
  fingerprint text;
  previous record;
  request_id uuid;
  result jsonb;
begin
  if actor is null then return '{"error":{"code":"UNAUTHENTICATED"}}'; end if;
  if p_pod is null or p_action is null or jsonb_typeof(p_input) is distinct from 'object'
    then return invalid; end if;

  -- Validate direct RPC traffic too. Never accept a caller-specified user, role,
  -- auto flag, amount, or time.
  if p_action in ('room','mine','sheet') then
    if p_input<>'{}' or p_key is not null then return invalid; end if;
  elsif p_action='review' then
    if p_input-'body'<>'{}' or jsonb_typeof(p_input->'body') is distinct from 'string'
      then return invalid; end if;
    review_text := regexp_replace(p_input->>'body','^[[:space:]]+|[[:space:]]+$','','g');
    if not private.pod_text_ok(to_jsonb(review_text),500,true) then return invalid; end if;
    verb := 'POST';
    endpoint := endpoint||'/reviews';
  elsif p_action in ('submit','correct') then
    if jsonb_typeof(p_input->'version') is distinct from 'number'
       or p_input->>'version' !~ '^[1-9][0-9]{0,9}$'
       or p_input->'version' > '2147483647'::jsonb then return invalid; end if;
    if p_action='submit' then
      verb := 'PUT';
      endpoint := endpoint||'/attendance';
      entries := p_input->'entries';
      if p_input-array['entries','version']<>'{}' then return invalid; end if;
      if jsonb_typeof(entries) is distinct from 'array' then return bad_roster; end if;
      if jsonb_array_length(entries)=0 or exists (
        select 1 from jsonb_array_elements(entries) e where jsonb_typeof(e)<>'object'
          or e-array['applicationId','status']<>'{}'
          or coalesce(e->>'status','') not in ('ATTENDED','ABSENT')
          or coalesce(e->>'applicationId','') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      ) then return bad_roster; end if;
    else
      if p_input-array['version','applicationId','status']<>'{}'
         or coalesce(p_input->>'status','') not in ('ATTENDED','ABSENT')
         or coalesce(p_input->>'applicationId','') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
        then return invalid; end if;
      target := (p_input->>'applicationId')::uuid;
      entries := jsonb_build_array(p_input-'version');
      verb := 'PATCH';
      endpoint := endpoint||'/attendance/'||target;
    end if;
  else
    return invalid;
  end if;
  if verb is not null then
    if p_key is null or p_key !~ '^[A-Za-z0-9._:-]{1,128}$' then return invalid; end if;
    if not pg_try_advisory_xact_lock(hashtextextended(actor::text||':'||verb||':'||endpoint||':'||p_key,0))
      then return '{"error":{"code":"IN_PROGRESS"}}'; end if;
  end if;

  perform private.close_my_due_pods();
  select id,created_by,organization_id,access_id,starts_at,place,status,attendance_version
    into pod from private.pods where id=p_pod for update;
  if not found then return missing; end if;
  manager := pod.created_by=actor;
  if manager and pod.organization_id is not null then
    perform 1 from private.organization_access where id=pod.access_id
      and user_id=actor and organization_id=pod.organization_id and approved_at is not null
      and closed_at is null for share;
    manager := found;
  end if;
  select id into own_app from private.applications
    where pod_id=p_pod and user_id=actor and status='APPLIED';

  if p_action='room' then
    if not manager and own_app is null then return denied; end if;
    if pod.status<>'CONFIRMED' then return '{"error":{"code":"ROOM_CLOSED"}}'; end if;
    select jsonb_agg(jsonb_build_object('id','u_'||c.public_id,'nickname',c.display_name,
      'profileImageUrl',c.image_url) order by a.created_at,a.id) into members
    from private.applications a join private.accounts c on c.user_id=a.user_id
    where a.pod_id=p_pod and a.status='APPLIED';
    return jsonb_build_object('data',jsonb_build_object('podId',p_pod,'startsAt',pod.starts_at,
      'place',pod.place,'members',coalesce(members,'[]')));
  elsif p_action='mine' then
    if own_app is null then return missing; end if;
    return jsonb_build_object('data',private.my_attendance(own_app));
  elsif p_action='review' then
    if own_app is null or private.my_attendance(own_app)->>'status'<>'ATTENDED'
      then return '{"error":{"code":"NOT_ATTENDED"}}'; end if;
  else
    if not manager then return denied; end if;
    if pod.status not in ('AWAITING_ATTENDANCE','ATTENDANCE_CONFIRMED') then return not_open; end if;
    if p_action='sheet' then return jsonb_build_object('data',private.attendance_sheet(p_pod)); end if;
  end if;

  -- Authorization precedes even a successful replay; a former organizer cannot
  -- recover an old roster by reusing a key after losing access.
  fingerprint := private.activity_fingerprint(p_input);
  select input_fingerprint,response into previous from private.write_requests
    where actor_id=actor and method=verb and path=endpoint and key=p_key;
  if found then
    if previous.input_fingerprint<>fingerprint then return '{"error":{"code":"KEY_REUSED"}}'; end if;
    return coalesce(previous.response,'{"error":{"code":"IN_PROGRESS"}}'::jsonb);
  end if;

  if p_action='review' then
    update private.applications set review_id=gen_random_uuid(),review_body=review_text,reviewed_at=now()
      where id=own_app and user_id=actor and status='APPLIED' and review_id is null;
    if not found then return '{"error":{"code":"ALREADY_REVIEWED"}}'; end if;
  else
    if pod.attendance_version<>(p_input->>'version')::int
      then return '{"error":{"code":"STALE_VERSION"}}'; end if;
    if p_action='submit' then
      if pod.status<>'AWAITING_ATTENDANCE' then return not_open; end if;
      if jsonb_array_length(entries)<>(select count(*) from private.applications
            where pod_id=p_pod and status='APPLIED')
         or jsonb_array_length(entries)<>(select count(distinct a.id)
           from jsonb_to_recordset(entries) e("applicationId" uuid)
           join private.applications a on a.id=e."applicationId"
           where a.pod_id=p_pod and a.status='APPLIED')
        then return bad_roster; end if;
    else
      if pod.status<>'ATTENDANCE_CONFIRMED' then return not_open; end if;
      if not exists (select 1 from private.applications where id=target and pod_id=p_pod and status='APPLIED')
        then return missing; end if;
      -- Until P6 is agreed, never undo a forfeiture or touch a reviewed entry.
      if p_input->>'status'<>'ABSENT' or exists (
           select 1 from private.applications where id=target and review_id is not null)
         or (select status from private.attendance_events where application_id=target
             order by sheet_version desc limit 1) is distinct from 'ATTENDED'
        then return settlement_conflict; end if;
    end if;
  end if;

  insert into private.write_requests(actor_id,method,path,key,input_fingerprint)
    values (actor,verb,endpoint,p_key,fingerprint) returning id into request_id;
  if p_action='review' then
    result := jsonb_build_object('data',private.my_attendance(own_app)->'review');
  else
    perform private.record_attendance(p_pod,entries,p_action='correct',request_id);
    result := jsonb_build_object('data',private.attendance_sheet(p_pod));
  end if;
  update private.write_requests set http_status=case when p_action='review' then 201 else 200 end,
    response=result,completed_at=clock_timestamp() where id=request_id and actor_id=actor;
  if not found then raise exception 'Missing replay record'; end if;
  return result;
exception when sqlstate 'W1001' then return settlement_conflict;
end;
$$;
alter function private.pod_activity(text,uuid,jsonb,text) owner to wimo_activity;
revoke create on schema private from wimo_activity;
revoke all on function private.pod_activity(text,uuid,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function private.pod_activity(text,uuid,jsonb,text) to authenticated;

create function public.pod_activity(p_action text,p_pod uuid,p_input jsonb,p_key text default null)
returns jsonb language sql security invoker set search_path='' as $$
  select private.pod_activity(p_action,p_pod,p_input,p_key)
$$;
revoke all on function public.pod_activity(text,uuid,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.pod_activity(text,uuid,jsonb,text) to authenticated;
