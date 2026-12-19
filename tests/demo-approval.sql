-- Requires preview_pods.sql. Only the two fictional fixtures are used.
begin;
do $test$
declare
  users uuid[] := array(select user_id from private.accounts where public_id in
    ('14a22026-1000-4000-8000-000000000001','14a22026-1000-4000-8000-000000000002') order by public_id);
  actor uuid;
  form jsonb := '{"name":"위모 나눔센터","email":"demo@example.invalid","neighborhood":"테스트동","address":"나눔센터 1층"}';
  challenge jsonb;
  approval jsonb;
  orgs uuid[] := '{}';
  post jsonb;
begin
  assert cardinality(users)=2;
  assert not has_function_privilege('anon','public.approve_demo_organization()','execute');
  assert not has_column_privilege('authenticated','private.organizations','demo_owner_id','insert');
  assert not has_column_privilege('wimo_demo_approver','private.accounts','is_operator','update');
  update private.organization_access set closed_at=now() where user_id=any(users) and closed_at is null;
  foreach actor in array users loop
    perform set_config('request.jwt.claim.sub',actor::text,true);
    set local role authenticated;
    assert public.approve_demo_organization()#>>'{error,code}'='EMAIL_NOT_VERIFIED';
    challenge := public.organization_action('request',form,'demo-verify');
    assert challenge#>>'{data,requestId}' is not null;
    assert public.approve_demo_organization()#>>'{error,code}'='EMAIL_NOT_VERIFIED';
    assert public.organization_action('verify',jsonb_build_object('requestId',challenge#>>'{data,requestId}',
      'code','141414'),'demo-confirm')#>>'{data,orgStatus}'='EMAIL_VERIFIED';
    approval := public.approve_demo_organization();
    assert approval#>>'{data,orgStatus}'='APPROVED';
    assert public.approve_demo_organization()=approval;
    orgs := array_append(orgs,substr(approval#>>'{data,organizationId}',3)::uuid);
    assert public.can_draft_as_org();
    assert public.organization_action('pending')#>>'{error,code}'='FORBIDDEN';
    assert public.organization_action('wishlist')#>>'{data,version}'='1';
    if actor=users[1] then
      assert public.organization_action('save_wishlist',
        '{"itemIds":["14a22026-5000-4000-8000-000000000001"],"version":1}','demo-save')#>>'{data,version}'='2';
    end if;
    post := public.create_pod(jsonb_build_object('title','[QA] 기관팟 생성','description','위모 활동 소개',
      'minParticipants',2,'startsAt',now()+interval '8 days','ageLimit',jsonb_build_object('type','NONE'),
      'organizerType','ORGANIZATION','targetInfo','이웃 4명','safetyNotice','촬영 금지','wishlistEnabled',actor=users[1]),'demo-pod');
    assert post#>>'{data,pod,organizerType}'='ORGANIZATION',post::text;
    assert post#>'{data,deposit}'='null'::jsonb;
    reset role;
    assert exists (select 1 from private.organizations o where o.demo_owner_id=actor and o.name='[체험] 위모 나눔센터'
      and o.id=(select organization_id from private.pods where id=(post#>>'{data,pod,id}')::uuid));
  end loop;
  assert orgs[1]<>orgs[2];
  assert (select count(*) from private.organizations where demo_owner_id=any(users))=2;
end
$test$;
rollback;
