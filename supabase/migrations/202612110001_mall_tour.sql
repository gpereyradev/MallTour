begin;

create table public.tour_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null unique check (name in ('Guille', 'Lu')),
  favorite_mall text check (favorite_mall ~ '^[a-z0-9-]{1,70}$')
);

create table public.tour_settings (
  id boolean primary key default true check (id),
  start_date date,
  next_mall text check (next_mall ~ '^[a-z0-9-]{1,70}$'),
  blind_reviews boolean not null default true
);
insert into public.tour_settings (id) values (true);

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  mall_id text not null check (mall_id ~ '^[a-z0-9-]{1,70}$'),
  visited_on date not null check (visited_on >= date '2000-01-01'),
  author uuid not null default auth.uid() references public.tour_members(user_id),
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
create index visits_mall on public.visits (mall_id) where not deleted;

create table public.reviews (
  mall_id text not null check (mall_id ~ '^[a-z0-9-]{1,70}$'),
  author uuid not null default auth.uid() references public.tour_members(user_id),
  scores smallint[] not null check (
    array_ndims(scores) = 1 and array_lower(scores, 1) = 1 and cardinality(scores) = 10
    and array_position(scores, null::smallint) is null
    and 1 <= all(scores) and 10 >= all(scores)
  ),
  opinion text not null default '' check (length(opinion) <= 4000),
  best text not null default '' check (length(best) <= 1500),
  worst text not null default '' check (length(worst) <= 1500),
  overrated boolean,
  created_at timestamptz not null default now(),
  primary key (mall_id, author)
);

create table public.memory_photos (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references public.visits(id) on delete cascade,
  author uuid not null default auth.uid() references public.tour_members(user_id),
  path text generated always as (visit_id::text || '/' || author::text || '/' || id::text || '.jpg') stored unique,
  caption text not null default '' check (length(caption) <= 400),
  created_at timestamptz not null default now()
);
create index memory_photos_visit on public.memory_photos (visit_id);

create function public.is_tour_member()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.tour_members where user_id = (select auth.uid())) $$;

