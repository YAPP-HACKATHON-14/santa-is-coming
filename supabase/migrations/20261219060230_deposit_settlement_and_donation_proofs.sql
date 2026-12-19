-- S10–11. The order is the quote. Only payment mints a donation ID.
create table private.items (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name ~ '[^[:space:]]'),
  price_points integer not null check (price_points > 0),
  image_url text,
  active boolean not null default true
);

create table private.donation_orders (
  quote_id uuid primary key default gen_random_uuid(),
  deposit_id uuid not null,
  user_id uuid not null references private.accounts(user_id) on delete restrict,
  organization_id uuid not null references private.organizations(id) on delete restrict,
  organization_name text not null,
  wishlist_version integer not null check (wishlist_version > 0),
  items_snapshot jsonb not null check (
    jsonb_typeof(items_snapshot)='array' and jsonb_array_length(items_snapshot) between 1 and 50
  ),
  item_total integer not null check (item_total > 0),
  delivery_fee integer not null check (delivery_fee >= 0),
  deposit_points integer not null check (deposit_points > 0),
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  status text not null default 'QUOTED' check (status in ('QUOTED','INVALIDATED','PAID','CANCELLED')),
  donation_id uuid unique,
  paid_at timestamptz,
  cancelled_at timestamptz,
  proofs jsonb not null default '{}',
  foreign key (deposit_id,user_id) references private.deposits(id,user_id) on delete restrict,
  unique (donation_id,deposit_id,user_id),
  check (item_total::bigint + delivery_fee <= 2147483647 and created_at < expires_at),
  check ((status='CANCELLED') = (cancelled_at is not null)),
  check (
    (status in ('PAID','CANCELLED') and paid_at is not null and donation_id is not null
      and jsonb_typeof(proofs)='object'
      and proofs ?& array['RECEIPT','DELIVERY_CONFIRMATION','CERTIFICATE','TAX_RECEIPT'])
    or (status in ('QUOTED','INVALIDATED') and paid_at is null and donation_id is null and proofs='{}')
  )
);
create unique index donation_once on private.donation_orders (deposit_id) where donation_id is not null;
create index orders_for_organization on private.donation_orders (organization_id);
create index orders_for_user on private.donation_orders (user_id);
create index orders_for_deposit on private.donation_orders (deposit_id,user_id);
alter table private.point_ledger add constraint ledger_donation
  foreign key (donation_id,deposit_id,user_id)
  references private.donation_orders(donation_id,deposit_id,user_id) on delete restrict;
create index ledger_donation_order on private.point_ledger (donation_id,deposit_id,user_id);

alter table private.items enable row level security;
alter table private.donation_orders enable row level security;
revoke all on private.items,private.donation_orders from public,anon,authenticated,service_role;

-- Demo catalogue. Only the four known preview organizations opt in.
insert into private.items (id,name,price_points) values
 ('14a22026-5000-4000-8000-000000000001','겨울 양말 세트',9000),
 ('14a22026-5000-4000-8000-000000000002','손난로 묶음',6000),
 ('14a22026-5000-4000-8000-000000000003','무릎 담요',12000),
 ('14a22026-5000-4000-8000-000000000004','보습 크림',3000);

create function private.seed_demo_wishlist() returns void
language sql set search_path='' as $$
  with selected as (
    update private.organizations set wishlist_item_ids=array[
      '14a22026-5000-4000-8000-000000000001','14a22026-5000-4000-8000-000000000002',
      '14a22026-5000-4000-8000-000000000003','14a22026-5000-4000-8000-000000000004'
    ]::uuid[],wishlist_version=2
    where id::text ~ '^14a22026-2000-4000-8000-00000000000[1-4]$'
      and wishlist_version=1 and cardinality(wishlist_item_ids)=0
    returning id
  )
  update private.pods p set wishlist_enabled=true from selected s
    where p.organization_id=s.id and p.id::text ~ '^14a22026-4000-4000-8000-00000000000[5-8]$'
$$;
revoke all on function private.seed_demo_wishlist() from public,anon,authenticated,service_role;
select private.seed_demo_wishlist();

