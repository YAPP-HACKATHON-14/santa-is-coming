-- S3 / S6. Keep one application record per attempt. Only a live application
-- reserves a seat. Cancellation uses the same pod lock as application and D-5.
grant create on schema private to wimo_participant, wimo_pod_reader;
grant update (status,cancelled_at) on private.applications to wimo_participant;
grant update (status,settled_at) on private.deposits to wimo_participant;
create policy participant_cancel on private.applications for update to wimo_participant
  using (user_id=(select auth.uid()) and status='APPLIED')
  with check (user_id=(select auth.uid()) and status='CANCELLED' and cancelled_at is not null);
create policy participant_return_hold on private.deposits for update to wimo_participant
  using (user_id=(select auth.uid()) and role='PARTICIPANT' and status='HELD')
  with check (user_id=(select auth.uid()) and role='PARTICIPANT' and status='RETURNED'
    and exists (select 1 from private.applications a where a.id=deposits.application_id
      and a.user_id=(select auth.uid()) and a.status='CANCELLED'));
create policy participant_return_entry on private.point_ledger for insert to wimo_participant
  with check (user_id=(select auth.uid()) and kind='DEPOSIT_RETURN'
    and exists (select 1 from private.write_requests r where r.id=point_ledger.request_id
      and r.actor_id=(select auth.uid()) and r.method='DELETE'));

-- The page is advisory. The write checks the database clock again after locking.
create or replace function private.application_page(p_limit int, p_cursor uuid) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  actor uuid := private.viewer_id();
  before_time timestamptz;
  result jsonb;
begin
  if p_cursor is not null then
    select created_at into before_time from private.applications
      where id=p_cursor and user_id=actor;
    if not found then return '{"error":{"code":"INVALID_FIELD"}}'; end if;
  end if;

  with mine as (
    select a.id,a.pod_id,a.status,a.created_at,d.id deposit_id,d.amount,d.status deposit_status
    from private.applications a join private.deposits d on d.application_id=a.id
      and d.user_id=a.user_id and d.pod_id=a.pod_id
    where a.user_id=actor and
      (p_cursor is null or (a.created_at,a.id)<(before_time,p_cursor))
    order by a.created_at desc,a.id desc limit p_limit+1
  ), items as (
    select m.id,m.created_at,jsonb_build_object(
      'applicationId',m.id,'createdAt',m.created_at,'status',m.status,'canCancel',
        m.status='APPLIED' and m.deposit_status='HELD'
        and p.status='RECRUITING' and p.recruit_deadline>statement_timestamp(),
      'deposit',jsonb_build_object('id',m.deposit_id,'podId',m.pod_id,'role','PARTICIPANT',
        'amount',m.amount,'status',m.deposit_status),
      'pod',jsonb_build_object('id',p.id,'title',p.title,'startsAt',p.starts_at,
        'neighborhood',p.neighborhood,'status',p.status,'recruitDeadline',p.recruit_deadline,
        'organizerType',case when p.organization_id is null then 'INDIVIDUAL' else 'ORGANIZATION' end,
        'minParticipants',p.min_participants,'applicantCount',stats.total,
        'remainingSeats',case when p.max_participants is not null then greatest(0,p.max_participants-stats.total) end,
        'hasApplied',stats.applied)
    ) item
    from mine m join private.pods p on p.id=m.pod_id
    cross join lateral (
      select count(*) total, count(*) filter (where user_id=actor)>0 applied
      from private.applications where pod_id=p.id and status='APPLIED'
    ) stats
    order by m.created_at desc,m.id desc limit p_limit
  )
  select jsonb_build_object('data',coalesce(jsonb_agg(item order by created_at desc,id desc),'[]'::jsonb),
    'nextCursor',case when (select count(*) from mine)>p_limit
      then (array_agg(id order by created_at,id))[1] end)
  into result from items;
  return result;
end;
$$;

