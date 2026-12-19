-- Only copy presentation fields. The caller cannot provide an ID, grant
-- operator privileges, change a balance, or opt others into public activity.
grant select (bio,talents) on public.profiles to wimo_participant;
grant select (public_id,is_operator,public_bio,public_talents),
      insert (public_bio,public_talents), update (public_bio,public_talents)
  on private.accounts to wimo_participant;

create function private.my_public_card()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.viewer_id();
  card jsonb;
begin
  if actor is null then return null; end if;
  insert into private.accounts as a (user_id,display_name,public_bio,public_talents)
    select p.id,p.nickname,p.bio,p.talents::text[] from public.profiles p
    where p.id = actor and not exists (
      select 1 from private.accounts c where c.user_id = actor
      and (c.display_name,c.public_bio,c.public_talents) =
          (p.nickname,p.bio,p.talents::text[])
    )
    on conflict (user_id) do update set display_name=excluded.display_name,
      public_bio=excluded.public_bio, public_talents=excluded.public_talents;
  select jsonb_build_object('publicId','u_' || public_id,'isOperator',is_operator)
    into card from private.accounts where user_id = actor;
  return card;
end $$;
grant create on schema private to wimo_participant;
alter function private.my_public_card() owner to wimo_participant;
revoke create on schema private from wimo_participant;
revoke all on function private.my_public_card() from public,anon,authenticated,service_role;
grant execute on function private.my_public_card() to authenticated;

-- Preserve the existing RPC and deadline processing, including its error format.
create or replace function public.participation(p_action text,p_key text default null,p_input jsonb default '{}')
returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare
  result jsonb := private.participation(p_action,p_key,p_input);
begin
  if p_action='me' and result ? 'data' then
    return jsonb_build_object('data',(result->'data') || private.my_public_card());
  end if;
  return result;
end $$;