-- The caller can learn only whether their own submission unlocks the other review.
create function public.can_read_partner_review(target_mall text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_tour_member() and (
    exists (select 1 from public.tour_settings where id and not blind_reviews)
    or exists (select 1 from public.reviews where mall_id = target_mall and author = (select auth.uid()))
  )
$$;

create function public.archive_visit(target_visit uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_tour_member() then raise exception 'Acceso restringido' using errcode = '42501'; end if;
  update public.visits
  set deleted = true, food = '', activities = '', transport = null, meals = null,
    entertainment = null, highlight = '', anecdote = '', would_return = null
  where id = target_visit and not deleted;
end;
$$;

create function public.purge_archived_visits()
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_tour_member() then raise exception 'Acceso restringido' using errcode = '42501'; end if;
  delete from public.visits as visit
  where visit.deleted and not exists (select 1 from public.memory_photos where visit_id = visit.id);
end;
$$;

revoke all on function public.is_tour_member(), public.can_read_partner_review(text), public.archive_visit(uuid), public.purge_archived_visits() from public, anon, authenticated;
grant execute on function public.is_tour_member(), public.can_read_partner_review(text), public.archive_visit(uuid), public.purge_archived_visits() to authenticated;

alter table public.tour_members enable row level security;
alter table public.tour_settings enable row level security;
alter table public.visits enable row level security;
alter table public.reviews enable row level security;
alter table public.memory_photos enable row level security;

revoke all on public.tour_members, public.tour_settings, public.visits, public.reviews, public.memory_photos from public, anon, authenticated;
grant select on public.tour_members, public.tour_settings, public.visits, public.reviews, public.memory_photos to authenticated;
grant update (favorite_mall) on public.tour_members to authenticated;
grant update (start_date, next_mall, blind_reviews) on public.tour_settings to authenticated;
grant insert (mall_id, visited_on, food, activities, transport, meals, entertainment, highlight, anecdote, would_return)
  on public.visits to authenticated;
grant update (visited_on, food, activities, transport, meals, entertainment, highlight, anecdote, would_return)
  on public.visits to authenticated;
grant insert (mall_id, author, scores, opinion, best, worst, overrated) on public.reviews to authenticated;
grant update (mall_id, author, scores, opinion, best, worst, overrated) on public.reviews to authenticated;
grant delete on public.reviews to authenticated;
grant insert (id, visit_id, caption), update (caption) on public.memory_photos to authenticated;
grant delete on public.memory_photos to authenticated;

create policy members_read on public.tour_members for select to authenticated using ((select public.is_tour_member()));
create policy member_updates_own on public.tour_members for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy settings_read on public.tour_settings for select to authenticated using ((select public.is_tour_member()));
create policy settings_update on public.tour_settings for update to authenticated using ((select public.is_tour_member())) with check ((select public.is_tour_member()));

create policy visits_read on public.visits for select to authenticated using ((select public.is_tour_member()));
create policy visits_insert on public.visits for insert to authenticated with check ((select public.is_tour_member()) and author = (select auth.uid()) and not deleted);
create policy visits_update on public.visits for update to authenticated using ((select public.is_tour_member()) and not deleted) with check ((select public.is_tour_member()) and not deleted);

create policy reviews_read on public.reviews for select to authenticated using (
  (select public.is_tour_member()) and (author = (select auth.uid()) or public.can_read_partner_review(mall_id))
);
create policy reviews_insert on public.reviews for insert to authenticated with check (
  (select public.is_tour_member()) and author = (select auth.uid())
  and exists (select 1 from public.visits where visits.mall_id = reviews.mall_id and not visits.deleted)
);
create policy reviews_update on public.reviews for update to authenticated using (
  (select public.is_tour_member()) and author = (select auth.uid())
) with check (
  (select public.is_tour_member()) and author = (select auth.uid())
  and exists (select 1 from public.visits where visits.mall_id = reviews.mall_id and not visits.deleted)
);
create policy reviews_delete on public.reviews for delete to authenticated using ((select public.is_tour_member()) and author = (select auth.uid()));

create policy photos_read on public.memory_photos for select to authenticated using ((select public.is_tour_member()));
create policy photos_insert on public.memory_photos for insert to authenticated with check (
  (select public.is_tour_member()) and author = (select auth.uid())
  and exists (select 1 from public.visits where id = visit_id and not deleted)
);
create policy photos_update on public.memory_photos for update to authenticated using ((select public.is_tour_member()) and author = (select auth.uid()))
  with check ((select public.is_tour_member()) and author = (select auth.uid()));
create policy photos_delete on public.memory_photos for delete to authenticated using (
  (select public.is_tour_member()) and (author = (select auth.uid()) or exists (select 1 from public.visits where id = visit_id and deleted))
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mall-tour-memories', 'mall-tour-memories', false, 8388608, array['image/jpeg']);

create policy mall_memories_read on storage.objects for select to authenticated using (
  bucket_id = 'mall-tour-memories' and (select public.is_tour_member())
  and exists (select 1 from public.memory_photos as photo where photo.path = name)
);
create policy mall_memories_upload on storage.objects for insert to authenticated with check (
  bucket_id = 'mall-tour-memories' and (select public.is_tour_member())
  and exists (
    select 1 from public.memory_photos as photo join public.visits as visit on visit.id = photo.visit_id
    where photo.path = name and photo.author = (select auth.uid()) and not visit.deleted
  )
);
create policy mall_memories_delete on storage.objects for delete to authenticated using (
  bucket_id = 'mall-tour-memories' and (select public.is_tour_member())
  and exists (
    select 1 from public.memory_photos as photo join public.visits as visit on visit.id = photo.visit_id
    where photo.path = name and (photo.author = (select auth.uid()) or visit.deleted)
  )
);

commit;