create role wimo_settlement nologin noinherit;
grant wimo_settlement to postgres;
grant usage,create on schema private to wimo_settlement;
grant execute on function private.viewer_id(),private.activity_fingerprint(jsonb),private.close_my_due_pods()
  to wimo_settlement;

grant select (user_id,balance),update (balance) on private.accounts to wimo_settlement;
alter policy participant_account_read on private.accounts to wimo_participant,wimo_settlement;
alter policy participant_account_update on private.accounts to wimo_participant,wimo_settlement;
grant select (id,user_id,status,review_id) on private.applications to wimo_settlement;
create policy settlement_own_app on private.applications for select to wimo_settlement
  using (user_id=(select auth.uid()));
grant select (application_id,sheet_version,status) on private.attendance_events to wimo_settlement;
create policy settlement_own_attendance on private.attendance_events for select to wimo_settlement
  using (application_id in (select id from private.applications where user_id=(select auth.uid())));

-- Lock-only UPDATE rights for pod/organization/catalogue. No persistent edits.
grant select (id,title,organization_id,wishlist_enabled,status),update (status)
  on private.pods to wimo_settlement;
alter policy participant_pod_read on private.pods to wimo_participant,wimo_settlement;
alter policy participant_pod_lock on private.pods to wimo_participant,wimo_settlement;
grant select (id,name,wishlist_item_ids,wishlist_version),update (wishlist_version)
  on private.organizations to wimo_settlement;
alter policy participant_organizations on private.organizations to wimo_participant,wimo_settlement;
create policy settlement_org_lock on private.organizations for update to wimo_settlement
  using ((select auth.uid()) is not null) with check (false);
grant select,update (active) on private.items to wimo_settlement;
create policy settlement_catalogue on private.items for select to wimo_settlement using (active);
create policy settlement_item_lock on private.items for update to wimo_settlement
  using (active) with check (false);

grant select,update (status,settled_at) on private.deposits to wimo_settlement;
alter policy participant_deposits_read on private.deposits to wimo_participant,wimo_settlement;
create policy settlement_own_deposit on private.deposits for update to wimo_settlement
  using (user_id=(select auth.uid()) and role='PARTICIPANT' and status='RETURNABLE')
  with check (user_id=(select auth.uid()) and role='PARTICIPANT' and status in ('RETURNED','DONATED'));
grant select,insert,update (status,paid_at,proofs,donation_id) on private.donation_orders to wimo_settlement;
create policy settlement_orders_read on private.donation_orders for select to wimo_settlement
  using (user_id=(select auth.uid()));
create policy settlement_orders_insert on private.donation_orders for insert to wimo_settlement
  with check (user_id=(select auth.uid()) and status='QUOTED');
create policy settlement_orders_update on private.donation_orders for update to wimo_settlement
  using (user_id=(select auth.uid()) and status='QUOTED')
  with check (user_id=(select auth.uid()) and status in ('INVALIDATED','PAID'));

grant select,insert,update (http_status,response,completed_at) on private.write_requests to wimo_settlement;
alter policy participant_requests_read on private.write_requests to wimo_participant,wimo_activity,wimo_settlement;
alter policy participant_requests_create on private.write_requests to wimo_participant,wimo_activity,wimo_settlement;
alter policy participant_requests_complete on private.write_requests to wimo_participant,wimo_activity,wimo_settlement;
grant insert (user_id,kind,amount,balance_delta,balance_after,deposit_id,donation_id,request_id)
  on private.point_ledger to wimo_settlement;
grant select (id) on private.point_ledger to wimo_settlement;
alter policy participant_ledger_read on private.point_ledger to wimo_participant,wimo_settlement;
create policy settlement_ledger_entry on private.point_ledger for insert to wimo_settlement
  with check (user_id=(select auth.uid()) and kind in ('DEPOSIT_RETURN','DONATION')
    and exists (select 1 from private.write_requests r where r.actor_id=(select auth.uid())
      and r.id=point_ledger.request_id));

