-- Run after preview_pods.sql on a fresh test DB. The two organizer fixtures are different people.
begin;
do $test$
declare
  attendee uuid := (select user_id from private.accounts where public_id='14a22026-1000-4000-8000-000000000001');
  manager uuid := (select user_id from private.accounts where public_id='14a22026-1000-4000-8000-000000000002');
  target uuid := '14a22026-4000-4000-8000-000000000008';
  input jsonb := jsonb_build_object('podId',target);
  first_response jsonb;
  detail jsonb;
  result jsonb;
begin
  assert attendee is not null and manager is not null;
  update private.pods set age_type='ADULT_ONLY',age_min=null,age_max=null,age_reason='테스트용 기준',
    recruit_deadline=now()+interval '1 minute', starts_at=now()+interval '2 days',
    attendance_opens_at=now()+interval '3 days',attendance_due_at=now()+interval '10 days'
    where id=target;
  perform set_config('request.jwt.claim.sub',attendee::text,true);
  set local role authenticated;
  assert public.participation('charge','unverified','{"amountWon":20000}')#>>'{error,code}'='NEEDS_VERIFICATION';
  assert public.participation('identity','verify','{"name":"체험","birthDate":"2000-01-01"}')#>>'{data,identityVerified}'='true';
  select * into detail from public.read_pods(p_id=>target);
  assert detail->>'eligibility'='AVAILABLE';
  assert public.participation('apply','no-credit',input)#>>'{error,shortfallPoints}'='20000';
  first_response := public.participation('charge','load','{"amountWon":20000}');
  assert first_response#>>'{data,pointBalance}'='20000';
  assert public.participation('charge','load','{"amountWon":20000}')=first_response;
  assert public.participation('charge','load','{"amountWon":30000}')#>>'{error,code}'='KEY_REUSED';
  assert public.participation('refund','request','{"points":500}')#>>'{data,status}'='REQUESTED';
  first_response := public.participation('apply','apply',input);
  assert first_response#>>'{data,pointBalance}'='0';
  assert public.participation('apply','apply',input)=first_response;
  assert public.participation('apply','again',input)#>>'{error,code}'='ALREADY_APPLIED';
  assert public.participation('wallet')#>>'{data,heldPoints}'='20000';
  assert public.participation('applications')#>>'{data,0,deposit,status}'='HELD';
  perform set_config('request.jwt.claim.sub',manager::text,true);
  assert public.participation('apply','own',input)#>>'{error,code}'='FORBIDDEN';
  assert public.participation('applications')->'data'='[]'::jsonb;
  assert public.participation('wallet')#>>'{data,heldPoints}'='0';
  select * into detail from public.read_pods(p_id=>target);
  assert detail->>'myApplicationId' is null;
  reset role;
  update private.pods set recruit_deadline=now()-interval '1 minute' where id=target;
  perform set_config('request.jwt.claim.sub',attendee::text,true);
  set local role authenticated;
  result := public.participation('me');
  assert result#>>'{data,pointBalance}'='20000';
  assert public.participation('applications')#>>'{data,0,deposit,status}'='RETURNED';
  assert public.participation('applications')#>>'{data,0,pod,status}'='CANCELLED';
  assert public.participation('wallet')#>>'{data,heldPoints}'='0';
  assert public.participation('apply','apply',input)=first_response;
  reset role;
  assert (select count(*) from private.point_ledger l join private.deposits d on d.id=l.deposit_id
          where d.pod_id=target and l.kind='DEPOSIT_RETURN')=1;
  assert not exists (select 1 from private.write_requests where completed_at is null);
end;
$test$;
select 'passed' as checks;
rollback;
