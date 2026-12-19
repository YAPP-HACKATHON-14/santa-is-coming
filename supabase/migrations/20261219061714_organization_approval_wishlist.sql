-- S13–S14. This role has no login and cannot grant operator status or touch points.
create role wimo_organization nologin noinherit;
grant wimo_organization to postgres;
grant usage,create on schema private to wimo_organization;
grant usage on schema public,extensions to wimo_organization;
grant execute on function private.viewer_id(),private.activity_fingerprint(jsonb),
  private.pod_text_ok(jsonb,int,boolean),extensions.gen_random_bytes(int) to wimo_organization;

grant select (id,nickname) on public.profiles to wimo_organization;
create policy organization_profile on public.profiles for select to wimo_organization
  using (id=(select auth.uid()));
grant select (user_id,is_operator),insert (user_id,display_name),update (display_name)
  on private.accounts to wimo_organization;
create policy organization_account_read on private.accounts for select to wimo_organization
  using (user_id=(select auth.uid()));
create policy organization_account_create on private.accounts for insert to wimo_organization
  with check (user_id=(select auth.uid()) and not is_operator);
-- FOR SHARE protects the current operator check until approval commits.
create policy organization_account_lock on private.accounts for update to wimo_organization
  using (user_id=(select auth.uid())) with check (false);

grant select,insert (id,user_id,name,email,neighborhood,address,expires_at,challenge_ref),
  update (closed_at,attempts,verified_at,challenge_ref,approved_at,approved_by,organization_id)
  on private.organization_access to wimo_organization;
create policy organization_access_read on private.organization_access for select to wimo_organization
  using (user_id=(select auth.uid()) or exists (
    select 1 from private.accounts where user_id=(select auth.uid()) and is_operator
  ));
create policy organization_access_request on private.organization_access for insert to wimo_organization
  with check (user_id=(select auth.uid()) and verified_at is null and approved_at is null);
create policy organization_access_change on private.organization_access for update to wimo_organization
  using (closed_at is null and (user_id=(select auth.uid()) or exists (
    select 1 from private.accounts where user_id=(select auth.uid()) and is_operator
  )))
  with check (
    (user_id=(select auth.uid()) and approved_at is null)
    or (user_id<>(select auth.uid()) and approved_by=(select auth.uid()) and verified_at is not null
      and exists (select 1 from private.accounts where user_id=(select auth.uid()) and is_operator))
  );

grant select (id,wishlist_version,wishlist_item_ids),insert (id,name,neighborhood,address,approved_at),
  update (wishlist_version,wishlist_item_ids) on private.organizations to wimo_organization;
create policy organization_create on private.organizations for insert to wimo_organization
  with check (exists (select 1 from private.accounts where user_id=(select auth.uid()) and is_operator));
create policy organization_wishlist_read on private.organizations for select to wimo_organization
  using (id in (select organization_id from private.organization_access
    where user_id=(select auth.uid()) and closed_at is null and approved_at is not null));
create policy organization_wishlist_edit on private.organizations for update to wimo_organization
  using (id in (select organization_id from private.organization_access
    where user_id=(select auth.uid()) and closed_at is null and approved_at is not null));

grant select,update (active) on private.items to wimo_organization;
alter policy settlement_catalogue on private.items to wimo_settlement,wimo_organization;
alter policy settlement_item_lock on private.items to wimo_settlement,wimo_organization;
grant select,insert on private.write_requests to wimo_organization;
create policy organization_replay_read on private.write_requests for select to wimo_organization
  using (actor_id=(select auth.uid()));
create policy organization_replay_create on private.write_requests for insert to wimo_organization
  with check (actor_id=(select auth.uid()) and completed_at is not null);

create function private.pending_organization(r private.organization_access)
returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('requestId',r.id,'orgStatus','EMAIL_VERIFIED','name',r.name,
    'email',r.email,'neighborhood',r.neighborhood,'address',r.address)
$$;
revoke all on function private.pending_organization(private.organization_access)
  from public,anon,authenticated,service_role;
grant execute on function private.pending_organization(private.organization_access) to wimo_organization;

create function private.organization_queue(p_limit int,p_after uuid)
returns jsonb language plpgsql stable set search_path='' as $$
declare
  before_time timestamptz;
  result jsonb;
