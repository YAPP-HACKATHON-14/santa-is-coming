-- Run after preview_pods.sql. No real charges or retained changes.
begin;
do $test$
declare
  member uuid := (select user_id from private.accounts where public_id='14a22026-1000-4000-8000-000000000001');
  staff uuid := (select user_id from private.accounts where public_id='14a22026-1000-4000-8000-000000000002');
  org jsonb := jsonb_build_object('title','정산 테스트','description','함께 봉사해요.',
    'minParticipants',1,'startsAt',now()+interval '10 days','organizerType','ORGANIZATION',
    'targetInfo','이웃','safetyNotice','촬영 금지','wishlistEnabled',true);
  warm uuid := '14a22026-5000-4000-8000-000000000001';
  basket jsonb := jsonb_build_object('items',jsonb_build_array(jsonb_build_object('itemId',warm,'quantity',2)));
  i int;
  pod uuid;
  dep uuid;
  q jsonb;
  paid jsonb;
  detail jsonb;
  paid_id uuid;
  proof_id uuid;
  old_balance int;
  quote_request jsonb;
  old_request jsonb;
  last_proof uuid;
  returned jsonb;
  test_item jsonb;
  held_before int;
begin
  assert member is not null and staff is not null and member<>staff;
  assert not has_table_privilege('authenticated','private.donation_orders','select');
  assert not has_table_privilege('authenticated','private.items','update');
  assert not has_function_privilege('anon','public.settlement(text,uuid,jsonb,text)','execute');
  assert not has_function_privilege('authenticated','private.donation_detail(uuid,uuid)','execute');


  perform set_config('request.jwt.claim.sub',member::text,true);
  set local role authenticated;
  perform public.participation('identity','verify','{"name":"체험","birthDate":"2000-01-01"}');
  perform public.participation('charge','top_up','{"amountWon":100000}');
  reset role;
  for i in 1..5 loop
    perform set_config('request.jwt.claim.sub',staff::text,true);
    set local role authenticated;
    pod := (public.create_pod(org,'settle-pod-'||i)#>>'{data,pod,id}')::uuid;
    assert pod is not null;
    perform set_config('request.jwt.claim.sub',member::text,true);
    dep := (public.participation('apply','settle-join-'||i,jsonb_build_object('podId',pod))#>>'{data,depositId}')::uuid;
    assert dep is not null;
    assert public.settlement('return',dep,'{}','early')#>>'{error,code}'='NOT_RETURNABLE';
    reset role;
    update private.pods set starts_at=now()-interval '10 days',recruit_deadline=now()-interval '15 days',
      attendance_opens_at=now()-interval '9 days',attendance_due_at=now()-interval '2 days' where id=pod;
    set local role authenticated;
    detail := public.settlement('detail',dep,'{}');
    assert detail#>>'{data,canDonate}'='true' and detail#>>'{data,canReview}'='true';
    assert public.pod_activity('mine',pod,'{}')#>>'{data,depositId}'=dep::text;
    old_balance := (detail#>>'{data,pointBalance}')::int;
    held_before := (public.participation('wallet')#>>'{data,heldPoints}')::int;
    assert public.settlement('quote',dep,basket||'{"amount":1}')#>>'{error,code}'='INVALID_ITEM';
    assert public.settlement('quote',dep,jsonb_set(basket,'{items,0,quantity}','0'))#>>'{error,code}'='INVALID_ITEM';
    assert public.settlement('quote',dep,jsonb_set(basket,'{items,0,itemId}',to_jsonb(gen_random_uuid())))
      #>>'{error,code}'='INVALID_ITEM';
    assert public.settlement('quote',dep,jsonb_build_object('items',(basket->'items')||(basket->'items')))
      #>>'{error,code}'='INVALID_ITEM';
    q := public.settlement('quote',dep,basket);
    assert q#>>'{data,totalPoints}'='20000' and q#>>'{data,itemTotal}'='18000'
      and q#>>'{data,deliveryFee}'='2000' and q#>>'{data,differencePoints}'='0';
    old_request := jsonb_build_object('quoteId',q#>>'{data,quoteId}');
    perform set_config('request.jwt.claim.sub',staff::text,true);
    assert public.settlement('detail',dep,'{}')#>>'{error,code}'='NOT_FOUND';
    assert public.settlement('return',dep,'{}','foreign')#>>'{error,code}'='NOT_FOUND';
    assert public.settlement('donate',dep,old_request,'foreign')#>>'{error,code}'='NOT_FOUND';
    perform set_config('request.jwt.claim.sub',member::text,true);

    if i=1 then
      -- Reprice, expire and reject the quote without consuming the hold.
      reset role;
      update private.items set price_points=8999 where id=warm;
      set local role authenticated;
      assert public.settlement('donate',dep,old_request,'changed')#>>'{error,code}'='QUOTE_CHANGED';
      reset role;
      update private.items set price_points=9000 where id=warm;
      update private.donation_orders set created_at=now()-interval '2 hours',expires_at=now()-interval '1 hour'
        where deposit_id=dep;
      set local role authenticated;
      assert public.settlement('donate',dep,old_request,'expired')#>>'{error,code}'='QUOTE_CHANGED';
      q := public.settlement('quote',dep,jsonb_set(basket,'{items,0,quantity}','99'));
      assert public.settlement('donate',dep,jsonb_build_object('quoteId',q#>>'{data,quoteId}'),'short')
        #>>'{error,code}'='INSUFFICIENT_POINTS';
      assert (public.settlement('detail',dep,'{}')#>>'{data,pointBalance}')::int=old_balance;

      returned := public.settlement('return',dep,'{}','refund');
      assert returned#>>'{data,deposit,status}'='RETURNED';
      assert (returned#>>'{data,pointBalance}')::int=old_balance+20000;
      assert public.settlement('return',dep,'{}','refund')=returned;
      assert public.settlement('return',dep,'{}','refund2')#>>'{error,code}'='ALREADY_SETTLED';
      assert public.settlement('donate',dep,old_request,'late')#>>'{error,code}'='ALREADY_SETTLED';
    elsif i=5 then
      -- Attendance corrections before settlement void all outstanding quotes.
      perform set_config('request.jwt.claim.sub',staff::text,true);
      detail := public.pod_activity('sheet',pod,'{}');
      assert public.pod_activity('correct',pod,jsonb_build_object(
        'version',2,'status','ABSENT','applicationId',detail#>>'{data,entries,0,applicationId}'),'correct')
        #>>'{data,entries,0,status}'='ABSENT';
      perform set_config('request.jwt.claim.sub',member::text,true);
      assert public.settlement('donate',dep,old_request,'late')#>>'{error,code}'='ALREADY_SETTLED';
    else
      -- Confirm exact, below and above the hold amount. The order keeps its
      -- snapshot even after a catalogue edit and other quotes are invalidated.
      test_item := jsonb_set(basket,'{items,0,quantity}',to_jsonb(case i when 2 then 2 when 3 then 1 else 3 end));
      q := public.settlement('quote',dep,test_item);
      quote_request := jsonb_build_object('quoteId',q#>>'{data,quoteId}');
      paid := public.settlement('donate',dep,quote_request,'donate');
      assert paid#>>'{data,status}'='PAID' and paid#>>'{data,deposit,status}'='DONATED';
      assert (paid#>>'{data,pointBalance}')::int=old_balance-(q#>>'{data,differencePoints}')::int;
      assert public.settlement('donate',dep,quote_request,'donate')=paid;
      assert public.settlement('donate',dep,old_request,'donate')#>>'{error,code}'='KEY_REUSED';
      assert public.settlement('donate',dep,old_request,'other')#>>'{error,code}'='ALREADY_SETTLED';
      assert public.settlement('return',dep,'{}','refund')#>>'{error,code}'='ALREADY_SETTLED';
      paid_id := (paid#>>'{data,donationId}')::uuid;
      reset role;
      update private.items set price_points=9100 where id=warm;
      set local role authenticated;
      detail := public.settlement('donation',paid_id,'{}');
      assert detail#>>'{data,id}'=paid_id::text and detail#>>'{data,items,0,unitPoints}'='9000';
      assert jsonb_array_length(detail#>'{data,proofs}')=4;
      assert (select count(distinct value->>'id') from jsonb_array_elements(detail#>'{data,proofs}')
        where value->>'status'='READY')=4;
      if last_proof is not null then
        assert public.settlement('proof',paid_id,jsonb_build_object('proofId',last_proof))#>>'{error,code}'='NOT_FOUND';
      end if;
      proof_id := (detail#>>'{data,proofs,0,id}')::uuid;
      assert public.settlement('proof',paid_id,jsonb_build_object('proofId',proof_id))=detail;
      last_proof := proof_id;
      perform set_config('request.jwt.claim.sub',staff::text,true);
      assert public.settlement('donation',paid_id,'{}')#>>'{error,code}'='NOT_FOUND';
      assert public.settlement('proof',paid_id,jsonb_build_object('proofId',proof_id))#>>'{error,code}'='NOT_FOUND';
      perform set_config('request.jwt.claim.sub',member::text,true);
      reset role;
      update private.items set price_points=9000 where id=warm;
      set local role authenticated;
    end if;
    assert (public.participation('wallet')#>>'{data,heldPoints}')::int=held_before-20000;
    reset role;
    assert not exists (select 1 from private.donation_orders where deposit_id=dep and status='QUOTED');
    assert (select count(*) from private.point_ledger
      where deposit_id=dep and kind in ('DEPOSIT_RETURN','DONATION','DEPOSIT_FORFEIT'))=1;
    assert (select balance from private.accounts where user_id=member)=
      (select sum(balance_delta) from private.point_ledger where user_id=member);
  end loop;
end;
$test$;
select 'passed' as checks;
rollback;