create function private.cancel_application(p_pod_id uuid,p_application_id uuid,p_key text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := private.viewer_id();
  endpoint text := '/api/pods/'||p_pod_id||'/applications/'||p_application_id;
  previous jsonb;
  request_id uuid;
  pod record;
  hold record;
  available int;
  cancelled timestamptz;
  result jsonb;
  invalid_state constant jsonb := '{"error":{"code":"INVALID_STATE"}}';
  closed constant jsonb := '{"error":{"code":"CANCELLATION_CLOSED"}}';
begin
  if actor is null then return '{"error":{"code":"UNAUTHENTICATED"}}'; end if;
  if p_pod_id is null or p_application_id is null or p_key is null or p_key !~ '^[A-Za-z0-9._:-]{1,128}$'
    then return '{"error":{"code":"INVALID_FIELD"}}'; end if;
  -- Validate both path components and ownership before locking or replaying.
  if not exists (select 1 from private.applications
    where id=p_application_id and pod_id=p_pod_id and user_id=actor)
    then return '{"error":{"code":"NOT_FOUND"}}'; end if;
  if not pg_try_advisory_xact_lock(hashtextextended(actor::text||':DELETE:'||endpoint||':'||p_key,0))
    then return '{"error":{"code":"IN_PROGRESS"}}'; end if;
  select response into previous from private.write_requests
    where actor_id=actor and method='DELETE' and path=endpoint and key=p_key;
  if found then return coalesce(previous,'{"error":{"code":"IN_PROGRESS"}}'::jsonb); end if;

  select status,recruit_deadline into strict pod from private.pods where id=p_pod_id for update;
  if pod.status<>'RECRUITING' or pod.recruit_deadline<=clock_timestamp() then return closed; end if;
  perform 1 from private.applications where id=p_application_id and user_id=actor
    and pod_id=p_pod_id and status='APPLIED' for update;
  if not found then return invalid_state; end if;
  select id,amount into hold from private.deposits
    where application_id=p_application_id and user_id=actor and pod_id=p_pod_id
      and role='PARTICIPANT' and status='HELD' for update;
  if not found then return invalid_state; end if;
  perform 1 from private.accounts where user_id=actor for no key update;
  cancelled := clock_timestamp();
  if pod.recruit_deadline<=cancelled then return closed; end if;

  -- DELETE has no body. Everything identifying the operation lives in the path.
  insert into private.write_requests(actor_id,method,path,key,input_fingerprint)
    values (actor,'DELETE',endpoint,p_key,private.activity_fingerprint('{}')) returning id into strict request_id;
  update private.applications set status='CANCELLED',cancelled_at=cancelled
    where id=p_application_id and user_id=actor and status='APPLIED';
  if not found then raise exception 'Application changed while cancelling'; end if;
  update private.deposits set status='RETURNED',settled_at=cancelled
    where id=hold.id and user_id=actor and status='HELD';
  if not found then raise exception 'Deposit changed while cancelling'; end if;
  update private.accounts set balance=balance+hold.amount where user_id=actor
    returning balance into strict available;
  insert into private.point_ledger(user_id,kind,amount,balance_delta,balance_after,deposit_id,request_id,created_at)
    values (actor,'DEPOSIT_RETURN',hold.amount,hold.amount,available,hold.id,request_id,cancelled);
  result := jsonb_build_object('data',jsonb_build_object(
    'applicationId',p_application_id,'status','CANCELLED','hasApplied',false,'pointBalance',available,
    'deposit',jsonb_build_object('id',hold.id,'podId',p_pod_id,'role','PARTICIPANT',
      'amount',hold.amount,'status','RETURNED')));
  update private.write_requests set response=result,http_status=200,completed_at=clock_timestamp()
    where id=request_id and actor_id=actor;
  if not found then raise exception 'Missing cancellation replay record'; end if;
  return result;
end;
$$;

-- S15. Use (created_at,id) for stable pagination even if records share a timestamp.
create function private.account_history(p_limit int,p_cursor uuid,p_type text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := private.viewer_id();
  before_time timestamptz;
  result jsonb;
  invalid constant jsonb := '{"error":{"code":"INVALID_FIELD"}}';
begin
  if actor is null then return '{"error":{"code":"UNAUTHENTICATED"}}'; end if;
  if p_limit is null or p_limit not between 1 and 50 or p_type not in
    ('CHARGE','REFUND_REQUEST','DEPOSIT_HOLD','DEPOSIT_RETURN','DEPOSIT_FORFEIT','DONATION','DONATION_CANCEL')
    then return invalid; end if;
  if not exists (select 1 from public.profiles where id=actor)
    then return '{"error":{"code":"PROFILE_INCOMPLETE"}}'; end if;
  if p_cursor is not null then
    select created_at into before_time from private.point_ledger
      where id=p_cursor and user_id=actor and (p_type is null or kind=p_type);
    if not found then return invalid; end if;
  end if;

  perform private.close_my_due_pods();
  with mine as (
    select id,kind,amount,balance_delta,balance_after,deposit_id,donation_id,created_at
    from private.point_ledger where user_id=actor and (p_type is null or kind=p_type)
      and (p_cursor is null or (created_at,id)<(before_time,p_cursor))
    order by created_at desc,id desc limit p_limit+1
  ), page as (
    select m.id,m.created_at,jsonb_build_object(
      'id',m.id,'type',m.kind,'amount',m.amount,'balanceDelta',m.balance_delta,
      'balanceAfter',m.balance_after,'podId',d.pod_id,'depositId',m.deposit_id,
      'donationId',m.donation_id,'createdAt',m.created_at) item
    from mine m left join private.deposits d on d.id=m.deposit_id and d.user_id=actor
    order by m.created_at desc,m.id desc limit p_limit
  )
  select jsonb_build_object('data',coalesce(jsonb_agg(item order by created_at desc,id desc),'[]'::jsonb),
    'nextCursor',case when (select count(*) from mine)>p_limit
      then (array_agg(id order by created_at,id))[1] end)
  into result from page;
  return result;
end;
$$;

alter function private.account_history(int,uuid,text) owner to wimo_participant;
alter function private.cancel_application(uuid,uuid,text) owner to wimo_participant;
revoke create on schema private from wimo_participant;
create function public.account_history(p_limit int default 20,p_cursor uuid default null,p_type text default null)
returns jsonb language sql security invoker set search_path='' as $$
  select private.account_history(p_limit,p_cursor,p_type)
$$;
create function public.cancel_application(p_pod_id uuid,p_application_id uuid,p_key text)
returns jsonb language sql security invoker set search_path='' as $$
  select private.cancel_application(p_pod_id,p_application_id,p_key)
$$;

revoke all on function private.account_history(int,uuid,text),public.account_history(int,uuid,text),
  private.cancel_application(uuid,uuid,text),public.cancel_application(uuid,uuid,text)
  from public,anon,authenticated,service_role;
grant execute on function private.account_history(int,uuid,text),public.account_history(int,uuid,text),
  private.cancel_application(uuid,uuid,text),public.cancel_application(uuid,uuid,text)
  to authenticated;

-- S16. Publish only the account card, hosted pods and received reviews.
-- A member's own participation is private unless they have opted in.
grant select (public_bio,public_talents,show_activity) on private.accounts to wimo_pod_reader;
grant select (public_bio) on private.organizations to wimo_pod_reader;
grant select (review_id,review_body,reviewed_at) on private.applications to wimo_pod_reader;
grant select (attendance_opens_at) on private.pods to wimo_pod_reader;
grant select (application_id,sheet_version,status) on private.attendance_events to wimo_pod_reader;
create policy public_activity_opt_in on private.attendance_events for select to wimo_pod_reader
  using (exists (select 1 from private.applications a join private.accounts c on c.user_id=a.user_id
    where a.id=attendance_events.application_id and c.show_activity));

create function private.public_profile(p_profile_id text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  missing constant jsonb := '{"error":{"code":"NOT_FOUND"}}';
  target uuid;
  person uuid;
  organization uuid;
  show_participation boolean := false;
  card jsonb;
  activities jsonb;
  reviews jsonb;
begin
  if p_profile_id is null or p_profile_id !~ '^[uo]_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then return missing; end if;
  target := substring(p_profile_id from 3)::uuid;
  if left(p_profile_id,2)='u_' then
    select user_id,show_activity,jsonb_build_object('id',p_profile_id,'nickname',display_name,
      'organizerType','INDIVIDUAL','profileImageUrl',image_url,'bio',public_bio,'talents',public_talents)
      into person,show_participation,card from private.accounts where public_id=target;
  else
    select id,jsonb_build_object('id',p_profile_id,'nickname',name,
      'organizerType','ORGANIZATION','profileImageUrl',image_url,'bio',public_bio,'talents','[]'::jsonb)
      into organization,card from private.organizations where id=target;
  end if;
  if card is null then return missing; end if;

  with visible as (
    select p.id,p.starts_at,p.status,jsonb_build_object(
      'id',p.id,'title',p.title,'startsAt',p.starts_at) item
    from private.pods p
    where p.status<>'CANCELLED' and (
      p.organization_id=organization or (p.organization_id is null and p.created_by=person)
      or (show_participation and exists (
        select 1 from private.applications a
        where a.pod_id=p.id and a.user_id=person and a.status='APPLIED' and (
          (p.status='CONFIRMED' and p.attendance_opens_at>now()) or
          (p.status='ATTENDANCE_CONFIRMED' and (
            select e.status from private.attendance_events e where e.application_id=a.id
            order by e.sheet_version desc limit 1
          )='ATTENDED')
        )
      ))
    )
  )
  select jsonb_build_object(
    'activePods',coalesce(jsonb_agg(item order by starts_at,id) filter (where status<>'ATTENDANCE_CONFIRMED'),'[]'),
    'completedPods',coalesce(jsonb_agg(item order by starts_at desc,id desc) filter (where status='ATTENDANCE_CONFIRMED'),'[]')
  ) into activities from visible;

  -- An organization's reviews belong to the organization, not its staff member.
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',a.review_id,'podId',p.id,'targetProfileId',p_profile_id,
    'author',jsonb_build_object('id','u_'||c.public_id,'nickname',c.display_name,'profileImageUrl',c.image_url),
    'body',a.review_body,'createdAt',a.reviewed_at) order by a.reviewed_at desc,a.review_id desc),'[]')
  into reviews from private.pods p join private.applications a on a.pod_id=p.id
    join private.accounts c on c.user_id=a.user_id
  where (p.organization_id=organization or (p.organization_id is null and p.created_by=person))
    and p.status='ATTENDANCE_CONFIRMED' and a.status='APPLIED' and a.review_id is not null;
  return jsonb_build_object('data',card||activities||jsonb_build_object('receivedReviews',reviews));
end;
$$;
alter function private.public_profile(text) owner to wimo_pod_reader;
revoke create on schema private from wimo_pod_reader;
create function public.public_profile(p_profile_id text)
returns jsonb language sql stable security invoker set search_path='' as $$
  select private.public_profile(p_profile_id)
$$;
revoke all on function private.public_profile(text),public.public_profile(text)
  from public,anon,authenticated,service_role;
grant execute on function private.public_profile(text),public.public_profile(text)
  to anon,authenticated;
