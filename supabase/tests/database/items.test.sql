begin;

select plan(35);

insert into auth.users (id, email, aud, role)
values
  (
    '10111111-1111-4111-8111-111111111111',
    'items-owner-a@test.example',
    'authenticated',
    'authenticated'
  ),
  (
    '20222222-2222-4222-8222-222222222222',
    'items-owner-b@test.example',
    'authenticated',
    'authenticated'
  );

insert into notas.item_categories (id, user_id, name)
values
  (
    'aaaa0000-0000-4000-8000-000000000001',
    '10111111-1111-4111-8111-111111111111',
    '  Media  '
  ),
  (
    'bbbb0000-0000-4000-8000-000000000001',
    '20222222-2222-4222-8222-222222222222',
    'MEDIA'
  ),
  (
    'aaaa0000-0000-4000-8000-000000000002',
    '10111111-1111-4111-8111-111111111111',
    'Vacía'
  );

insert into notas.items (
  id, user_id, category_id, title, details, entry_date, rating
)
values
  (
    'aaaa0000-0000-4000-8000-000000000003',
    '10111111-1111-4111-8111-111111111111',
    'aaaa0000-0000-4000-8000-000000000001',
    'Elemento de A',
    'Detalle de A',
    '2026-11-20',
    5
  ),
  (
    'bbbb0000-0000-4000-8000-000000000003',
    '20222222-2222-4222-8222-222222222222',
    'bbbb0000-0000-4000-8000-000000000001',
    'Elemento de B',
    null,
    '2026-11-21',
    null
  );

set constraints items_category_owner_fkey immediate;

select is(
  (select name from notas.item_categories
   where id = 'aaaa0000-0000-4000-8000-000000000001'),
  'Media',
  'classification names are trimmed before saving'
);

select is(
  (select count(*)::integer from notas.item_categories
   where lower(name) = 'media'),
  2,
  'different users can use the same classification name'
);

select throws_ok(
  $$insert into notas.item_categories (user_id, name)
    values ('10111111-1111-4111-8111-111111111111', 'mEdIa')$$,
  '23505',
  'duplicate case-insensitive names are rejected for one user'
);

select throws_ok(
  $$insert into notas.items (user_id, category_id, title, entry_date)
    values (
      '10111111-1111-4111-8111-111111111111',
      'aaaa0000-0000-4000-8000-000000000001',
      '   ',
      current_date
    )$$,
  '23514',
  'a whitespace-only title is rejected'
);

select throws_ok(
  $$insert into notas.items (user_id, category_id, title, entry_date)
    values (
      '10111111-1111-4111-8111-111111111111',
      'aaaa0000-0000-4000-8000-000000000001',
      repeat('T', 201),
      current_date
    )$$,
  '23514',
  'titles longer than 200 characters are rejected'
);

select throws_ok(
  $$insert into notas.items (
      user_id, category_id, title, details, entry_date
    )
    values (
      '10111111-1111-4111-8111-111111111111',
      'aaaa0000-0000-4000-8000-000000000001',
      'Details limit',
      repeat('d', 5001),
      current_date
    )$$,
  '23514',
  'details longer than 5000 characters are rejected'
);

select throws_ok(
  $$insert into notas.items (
      user_id, category_id, title, entry_date, rating
    )
    values (
      '10111111-1111-4111-8111-111111111111',
      'aaaa0000-0000-4000-8000-000000000001',
      'Invalid rating',
      current_date,
      6
    )$$,
  '23514',
  'ratings outside the range 1 to 5 are rejected'
);

select throws_ok(
  $$insert into notas.items (user_id, category_id, title, entry_date)
    values (
      '10111111-1111-4111-8111-111111111111',
      'aaaa0000-0000-4000-8000-000000000001',
      'Invalid date',
      '2025-02-30'
    )$$,
  '22008',
  'invalid calendar dates are rejected'
);

select throws_ok(
  $$insert into notas.items (user_id, category_id, title, entry_date)
    values (
      '10111111-1111-4111-8111-111111111111',
      'bbbb0000-0000-4000-8000-000000000001',
      'Cross-owner category',
      current_date
    )$$,
  '23503',
  'an item cannot reference another user’s category'
);

select throws_ok(
  $$delete from notas.item_categories
    where id = 'aaaa0000-0000-4000-8000-000000000001'$$,
  '23503',
  'a category with items cannot be deleted'
);

select lives_ok(
  $$delete from notas.item_categories
    where id = 'aaaa0000-0000-4000-8000-000000000002'$$,
  'an empty category can be deleted'
);

select ok(
  (select relrowsecurity from pg_class
   where oid = 'notas.item_categories'::regclass),
  'classification table has row level security enabled'
);

select ok(
  (select relrowsecurity from pg_class
   where oid = 'notas.items'::regclass),
  'item table has row level security enabled'
);

select is(
  (select count(*)::integer from pg_publication_tables
   where pubname = 'supabase_realtime'
     and schemaname = 'notas'
     and tablename in ('items', 'item_categories')),
  2,
  'both content tables are in the Realtime publication'
);

select is(
  (select pubdelete from pg_publication
   where pubname = 'supabase_realtime'),
  false,
  'Postgres Changes does not publish unfiltered deletes'
);

