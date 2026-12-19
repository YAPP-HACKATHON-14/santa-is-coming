-- S12. The existing participant role owns only the private RPC implementations.
-- User-facing functions stay invokers, with no direct table grants to clients.
grant create on schema private to wimo_participant;
grant execute on function private.read_pods(text,text,text,timestamptz,uuid,integer,uuid)
  to wimo_participant;

-- Lock the approval while checking it. Do not let the role change it.
grant update (closed_at) on private.organization_access to wimo_participant;
create policy creator_lock_membership on private.organization_access for update to wimo_participant
  using (user_id = (select auth.uid()) and approved_at is not null and closed_at is null)
  with check (false);

grant insert (created_by, organization_id, access_id, title, description, neighborhood, place,
  starts_at, recruit_deadline, attendance_opens_at, attendance_due_at,
  participant_points, creator_points, min_participants, max_participants, age_type,
  age_min, age_max, age_reason, target_info, safety_notice, wishlist_enabled)
  on private.pods to wimo_participant;
create policy creator_insert on private.pods for insert to wimo_participant with check (
  created_by=(select auth.uid()) and status='RECRUITING'
  and (organization_id is null or exists (
    select 1 from private.organization_access a
    where a.id=pods.access_id and a.user_id=(select auth.uid())
      and a.organization_id=pods.organization_id and a.approved_at is not null and a.closed_at is null
  ))
);

-- Keep both insert paths in a single role-specific policy.
alter policy participant_deposits_create on private.deposits with check (
  user_id=(select auth.uid()) and status='HELD' and (
    role='PARTICIPANT' or (role='CREATOR' and exists (
      select 1 from private.pods p where p.id=deposits.pod_id and p.created_by=(select auth.uid())
        and p.organization_id is null and p.creator_points=deposits.amount
    ))
  )
);

-- AI does not read a wallet, process deadlines, open a pod or reserve funds.
create function private.can_draft_as_org() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.organization_access
    where user_id=private.viewer_id() and approved_at is not null and closed_at is null
  )
$$;
alter function private.can_draft_as_org() owner to wimo_participant;
revoke all on function private.can_draft_as_org() from public,anon,authenticated;
grant execute on function private.can_draft_as_org() to authenticated;

create function public.can_draft_as_org() returns boolean
language sql stable security invoker set search_path = ''
as $$ select private.can_draft_as_org() $$;
revoke all on function public.can_draft_as_org() from public,anon,authenticated,service_role;
grant execute on function public.can_draft_as_org() to authenticated;

