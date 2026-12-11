-- Ejecutar en el SQL Editor después de crear las dos cuentas en Authentication → Users.
-- Reemplazar ambos correos antes de ejecutar. El script falla si no encuentra alguna cuenta.
do $$
declare
  guille_id uuid := (select id from auth.users where lower(email) = lower('GUILLE@REEMPLAZAR.invalid'));
  lu_id uuid := (select id from auth.users where lower(email) = lower('LU@REEMPLAZAR.invalid'));
begin
  if guille_id is null or lu_id is null or guille_id = lu_id then
    raise exception 'Primero debes crear dos cuentas distintas en Supabase Auth';
  end if;
  insert into public.tour_members (user_id, name) values (guille_id, 'Guille'), (lu_id, 'Lu')
    on conflict (user_id) do nothing;
end $$;
