-- S13–14. Use the two preview accounts only. All role changes and test data roll back.
begin;
do $test$
declare
  applicant uuid := (select user_id from private.accounts where public_id='14a22026-1000-4000-8000-000000000001');
  reviewer uuid := (select user_id from private.accounts where public_id='14a22026-1000-4000-8000-000000000002');
  org_form jsonb := '{"name":"테스트 나눔터","email":"volunteer@example.invalid","neighborhood":"테스트동","address":"테스트동 1층"}';
  chosen jsonb := '{"itemIds":["14a22026-5000-4000-8000-000000000001"],"version":1}';
  challenge jsonb;
  confirm_input jsonb;
  approve_input jsonb;
  approved jsonb;
  pending jsonb;
  saved jsonb;
  old_org_list jsonb;
  item uuid;
  n int;
begin
  assert applicant is not null and reviewer is not null and applicant<>reviewer;
  assert not has_function_privilege('anon','public.organization_action(text,jsonb,text)','execute');
  assert not has_function_privilege('authenticated','private.organization_queue(int,uuid)','execute');
  assert not has_column_privilege('authenticated','private.organization_access','approved_at','update');
  assert not has_column_privilege('wimo_organization','private.accounts','is_operator','update');
  update private.accounts set is_operator=(user_id=reviewer) where user_id in (applicant,reviewer);
  perform set_config('request.jwt.claim.sub',applicant::text,true);
  set local role authenticated;
  assert public.organization_action('pending')#>>'{error,code}'='FORBIDDEN';
  assert public.organization_action('wishlist')#>>'{error,code}'='ORG_NOT_APPROVED';
  assert public.organization_action('request',org_form||'{"isOperator":true}','spoof')#>>'{error,code}'='INVALID_FIELD';
  assert public.organization_action('request',org_form||'{"email":"bad@."}','bad')#>>'{error,code}'='INVALID_FIELD';
  challenge := public.organization_action('request',org_form,'first');
  assert challenge#>>'{data,requestId}' is not null and not (challenge->'data'?'code');
  assert public.organization_action('request',org_form,'first')=challenge;
  assert public.organization_action('request',org_form||'{"name":"다른 이름"}','first')#>>'{error,code}'='KEY_REUSED';
  confirm_input := jsonb_build_object('requestId',challenge#>>'{data,requestId}','code','000000');
  assert public.organization_action('verify',confirm_input,'bad-1')#>>'{error,code}'='INVALID_CODE';
  for n in 1..4 loop
    assert public.organization_action('verify',confirm_input,'bad-'||n)#>>'{error,code}'='INVALID_CODE';
  end loop;
  assert public.organization_action('verify',confirm_input,'bad-5')#>>'{error,code}'='CODE_EXPIRED';
  assert public.organization_action('verify',confirm_input||'{"code":"141414"}','late')#>>'{error,code}'='CODE_EXPIRED';

  challenge := public.organization_action('request',org_form,'second');
  assert challenge#>>'{data,requestId}' is not null;
  reset role;
  update private.organization_access set expires_at=now()-interval '1 minute'
    where id=(challenge#>>'{data,requestId}')::uuid;
  set local role authenticated;
  assert public.organization_action('verify',jsonb_build_object('requestId',challenge#>>'{data,requestId}',
    'code','141414'),'expired')#>>'{error,code}'='CODE_EXPIRED';
  challenge := public.organization_action('request',org_form,'third');
  assert public.organization_action('request',org_form,'fourth')#>>'{error,code}'='RATE_LIMITED';
  approve_input := jsonb_build_object('requestId',challenge#>>'{data,requestId}');
  confirm_input := approve_input||'{"code":"141414"}';
  assert public.participation('me')#>>'{data,orgStatus}'='NONE';
  perform set_config('request.jwt.claim.sub',reviewer::text,true);
  old_org_list := public.organization_action('wishlist');
  assert old_org_list?'data';
  assert public.organization_action('verify',confirm_input,'other')#>>'{error,code}'='CODE_EXPIRED';
  assert public.organization_action('approve',approve_input,'early')#>>'{error,code}'='EMAIL_NOT_VERIFIED';
  perform set_config('request.jwt.claim.sub',applicant::text,true);
  pending := public.organization_action('verify',confirm_input,'ok');
  assert pending->'data'=org_form||approve_input||'{"orgStatus":"EMAIL_VERIFIED"}';
  assert public.organization_action('verify',confirm_input,'ok')=pending;
  assert public.participation('me')#>>'{data,orgStatus}'='EMAIL_VERIFIED';
  assert public.organization_action('save_wishlist',chosen,'unapproved')#>>'{error,code}'='ORG_NOT_APPROVED';
  assert not public.can_draft_as_org();
  reset role;
  assert not exists (select 1 from private.write_requests where actor_id=applicant
    and path='/api/me/organization/verify' and (response->'data'?'code' or response->'data'?'email'));
  update private.accounts set is_operator=true where user_id=applicant;
  set local role authenticated;
  assert public.organization_action('approve',approve_input,'self')#>>'{error,code}'='FORBIDDEN';
  perform set_config('request.jwt.claim.sub',reviewer::text,true);
  assert public.organization_action('pending','{"limit":1}')#>'{data,0}'=pending->'data';
  approved := public.organization_action('approve',approve_input,'approve');
  assert approved#>>'{data,orgStatus}'='APPROVED';
  assert public.organization_action('approve',approve_input,'approve')=approved;
  assert public.organization_action('approve',approve_input,'duplicate')#>>'{error,code}'='ALREADY_APPROVED';
  reset role;
  update private.accounts set is_operator=false where user_id in (applicant,reviewer);
  set local role authenticated;
  assert public.organization_action('approve',approve_input,'approve')#>>'{error,code}'='FORBIDDEN';
  perform set_config('request.jwt.claim.sub',applicant::text,true);
  assert public.participation('me')#>>'{data,orgStatus}'='APPROVED';
  assert public.can_draft_as_org();
  assert public.organization_action('request',org_form,'approved')#>>'{error,code}'='ALREADY_APPROVED';
  assert public.organization_action('wishlist')#>>'{data,version}'='1';
  assert public.organization_action('save_wishlist',jsonb_set(chosen,'{itemIds}',
    (chosen->'itemIds')||(chosen->'itemIds')),'dupe')#>>'{error,code}'='INVALID_ITEM';
  assert public.organization_action('save_wishlist',jsonb_set(chosen,'{itemIds,0}',
    to_jsonb(gen_random_uuid())),'unknown')#>>'{error,code}'='INVALID_ITEM';
  item := (chosen#>>'{itemIds,0}')::uuid;
  reset role;
  update private.items set active=false where id=item;
  set local role authenticated;
  assert public.organization_action('save_wishlist',chosen,'inactive')#>>'{error,code}'='INVALID_ITEM';
  reset role;
  update private.items set active=true where id=item;
  set local role authenticated;
  saved := public.organization_action('save_wishlist',chosen,'save');
  assert saved#>>'{data,version}'='2' and saved#>>'{data,items,0,selected}'='true';
  assert public.organization_action('save_wishlist',chosen,'save')=saved;
  assert public.organization_action('save_wishlist',chosen,'stale')#>>'{error,code}'='STALE_VERSION';
  saved := public.organization_action('save_wishlist','{"version":2,"itemIds":[]}','clear');
  assert saved#>>'{data,version}'='3' and not exists (
    select 1 from jsonb_array_elements(saved#>'{data,items}') i where i->>'selected'='true');
  perform set_config('request.jwt.claim.sub',reviewer::text,true);
  assert public.organization_action('wishlist')=old_org_list;
  reset role;
  update private.organization_access set closed_at=clock_timestamp()
    where id=(challenge#>>'{data,requestId}')::uuid;
  perform set_config('request.jwt.claim.sub',applicant::text,true);
  set local role authenticated;
  assert public.organization_action('save_wishlist',chosen,'save')#>>'{error,code}'='ORG_NOT_APPROVED';
  assert public.organization_action('wishlist')#>>'{error,code}'='ORG_NOT_APPROVED';
  assert not public.can_draft_as_org();
  reset role;
end;
$test$;
rollback;
