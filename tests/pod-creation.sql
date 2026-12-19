-- Run on a test DB with preview_pods.sql. All data changes roll back.
begin;
do $test$
declare
  host uuid := (select user_id from private.accounts where public_id='14a22026-1000-4000-8000-000000000001');
  staff uuid := (select user_id from private.accounts where public_id='14a22026-1000-4000-8000-000000000002');
  common jsonb := jsonb_build_object(
    'title','봉사팟 테스트','description','이웃을 위해 함께 봉사해요.',
    'minParticipants',2,'maxParticipants',3,'startsAt',now()+interval '8 days',
    'ageLimit',jsonb_build_object('type','RANGE','min',18,'max',70,'reason','테스트 기준'));
  personal jsonb := common || '{"organizerType":"INDIVIDUAL","neighborhood":"테스트동","place":"테스트 공원"}';
  org jsonb := common || '{"organizerType":"ORGANIZATION","targetInfo":"어르신 3가구","safetyNotice":"촬영 금지","wishlistEnabled":true}';
  created jsonb;
  created_org jsonb;
  pod_id_personal uuid;
  pod_id_org uuid;
  page jsonb;
  detail jsonb;
begin
  assert host is not null and staff is not null and host<>staff;
  assert not has_function_privilege('anon','public.create_pod(jsonb,text)','execute');
  assert not has_function_privilege('anon','public.managed_pods(jsonb)','execute');
  assert not has_function_privilege('anon','public.can_draft_as_org()','execute');
  assert not has_table_privilege('authenticated','private.pods','insert');
  assert not has_function_privilege('authenticated','private.close_my_due_pods()','execute');

  perform set_config('request.jwt.claim.sub',host::text,true);
  set local role authenticated;
  assert not public.can_draft_as_org();
  assert public.create_pod(org,'fake_org')#>>'{error,code}'='ORG_NOT_APPROVED';
  assert public.create_pod(personal||'{"creatorPoints":0}','price')#>>'{error,code}'='INVALID_FIELD';
  assert public.create_pod(personal||'{"ageLimit":{"type":"ADULT_ONLY"}}','reason')#>>'{error,code}'='INVALID_FIELD';
  assert public.create_pod(personal||'{"minParticipants":4}','max')#>>'{error,code}'='INVALID_FIELD';
  assert public.create_pod(personal||'{"title":null}','null')#>>'{error,code}'='INVALID_FIELD';
  assert public.create_pod(personal||jsonb_build_object('startsAt',now()+interval '4 days'),'past')
    #>>'{error,code}'='DEADLINE_PASSED';
  assert public.create_pod(personal,'unverified')#>>'{error,code}'='NEEDS_VERIFICATION';
  assert public.participation('identity','verified','{"name":"체험","birthDate":"2000-01-01"}')
    #>>'{data,identityVerified}'='true';
  assert public.create_pod(personal,'no_credit')#>>'{error,shortfallPoints}'='20000';
  assert public.participation('charge','top_up','{"amountWon":20000}')#>>'{data,pointBalance}'='20000';

  created := public.create_pod(personal,'post');
  assert created#>>'{data,pointBalance}'='0';
  assert created#>>'{data,deposit,role}'='CREATOR' and created#>>'{data,deposit,status}'='HELD';
  assert created#>>'{data,deposit,amount}'='20000';
  assert created#>>'{data,pod,eligibility}'='ORGANIZER';
  assert created#>>'{data,pod,canManageAttendance}'='true';
  assert created#>>'{data,pod,ageLimit,min}'='18';
  pod_id_personal := (created#>>'{data,pod,id}')::uuid;
  assert created#>>'{data,deposit,podId}'=pod_id_personal::text;
  assert public.create_pod(personal,'post')=created;
  assert public.create_pod(personal||'{"title":"다른 제목"}','post')#>>'{error,code}'='KEY_REUSED';
  assert public.create_pod(personal,'new_action')#>>'{error,code}'='INSUFFICIENT_POINTS';
  select * into strict detail from public.read_pods(p_id=>pod_id_personal);
  assert detail=created#>'{data,pod}';
  assert public.participation('apply','own_pod',jsonb_build_object('podId',pod_id_personal))
    #>>'{error,code}'='FORBIDDEN';
  page := public.managed_pods('{"limit":1}');
  assert page#>>'{data,0,pod,id}'=pod_id_personal::text;
  assert page#>'{data,0,deposit}'=created#>'{data,deposit}';
  assert page->>'nextCursor'=pod_id_personal::text;
  assert public.managed_pods(jsonb_build_object('cursor',pod_id_personal))#>>'{data,0,pod,id}'<>pod_id_personal::text;
  assert public.managed_pods('{"limit":51}')#>>'{error,code}'='INVALID_FIELD';

  perform set_config('request.jwt.claim.sub',staff::text,true);
  assert public.can_draft_as_org();
  assert public.managed_pods(jsonb_build_object('cursor',pod_id_personal))#>>'{error,code}'='INVALID_FIELD';
  assert public.create_pod(org||'{"place":"임의 위치"}','fake_location')#>>'{error,code}'='INVALID_FIELD';
  created_org := public.create_pod(org,'post');
  assert created_org#>>'{data,pod,organizerType}'='ORGANIZATION';
  assert created_org#>>'{data,pod,neighborhood}'='성수동';
  assert created_org#>>'{data,pod,safetyNotice}'='촬영 금지';
  assert created_org#>'{data,deposit}'='null'::jsonb;
  assert public.create_pod(org,'post')=created_org;
  pod_id_org := (created_org#>>'{data,pod,id}')::uuid;
  assert public.managed_pods('{}')#>>'{data,0,pod,id}'=pod_id_org::text;
  reset role;

  assert (select count(*) from private.point_ledger l join private.deposits d on d.id=l.deposit_id
          where d.pod_id=pod_id_personal and l.kind='DEPOSIT_HOLD' and l.balance_delta=-20000)=1;
  assert not exists (select 1 from private.deposits where pod_id=pod_id_org);
  update private.pods set recruit_deadline=now()-interval '1 minute'
    where id in (pod_id_personal,pod_id_org);
  set local role authenticated;
  assert public.managed_pods('{"status":"CANCELLED"}')#>>'{data,0,pod,id}'=pod_id_org::text;
  reset role;
  update private.organization_access set closed_at=now() where user_id=staff and closed_at is null;
  set local role authenticated;
  assert not public.can_draft_as_org();
  assert public.create_pod(org,'post')#>>'{error,code}'='ORG_NOT_APPROVED';
  assert public.managed_pods('{}')->'data'='[]'::jsonb;

  perform set_config('request.jwt.claim.sub',host::text,true);
  assert public.managed_pods('{}')#>>'{data,0,deposit,status}'='RETURNED';
  assert public.participation('wallet')#>>'{data,pointBalance}'='20000';
  assert public.create_pod(personal,'post')=created;
  reset role;
  assert (select count(*) from private.point_ledger l join private.deposits d on d.id=l.deposit_id
          where d.pod_id=pod_id_personal and l.kind='DEPOSIT_RETURN')=1;
  assert not exists (select 1 from private.write_requests where completed_at is null);
end;
$test$;
select 'passed' as checks;
rollback;
