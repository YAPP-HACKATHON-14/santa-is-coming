-- Test a round trip through the Data API without reading any application data.
create function public.db_health()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select true;
$$;

revoke execute on function public.db_health() from public, anon, authenticated, service_role;
grant execute on function public.db_health() to anon;
