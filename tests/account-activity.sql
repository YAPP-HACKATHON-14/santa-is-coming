-- With the two preview_pods.sql demo organizers. No persistent changes.
begin;
do $test$
declare
  member_card text := 'u_14a22026-1000-4000-8000-000000000001';
  staff_card text := 'u_14a22026-1000-4000-8000-000000000002';
  member uuid := (select user_id from private.accounts where 'u_'||public_id=member_card);
  staff uuid := (select user_id from private.accounts where 'u_'||public_id=staff_card);
  organization_card text;
  target uuid;
  pod_input jsonb;
  applied jsonb;
  first_id uuid;
  second_id uuid;
  cancelled jsonb;
  page jsonb;
  pointer uuid;
  card jsonb;
  review jsonb;
  amount_before int;
begin
  assert member is not null and staff is not null and staff<>member;
  assert not has_function_privilege('anon','public.account_history(int,uuid,text)','execute');
  assert not has_function_privilege('anon','public.cancel_application(uuid,uuid,text)','execute');
  assert not has_table_privilege('authenticated','private.point_ledger','select');
  assert not has_table_privilege('authenticated','private.applications','update');
  update private.accounts set show_activity=false where user_id=member;

  perform set_config('request.jwt.claim.sub',staff::text,true);
  set local role authenticated;
  target := (public.create_pod(jsonb_build_object('title','신청 취소 테스트','description','함께 봉사해요.',
    'minParticipants',1,'maxParticipants',1,'startsAt',now()+interval '10 days',
    'organizerType','ORGANIZATION','targetInfo','이웃','safetyNotice','촬영 금지','wishlistEnabled',false),
    'history_org')#>>'{data,pod,id}')::uuid;
  assert target is not null;
  select item#>>'{organizer,id}' into organization_card from public.read_pods(p_id=>target) item;
  pod_input := jsonb_build_object('podId',target);

  perform set_config('request.jwt.claim.sub',member::text,true);
  perform public.participation('identity','history_identity','{"name":"체험","birthDate":"2000-01-01"}');
  amount_before := (public.participation('charge','history_charge','{"amountWon":20000}')#>>'{data,pointBalance}')::int;
  applied := public.participation('apply','history_first',pod_input);
  first_id := (applied#>>'{data,applicationId}')::uuid;
  assert first_id is not null and applied#>>'{data,remainingSeats}'='0';
  assert public.participation('applications')->'data' @>
    jsonb_build_array(jsonb_build_object('applicationId',first_id,'canCancel',true));
  assert public.cancel_application(gen_random_uuid(),first_id,'bad_path')#>>'{error,code}'='NOT_FOUND';
  assert public.cancel_application(target,first_id,'')#>>'{error,code}'='INVALID_FIELD';
  perform set_config('request.jwt.claim.sub',staff::text,true);
  assert public.cancel_application(target,first_id,'foreign')#>>'{error,code}'='NOT_FOUND';
  perform set_config('request.jwt.claim.sub',member::text,true);
  cancelled := public.cancel_application(target,first_id,'cancel_once');
  assert cancelled#>>'{data,deposit,status}'='RETURNED' and (cancelled#>>'{data,pointBalance}')::int=amount_before;
  assert public.cancel_application(target,first_id,'cancel_once')=cancelled;
  assert public.cancel_application(target,first_id,'cancel_twice')#>>'{error,code}'='INVALID_STATE';
  assert exists (select from public.read_pods(p_id=>target) item where item->>'hasApplied'='false'
    and item->>'remainingSeats'='1' and item->>'applicantCount'='0');

  page := public.account_history(p_type=>'DEPOSIT_RETURN');
  assert page->'data' @> jsonb_build_array(jsonb_build_object('type','DEPOSIT_RETURN','podId',target,
    'amount',20000,'balanceDelta',20000,'balanceAfter',amount_before));
  assert public.account_history(51)#>>'{error,code}'='INVALID_FIELD';
  assert public.account_history(p_type=>'other')#>>'{error,code}'='INVALID_FIELD';
  page := public.account_history(1);
  pointer := (page->>'nextCursor')::uuid;
  assert pointer=(page#>>'{data,0,id}')::uuid;
  assert public.account_history(1,pointer)#>>'{data,0,id}'<>pointer::text;
  perform set_config('request.jwt.claim.sub',staff::text,true);
  assert public.account_history(1,pointer)#>>'{error,code}'='INVALID_FIELD';
  perform set_config('request.jwt.claim.sub',member::text,true);

  second_id := (public.participation('apply','history_again',pod_input)#>>'{data,applicationId}')::uuid;
  assert second_id<>first_id;
  assert public.cancel_application(target,first_id,'cancel_once')=cancelled;
  assert (public.participation('wallet')#>>'{data,pointBalance}')::int=amount_before-20000;
  reset role;
  assert (select count(*) from private.point_ledger l join private.deposits d on d.id=l.deposit_id
    where d.application_id=first_id and l.kind='DEPOSIT_RETURN')=1;
  update private.pods set recruit_deadline=now()-interval '15 days',starts_at=now()-interval '10 days',
    attendance_opens_at=now()-interval '9 days',attendance_due_at=now()-interval '2 days' where id=target;

  set local role authenticated;
  assert public.cancel_application(target,second_id,'late')#>>'{error,code}'='CANCELLATION_CLOSED';
  perform public.account_history();
  review := public.pod_activity('review',target,'{"body":"함께해서 좋았어요."}','history_review')->'data';
  assert review->>'targetProfileId'=organization_card;
  reset role;
  set local role anon;
  assert public.public_profile('u_'||member)#>>'{error,code}'='NOT_FOUND';
  card := public.public_profile(organization_card)->'data';
  assert card->>'organizerType'='ORGANIZATION' and card->'receivedReviews' @> jsonb_build_array(review);
  assert card->'completedPods' @> jsonb_build_array(jsonb_build_object('id',target));
  assert not (card ?| array['email','address','pointBalance','birthDate','userId']);
  assert not (public.public_profile(staff_card)#>'{data,receivedReviews}' @> jsonb_build_array(review));
  card := public.public_profile(member_card)->'data';
  assert card->>'organizerType'='INDIVIDUAL' and not (card->'completedPods' @>
    jsonb_build_array(jsonb_build_object('id',target)));
  assert not (card ?| array['email','address','pointBalance','birthDate','userId','isOperator']);
  reset role;

  update private.accounts set show_activity=true where user_id=member;
  set local role anon;
  assert public.public_profile(member_card)#>'{data,completedPods}' @>
    jsonb_build_array(jsonb_build_object('id',target));
  reset role;
end;
$test$;
select 'passed' as checks;
rollback;