-- Corrected attendance also invalidates unspent quotes. Only the order ID's
-- deposit and status are visible here, never another user's proof or balance.
grant select (deposit_id,status),update (status) on private.donation_orders to wimo_activity;
create policy correction_read_quotes on private.donation_orders for select to wimo_activity
  using (status in ('QUOTED','INVALIDATED'));
create policy correction_void_quotes on private.donation_orders for update to wimo_activity
  using (status='QUOTED') with check (status='INVALIDATED');
create function private.invalidate_deposit_quotes() returns trigger
language plpgsql set search_path='' as $$
begin
  update private.donation_orders set status='INVALIDATED' where deposit_id=new.id and status='QUOTED';
  return new;
end;
$$;
revoke all on function private.invalidate_deposit_quotes() from public,anon,authenticated,service_role;
create trigger invalidate_deposit_quotes after update of status on private.deposits
  for each row when (old.status='RETURNABLE' and new.status<>'RETURNABLE')
  execute function private.invalidate_deposit_quotes();

-- The ID is scoped to the caller, never included in the organizer's roster.
create or replace function private.my_attendance(p_application uuid) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object(
    'status',coalesce(e.status,'PENDING'),'auto',coalesce(e.auto,false),'confirmedAt',e.confirmed_at,
    'depositId',d.id,
    'review',case when a.review_id is not null then jsonb_build_object(
      'id',a.review_id,'podId',p.id,'body',a.review_body,'createdAt',a.reviewed_at,
      'author',jsonb_build_object('id','u_'||c.public_id,'nickname',c.display_name,'profileImageUrl',c.image_url),
      'targetProfileId',coalesce('o_'||p.organization_id,'u_'||owner_card.public_id)) end)
  from private.applications a join private.pods p on p.id=a.pod_id
    join private.deposits d on d.application_id=a.id and d.user_id=a.user_id
    join private.accounts c on c.user_id=a.user_id
    join private.accounts owner_card on owner_card.user_id=p.created_by
    left join lateral (
      select status,auto,confirmed_at from private.attendance_events where application_id=a.id
      order by sheet_version desc limit 1
    ) e on true
  where a.id=p_application and a.user_id=private.viewer_id() and a.status='APPLIED'
$$;