-- Validate direct RPC calls as well as requests routed through the app.
create function private.pod_text_ok(value jsonb, max_chars int, multiline boolean default false)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(
    jsonb_typeof(value)='string' and char_length(value #>> '{}') between 1 and max_chars
    and value #>> '{}' ~ '[^[:space:]]'
    and (case when multiline then translate(value #>> '{}', E'\t\n\r', '')
          else value #>> '{}' end) !~ '[[:cntrl:]]', false)
$$;

create function private.pod_input_ok(body jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  age jsonb := coalesce(body->'ageLimit','{"type":"NONE"}');
  specific jsonb;
begin
  if jsonb_typeof(body) is distinct from 'object'
     or not private.pod_text_ok(body->'title',80)
     or not private.pod_text_ok(body->'description',2000,true)
     or jsonb_typeof(body->'startsAt') is distinct from 'string'
     or body->>'startsAt' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9](\.[0-9]{1,6})?)?(Z|[+-][0-9]{2}:[0-5][0-9])$'
     or jsonb_typeof(body->'minParticipants') is distinct from 'number'
     or body->>'minParticipants' !~ '^([1-9][0-9]{0,2}|1000)$'
     or (body ? 'maxParticipants' and (
       jsonb_typeof(body->'maxParticipants') <> 'number'
       or body->>'maxParticipants' !~ '^([1-9][0-9]{0,2}|1000)$'
       or (body->'maxParticipants') < (body->'minParticipants')
     )) then return false; end if;

  if age <> '{"type":"NONE"}'::jsonb then
    if jsonb_typeof(age)<>'object' or not private.pod_text_ok(age->'reason',200)
      then return false; end if;
    case age->>'type'
      when 'ADULT_ONLY' then
        if age - 'type' - 'reason' <> '{}'::jsonb then return false; end if;
      when 'RANGE' then
        if age - 'type' - 'reason' - 'min' - 'max' <> '{}'::jsonb
           or jsonb_typeof(age->'min') is distinct from 'number'
           or jsonb_typeof(age->'max') is distinct from 'number'
           or age->>'min' !~ '^[0-9]{1,3}$' or age->>'max' !~ '^[0-9]{1,3}$'
           or age->'min' > age->'max' or age->'max' > '120'::jsonb
          then return false; end if;
      else return false;
    end case;
  end if;

  specific := body - array['title','description','startsAt','minParticipants',
                           'maxParticipants','ageLimit','organizerType'];
  case body->>'organizerType'
    when 'INDIVIDUAL' then
      return specific - 'neighborhood' - 'place' = '{}'::jsonb
        and private.pod_text_ok(body->'neighborhood',40)
        and private.pod_text_ok(body->'place',200);
    when 'ORGANIZATION' then
      return specific - 'targetInfo' - 'safetyNotice' - 'wishlistEnabled' = '{}'::jsonb
        and private.pod_text_ok(body->'targetInfo',500,true)
        and private.pod_text_ok(body->'safetyNotice',1000,true)
        and jsonb_typeof(body->'wishlistEnabled') is not distinct from 'boolean';
    else return false;
  end case;
end;
$$;
revoke all on function private.pod_text_ok(jsonb,int,boolean), private.pod_input_ok(jsonb)
  from public,anon,authenticated;
grant execute on function private.pod_text_ok(jsonb,int,boolean), private.pod_input_ok(jsonb)
  to wimo_participant;

create function private.create_pod(p_input jsonb, p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := private.viewer_id();
  display text;
  invalid constant jsonb := '{"error":{"code":"INVALID_FIELD"}}';
  denied constant jsonb := '{"error":{"code":"ORG_NOT_APPROVED"}}';
  fingerprint text;
  previous private.write_requests%rowtype;
  request_id uuid;
  start_time timestamptz;
  deadline timestamptz;
  opens_at timestamptz;
  org_id uuid;
  approval_id uuid;
  region text;
  meeting_place text;
  participant_fee int;
  creator_fee int;
  verified boolean;
  available int;
  new_id uuid;
  hold_id uuid;
  detail jsonb;
  result jsonb;
begin
  if actor is null then return '{"error":{"code":"UNAUTHENTICATED"}}'; end if;
  select nickname into display from public.profiles where id=actor;
  if not found then return '{"error":{"code":"PROFILE_INCOMPLETE"}}'; end if;
  if p_key is null or p_key !~ '^[A-Za-z0-9._:-]{1,128}$' or not private.pod_input_ok(p_input)
    then return invalid; end if;
  start_time := (p_input->>'startsAt')::timestamptz;
  deadline := start_time - interval '120 hours';
  opens_at := ((start_time at time zone 'Asia/Seoul')::date+1)::timestamp at time zone 'Asia/Seoul';

  if not pg_try_advisory_xact_lock(hashtextextended(actor::text||':POST:/api/pods:'||p_key,0))
    then return '{"error":{"code":"IN_PROGRESS"}}'; end if;

  if p_input->>'organizerType'='ORGANIZATION' then
    select a.id,o.id,o.neighborhood,o.address into approval_id,org_id,region,meeting_place
    from private.organization_access a join private.organizations o on o.id=a.organization_id
    where a.user_id=actor and a.approved_at is not null and a.closed_at is null
    for share of a;
    if not found then return denied; end if;
  else
    region := btrim(p_input->>'neighborhood');
    meeting_place := btrim(p_input->>'place');
  end if;

  insert into private.accounts(user_id,display_name) values (actor,display)
    on conflict (user_id) do nothing;
  select encode(extensions.hmac(convert_to(p_input::text,'UTF8'),request_secret,'sha256'),'hex')
    into strict fingerprint from private.accounts where user_id=actor;
  select * into previous from private.write_requests
    where actor_id=actor and method='POST' and path='/api/pods' and key=p_key;
  if found then
    if previous.input_fingerprint<>fingerprint then return '{"error":{"code":"KEY_REUSED"}}'; end if;
    -- A different approval cannot replay a former affiliation's successful registration.
    if approval_id is not null and previous.response ? 'data' and not exists (
      select 1 from private.pods where id=(previous.response#>>'{data,pod,id}')::uuid
        and created_by=actor and access_id=approval_id
    ) then return denied; end if;
    return coalesce(previous.response,'{"error":{"code":"IN_PROGRESS"}}'::jsonb);
  end if;
  insert into private.write_requests(actor_id,method,path,key,input_fingerprint)
    values (actor,'POST','/api/pods',p_key,fingerprint) returning id into request_id;

  select participant,case when org_id is null then creator else 0 end
    into strict participant_fee,creator_fee from private.wallet_defaults();
  select balance,verified_at is not null into strict available,verified
    from private.accounts where user_id=actor for no key update;

  -- Business errors are replayable. Unexpected failures roll back every write.
  if deadline<=clock_timestamp() then
    result := '{"error":{"code":"DEADLINE_PASSED"}}';
  elsif org_id is null and not verified then
    result := '{"error":{"code":"NEEDS_VERIFICATION"}}';
  elsif available<creator_fee then
    result := jsonb_build_object('error',jsonb_build_object('code','INSUFFICIENT_POINTS',
      'shortfallPoints',creator_fee-available));
  else
    insert into private.pods (
      created_by,organization_id,access_id,title,description,neighborhood,place,
      starts_at,recruit_deadline,attendance_opens_at,attendance_due_at,
      participant_points,creator_points,min_participants,max_participants,
      age_type,age_min,age_max,age_reason,target_info,safety_notice,wishlist_enabled
    ) values (
      actor,org_id,approval_id,btrim(p_input->>'title'),btrim(p_input->>'description'),region,meeting_place,
      start_time,deadline,opens_at,opens_at + interval '168 hours',
      participant_fee,creator_fee,(p_input->>'minParticipants')::int,(p_input->>'maxParticipants')::int,
      coalesce(p_input#>>'{ageLimit,type}','NONE'),(p_input#>>'{ageLimit,min}')::int,
      (p_input#>>'{ageLimit,max}')::int,p_input#>>'{ageLimit,reason}',p_input->>'targetInfo',
      p_input->>'safetyNotice',coalesce((p_input->>'wishlistEnabled')::boolean,false)
    ) returning id into new_id;

    if org_id is null then
      insert into private.deposits(pod_id,user_id,role,amount)
        values (new_id,actor,'CREATOR',creator_fee) returning id into hold_id;
      update private.accounts set balance=balance-creator_fee, display_name=display
        where user_id=actor and balance>=creator_fee returning balance into strict available;
      insert into private.point_ledger(user_id,kind,amount,balance_delta,balance_after,deposit_id,request_id)
        values (actor,'DEPOSIT_HOLD',creator_fee,-creator_fee,available,hold_id,request_id);
    end if;

    select * into strict detail from private.read_pods(null,null,null,null,null,1,new_id);
    result := jsonb_build_object('data',jsonb_build_object(
      'pod',detail,'pointBalance',available,
      'deposit',case when hold_id is not null then jsonb_build_object(
        'id',hold_id,'podId',new_id,'amount',creator_fee,'role','CREATOR','status','HELD') end));
  end if;

  update private.write_requests set http_status=case when result ? 'data' then 201 else 409 end,
    response=result,completed_at=clock_timestamp() where id=request_id and actor_id=actor;
  if not found then raise exception 'Missing registration replay record'; end if;
  return result;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format
  or invalid_time_zone_displacement_value then return invalid;
end;
$$;
alter function private.create_pod(jsonb,text) owner to wimo_participant;
revoke all on function private.create_pod(jsonb,text) from public,anon,authenticated;
grant execute on function private.create_pod(jsonb,text) to authenticated;

create function public.create_pod(p_input jsonb, p_key text) returns jsonb
language sql security invoker set search_path = ''
as $$ select private.create_pod(p_input,p_key) $$;
revoke all on function public.create_pod(jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.create_pod(jsonb,text) to authenticated;

-- An exempt organization can have zero deposits. Also let the author trigger the
-- same time-based close when there are no applicants, without granting write access.
grant select (created_by) on private.pods to wimo_deadline;
create or replace function private.close_my_due_pods() returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := private.viewer_id();
  due_ids uuid[];
  cancelled uuid[] := '{}';
  target record;
  credit record;
  available int;
begin
  if actor is null then return; end if;
  select array_agg(t.id) into due_ids from (
    select p.id from private.pods p
    where p.status='RECRUITING' and p.recruit_deadline <= now()
      and (p.created_by=actor or exists (select 1 from private.deposits d
                  where d.pod_id=p.id and d.user_id=actor and d.status='HELD'))
    order by p.id for update
  ) t;
  if due_ids is null then return; end if;

  for target in select id, min_participants from private.pods where id=any(due_ids) loop
    if (select count(*) from private.applications where pod_id=target.id and status='APPLIED')
       >= target.min_participants then
      update private.pods set status='CONFIRMED' where id=target.id;
    else
      update private.pods set status='CANCELLED' where id=target.id;
      cancelled := array_append(cancelled,target.id);
    end if;
  end loop;

  for credit in select id,user_id,amount from private.deposits
    where pod_id=any(cancelled) and status='HELD' order by user_id,id for update
  loop
    update private.deposits set status='RETURNED',settled_at=now()
      where id=credit.id and status='HELD';
    if not found then continue; end if;
    update private.accounts set balance=balance+credit.amount where user_id=credit.user_id
      returning balance into strict available;
    insert into private.point_ledger(user_id,kind,amount,balance_delta,balance_after,deposit_id)
      values (credit.user_id,'DEPOSIT_RETURN',credit.amount,credit.amount,available,credit.id);
  end loop;
end;
$$;

create function private.managed_pods(p_query jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := private.viewer_id();
  invalid constant jsonb := '{"error":{"code":"INVALID_FIELD"}}';
  page_size int;
  state text;
  after_id uuid;
  before_time timestamptz;
  approval_id uuid;
  result jsonb;
begin
  if actor is null then return '{"error":{"code":"UNAUTHENTICATED"}}'; end if;
  if not exists (select 1 from public.profiles where id=actor)
    then return '{"error":{"code":"PROFILE_INCOMPLETE"}}'; end if;
  if jsonb_typeof(p_query) is distinct from 'object' then return invalid; end if;
  if p_query - 'limit' - 'cursor' - 'status' <> '{}'::jsonb
     or (p_query ? 'limit' and (jsonb_typeof(p_query->'limit')<>'number'
       or p_query->>'limit' !~ '^[1-9][0-9]?$'))
     or (p_query ? 'cursor' and jsonb_typeof(p_query->'cursor')<>'string')
     or (p_query ? 'status' and (jsonb_typeof(p_query->'status')<>'string'
       or p_query->>'status' not in ('RECRUITING','CONFIRMED','CANCELLED',
                                      'AWAITING_ATTENDANCE','ATTENDANCE_CONFIRMED')))
    then return invalid; end if;
  page_size := coalesce((p_query->>'limit')::int,20);
  if page_size>50 then return invalid; end if;
  state := p_query->>'status';
  after_id := (p_query->>'cursor')::uuid;

  perform private.close_my_due_pods();
  select id into approval_id from private.organization_access
    where user_id=actor and approved_at is not null and closed_at is null;
  if after_id is not null then
    select created_at into before_time from private.pods
    where id=after_id and created_by=actor and (organization_id is null or access_id=approval_id)
      and (state is null or status=state);
    if not found then return invalid; end if;
  end if;

  with mine as (
    select id,created_at from private.pods
    where created_by=actor and (organization_id is null or access_id=approval_id)
      and (state is null or status=state)
      and (after_id is null or (created_at,id)<(before_time,after_id))
    order by created_at desc,id desc limit page_size+1
  ), items as (
    select m.id,m.created_at,jsonb_build_object(
      'pod',jsonb_build_object(
        'id',p.id,'title',p.title,'startsAt',p.starts_at,'neighborhood',p.neighborhood,
        'organizerType',case when p.organization_id is null then 'INDIVIDUAL' else 'ORGANIZATION' end,
        'status',p.status,'recruitDeadline',p.recruit_deadline,
        'minParticipants',p.min_participants,'applicantCount',stats.total,
        'remainingSeats',case when p.max_participants is not null then greatest(0,p.max_participants-stats.total) end,
        'hasApplied',stats.applied),
      'deposit',case when d.id is not null then jsonb_build_object(
        'id',d.id,'podId',p.id,'amount',d.amount,'role',d.role,'status',d.status) end,
      'canManageAttendance',true
    ) item
    from mine m join private.pods p on p.id=m.id
    left join private.deposits d on d.pod_id=p.id and d.role='CREATOR' and d.user_id=actor
    cross join lateral (
      select count(*) total,count(*) filter (where user_id=actor)>0 applied
      from private.applications where pod_id=p.id and status='APPLIED'
    ) stats
    order by m.created_at desc,m.id desc limit page_size
  )
  select jsonb_build_object('data',coalesce(jsonb_agg(item order by created_at desc,id desc),'[]'::jsonb),
    'nextCursor',case when (select count(*) from mine)>page_size
      then (array_agg(id order by created_at,id))[1] end)
  into result from items;
  return result;
exception when invalid_text_representation then return invalid;
end;
$$;
alter function private.managed_pods(jsonb) owner to wimo_participant;
revoke create on schema private from wimo_participant;
revoke all on function private.managed_pods(jsonb) from public,anon,authenticated;
grant execute on function private.managed_pods(jsonb) to authenticated;

create function public.managed_pods(p_query jsonb) returns jsonb
language sql security invoker set search_path = ''
as $$ select private.managed_pods(p_query) $$;
revoke all on function public.managed_pods(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.managed_pods(jsonb) to authenticated;