select ok(
  exists (
    select 1 from pg_indexes
    where schemaname = 'notas'
      and indexname = 'items_category_owner_idx'
  ),
  'the composite category-owner foreign key has a supporting index'
);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'realtime'
      and tablename = 'messages'
      and policyname = 'Users can receive their own item deletion broadcasts'
      and cmd = 'SELECT'
      and roles @> array['authenticated']::name[]
      and qual like '%realtime.topic%'
  ),
  'private delete broadcasts are restricted to the authenticated owner topic'
);

select ok(
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'notas_private'
      and p.proname = 'broadcast_item_deletion'
      and p.prosecdef
      and p.proconfig @> array['search_path=pg_catalog']
  ),
  'the trigger function is secured in a non-exposed schema'
);

select is(
  has_function_privilege(
    'authenticated',
    'notas_private.broadcast_item_deletion()',
    'EXECUTE'
  ),
  false,
  'clients cannot call the trigger function as an RPC'
);

set local role authenticated;
set local request.jwt.claim.sub = '10111111-1111-4111-8111-111111111111';

select is(
  (select count(*)::bigint from notas.item_categories),
  1::bigint,
  'user A reads only their classification'
);

select is(
  (select count(*)::bigint from notas.items),
  1::bigint,
  'user A reads only their item'
);

select results_eq(
  $$insert into notas.items (user_id, category_id, title, entry_date)
    values (
      '10111111-1111-4111-8111-111111111111',
      'aaaa0000-0000-4000-8000-000000000001',
      'Created by A',
      current_date
    )
    returning title$$,
  $$values ('Created by A'::text)$$,
  'user A can create their own item'
);

select throws_ok(
  $$insert into notas.item_categories (user_id, name)
    values ('20222222-2222-4222-8222-222222222222', 'Impersonated')$$,
  '42501',
  'user A cannot insert a category for user B'
);

select is_empty(
  $$update notas.items
      set title = 'Changed by A'
      where id = 'bbbb0000-0000-4000-8000-000000000003'
      returning id$$,
  'user A cannot update user B item'
);

select is_empty(
  $$delete from notas.items
      where id = 'bbbb0000-0000-4000-8000-000000000003'
      returning id$$,
  'user A cannot delete user B item'
);

set local request.jwt.claim.sub = '20222222-2222-4222-8222-222222222222';

select is(
  (select count(*)::bigint from notas.item_categories),
  1::bigint,
  'user B reads only their classification'
);

select is(
  (select count(*)::bigint from notas.items),
  1::bigint,
  'user B reads only their item'
);

select is_empty(
  $$update notas.items
      set title = 'Changed by B'
      where id = 'aaaa0000-0000-4000-8000-000000000003'
      returning id$$,
  'user B cannot update user A item'
);

select is_empty(
  $$delete from notas.items
      where id = 'aaaa0000-0000-4000-8000-000000000003'
      returning id$$,
  'user B cannot delete user A item'
);

reset role;

delete from notas.items
where user_id = '10111111-1111-4111-8111-111111111111';
delete from notas.item_categories
where user_id = '10111111-1111-4111-8111-111111111111';
delete from notas.items
where user_id = '20222222-2222-4222-8222-222222222222';
delete from notas.item_categories
where user_id = '20222222-2222-4222-8222-222222222222';

select is(
  (select count(*)::bigint from realtime.messages
   where topic = 'notas:user:10111111-1111-4111-8111-111111111111:changes'
     and event = 'DELETE'
     and extension = 'broadcast'),
  4::bigint,
  'A deletions are broadcast only to A topic'
);

select is(
  (select count(*)::bigint from realtime.messages
   where topic = 'notas:user:20222222-2222-4222-8222-222222222222:changes'
     and event = 'DELETE'
     and extension = 'broadcast'),
  2::bigint,
  'B deletions are broadcast only to B topic'
);

set local role authenticated;
set local request.jwt.claim.sub = '10111111-1111-4111-8111-111111111111';
select set_config(
  'realtime.topic',
  'notas:user:10111111-1111-4111-8111-111111111111:changes',
  true
);

select is(
  (select count(*)::bigint from realtime.messages),
  4::bigint,
  'user A can read broadcasts on their private topic'
);

select set_config(
  'realtime.topic',
  'notas:user:20222222-2222-4222-8222-222222222222:changes',
  true
);

select is(
  (select count(*)::bigint from realtime.messages),
  0::bigint,
  'user A cannot read broadcasts on user B topic'
);

set local request.jwt.claim.sub = '20222222-2222-4222-8222-222222222222';
select set_config(
  'realtime.topic',
  'notas:user:20222222-2222-4222-8222-222222222222:changes',
  true
);

select is(
  (select count(*)::bigint from realtime.messages),
  2::bigint,
  'user B can read broadcasts on their private topic'
);

select set_config(
  'realtime.topic',
  'notas:user:10111111-1111-4111-8111-111111111111:changes',
  true
);

select is(
  (select count(*)::bigint from realtime.messages),
  0::bigint,
  'user B cannot read broadcasts on user A topic'
);

reset role;

select * from finish();
rollback;
