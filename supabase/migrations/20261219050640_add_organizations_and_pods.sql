-- S1 owns public.profiles. All new application data stays outside the Data API.
create schema if not exists private;
revoke create on schema private from public, anon, authenticated;

create table private.accounts (
  user_id uuid primary key references public.profiles(id) on delete restrict,
  public_id uuid not null unique default gen_random_uuid() check (public_id <> user_id),
  display_name text not null check (display_name ~ '[^[:space:]]' and char_length(display_name) <= 20),
  public_bio text not null default '' check (char_length(public_bio) <= 200),
  public_talents text[] not null default '{}',
  image_url text,
  show_activity boolean not null default false,
  birth_date date,
  verified_at timestamptz,
  balance integer not null default 0 check (balance >= 0),
  is_operator boolean not null default false,
  created_at timestamptz not null default now(),
  constraint accounts_verification check (
    (birth_date is null and verified_at is null)
    or (birth_date is not null and verified_at is not null
        and birth_date < (verified_at at time zone 'Asia/Seoul')::date)
  ),
  constraint accounts_talents check (
    cardinality(public_talents) <= 10 and coalesce(array_ndims(public_talents), 1) = 1
    and array_position(public_talents, null) is null and not ('' = any(public_talents))
  )
);

create table private.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name ~ '[^[:space:]]'),
  neighborhood text not null check (neighborhood ~ '[^[:space:]]'),
  address text not null check (address ~ '[^[:space:]]'),
  approved_at timestamptz not null default now(),
  public_bio text not null default '',
  image_url text,
  wishlist_version integer not null default 1 check (wishlist_version >= 1),
  wishlist_item_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  constraint organizations_wishlist check (
    coalesce(array_ndims(wishlist_item_ids), 1) = 1
    and array_position(wishlist_item_ids, null) is null
  )
);

create table private.organization_access (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references private.accounts(user_id) on delete restrict,
  name text not null check (name ~ '[^[:space:]]'),
  email text not null check (email ~ '[^[:space:]]'),
  neighborhood text not null check (neighborhood ~ '[^[:space:]]'),
  address text not null check (address ~ '[^[:space:]]'),
  challenge_ref text,
  expires_at timestamptz not null,
  attempts integer not null default 0 check (attempts >= 0),
  verified_at timestamptz,
  approved_at timestamptz,
  approved_by uuid references private.accounts(user_id) on delete restrict,
  organization_id uuid references private.organizations(id) on delete restrict,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, organization_id, user_id),
  constraint organization_access_approval check (
    num_nonnulls(approved_at, approved_by, organization_id) in (0, 3)
    and (approved_at is null or (verified_at is not null and approved_at >= verified_at))
  )
);

create unique index organization_access_one_open
  on private.organization_access (user_id) where closed_at is null;
create index organization_access_user_history
  on private.organization_access (user_id, created_at desc, id desc);
create index organization_access_org on private.organization_access (organization_id);
create index organization_access_approver on private.organization_access (approved_by);

-- A pod keeps the original organizer and, for an organization, its approval record.
-- Creation and attendance must also check that the approval has not been revoked.
create table private.pods (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references private.accounts(user_id) on delete restrict,
  organization_id uuid references private.organizations(id) on delete restrict,
  access_id uuid,
  title text not null check (title ~ '[^[:space:]]'),
  description text not null check (description ~ '[^[:space:]]'),
  neighborhood text not null check (neighborhood ~ '[^[:space:]]'),
  place text not null check (place ~ '[^[:space:]]'),
  starts_at timestamptz not null,
  recruit_deadline timestamptz not null,
  attendance_opens_at timestamptz not null,
  attendance_due_at timestamptz not null,
  status text not null default 'RECRUITING' check (status in (
    'RECRUITING', 'CONFIRMED', 'CANCELLED', 'AWAITING_ATTENDANCE', 'ATTENDANCE_CONFIRMED'
  )),
  participant_points integer not null check (participant_points > 0),
  creator_points integer not null,
  min_participants integer not null check (min_participants >= 1),
  max_participants integer check (max_participants >= min_participants),
  age_type text not null default 'NONE',
  age_min integer,
  age_max integer,
  age_reason text,
  target_info text,
  safety_notice text,
  wishlist_enabled boolean not null default false,
  attendance_version integer not null default 1 check (attendance_version >= 1),
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (access_id, organization_id, created_by)
    references private.organization_access(id, organization_id, user_id) on delete restrict,
  constraint pods_organizer check (
    (organization_id is null and access_id is null and creator_points > 0
     and target_info is null and safety_notice is null and not wishlist_enabled)
    or (organization_id is not null and access_id is not null and creator_points = 0
        and target_info is not null and target_info ~ '[^[:space:]]'
        and safety_notice is not null and safety_notice ~ '[^[:space:]]')
  ),
  constraint pods_schedule check (
    recruit_deadline < starts_at and starts_at <= attendance_opens_at
    and attendance_opens_at < attendance_due_at
  ),
  constraint pods_submission check ((status = 'ATTENDANCE_CONFIRMED') = (submitted_at is not null)),
  constraint pods_age_limit check (
    (age_type = 'NONE' and age_min is null and age_max is null and age_reason is null)
    or (age_reason is not null and age_reason ~ '[^[:space:]]' and (
      (age_type = 'ADULT_ONLY' and age_min is null and age_max is null)
      or (age_type = 'RANGE' and age_min is not null and age_max is not null
          and age_min >= 0 and age_min <= age_max)
    ))
  )
);

create index pods_neighborhood_list on private.pods (status, neighborhood, starts_at, id);
create index pods_list on private.pods (status, starts_at, id);
create index pods_creator_history on private.pods (created_by, created_at desc, id desc);
create index pods_organization on private.pods (organization_id);
create index pods_access on private.pods (access_id, organization_id, created_by);
create index pods_recruiting_deadline on private.pods (recruit_deadline) where status = 'RECRUITING';
create index pods_attendance_deadline on private.pods (attendance_due_at) where status = 'AWAITING_ATTENDANCE';

create table private.applications (
  id uuid primary key default gen_random_uuid(),
  pod_id uuid not null references private.pods(id) on delete restrict,
  user_id uuid not null references private.accounts(user_id) on delete restrict,
  status text not null default 'APPLIED' check (status in ('APPLIED', 'CANCELLED')),
  cancelled_at timestamptz,
  review_id uuid unique,
  review_body text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, pod_id, user_id),
  constraint applications_cancellation check ((status = 'CANCELLED') = (cancelled_at is not null)),
  constraint applications_review check (
    num_nonnulls(review_id, review_body, reviewed_at) in (0, 3)
    and (review_id is null or (status = 'APPLIED' and review_body ~ '[^[:space:]]'))
  )
);

create unique index applications_one_active
  on private.applications (pod_id, user_id) where status = 'APPLIED';
create index applications_pod on private.applications (pod_id);
create index applications_user_history on private.applications (user_id, created_at desc, id desc);

alter table private.accounts enable row level security;
alter table private.organizations enable row level security;
alter table private.organization_access enable row level security;
alter table private.pods enable row level security;
alter table private.applications enable row level security;

revoke all on table private.accounts, private.organizations, private.organization_access,
  private.pods, private.applications from public, anon, authenticated;
