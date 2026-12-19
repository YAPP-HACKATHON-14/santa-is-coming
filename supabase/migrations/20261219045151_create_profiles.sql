-- One private profile per Auth user. Only the owner can read or edit it.
create table public.profiles (
  id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  region text not null check (region ~ '[^[:space:]]' and char_length(region) <= 40),
  nickname text not null default ('이웃' || left(gen_random_uuid()::text, 6))
    check (nickname ~ '[^[:space:]]' and char_length(nickname) <= 20),
  bio text not null default '' check (char_length(bio) <= 200),
  talents varchar(20)[] not null default '{}',
  keywords varchar(20)[] not null default '{}',
  created_at timestamptz not null default now(),
  check (cardinality(talents) <= 10 and coalesce(array_ndims(talents), 1) = 1
    and array_position(talents, null) is null and not ('' = any(talents))),
  check (cardinality(keywords) <= 10 and coalesce(array_ndims(keywords), 1) = 1
    and array_position(keywords, null) is null and not ('' = any(keywords)))
);

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select (id, region, nickname, bio, talents, keywords),
      insert (region, nickname, bio, talents, keywords),
      update (region, nickname, bio, talents, keywords)
on public.profiles to authenticated;

create policy "Read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Create own profile" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "Edit own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
