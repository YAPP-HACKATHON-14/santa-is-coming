create table private.deposits (
  id uuid primary key default gen_random_uuid(),
  pod_id uuid not null references private.pods(id) on delete restrict,
  user_id uuid not null references private.accounts(user_id) on delete restrict,
  role text not null check (role in ('PARTICIPANT', 'CREATOR')),
  application_id uuid unique,
  amount integer not null check (amount > 0),
  status text not null default 'HELD'
    check (status in ('HELD', 'RETURNABLE', 'RETURNED', 'DONATED', 'FORFEITED')),
  settled_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (application_id, pod_id, user_id)
    references private.applications(id, pod_id, user_id) on delete restrict,
  constraint deposits_application_role check ((role = 'PARTICIPANT') = (application_id is not null)),
  constraint deposits_settlement check (
    (status in ('RETURNED', 'DONATED', 'FORFEITED')) = (settled_at is not null)
  ),
  constraint deposits_creator_no_donation check (role <> 'CREATOR' or status <> 'DONATED')
);

-- S12 must verify the individual organizer before inserting a creator deposit.
create unique index deposits_one_creator on private.deposits (pod_id) where role = 'CREATOR';
create index deposits_pod_settlement on private.deposits (pod_id, status, user_id);
create index deposits_user_status on private.deposits (user_id, status);

create table private.write_requests (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references private.accounts(user_id) on delete restrict,
  method text not null check (method in ('POST', 'PUT', 'PATCH', 'DELETE')),
  path text not null check (path ~ '[^[:space:]]'),
  key text not null check (key ~ '[^[:space:]]'),
  input_fingerprint text not null check (input_fingerprint ~ '[^[:space:]]'),
  http_status integer check (http_status between 200 and 599),
  response jsonb,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (actor_id, method, path, key),
  constraint write_requests_completion check (
    num_nonnulls(http_status, response, completed_at) in (0, 3)
  )
);

create table private.point_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references private.accounts(user_id) on delete restrict,
  kind text not null check (kind in (
    'CHARGE', 'REFUND_REQUEST', 'DEPOSIT_HOLD', 'DEPOSIT_RETURN',
    'DEPOSIT_FORFEIT', 'DONATION', 'DONATION_CANCEL'
  )),
  amount integer not null check (amount > 0),
  balance_delta integer not null,
  balance_after integer not null check (balance_after >= 0),
  deposit_id uuid,
  -- Add (donation_id, deposit_id, user_id) FK when donation_orders is introduced.
  donation_id uuid,
  request_id uuid references private.write_requests(id) on delete restrict,
  amount_won integer check (amount_won > 0),
  points_per_won integer check (points_per_won > 0),
  created_at timestamptz not null default now(),
  foreign key (deposit_id, user_id) references private.deposits(id, user_id) on delete restrict,
  constraint ledger_references check (
    ((kind in ('CHARGE', 'REFUND_REQUEST')) = (deposit_id is null))
    and ((kind in ('DONATION', 'DONATION_CANCEL')) = (donation_id is not null))
    and (kind not in ('CHARGE', 'REFUND_REQUEST') or request_id is not null)
  ),
  constraint ledger_charge_conversion check (
    (kind = 'CHARGE' and amount_won is not null and points_per_won is not null
      and amount = amount_won::bigint * points_per_won)
    or (kind <> 'CHARGE' and amount_won is null and points_per_won is null)
  ),
  constraint ledger_delta check (
    case
      when kind in ('CHARGE', 'DEPOSIT_RETURN') then balance_delta = amount
      when kind = 'DEPOSIT_HOLD' then balance_delta = -amount
      when kind in ('REFUND_REQUEST', 'DEPOSIT_FORFEIT') then balance_delta = 0
      -- Donation adjustments depend on the order and the P5/P6 policies.
      else true
    end
  )
);

create unique index ledger_one_hold on private.point_ledger (deposit_id) where kind = 'DEPOSIT_HOLD';
create unique index ledger_one_settlement on private.point_ledger (deposit_id)
  where kind in ('DEPOSIT_RETURN', 'DEPOSIT_FORFEIT', 'DONATION');
create unique index ledger_one_donation_cancel on private.point_ledger (donation_id)
  where kind = 'DONATION_CANCEL';
-- A deadline operation can return many deposits in one request.
create unique index ledger_one_wallet_request on private.point_ledger (request_id)
  where kind in ('CHARGE', 'REFUND_REQUEST');
