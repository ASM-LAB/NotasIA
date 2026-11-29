-- Supporting index for the composite category-owner foreign key.
create index items_category_owner_idx
  on notas.items (category_id, user_id);
