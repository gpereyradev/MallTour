alter table mall_tour.members add column if not exists
  email text unique check (email = lower(btrim(email)) and length(email) between 3 and 254);