create index ledger_user_history on private.point_ledger (user_id, created_at desc, id desc);
create index ledger_deposit_user on private.point_ledger (deposit_id, user_id);
create index ledger_request on private.point_ledger (request_id);

alter table private.deposits enable row level security;
alter table private.write_requests enable row level security;
alter table private.point_ledger enable row level security;
revoke all on table private.deposits, private.write_requests, private.point_ledger
  from public, anon, authenticated;

-- Only the private RPCs run as this role. Revoke CREATE after assigning function ownership.
create role wimo_participant nologin noinherit;
grant wimo_participant to postgres;
grant usage, create on schema private to wimo_participant;
grant usage on schema public to wimo_participant;

grant select (id, nickname) on public.profiles to wimo_participant;
create policy participant_profile on public.profiles for select to wimo_participant
  using (id = (select auth.uid()));

grant select (user_id, display_name, verified_at, birth_date, balance),
  insert (user_id, display_name), update (verified_at, birth_date, balance, display_name)
  on private.accounts to wimo_participant;
create policy participant_account_read on private.accounts for select to wimo_participant
  using (user_id = (select auth.uid()));
create policy participant_account_create on private.accounts for insert to wimo_participant
  with check (user_id = (select auth.uid()));
create policy participant_account_update on private.accounts for update to wimo_participant
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select (id, name, neighborhood, address, image_url) on private.organizations to wimo_participant;
grant select (id, user_id, approved_at, verified_at, closed_at, organization_id, expires_at)
  on private.organization_access to wimo_participant;
create policy participant_organizations on private.organizations for select to wimo_participant
  using (true);
create policy participant_membership on private.organization_access for select to wimo_participant
  using (user_id = (select auth.uid()));

-- SELECT ... FOR UPDATE needs an UPDATE privilege and a visible row.
-- WITH CHECK (false) prevents this role from persisting a changed pod.
grant select, update (status) on private.pods to wimo_participant;
create policy participant_pod_read on private.pods for select to wimo_participant using (true);
create policy participant_pod_lock on private.pods for update to wimo_participant
  using ((select auth.uid()) is not null) with check (false);

grant select (id, pod_id, user_id, status, created_at, cancelled_at),
  insert (id, pod_id, user_id, status) on private.applications to wimo_participant;
create policy participant_applications_read on private.applications for select to wimo_participant
  using (status = 'APPLIED' or user_id = (select auth.uid()));
create policy participant_applications_create on private.applications for insert to wimo_participant
  with check (user_id = (select auth.uid()) and status = 'APPLIED');

grant select, insert on private.deposits to wimo_participant;
create policy participant_deposits_read on private.deposits for select to wimo_participant
  using (user_id = (select auth.uid()));
create policy participant_deposits_create on private.deposits for insert to wimo_participant
  with check (user_id = (select auth.uid()) and role = 'PARTICIPANT' and status = 'HELD');

grant select, insert, update (http_status, response, completed_at)
  on private.write_requests to wimo_participant;
create policy participant_requests_read on private.write_requests for select to wimo_participant
  using (actor_id = (select auth.uid()));
create policy participant_requests_create on private.write_requests for insert to wimo_participant
  with check (actor_id = (select auth.uid()) and completed_at is null);
create policy participant_requests_complete on private.write_requests for update to wimo_participant
  using (actor_id = (select auth.uid()) and completed_at is null)
  with check (actor_id = (select auth.uid()) and completed_at is not null);

grant select, insert on private.point_ledger to wimo_participant;
create policy participant_ledger_read on private.point_ledger for select to wimo_participant
  using (user_id = (select auth.uid()));
create policy participant_ledger_append on private.point_ledger for insert to wimo_participant
  with check (
    user_id = (select auth.uid())
    and kind in ('CHARGE', 'REFUND_REQUEST', 'DEPOSIT_HOLD')
    and (request_id is null or exists (
      select 1 from private.write_requests r
      where r.id = point_ledger.request_id and r.actor_id = (select auth.uid())
    ))
  );

-- Bind auth.uid() at definition time. No direct access to the Auth schema is required.
create function private.viewer_id() returns uuid language sql stable security invoker set search_path = ''
begin atomic select auth.uid(); end;
revoke all on function private.viewer_id() from public,anon,authenticated;
grant execute on function private.viewer_id() to wimo_participant;

