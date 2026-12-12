create schema if not exists mall_tour;
revoke all on schema mall_tour from public;

create table mall_tour.members (
  user_id uuid primary key default gen_random_uuid(),
  name text not null unique check (name in ('Guille', 'Lu')),
  email text unique check (email = lower(btrim(email)) and length(email) between 3 and 254),
  favorite_mall text check (favorite_mall ~ '^[a-z0-9-]{1,70}$'),
  activation_hash text,
  activation_expires_at timestamptz,
  password_hash text,
  failures_window timestamptz not null default now(),
  failures integer not null default 0
);
insert into mall_tour.members (name) values ('Guille'), ('Lu');

create table mall_tour.sessions (
  token_hash text primary key,
  member_id uuid not null references mall_tour.members(user_id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '14 days')
);
create index on mall_tour.sessions (member_id, expires_at);

create table mall_tour.settings (
  id boolean primary key default true check (id),
  start_date date check (start_date >= date '2000-01-01'),
  next_mall text check (next_mall ~ '^[a-z0-9-]{1,70}$'),
  blind_reviews boolean not null default true
);
insert into mall_tour.settings (id) values (true);

create table mall_tour.visits (
  id uuid primary key default gen_random_uuid(),
  mall_id text not null check (mall_id ~ '^[a-z0-9-]{1,70}$'),
  visited_on date not null check (visited_on >= date '2000-01-01'),
  author uuid not null references mall_tour.members(user_id),
  food text not null default '' check (length(food) <= 3000),
  activities text not null default '' check (length(activities) <= 3000),
  transport numeric(10,2) check (transport >= 0),
  meals numeric(10,2) check (meals >= 0),
  entertainment numeric(10,2) check (entertainment >= 0),
  highlight text not null default '' check (length(highlight) <= 3000),
  anecdote text not null default '' check (length(anecdote) <= 3000),
  would_return boolean,
  deleted boolean not null default false,
  created_at timestamptz not null default now()
);
create index on mall_tour.visits (mall_id);

create table mall_tour.reviews (
  mall_id text not null check (mall_id ~ '^[a-z0-9-]{1,70}$'),
  author uuid not null references mall_tour.members(user_id),
  scores smallint[] not null check (
    array_ndims(scores) = 1 and array_lower(scores, 1) = 1 and cardinality(scores) = 10
    and array_position(scores, null::smallint) is null and 1 <= all(scores) and 10 >= all(scores)
  ),
  opinion text not null default '' check (length(opinion) <= 4000),
  best text not null default '' check (length(best) <= 1500),
  worst text not null default '' check (length(worst) <= 1500),
  overrated boolean,
  created_at timestamptz not null default now(),
  primary key (mall_id, author)
);

create table mall_tour.photos (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references mall_tour.visits(id) on delete cascade,
  author uuid not null references mall_tour.members(user_id),
  path text generated always as (visit_id::text || '/' || author::text || '/' || id::text || '.jpg') stored unique,
  caption text not null default '' check (length(caption) <= 400),
  image bytea not null check (octet_length(image) between 3 and 3145728),
  created_at timestamptz not null default now()
);
create index on mall_tour.photos (visit_id);
