-- SPEC 03: Elementos y clasificaciones.
-- This migration creates new objects only; it does not alter or remove existing data.

create schema notas;

create table notas.item_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  constraint item_categories_name_length check (char_length(name) between 1 and 100),
  constraint item_categories_name_trimmed check (name = btrim(name)),
  constraint item_categories_id_user_id_key unique (id, user_id)
);

create function notas.trim_item_category_name()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.name := btrim(new.name);
  return new;
end;
$$;

create trigger trim_item_category_name
before insert or update of name on notas.item_categories
for each row
execute function notas.trim_item_category_name();

create function notas.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

create trigger set_item_categories_updated_at
before update on notas.item_categories
for each row
execute function notas.set_updated_at();

create unique index item_categories_user_name_lower_uidx
  on notas.item_categories (user_id, lower(name));

create table notas.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid not null,
  title text not null,
  details text,
  entry_date date not null,
  rating smallint,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  constraint items_category_owner_fkey
    foreign key (category_id, user_id)
    references notas.item_categories (id, user_id)
    on delete no action
    deferrable initially deferred,
  constraint items_title_valid
    check (char_length(title) between 1 and 200 and btrim(title) <> ''),
  constraint items_details_length
    check (details is null or char_length(details) <= 5000),
  constraint items_rating_range
    check (rating is null or rating between 1 and 5)
);

create trigger set_items_updated_at
before update on notas.items
for each row
execute function notas.set_updated_at();

create index items_user_entry_created_id_idx
  on notas.items (user_id, entry_date desc, created_at desc, id desc);

create index items_user_category_entry_created_id_idx
  on notas.items (user_id, category_id, entry_date desc, created_at desc, id desc);

alter table notas.item_categories enable row level security;
alter table notas.items enable row level security;

create policy "Users can select their own item categories"
  on notas.item_categories for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own item categories"
  on notas.item_categories for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own item categories"
  on notas.item_categories for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own item categories"
  on notas.item_categories for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can select their own items"
  on notas.items for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own items"
  on notas.items for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own items"
  on notas.items for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own items"
  on notas.items for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- The custom schema is exposed only to signed-in clients and the server role.
revoke all on schema notas from public, anon, authenticated, service_role;
grant usage on schema notas to authenticated, service_role;

revoke all on table notas.item_categories from public, anon, authenticated, service_role;
revoke all on table notas.items from public, anon, authenticated, service_role;

grant select, delete on table notas.item_categories to authenticated;
grant insert (user_id, name) on table notas.item_categories to authenticated;
grant update (name) on table notas.item_categories to authenticated;

grant select, delete on table notas.items to authenticated;
grant insert (user_id, category_id, title, details, entry_date, rating)
  on table notas.items to authenticated;
grant update (category_id, title, details, entry_date, rating)
  on table notas.items to authenticated;

grant all on table notas.item_categories, notas.items to service_role;

-- Trigger-only functions are not callable through the Data API.
revoke all on function notas.trim_item_category_name() from public, anon, authenticated, service_role;
revoke all on function notas.set_updated_at() from public, anon, authenticated, service_role;