-- S4: a mock date, evaluated in Korea. The applicant's age never leaves this function.
create function private.participation_age(p_pod uuid) returns text
language sql stable security definer set search_path = ''
as $$
  select case when a.verified_at is null then 'NEEDS_VERIFICATION'
    when p.age_type = 'ADULT_ONLY' and years.n < 19 then 'AGE_RESTRICTED'
    when p.age_type = 'RANGE' and years.n not between p.age_min and p.age_max then 'AGE_RESTRICTED'
    else 'AVAILABLE' end
  from private.pods p
  left join private.accounts a on a.user_id = private.viewer_id()
  cross join lateral (
    select extract(year from age((now() at time zone 'Asia/Seoul')::date, a.birth_date))::int as n
  ) years
  where p.id = p_pod and private.viewer_id() is not null
$$;

alter function private.participation_age(uuid) owner to wimo_participant;
revoke all on function private.participation_age(uuid) from public, anon, authenticated;
-- SQL checks execute privilege on every branch. Guests have no UID and always get NULL.
grant execute on function private.participation_age(uuid) to anon, authenticated;

-- Only the existing detail result that needs S4 can be enriched. Preserve closed/full/own states.
create or replace function public.read_pods(
  p_region text default null, p_organizer text default null,
  p_status text default 'RECRUITING', p_after timestamptz default null,
  p_after_id uuid default null, p_limit integer default 20, p_id uuid default null
) returns setof jsonb
language sql stable security invoker set search_path = ''
as $$
  select case when p_id is not null and item->>'eligibility' = 'NEEDS_VERIFICATION' then
    case private.participation_age(p_id)
      when 'AVAILABLE' then item || '{"eligibility":"AVAILABLE"}'::jsonb
      when 'AGE_RESTRICTED' then item || jsonb_build_object('eligibility','AGE_RESTRICTED',
        'eligibilityReason', '이 봉사팟의 연령 조건에 맞지 않아요.')
      else item end
    else item end
  from private.read_pods(p_region,p_organizer,p_status,p_after,p_after_id,p_limit,p_id) as item
$$;

-- Demo defaults only. Each existing pod retains its own amount.
create function private.wallet_defaults() returns table(rate int, participant int, creator int)
language sql immutable set search_path = '' as $$ select 1, 20000, 20000 $$;

revoke all on function private.wallet_defaults() from public, anon, authenticated;
grant execute on function private.wallet_defaults() to wimo_participant;

-- A separate role settles only elapsed deadlines. There is no client-supplied time or status.
create role wimo_deadline nologin noinherit;
grant wimo_deadline to postgres;
grant usage, create on schema private to wimo_deadline;
grant execute on function private.viewer_id() to wimo_deadline;
grant select (id, status, recruit_deadline, min_participants), update (status)
  on private.pods to wimo_deadline;
grant select (pod_id,status) on private.applications to wimo_deadline;
grant select (id,user_id,pod_id,amount,status), update (status,settled_at)
  on private.deposits to wimo_deadline;
grant select (user_id,balance), update (balance) on private.accounts to wimo_deadline;
grant insert (user_id,kind,amount,balance_delta,balance_after,deposit_id)
  on private.point_ledger to wimo_deadline;

create policy deadline_read on private.pods for select to wimo_deadline using (true);
create policy deadline_update on private.pods for update to wimo_deadline
  using (status='RECRUITING' and recruit_deadline <= now())
  with check (status in ('CANCELLED','CONFIRMED'));
create policy deadline_participants on private.applications for select to wimo_deadline using (status='APPLIED');
create policy deadline_holds on private.deposits for select to wimo_deadline using (true);
create policy deadline_return on private.deposits for update to wimo_deadline
  using (status='HELD') with check (status='RETURNED');
create policy deadline_balance on private.accounts for select to wimo_deadline using (true);
create policy deadline_credit on private.accounts for update to wimo_deadline
  using (true) with check (true);
create policy deadline_entry on private.point_ledger for insert to wimo_deadline
  with check (kind='DEPOSIT_RETURN');

-- Lazy evaluation when an affected member reads their profile, wallet or applications.
-- Lock pods before accounts and recalculate counts after the locks, in the same transaction.
create function private.close_my_due_pods() returns void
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
      and exists (select 1 from private.deposits d
                  where d.pod_id=p.id and d.user_id=actor and d.status='HELD')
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
alter function private.close_my_due_pods() owner to wimo_deadline;
revoke create on schema private from wimo_deadline;
revoke all on function private.close_my_due_pods() from public,anon,authenticated;
grant execute on function private.close_my_due_pods() to wimo_participant;

