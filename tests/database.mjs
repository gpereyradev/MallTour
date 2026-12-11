import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const db = await PGlite.create()
const g = '00000000-0000-0000-0000-000000000001'
const l = '00000000-0000-0000-0000-000000000002'
const other = '00000000-0000-0000-0000-000000000003'
const photo = '00000000-0000-0000-0000-000000000004'
const points = 'array[10,10,10,10,10,10,10,10,10,10]::smallint[]'

await db.exec(`
  create role anon;
  create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
  create schema storage;
  create table storage.buckets (id text, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema auth, storage to anon, authenticated;
  grant select, insert, delete on storage.objects to authenticated;
  insert into auth.users values ('${g}'), ('${l}'), ('${other}');
`)
await db.exec(await readFile(new URL('../supabase/migrations/202612110001_mall_tour.sql', import.meta.url), 'utf8'))
await db.exec(`insert into public.tour_members values ('${g}', 'Guille', null), ('${l}', 'Lu', null)`)

async function actor(id, role = 'authenticated') {
  await db.exec(`reset role; set role ${role}; select set_config('request.jwt.claim.sub', '${id}', false);`)
}
async function rows(sql) {
  return (await db.query(sql)).rows
}

await actor('', 'anon')
await assert.rejects(rows('select * from public.visits'), /permission denied/)
await assert.rejects(rows('select public.archive_visit(gen_random_uuid())'), /permission denied/)
await actor(other)
assert.equal((await rows('select * from public.tour_members')).length, 0)
await assert.rejects(rows("insert into public.visits (mall_id, visited_on) values ('larcomar','2026-12-11')"), /row-level security/)

await actor(g)
const [{ id }] = await rows("insert into public.visits (mall_id, visited_on) values ('larcomar','2026-12-11') returning id")
await assert.rejects(rows("insert into public.reviews (mall_id,scores) values ('larcomar',array[1,2]::smallint[])"), /check constraint/)
await rows(`insert into public.reviews (mall_id,author,scores) values ('larcomar','${g}',${points}) on conflict (mall_id,author) do update set scores = excluded.scores returning mall_id`)
const [{ path }] = await rows(`insert into public.memory_photos (id,visit_id) values ('${photo}','${id}') returning path`)
await rows(`insert into storage.objects values ('mall-tour-memories','${path}')`)

await actor(l)
assert.equal((await rows('select * from public.visits')).length, 1)
assert.equal((await rows('select * from public.reviews')).length, 0)
assert.equal((await rows('select * from storage.objects')).length, 1)
assert.equal((await rows('delete from storage.objects returning name')).length, 0)
await assert.rejects(rows(`insert into public.reviews (mall_id,author,scores) values ('larcomar','${g}',${points})`), /row-level security/)
await rows(`insert into public.reviews (mall_id,author,scores) values ('larcomar','${l}',${points}) returning mall_id`)
assert.equal((await rows('select * from public.reviews')).length, 2)
assert.equal((await rows(`update public.reviews set scores = ${points} where author = '${g}' returning author`)).length, 0)
await db.exec("update public.tour_settings set blind_reviews = false; delete from public.reviews where author = auth.uid();")
assert.equal((await rows('select * from public.reviews')).length, 1)

await actor(other)
assert.equal((await rows('select * from public.visits')).length, 0)
assert.equal((await rows('select * from storage.objects')).length, 0)
assert.equal((await rows('select * from public.reviews')).length, 0)
await assert.rejects(rows(`select public.archive_visit('${id}')`), /Acceso restringido/)

await actor(l)
await rows(`select public.archive_visit('${id}')`)
assert.equal((await rows('select id from public.visits where not deleted')).length, 0)
assert.equal((await rows('delete from storage.objects returning name')).length, 1)
assert.equal((await rows('delete from public.memory_photos returning id')).length, 1)
await rows('select public.purge_archived_visits()')
assert.equal((await rows('select id from public.visits')).length, 0)
await db.close()
console.log('RLS verificado para anónimo, externos, Guille y Lu; reseñas, almacenamiento y borrado.')
