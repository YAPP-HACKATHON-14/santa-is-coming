-- With preview_pods.sql fixtures. Exercise RPCs as clients and roll back all changes.
begin;
do $test$
declare
  member uuid := (select user_id from private.accounts where public_id='14a22026-1000-4000-8000-000000000001');
  staff uuid := (select user_id from private.accounts where public_id='14a22026-1000-4000-8000-000000000002');
  org jsonb := jsonb_build_object('title','출석 테스트','description','함께 봉사해요.',
    'minParticipants',1,'startsAt',now()+interval '10 days','organizerType','ORGANIZATION',
    'targetInfo','이웃','safetyNotice','촬영 금지','wishlistEnabled',false);
  manual uuid;
  overdue uuid;
  app uuid;
  entry jsonb;
  submission jsonb;
  correction jsonb;
  submitted jsonb;
  reviewed jsonb;
  room jsonb;
  corrected jsonb;
begin
  assert member is not null and staff is not null and member<>staff;
  assert not has_table_privilege('authenticated','private.attendance_events','select');
  assert not has_table_privilege('authenticated','private.attendance_events','insert');
  assert not has_function_privilege('anon','public.pod_activity(text,uuid,jsonb,text)','execute');
  assert not has_function_privilege('authenticated','private.attendance_sheet(uuid)','execute');
  assert not has_function_privilege('authenticated','private.record_attendance(uuid,jsonb,boolean,uuid)','execute');
  assert not has_function_privilege('authenticated','private.close_my_due_pods()','execute');

  perform set_config('request.jwt.claim.sub',staff::text,true);
  set local role authenticated;
  manual := (public.create_pod(org,'manual')#>>'{data,pod,id}')::uuid;
  overdue := (public.create_pod(org,'overdue')#>>'{data,pod,id}')::uuid;
  assert manual<>overdue;
  assert public.pod_activity('sheet',manual,'{}')#>>'{error,code}'='ATTENDANCE_NOT_OPEN';
  assert public.pod_activity('mine',manual,'{}')#>>'{error,code}'='NOT_FOUND';
  perform set_config('request.jwt.claim.sub',member::text,true);
  assert public.pod_activity('room',manual,'{}')#>>'{error,code}'='FORBIDDEN';
  perform public.participation('identity','verify','{"name":"체험","birthDate":"2000-01-01"}');
  perform public.participation('charge','top_up','{"amountWon":100000}');
  app := (public.participation('apply','apply_one',jsonb_build_object('podId',manual))#>>'{data,applicationId}')::uuid;
  assert app is not null;
  assert public.participation('apply','apply_two',jsonb_build_object('podId',overdue))#>>'{data,applicationId}' is not null;
  assert public.pod_activity('room',manual,'{}')#>>'{error,code}'='ROOM_CLOSED';
  assert public.pod_activity('sheet',manual,'{}')#>>'{error,code}'='FORBIDDEN';
  reset role;

  update private.pods set recruit_deadline=now()-interval '1 day' where id=manual;
  set local role authenticated;
  room := public.pod_activity('room',manual,'{}');
  assert room#>>'{data,members,0,id}'='u_14a22026-1000-4000-8000-000000000001';
  assert (room#>'{data,members,0}')-array['id','nickname','profileImageUrl']='{}';
  assert (public.pod_activity('mine',manual,'{}')->'data')-'depositId'=
    '{"status":"PENDING","auto":false,"confirmedAt":null,"review":null}'::jsonb;
  assert public.pod_activity('review',manual,'{"body":"좋아요"}','early')#>>'{error,code}'='NOT_ATTENDED';
  perform set_config('request.jwt.claim.sub',staff::text,true);
  assert public.pod_activity('room',manual,'{}')=room;
  reset role;
  update private.pods set recruit_deadline=now()-interval '8 days',starts_at=now()-interval '2 days',
    attendance_opens_at=now()-interval '1 day',attendance_due_at=now()+interval '6 days' where id=manual;
  set local role authenticated;
  assert public.pod_activity('room',manual,'{}')#>>'{error,code}'='ROOM_CLOSED';
  assert public.pod_activity('sheet',manual,'{}')#>>'{data,entries,0,status}'='PENDING';

  entry := jsonb_build_object('applicationId',app,'status','ATTENDED');
  submission := jsonb_build_object('version',1,'entries',jsonb_build_array(entry));
  assert public.pod_activity('submit',manual,'{"version":1,"entries":[]}','empty')#>>'{error,code}'='INVALID_ROSTER';
  assert public.pod_activity('submit',manual,jsonb_build_object('version',1,'entries',jsonb_build_array(entry,entry)),
    'duplicate')#>>'{error,code}'='INVALID_ROSTER';
  assert public.pod_activity('submit',manual,jsonb_set(submission,'{entries,0,applicationId}',to_jsonb(gen_random_uuid())),
    'other')#>>'{error,code}'='INVALID_ROSTER';
  submitted := public.pod_activity('submit',manual,submission,'submit');
  assert submitted#>>'{data,version}'='2' and submitted#>>'{data,entries,0,status}'='ATTENDED';
  assert public.pod_activity('submit',manual,submission,'submit')=submitted;
  assert public.pod_activity('submit',manual,submission,'stale')#>>'{error,code}'='STALE_VERSION';
  assert public.pod_activity('submit',manual,submission||'{"version":2}','submit')#>>'{error,code}'='KEY_REUSED';
  correction := entry||'{"version":2,"status":"ABSENT"}';
  corrected := public.pod_activity('correct',manual,correction,'correct');
  assert corrected#>>'{data,version}'='3' and corrected#>>'{data,entries,0,status}'='ABSENT';
  assert public.pod_activity('correct',manual,correction,'correct')=corrected;
  assert public.pod_activity('correct',manual,entry||'{"version":3}','undo')#>>'{error,code}'='SETTLEMENT_CONFLICT';
  perform set_config('request.jwt.claim.sub',member::text,true);
  assert public.pod_activity('mine',manual,'{}')#>>'{data,status}'='ABSENT';
  assert public.pod_activity('review',manual,'{"body":"후기"}','absent')#>>'{error,code}'='NOT_ATTENDED';
  reset role;
  assert (select count(*) from private.point_ledger l join private.deposits d on d.id=l.deposit_id
    where d.application_id=app and d.status='FORFEITED' and l.kind='DEPOSIT_FORFEIT' and l.balance_delta=0)=1;

  -- The first wallet read after the deadline advances all missed transitions.
  update private.pods set recruit_deadline=now()-interval '15 days',starts_at=now()-interval '10 days',
    attendance_opens_at=now()-interval '9 days',attendance_due_at=now()-interval '2 days' where id=overdue;
  set local role authenticated;
  perform public.participation('wallet');
  reset role;
  assert (select status from private.deposits where pod_id=overdue and user_id=member)='RETURNABLE';
  assert (select attendance_version from private.pods where id=overdue)=2;
  set local role authenticated;
  assert public.pod_activity('mine',overdue,'{}')#>>'{data,auto}'='true';
  assert public.pod_activity('review',overdue,'{"body":"  "}','empty')#>>'{error,code}'='INVALID_FIELD';
  reviewed := public.pod_activity('review',overdue,'{"body":"  좋은 경험  "}','review');
  assert reviewed#>>'{data,body}'='좋은 경험' and reviewed#>>'{data,targetProfileId}' like 'o_%';
  assert public.pod_activity('review',overdue,'{"body":"  좋은 경험  "}','review')=reviewed;
  assert public.pod_activity('review',overdue,'{"body":"다른 후기"}','review')#>>'{error,code}'='KEY_REUSED';
  assert public.pod_activity('review',overdue,'{"body":"후기"}','again')#>>'{error,code}'='ALREADY_REVIEWED';
  assert public.pod_activity('mine',overdue,'{}')#>'{data,review}'=reviewed->'data';
  perform set_config('request.jwt.claim.sub',staff::text,true);
  correction := jsonb_set(correction,'{applicationId}',
    public.pod_activity('sheet',overdue,'{}')#>'{data,entries,0,applicationId}');
  assert public.pod_activity('correct',overdue,correction,'after_review')#>>'{error,code}'='SETTLEMENT_CONFLICT';
  reset role;
  update private.organization_access set closed_at=now() where user_id=staff and closed_at is null;
  set local role authenticated;
  assert public.pod_activity('sheet',manual,'{}')#>>'{error,code}'='FORBIDDEN';
  assert public.pod_activity('submit',manual,submission,'submit')#>>'{error,code}'='FORBIDDEN';
  reset role;
  assert (select count(*) from private.attendance_events e join private.applications a on a.id=e.application_id
    where a.pod_id in (manual,overdue))=3;
  assert not exists (select 1 from private.write_requests where completed_at is null);
end;
$test$;
select 'passed' as checks;
rollback;