-- All helpers here are invokers restricted to the non-login participant role.
create function private.application_page(p_limit int, p_cursor uuid) returns jsonb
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
      'applicationId',m.id,'createdAt',m.created_at,'status',m.status,'canCancel',false,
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
revoke all on function private.application_page(int,uuid) from public,anon,authenticated;
grant execute on function private.application_page(int,uuid) to wimo_participant;

-- S6: take the pod lock before counting, then lock the applicant's wallet.
create function private.apply_for_pod(p_id uuid, p_request uuid) returns jsonb
language plpgsql set search_path = '' as $$
declare
  actor uuid := private.viewer_id();
  pod private.pods%rowtype;
  total int;
  available int;
  eligibility text;
  application uuid;
  deposit uuid;
begin
  select * into pod from private.pods where id=p_id for update;
  if not found then return '{"error":{"code":"NOT_FOUND"}}'; end if;
  if pod.created_by=actor then return '{"error":{"code":"FORBIDDEN"}}'; end if;
  if exists (select 1 from private.applications
             where user_id=actor and pod_id=p_id and status='APPLIED') then
    return '{"error":{"code":"ALREADY_APPLIED"}}';
  end if;
  if pod.status<>'RECRUITING' or pod.recruit_deadline<=clock_timestamp() then
    return '{"error":{"code":"POD_CLOSED"}}';
  end if;
  select count(*) into total from private.applications where pod_id=p_id and status='APPLIED';
  if total>=pod.max_participants then return '{"error":{"code":"POD_FULL"}}'; end if;

  select balance into strict available from private.accounts where user_id=actor for no key update;
  eligibility := private.participation_age(p_id);
  if eligibility is distinct from 'AVAILABLE' then
    return jsonb_build_object('error',jsonb_build_object('code',coalesce(eligibility,'NOT_FOUND')));
  end if;
  if available<pod.participant_points then
    return jsonb_build_object('error',jsonb_build_object('code','INSUFFICIENT_POINTS',
      'shortfallPoints',pod.participant_points-available));
  end if;
  if pod.recruit_deadline<=clock_timestamp() then return '{"error":{"code":"POD_CLOSED"}}'; end if;

  insert into private.applications(pod_id,user_id) values (p_id,actor) returning id into application;
  insert into private.deposits(pod_id,user_id,role,application_id,amount)
    values (p_id,actor,'PARTICIPANT',application,pod.participant_points) returning id into deposit;
  update private.accounts set balance=balance-pod.participant_points
    where user_id=actor and balance>=pod.participant_points returning balance into strict available;
  insert into private.point_ledger(user_id,kind,amount,balance_delta,balance_after,deposit_id,request_id)
    values (actor,'DEPOSIT_HOLD',pod.participant_points,-pod.participant_points,available,deposit,p_request);
  return jsonb_build_object('data',jsonb_build_object('id',p_id,'applicationId',application,
    'depositId',deposit,'hasApplied',true,'applicantCount',total+1,'pointBalance',available,
    'remainingSeats',case when pod.max_participants is not null then pod.max_participants-total-1 end));
end;
$$;
revoke all on function private.apply_for_pod(uuid,uuid) from public,anon,authenticated;
grant execute on function private.apply_for_pod(uuid,uuid) to wimo_participant;

-- Mock credits only. Refund requests leave an audit entry and do not move money.
create function private.wallet_action(p_action text,p_amount int,p_date date,p_request uuid)
returns jsonb language plpgsql set search_path = '' as $$
declare
  actor uuid := private.viewer_id();
  available int;
  verified boolean;
  rate_value int;
  credited int;
  ledger uuid;
  recorded timestamptz;
