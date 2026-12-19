-- Run only in an isolated DB with fresh preview_pods.sql fixtures.
-- Session claims and application rows stay inside this rolled-back transaction.
begin;
do $check$
declare
  host uuid := (select user_id from private.accounts where public_id='14a22026-1000-4000-8000-000000000001');
  staff uuid := (select user_id from private.accounts where public_id='14a22026-1000-4000-8000-000000000002');
  target uuid := '14a22026-4000-4000-8000-000000000001';
  detail jsonb;
begin
  if host is null or staff is null then raise exception 'Missing test fixtures'; end if;
  insert into private.applications(pod_id,user_id,status,cancelled_at) values (target,staff,'CANCELLED',now());
  insert into private.applications(pod_id,user_id) values (target,staff);
  begin
    insert into private.applications(pod_id,user_id) values (target,staff);
    raise exception 'Duplicate application allowed';
  exception when unique_violation then null;
  end;
  perform set_config('request.jwt.claim.sub',staff::text,true);
  set local role authenticated;
  select * into detail from public.read_pods(p_id=>target);
  assert (detail->>'hasApplied')::boolean and detail->>'myApplicationId' is not null
    and detail->>'eligibility'='ALREADY_APPLIED' and (detail->>'applicantCount')::int=1;
  select * into detail from public.read_pods(p_id=>'14a22026-4000-4000-8000-000000000008');
  assert (detail->>'canManageAttendance')::boolean;
  select * into detail from public.read_pods(p_id=>'14a22026-4000-4000-8000-000000000005');
  assert not (detail->>'canManageAttendance')::boolean;
  perform set_config('request.jwt.claim.sub',host::text,true);
  select * into detail from public.read_pods(p_id=>target);
  assert detail->>'myApplicationId' is null and (detail->>'canManageAttendance')::boolean
    and not (detail->>'hasApplied')::boolean and detail->>'eligibility'='ORGANIZER';
  perform set_config('request.jwt.claim.sub','',true);
  set local role anon;
  select * into detail from public.read_pods(p_id=>target);
  assert detail->>'myApplicationId' is null and not (detail->>'canManageAttendance')::boolean
    and not (detail->>'hasApplied')::boolean and detail->>'eligibility'='LOGIN_REQUIRED'
    and (detail->>'applicantCount')::int=1 and (detail->>'remainingSeats')::int=5;
  reset role;
end;
$check$;
select count(*) as tables, bool_and(relrowsecurity) as rls,
 bool_and(not has_any_column_privilege('anon',oid,'SELECT, INSERT, UPDATE')) as no_visitor_access,
 bool_and(not has_any_column_privilege('authenticated',oid,'SELECT, INSERT, UPDATE')) as no_user_access
 from pg_class where relnamespace='private'::regnamespace and relkind='r';
rollback;
