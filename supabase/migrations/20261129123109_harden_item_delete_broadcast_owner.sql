-- Defense in depth for the private per-owner delete broadcast trigger.
create or replace function notas_private.broadcast_item_deletion()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  actor_id uuid := (select auth.uid());
begin
  if actor_id is not null and actor_id <> old.user_id then
    raise insufficient_privilege
      using message = 'Not authorized to broadcast this deletion.';
  end if;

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
  exception
    when others then
      -- Do not make an otherwise valid delete fail because Realtime is unavailable.
      raise warning 'Realtime item-deletion broadcast failed.';
  end;

  return old;
end;
$$;