begin
  select balance,verified_at is not null into strict available,verified
    from private.accounts where user_id=actor for no key update;

  if p_action='identity' then
    if verified then return '{"error":{"code":"ALREADY_VERIFIED"}}'; end if;
    update private.accounts set birth_date=p_date,verified_at=now()
      where user_id=actor and verified_at is null;
    return '{"data":{"identityVerified":true}}';
  end if;
  if not verified then return '{"error":{"code":"NEEDS_VERIFICATION"}}'; end if;
  if p_action='charge' then
    select rate into strict rate_value from private.wallet_defaults();
    credited := p_amount*rate_value;
    -- Leave room to return all held funds without overflowing the integer balance.
    if available::bigint+credited+(select coalesce(sum(amount),0) from private.deposits
        where user_id=actor and status in ('HELD','RETURNABLE'))>2147483647 then
      return '{"error":{"code":"INVALID_FIELD"}}';
    end if;
    update private.accounts set balance=balance+credited where user_id=actor
      returning balance into strict available;
    insert into private.point_ledger(user_id,kind,amount,balance_delta,balance_after,request_id,
      amount_won,points_per_won)
      values (actor,'CHARGE',credited,credited,available,p_request,p_amount,rate_value)
      returning id into ledger;
    return jsonb_build_object('data',jsonb_build_object('ledgerId',ledger,
      'creditedPoints',credited,'pointBalance',available));
  elsif p_action='refund' then
    if available<p_amount then
      return jsonb_build_object('error',jsonb_build_object('code','INSUFFICIENT_POINTS',
        'shortfallPoints',p_amount-available));
    end if;
    insert into private.point_ledger(user_id,kind,amount,balance_delta,balance_after,request_id)
      values (actor,'REFUND_REQUEST',p_amount,0,available,p_request)
      returning id,created_at into ledger,recorded;
    return jsonb_build_object('data',jsonb_build_object('requestId',ledger,
      'status','REQUESTED','points',p_amount,'createdAt',recorded));
  end if;
  raise exception 'Unknown wallet action';
end;
$$;
revoke all on function private.wallet_action(text,int,date,uuid) from public,anon,authenticated;
grant execute on function private.wallet_action(text,int,date,uuid) to wimo_participant;

-- Per-account random material protects low-entropy mock inputs in the replay log.
alter table private.accounts add column request_secret bytea not null default extensions.gen_random_bytes(32);
grant select (request_secret) on private.accounts to wimo_participant;
grant usage on schema extensions to wimo_participant;
grant execute on function extensions.hmac(bytea,bytea,text) to wimo_participant;

