-- ============================================================
-- Cost Management Migration
-- Run AFTER schema.sql
-- ============================================================

-- ingredient_prices: price history per product/supplier
create table if not exists ingredient_prices (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  supplier_id uuid references suppliers(id) on delete set null,
  unit_cost numeric(10,2) not null check (unit_cost >= 0),
  unit text not null,
  effective_date date not null default current_date,
  source_type text not null default 'manual', -- 'manual' | 'csv' | 'api'
  created_at timestamptz not null default now()
);

alter table ingredient_prices enable row level security;

create policy "ingredient_prices: store access"
on ingredient_prices for all
using (store_id = (select store_id from profiles where id = auth.uid()))
with check (store_id = (select store_id from profiles where id = auth.uid()));

create index if not exists idx_ingredient_prices_store_product
  on ingredient_prices(store_id, product_id, effective_date desc);
create index if not exists idx_ingredient_prices_effective_date
  on ingredient_prices(store_id, effective_date desc);

-- ----------------------------------------------------------------

-- menu_items: dishes/products offered for sale
create table if not exists menu_items (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  name text not null,
  category text not null default 'other',
  sale_price numeric(10,2) not null check (sale_price >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table menu_items enable row level security;

create policy "menu_items: store access"
on menu_items for all
using (store_id = (select store_id from profiles where id = auth.uid()))
with check (store_id = (select store_id from profiles where id = auth.uid()));

create index if not exists idx_menu_items_store_id on menu_items(store_id);

-- ----------------------------------------------------------------

-- menu_item_ingredients: ingredient composition per menu item
create table if not exists menu_item_ingredients (
  id uuid primary key default gen_random_uuid(),
  menu_item_id uuid not null references menu_items(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  quantity numeric(10,3) not null check (quantity > 0),
  unit text not null,
  created_at timestamptz not null default now(),
  unique (menu_item_id, product_id)
);

alter table menu_item_ingredients enable row level security;

create policy "menu_item_ingredients: store access"
on menu_item_ingredients for all
using (
  menu_item_id in (
    select id from menu_items
    where store_id = (select store_id from profiles where id = auth.uid())
  )
)
with check (
  menu_item_id in (
    select id from menu_items
    where store_id = (select store_id from profiles where id = auth.uid())
  )
);

create index if not exists idx_menu_item_ingredients_menu_id
  on menu_item_ingredients(menu_item_id);
create index if not exists idx_menu_item_ingredients_product_id
  on menu_item_ingredients(product_id);
