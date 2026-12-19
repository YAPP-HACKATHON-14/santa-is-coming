-- One INSERT policy, retaining the original ownership and cancellation conditions.
alter policy participant_ledger_append on private.point_ledger
  with check (
    user_id = (select auth.uid()) and (
      (kind in ('CHARGE','REFUND_REQUEST','DEPOSIT_HOLD') and (
        request_id is null or exists (
          select 1 from private.write_requests r
          where r.id=point_ledger.request_id and r.actor_id=(select auth.uid())
        )
      )) or (kind='DEPOSIT_RETURN' and exists (
        select 1 from private.write_requests r
        where r.id=point_ledger.request_id and r.actor_id=(select auth.uid()) and r.method='DELETE'
      ))
    )
  );
drop policy participant_return_entry on private.point_ledger;
