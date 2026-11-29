-- SPEC 03, Step 5: keep row events owner-filtered and route deletes through
-- private, owner-specific Broadcast topics. Postgres Changes DELETE events
-- cannot be protected with the row's RLS policy.

-- Publish only operations that Postgres Changes can safely filter by user_id.
-- Deletes are delivered through the private Broadcast triggers below.
alter publication supabase_realtime set (publish = 'insert, update');
alter publication supabase_realtime
  add table notas.item_categories, notas.items;

create schema notas_private;
revoke all on schema notas_private from public, anon, authenticated, service_role;

create policy "Users can receive their own item deletion broadcasts"
  on realtime.messages
  for select
  to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and (select realtime.topic()) =
      ('notas:user:' || (select auth.uid())::text || ':changes')
  );

create function notas_private.broadcast_item_deletion()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  perform realtime.send(
    payload => pg_catalog.jsonb_build_object(
      'id', old.id,
      'table', tg_table_name
    ),
    event => 'DELETE',
    topic => 'notas:user:' || old.user_id::text || ':changes',
    private => true
  );

  return old;
exception
  when others then
    -- Do not make an otherwise valid delete fail because Realtime is unavailable.
    raise warning 'Realtime item-deletion broadcast failed.';
    return old;
end;
$$;

revoke all on function notas_private.broadcast_item_deletion()
  from public, anon, authenticated, service_role;

create trigger broadcast_item_category_deletion
  after delete on notas.item_categories
  for each row
  execute function notas_private.broadcast_item_deletion();

create trigger broadcast_item_deletion
  after delete on notas.items
  for each row
  execute function notas_private.broadcast_item_deletion();