begin
  if p_after is not null then
    -- A cursor survives approval of the previous page.
    select verified_at into before_time from private.organization_access
      where id=p_after and verified_at is not null;
    if not found then return '{"error":{"code":"INVALID_FIELD"}}'; end if;
  end if;
  with pending as (
    select r.id,r.verified_at,private.pending_organization(r) item
    from private.organization_access r
    where r.verified_at is not null and r.approved_at is null and r.closed_at is null
      and r.user_id<>private.viewer_id()
      and (p_after is null or (r.verified_at,r.id)<(before_time,p_after))
    order by r.verified_at desc,r.id desc limit p_limit+1
  ), page as (
    select * from pending order by verified_at desc,id desc limit p_limit
  )
  select jsonb_build_object(
    'data',coalesce(jsonb_agg(item order by verified_at desc,id desc),'[]'),
    'nextCursor',case when (select count(*) from pending)>p_limit
      then (array_agg(id order by verified_at,id))[1] end)
  into result from page;
  return result;
end;
$$;
revoke all on function private.organization_queue(int,uuid) from public,anon,authenticated,service_role;
grant execute on function private.organization_queue(int,uuid) to wimo_organization;

create function private.organization_action(p_action text,p_payload jsonb,p_key text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := private.viewer_id();
  uuid_pattern constant text := '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';
  invalid constant jsonb := '{"error":{"code":"INVALID_FIELD"}}';
  bad_item constant jsonb := '{"error":{"code":"INVALID_ITEM"}}';
  denied constant jsonb := '{"error":{"code":"FORBIDDEN"}}';
  unaffiliated constant jsonb := '{"error":{"code":"ORG_NOT_APPROVED"}}';
  expired constant jsonb := '{"error":{"code":"CODE_EXPIRED"}}';
  busy constant jsonb := '{"error":{"code":"IN_PROGRESS"}}';
  display text;
  endpoint text;
  verb text := 'POST';
  status_code int := 200;
  fingerprint text;
  previous record;
  target uuid;
  membership private.organization_access%rowtype;
  org_id uuid;
  approved_time timestamptz;
  item_ids uuid[];
  version_no int;
  locked_items int;
  result jsonb;
  replay jsonb;
begin
  if actor is null then return '{"error":{"code":"UNAUTHENTICATED"}}'; end if;
  if jsonb_typeof(p_payload) is distinct from 'object' then return invalid; end if;
  select nickname into display from public.profiles where id=actor;
  if not found then return '{"error":{"code":"PROFILE_INCOMPLETE"}}'; end if;

  -- Never derive administrative or institution privileges from request fields.
  if p_action in ('pending','approve') then
    perform 1 from private.accounts where user_id=actor and is_operator for share;
    if not found then return denied; end if;
  end if;
  if p_action in ('wishlist','pending') then
    if p_key is not null then return invalid; end if;
  elsif p_key is null or p_key !~ '^[A-Za-z0-9._:-]{1,128}$' then
    return invalid;
  end if;

  case p_action
    when 'pending' then
      if p_payload-array['limit','cursor']<>'{}'
        or (p_payload?'limit' and (jsonb_typeof(p_payload->'limit')<>'number'
          or p_payload->>'limit' !~ '^([1-9]|[1-4][0-9]|50)$'))
        or p_payload->>'cursor' !~* uuid_pattern then return invalid; end if;
      return private.organization_queue(coalesce((p_payload->>'limit')::int,20),
        (p_payload->>'cursor')::uuid);
    when 'request' then
      if p_payload-array['name','email','neighborhood','address']<>'{}'
        or not private.pod_text_ok(p_payload->'name',80)
        or not private.pod_text_ok(p_payload->'email',254)
        or (p_payload->>'email') collate "C" !~
          '^(?:[A-Za-z0-9_''+-]+[.])*[A-Za-z0-9_''+-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9-]*[.])+[A-Za-z]{2,}$'
        or not private.pod_text_ok(p_payload->'neighborhood',40)
        or not private.pod_text_ok(p_payload->'address',200) then return invalid; end if;
      endpoint := '/api/me/organization/requests';
    when 'verify','approve' then
      if coalesce(p_payload->>'requestId','') !~* uuid_pattern then return invalid; end if;
      target := (p_payload->>'requestId')::uuid;
      if p_action='verify' then
        if p_payload-array['requestId','code']<>'{}'
          or jsonb_typeof(p_payload->'code') is distinct from 'string'
          or p_payload->>'code' !~ '^[0-9]{6}$' then return invalid; end if;
        endpoint := '/api/me/organization/verify';
      else
        if p_payload-'requestId'<>'{}' then return invalid; end if;
        endpoint := '/api/admin/organization-requests/'||target||'/approve';
      end if;
    when 'wishlist' then
      if p_payload<>'{}' then return invalid; end if;
    when 'save_wishlist' then
      if p_payload-array['version','itemIds']<>'{}'
        or jsonb_typeof(p_payload->'version') is distinct from 'number'
        or p_payload->>'version' !~ '^[1-9][0-9]{0,9}$' then return invalid; end if;
      if jsonb_typeof(p_payload->'itemIds') is distinct from 'array' then return bad_item; end if;
      if jsonb_array_length(p_payload->'itemIds')>50 or exists (
        select 1 from jsonb_array_elements_text(p_payload->'itemIds') v
        where v is null or v !~* uuid_pattern
      ) then return bad_item; end if;
      item_ids := array(select v::uuid from jsonb_array_elements_text(p_payload->'itemIds') v);
      endpoint := '/api/me/organization/wishlist';
      verb := 'PUT';
    else return invalid;
  end case;

  if endpoint is not null and not pg_try_advisory_xact_lock(
    hashtextextended(actor::text||':'||verb||':'||endpoint||':'||p_key,0)
  ) then return busy; end if;

  if p_action in ('wishlist','save_wishlist') then
    select * into membership from private.organization_access
      where user_id=actor and closed_at is null and approved_at is not null for share;
    if not found then return unaffiliated; end if;
    org_id := membership.organization_id;
  elsif p_action='request' then
    -- No active row exists on a first request. Serialize replacements even across keys.
    perform pg_advisory_xact_lock(hashtextextended('org-request:'||actor,0));
    insert into private.accounts(user_id,display_name) values (actor,display)
      on conflict (user_id) do nothing;
  end if;

  if endpoint is not null then
    -- A new affiliation cannot reuse a previously approved organization's private list.
    fingerprint := private.activity_fingerprint(case when p_action='save_wishlist'
      then p_payload||jsonb_build_object('access',membership.id) else p_payload end);
    select input_fingerprint,response into previous from private.write_requests
      where actor_id=actor and method=verb and path=endpoint and key=p_key;
    if found then
      if previous.input_fingerprint is distinct from fingerprint then return '{"error":{"code":"KEY_REUSED"}}'; end if;
      if p_action='verify' and previous.response?'data' then
        select * into membership from private.organization_access where id=target and user_id=actor;
        if not found or membership.closed_at is not null then return expired; end if;
        return jsonb_build_object('data',private.pending_organization(membership));
      end if;
      return coalesce(previous.response,busy);
    end if;
  end if;

  if p_action='request' then
    select * into membership from private.organization_access
      where user_id=actor and closed_at is null for update;
    if membership.approved_at is not null then return '{"error":{"code":"ALREADY_APPROVED"}}'; end if;
    if membership.verified_at is not null then return '{"error":{"code":"ALREADY_VERIFIED"}}'; end if;
    if (select count(*) from private.organization_access
        where user_id=actor and created_at>clock_timestamp()-interval '1 minute')>=3
      then return '{"error":{"code":"RATE_LIMITED"}}'; end if;
    update private.organization_access set closed_at=clock_timestamp(),challenge_ref=null
      where id=membership.id;
    target := gen_random_uuid();
    -- Mock email confirmation only. No message is sent. Operator review remains mandatory.
    insert into private.organization_access(id,user_id,name,email,neighborhood,address,expires_at,challenge_ref)
      values (target,actor,btrim(p_payload->>'name'),p_payload->>'email',
        btrim(p_payload->>'neighborhood'),btrim(p_payload->>'address'),
        clock_timestamp()+interval '10 minutes',
        private.activity_fingerprint(jsonb_build_object('requestId',target,'code','141414')))
      returning * into strict membership;
    status_code := 202;
    result := jsonb_build_object('data',jsonb_build_object(
      'requestId',target,'expiresAt',membership.expires_at));
  elsif p_action='verify' then
    select * into membership from private.organization_access
      where id=target and user_id=actor and closed_at is null for update;
    if not found then return expired; end if;
    if membership.approved_at is not null then return '{"error":{"code":"ALREADY_APPROVED"}}'; end if;
    if membership.verified_at is not null then return '{"error":{"code":"ALREADY_VERIFIED"}}'; end if;
    if membership.expires_at<=clock_timestamp() or membership.attempts>=5 then return expired; end if;
    if membership.challenge_ref is distinct from private.activity_fingerprint(
        jsonb_build_object('requestId',target,'code',p_payload->>'code')) then
      update private.organization_access set attempts=attempts+1 where id=target;
      status_code := case when membership.attempts=4 then 409 else 422 end;
      result := case when status_code=409 then expired else '{"error":{"code":"INVALID_CODE"}}'::jsonb end;
    else
      update private.organization_access set verified_at=clock_timestamp(),challenge_ref=null
        where id=target returning * into strict membership;
      result := jsonb_build_object('data',private.pending_organization(membership));
      -- Store the reference, not a second copy of the email and address.
      replay := jsonb_build_object('data',jsonb_build_object('requestId',target));
    end if;
  elsif p_action='approve' then
    select * into membership from private.organization_access
      where id=target and closed_at is null for update;
    if not found then return '{"error":{"code":"NOT_FOUND"}}'; end if;
    if membership.user_id=actor then return denied; end if;
    if membership.approved_at is not null then return '{"error":{"code":"ALREADY_APPROVED"}}'; end if;
    if membership.verified_at is null then return '{"error":{"code":"EMAIL_NOT_VERIFIED"}}'; end if;
    -- Matching names alone never confer access to another organization.
    org_id := gen_random_uuid();
    approved_time := clock_timestamp();
    insert into private.organizations(id,name,neighborhood,address,approved_at)
      values (org_id,membership.name,membership.neighborhood,membership.address,approved_time);
    update private.organization_access set approved_at=approved_time,approved_by=actor,organization_id=org_id
      where id=target and approved_at is null and closed_at is null;
    if not found then raise exception 'Organization request changed'; end if;
    result := jsonb_build_object('data',jsonb_build_object('organizationId','o_'||org_id,'orgStatus','APPROVED'));
  else
    if p_action='save_wishlist' then
      select wishlist_version into strict version_no from private.organizations where id=org_id for update;
      if version_no<>(p_payload->>'version')::bigint then return '{"error":{"code":"STALE_VERSION"}}'; end if;
      -- One row lock per distinct active item. Reject duplicate, missing and inactive IDs.
      perform 1 from private.items where id=any(item_ids) and active order by id for share;
      get diagnostics locked_items = row_count;
      if locked_items<>cardinality(item_ids) then return bad_item; end if;
      update private.organizations set wishlist_item_ids=item_ids,wishlist_version=wishlist_version+1
        where id=org_id;
      if not found then raise exception 'Organization membership changed'; end if;
    end if;
    select jsonb_build_object('data',jsonb_build_object('version',o.wishlist_version,'items',(
      select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'pricePoints',i.price_points,
        'imageUrl',i.image_url,'selected',i.id=any(o.wishlist_item_ids)) order by i.id),'[]')
      from private.items i where i.active
    ))) into strict result from private.organizations o where o.id=org_id;
  end if;
  if endpoint is not null then
    insert into private.write_requests(actor_id,method,path,key,input_fingerprint,http_status,response,completed_at)
      values (actor,verb,endpoint,p_key,fingerprint,status_code,coalesce(replay,result),clock_timestamp());
  end if;
  return result;
end;
$$;
alter function private.organization_action(text,jsonb,text) owner to wimo_organization;
revoke create on schema private from wimo_organization;
revoke all on function private.organization_action(text,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function private.organization_action(text,jsonb,text) to authenticated;

create function public.organization_action(p_action text,p_payload jsonb default '{}',p_key text default null)
returns jsonb language sql security invoker set search_path='' as $$
  select private.organization_action(p_action,p_payload,p_key)
$$;
revoke all on function public.organization_action(text,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.organization_action(text,jsonb,text) to authenticated;