create function private.participation(p_action text,p_key text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := private.viewer_id();
  display text;
  result jsonb;
  invalid constant jsonb := '{"error":{"code":"INVALID_FIELD"}}';
  path_value text;
  request_id uuid;
  previous private.write_requests%rowtype;
  fingerprint text;
  amount int;
  birthday date;
  target uuid;
  page_size int;
  error_code text;
  status_code int;
begin
  if actor is null then return '{"error":{"code":"UNAUTHENTICATED"}}'; end if;
  select nickname into display from public.profiles where id=actor;
  if not found then return '{"error":{"code":"PROFILE_INCOMPLETE"}}'; end if;
  if jsonb_typeof(p_input) is distinct from 'object' then return invalid; end if;

  if p_action in ('me','wallet','applications') then
    if p_action='applications' then
      if p_input - 'limit' - 'cursor' <> '{}'::jsonb then return invalid; end if;
      page_size := coalesce((p_input->>'limit')::int,20);
      if page_size not between 1 and 50 then return invalid; end if;
      target := (p_input->>'cursor')::uuid;
    elsif p_input<>'{}'::jsonb then return invalid;
    end if;
    perform private.close_my_due_pods();
    if p_action='me' then
      select jsonb_build_object('data',jsonb_build_object(
        'identityVerified',a.verified_at is not null,'pointBalance',coalesce(a.balance,0),
        'orgStatus',case when m.approved_at is not null then 'APPROVED'
          when m.verified_at is not null then 'EMAIL_VERIFIED' else 'NONE' end,
        'organization',case when m.approved_at is not null then jsonb_build_object(
          'id',o.id,'name',o.name,'neighborhood',o.neighborhood,'address',o.address) end))
      into result from (select actor as id) viewer
      left join private.accounts a on a.user_id=viewer.id
      left join private.organization_access m on m.user_id=viewer.id and m.closed_at is null
      left join private.organizations o on o.id=m.organization_id;
      return result;
    elsif p_action='wallet' then
      select jsonb_build_object('data',jsonb_build_object(
        'pointBalance',coalesce((select balance from private.accounts where user_id=actor),0),
        'heldPoints',(select coalesce(sum(d.amount),0) from private.deposits d
                      where user_id=actor and status in ('HELD','RETURNABLE')),
        'participantDepositPoints',participant,'creatorDepositPoints',creator,'pointsPerWon',rate))
      into result from private.wallet_defaults();
      return result;
    end if;
    return private.application_page(page_size,target);
  end if;

  if p_key is null or p_key !~ '^[A-Za-z0-9._:-]{1,128}$' then return invalid; end if;
  -- Validate even for direct RPC callers. Never accept a user ID, fee, role or verification flag.
  case p_action
    when 'identity' then
      path_value := '/api/me/identity';
      if p_input - 'name' - 'birthDate' <> '{}'::jsonb
         or jsonb_typeof(p_input->'name') is distinct from 'string'
         or char_length(btrim(p_input->>'name')) not between 1 and 20
         or p_input->>'name' ~ '[[:cntrl:]]' or p_input->>'name' !~ '[^[:space:]]'
         or jsonb_typeof(p_input->'birthDate') is distinct from 'string'
         or p_input->>'birthDate' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return invalid; end if;
      birthday := (p_input->>'birthDate')::date;
      if birthday >= (now() at time zone 'Asia/Seoul')::date then return invalid; end if;
    when 'charge' then
      path_value := '/api/me/charges';
      if p_input - 'amountWon' <> '{}'::jsonb or jsonb_typeof(p_input->'amountWon') is distinct from 'number'
         or p_input->>'amountWon' !~ '^[1-9][0-9]{0,6}$' then return invalid; end if;
      amount := (p_input->>'amountWon')::int;
      if amount>1000000 then return invalid; end if;
    when 'refund' then
      path_value := '/api/me/refund-requests';
      if p_input - 'points' <> '{}'::jsonb or jsonb_typeof(p_input->'points') is distinct from 'number'
         or p_input->>'points' !~ '^[1-9][0-9]{0,9}$' then return invalid; end if;
      amount := (p_input->>'points')::int;
    when 'apply' then
      if p_input - 'podId' <> '{}'::jsonb or jsonb_typeof(p_input->'podId') is distinct from 'string'
        then return invalid; end if;
      target := (p_input->>'podId')::uuid;
      path_value := '/api/pods/' || target::text || '/applications';
    else return invalid;
  end case;

  if not pg_try_advisory_xact_lock(hashtextextended(actor::text||':POST:'||path_value||':'||p_key,0))
    then return '{"error":{"code":"IN_PROGRESS"}}'; end if;
  insert into private.accounts(user_id,display_name) values (actor,display)
    on conflict (user_id) do nothing;
  select encode(extensions.hmac(convert_to(p_input::text,'UTF8'),request_secret,'sha256'),'hex')
    into strict fingerprint from private.accounts where user_id=actor;
  select * into previous from private.write_requests
    where actor_id=actor and method='POST' and path=path_value and key=p_key;
  if found then
    if previous.input_fingerprint<>fingerprint then return '{"error":{"code":"KEY_REUSED"}}'; end if;
    return coalesce(previous.response,'{"error":{"code":"IN_PROGRESS"}}'::jsonb);
  end if;

  insert into private.write_requests(actor_id,method,path,key,input_fingerprint)
    values (actor,'POST',path_value,p_key,fingerprint) returning id into request_id;
  if p_action='apply' then
    result := private.apply_for_pod(target,request_id);
    if result ? 'data' then
      update private.accounts set display_name=display where user_id=actor and display_name<>display;
    end if;
  else
    result := private.wallet_action(p_action,amount,birthday,request_id);
  end if;
  error_code := result #>> '{error,code}';
  status_code := case when error_code in ('FORBIDDEN','AGE_RESTRICTED') then 403
    when error_code='NOT_FOUND' then 404 when error_code='INVALID_FIELD' then 422
    when error_code is not null then 409 when p_action='identity' then 200 else 201 end;
  update private.write_requests set http_status=status_code,response=result,completed_at=clock_timestamp()
    where id=request_id and actor_id=actor;
  if not found then raise exception 'Missing replay record'; end if;
  return result;
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format
    or numeric_value_out_of_range then return invalid;
end;
$$;

alter function private.participation(text,text,jsonb) owner to wimo_participant;
revoke create on schema private from wimo_participant;
revoke all on function private.participation(text,text,jsonb) from public,anon,authenticated;
grant execute on function private.participation(text,text,jsonb) to authenticated;

create function public.participation(p_action text,p_key text default null,p_input jsonb default '{}')
returns jsonb language sql security invoker set search_path = ''
as $$ select private.participation(p_action,p_key,p_input) $$;
revoke all on function public.participation(text,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.participation(text,text,jsonb) to authenticated;