-- Donors only see immutable receipt data. Check both IDs for file reads.
create function private.donation_detail(p_id uuid,p_proof uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare
  detail jsonb;
  proof jsonb;
  missing constant jsonb := '{"error":{"code":"NOT_FOUND"}}';
begin
  select jsonb_build_object('id',o.donation_id,'podId',d.pod_id,'organizationName',o.organization_name,
    'status',o.status,'items',o.items_snapshot,'itemTotal',o.item_total,'deliveryFee',o.delivery_fee,
    'totalPoints',o.item_total+o.delivery_fee,'createdAt',o.paid_at,
    'proofs',(select jsonb_agg(value order by array_position(
      array['RECEIPT','DELIVERY_CONFIRMATION','CERTIFICATE','TAX_RECEIPT'],key))
      from jsonb_each(o.proofs)))
  into detail from private.donation_orders o join private.deposits d on d.id=o.deposit_id
  where o.donation_id=p_id and o.user_id=private.viewer_id() and o.status='PAID' and d.status='DONATED';
  if not found then return missing; end if;
  if p_proof is not null then
    select value into proof from jsonb_array_elements(detail->'proofs') where value->>'id'=p_proof::text;
    if not found then return missing; end if;
    if proof->>'status' is distinct from 'READY' then return '{"error":{"code":"PROOF_NOT_READY"}}'; end if;
  end if;
  return jsonb_build_object('data',detail);
end;
$$;

-- Lock selected items in UUID order so repricing and deactivation cannot
-- change a charge after validation. Only server prices and names are used.
create function private.price_selection(p_items jsonb,p_wishlist uuid[]) returns jsonb
language sql set search_path='' as $$
  with locked as (
    select i.id,i.name,i.price_points,s.quantity from jsonb_to_recordset(p_items) s("itemId" uuid,quantity int)
    join private.items i on i.id=s."itemId" and i.active and i.id=any(p_wishlist)
    order by i.id for share of i
  )
  select jsonb_agg(jsonb_build_object('itemId',id,'name',name,'unitPoints',price_points,'quantity',quantity)
    order by id)
  from locked having count(distinct id)=jsonb_array_length(p_items)
$$;
revoke all on function private.donation_detail(uuid,uuid),private.price_selection(jsonb,uuid[])
  from public,anon,authenticated,service_role;
grant execute on function private.donation_detail(uuid,uuid),private.price_selection(jsonb,uuid[])
  to wimo_settlement;

create function private.settlement(p_action text,p_id uuid,p_input jsonb,p_key text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := private.viewer_id();
  fee constant int := 2000;
  lifetime constant interval := interval '15 minutes';
  uuid_pattern constant text := '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';
  missing constant jsonb := '{"error":{"code":"NOT_FOUND"}}';
  invalid constant jsonb := '{"error":{"code":"INVALID_FIELD"}}';
  bad_item constant jsonb := '{"error":{"code":"INVALID_ITEM"}}';
  stale constant jsonb := '{"error":{"code":"QUOTE_CHANGED"}}';
  disabled constant jsonb := '{"error":{"code":"DONATION_DISABLED"}}';
  endpoint text;
  fingerprint text;
  previous record;
  request_id uuid;
  ledger_id uuid;
  pod record;
  dep private.deposits%rowtype;
  deposit_card jsonb;
  recipient text;
  wishlist_ids uuid[];
  wishlist_version int;
  wishlist jsonb := '[]';
  attended boolean;
  can_return boolean;
  can_review boolean;
  can_donate boolean;
  snapshot jsonb;
  goods bigint;
  total int;
  delta int;
  available int;
  q private.donation_orders%rowtype;
  result jsonb;
  paid_id uuid;
  files jsonb;
begin
  if actor is null then return '{"error":{"code":"UNAUTHENTICATED"}}'; end if;
  if p_id is null or p_action is null or jsonb_typeof(p_input) is distinct from 'object'
    then return invalid; end if;
  if p_action in ('return','donate') then
    if p_key is null or p_key !~ '^[A-Za-z0-9._:-]{1,128}$' then return invalid; end if;
    endpoint := '/api/deposits/'||p_id||case when p_action='return' then '/return' else '/donations' end;
    if not pg_try_advisory_xact_lock(hashtextextended(actor::text||':POST:'||endpoint||':'||p_key,0))
      then return '{"error":{"code":"IN_PROGRESS"}}'; end if;
  elsif p_key is not null then return invalid; end if;

  if p_action='donation' then
    if p_input<>'{}' then return invalid; end if;
    return private.donation_detail(p_id,null);
  elsif p_action='proof' then
    if p_input-'proofId'<>'{}' or coalesce(p_input->>'proofId','') !~* uuid_pattern then return invalid; end if;
    return private.donation_detail(p_id,(p_input->>'proofId')::uuid);
  elsif p_action in ('detail','return') then
    if p_input<>'{}' then return invalid; end if;
  elsif p_action='quote' then
    if p_input-'items'<>'{}' or jsonb_typeof(p_input->'items') is distinct from 'array' then return bad_item; end if;
    if jsonb_array_length(p_input->'items') not between 1 and 50 or exists (
      select 1 from jsonb_array_elements(p_input->'items') e where
        case when jsonb_typeof(e)<>'object' then true else
          e-array['itemId','quantity']<>'{}' or coalesce(e->>'itemId','') !~* uuid_pattern
          or jsonb_typeof(e->'quantity') is distinct from 'number'
          or coalesce(e->>'quantity','') !~ '^[1-9][0-9]?$' end
    ) then return bad_item; end if;
  elsif p_action='donate' then
    if p_input-'quoteId'<>'{}' or coalesce(p_input->>'quoteId','') !~* uuid_pattern then return invalid; end if;
  else
    return invalid;
  end if;

  -- Verify ownership before even replaying a completed request.
  if not exists (select 1 from private.deposits where id=p_id and user_id=actor) then return missing; end if;
  if endpoint is not null then
    fingerprint := private.activity_fingerprint(p_input);
    select input_fingerprint,response into previous from private.write_requests
      where actor_id=actor and method='POST' and path=endpoint and key=p_key;
    if found then
      if previous.input_fingerprint<>fingerprint then return '{"error":{"code":"KEY_REUSED"}}'; end if;
      return coalesce(previous.response,'{"error":{"code":"IN_PROGRESS"}}'::jsonb);
    end if;
  end if;

  -- Attendance corrections and settlement serialize on this same pod.
  perform private.close_my_due_pods();
  select p.id,p.status,p.title,p.organization_id,p.wishlist_enabled into strict pod
    from private.pods p join private.deposits d on d.pod_id=p.id where d.id=p_id and d.user_id=actor
    for update of p;
  select * into strict dep from private.deposits where id=p_id and user_id=actor;
  deposit_card := jsonb_build_object('id',dep.id,'podId',dep.pod_id,'amount',dep.amount,
    'role',dep.role,'status',dep.status);
  select exists (
    select 1 from private.applications a
    where a.id=dep.application_id and a.status='APPLIED' and a.user_id=actor
      and (select e.status from private.attendance_events e where e.application_id=a.id
           order by e.sheet_version desc limit 1)='ATTENDED'
  ) into attended;
  can_return := attended and dep.role='PARTICIPANT' and dep.status='RETURNABLE'
    and pod.status='ATTENDANCE_CONFIRMED';
  can_donate := can_return and pod.organization_id is not null and pod.wishlist_enabled;
  if pod.organization_id is not null then
    select name,wishlist_item_ids,o.wishlist_version into strict recipient,wishlist_ids,wishlist_version
    from private.organizations o where o.id=pod.organization_id for share;
  end if;
  if p_action='detail' then
    if can_donate then
      select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'pricePoints',price_points,
        'imageUrl',image_url) order by array_position(wishlist_ids,id)),'[]') into wishlist
      from private.items where active and id=any(wishlist_ids);
    end if;
    can_review := attended and exists (
      select 1 from private.applications where id=dep.application_id and review_id is null);
    select donation_id into paid_id from private.donation_orders where deposit_id=p_id and status='PAID';
    select balance into strict available from private.accounts where user_id=actor;
    return jsonb_build_object('data',jsonb_build_object('deposit',deposit_card,'pointBalance',available,
      'podTitle',pod.title,'organizationName',recipient,'canReview',can_review,'canReturn',can_return,
      'canDonate',can_donate and wishlist<>'[]','wishlist',wishlist,'donationId',paid_id));
  end if;
  if dep.status in ('RETURNED','DONATED','FORFEITED') then return '{"error":{"code":"ALREADY_SETTLED"}}'; end if;
  if p_action<>'return' and not can_donate then return disabled; end if;
  if not can_return then return '{"error":{"code":"NOT_RETURNABLE"}}'; end if;
  perform 1 from private.deposits where id=p_id and user_id=actor and status='RETURNABLE' for update;
  if not found then return '{"error":{"code":"ALREADY_SETTLED"}}'; end if;

  if p_action='quote' then
    if cardinality(wishlist_ids)=0 then return disabled; end if;
    snapshot := private.price_selection(p_input->'items',wishlist_ids);
    if snapshot is null then return bad_item; end if;
    select sum((v->>'quantity')::int*(v->>'unitPoints')::bigint) into goods from jsonb_array_elements(snapshot) v;
    if goods+fee>2147483647 then return bad_item; end if;
    insert into private.donation_orders(deposit_id,user_id,organization_id,organization_name,
      wishlist_version,items_snapshot,item_total,delivery_fee,deposit_points,expires_at)
    values (p_id,actor,pod.organization_id,recipient,wishlist_version,snapshot,goods,fee,dep.amount,
      clock_timestamp()+lifetime) returning * into strict q;
    return jsonb_build_object('data',jsonb_build_object('quoteId',q.quote_id,'expiresAt',q.expires_at,
      'items',(select jsonb_agg(value-'name') from jsonb_array_elements(snapshot)),
      'itemTotal',goods,'deliveryFee',fee,'totalPoints',goods+fee,'depositPoints',dep.amount,
      'differencePoints',goods+fee-dep.amount));
  end if;

  if p_action='donate' then
    select * into q from private.donation_orders where quote_id=(p_input->>'quoteId')::uuid
      and deposit_id=p_id and user_id=actor and status='QUOTED' for update;
    if not found or q.organization_id<>pod.organization_id or q.wishlist_version<>wishlist_version
       or q.organization_name<>recipient or q.deposit_points<>dep.amount or q.delivery_fee<>fee
       or q.expires_at<=clock_timestamp() then return stale; end if;
    snapshot := private.price_selection(q.items_snapshot,wishlist_ids);
    if snapshot is distinct from q.items_snapshot then return stale; end if;
    total := q.item_total+q.delivery_fee;
    paid_id := gen_random_uuid();
    -- The server renders these four simulated images from the stored order.
    -- Re-opening a proof never creates another payment or rotates an ID.
    select jsonb_object_agg(kind,jsonb_build_object('type',kind,'status','READY',
      'id',gen_random_uuid(),'fileName',lower(kind)||'.svg')) into files
    from unnest(array['RECEIPT','DELIVERY_CONFIRMATION','CERTIFICATE','TAX_RECEIPT']) kind;
  else
    total := 0;
  end if;
  -- The original hold already reduced the spendable balance. Adjust only D-T.
  delta := dep.amount-total;
  select balance into strict available from private.accounts where user_id=actor for no key update;
  if p_action='donate' and q.expires_at<=clock_timestamp() then return stale; end if;
  if available::bigint+delta<0 then
    return jsonb_build_object('error',jsonb_build_object('code','INSUFFICIENT_POINTS',
      'shortfallPoints',-delta-available));
  end if;
  insert into private.write_requests(actor_id,method,path,key,input_fingerprint)
    values (actor,'POST',endpoint,p_key,fingerprint) returning id into strict request_id;
  if p_action='donate' then
    update private.donation_orders set status='PAID',donation_id=paid_id,paid_at=clock_timestamp(),proofs=files
      where quote_id=q.quote_id and status='QUOTED' and user_id=actor;
    if not found then raise exception 'Order state changed'; end if;
  end if;
  update private.deposits set status=case when paid_id is null then 'RETURNED' else 'DONATED' end,
    settled_at=clock_timestamp() where id=p_id and user_id=actor and status='RETURNABLE'
    returning status into strict dep.status;
  update private.accounts set balance=balance+delta where user_id=actor
    returning balance into strict available;
  insert into private.point_ledger(user_id,kind,amount,balance_delta,balance_after,deposit_id,donation_id,request_id)
    values (actor,case when paid_id is null then 'DEPOSIT_RETURN' else 'DONATION' end,
      case when paid_id is null then dep.amount else total end,delta,available,p_id,paid_id,request_id)
    returning id into strict ledger_id;
  result := jsonb_build_object('deposit',deposit_card||jsonb_build_object('status',dep.status),
    'pointBalance',available,'ledgerId',ledger_id);
  if paid_id is not null then
    result := result||jsonb_build_object('donationId',paid_id,'status','PAID');
  end if;
  result := jsonb_build_object('data',result);
  update private.write_requests set http_status=case when paid_id is null then 200 else 201 end,
    response=result,completed_at=clock_timestamp() where id=request_id and actor_id=actor;
  if not found then raise exception 'Missing replay record'; end if;
  return result;
end;
$$;
alter function private.settlement(text,uuid,jsonb,text) owner to wimo_settlement;
revoke create on schema private from wimo_settlement;
revoke all on function private.settlement(text,uuid,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function private.settlement(text,uuid,jsonb,text) to authenticated;

create function public.settlement(p_action text,p_id uuid,p_input jsonb,p_key text default null)
returns jsonb language sql security invoker set search_path='' as $$
  select private.settlement(p_action,p_id,p_input,p_key)
$$;
revoke all on function public.settlement(text,uuid,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.settlement(text,uuid,jsonb,text) to authenticated;
