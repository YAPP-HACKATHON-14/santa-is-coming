-- An explicit simulation for this hackathon. No operator rights or assignment
-- to existing organizations, even if two applicants enter identical information.
alter table private.organizations add column demo_owner_id uuid
  references private.accounts(user_id) on delete restrict;
create index organizations_demo_owner on private.organizations (demo_owner_id)
  where demo_owner_id is not null;

create role wimo_demo_approver nologin noinherit;
grant wimo_demo_approver to postgres;
grant usage,create on schema private to wimo_demo_approver;
grant execute on function private.viewer_id() to wimo_demo_approver;
grant select (id,user_id,name,neighborhood,address,verified_at,approved_at,closed_at,organization_id),
  update (approved_at,approved_by,organization_id) on private.organization_access to wimo_demo_approver;
grant insert (id,name,neighborhood,address,approved_at,demo_owner_id),
  select (id,demo_owner_id) on private.organizations to wimo_demo_approver;

create policy demo_org_read on private.organizations for select to wimo_demo_approver
  using (demo_owner_id=(select auth.uid()));
create policy demo_org_insert on private.organizations for insert to wimo_demo_approver
  with check (demo_owner_id=(select auth.uid()) and name like '[체험] %');
create policy demo_membership_read on private.organization_access for select to wimo_demo_approver
  using (user_id=(select auth.uid()) and closed_at is null);
create policy demo_membership_approve on private.organization_access for update to wimo_demo_approver
  using (user_id=(select auth.uid()) and closed_at is null and verified_at is not null)
  with check (user_id=(select auth.uid()) and approved_by=user_id and closed_at is null
    and approved_at is not null and verified_at is not null
    and organization_id in (select id from private.organizations where demo_owner_id=(select auth.uid())));

-- The one open application per user is the idempotency boundary. A concurrent
-- approval must see the first result; both records commit or roll back together.
create function private.approve_demo_organization()
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := private.viewer_id();
  membership record;
  org_id uuid;
  approved_time timestamptz;
begin
  if actor is null then return '{"error":{"code":"UNAUTHENTICATED"}}'; end if;
  select id,name,neighborhood,address,verified_at,approved_at,organization_id
    into membership from private.organization_access
    where user_id=actor and closed_at is null and verified_at is not null for update;
  if not found then return '{"error":{"code":"EMAIL_NOT_VERIFIED"}}'; end if;
  org_id := membership.organization_id;
  if org_id is null then
    org_id := gen_random_uuid();
    approved_time := clock_timestamp();
    insert into private.organizations(id,name,neighborhood,address,approved_at,demo_owner_id)
      values (org_id,'[체험] '||membership.name,membership.neighborhood,membership.address,approved_time,actor);
    update private.organization_access
      set approved_at=approved_time, approved_by=actor, organization_id=org_id
      where id=membership.id and user_id=actor and approved_at is null and closed_at is null;
    if not found then raise exception 'Application changed during demo approval'; end if;
  end if;
  return jsonb_build_object('data',jsonb_build_object(
    'organizationId','o_'||org_id,'orgStatus','APPROVED'));
end;
$$;
alter function private.approve_demo_organization() owner to wimo_demo_approver;
revoke create on schema private from wimo_demo_approver;
revoke all on function private.approve_demo_organization() from public,anon,authenticated,service_role;
grant execute on function private.approve_demo_organization() to authenticated;

create function public.approve_demo_organization()
returns jsonb language sql security invoker set search_path='' as $$
  select private.approve_demo_organization()
$$;
revoke all on function public.approve_demo_organization() from public,anon,authenticated,service_role;
grant execute on function public.approve_demo_organization() to authenticated;
