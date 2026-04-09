-- ============================================================
-- OrderSync DB Schema
-- ============================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ============================================================
-- stores
-- ============================================================
create table if not exists stores (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  country text not null default 'Philippines',
  currency text not null default 'PHP',
  timezone text not null default 'Asia/Manila',
  created_at timestamptz not null default now()
);

alter table stores enable row level security;

create policy "stores: authenticated read" on stores
  for select using (auth.role() = 'authenticated');

-- ============================================================
-- profiles
-- ============================================================
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'staff' check (role in ('owner', 'manager', 'staff')),
  store_id uuid references stores(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;

create policy "profiles: own read" on profiles
  for select using (auth.uid() = id);

create policy "profiles: own update" on profiles
  for update using (auth.uid() = id);

-- Auto-create profile on signup
create or replace function handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();

-- ============================================================
-- suppliers
-- ============================================================
create table if not exists suppliers (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references stores(id) on delete cascade not null,
  name text not null,
  category text not null default 'others' check (category in ('vegetables', 'meat', 'alcohol', 'others')),
  integration_type text not null default 'manual' check (integration_type in ('csv', 'api', 'manual')),
  api_enabled boolean not null default false,
  csv_enabled boolean not null default true,
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now()
);

alter table suppliers enable row level security;

create policy "suppliers: store read" on suppliers
  for select using (
    store_id in (select store_id from profiles where id = auth.uid())
  );
create policy "suppliers: store insert" on suppliers
  for insert with check (
    store_id in (select store_id from profiles where id = auth.uid())
  );
create policy "suppliers: store update" on suppliers
  for update using (
    store_id in (select store_id from profiles where id = auth.uid())
  );
create policy "suppliers: store delete" on suppliers
  for delete using (
    store_id in (select store_id from profiles where id = auth.uid())
  );

-- ============================================================
-- products
-- ============================================================
create table if not exists products (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references stores(id) on delete cascade not null,
  internal_name text not null,
  category text not null default '',
  default_unit text not null default 'kg',
  created_at timestamptz not null default now()
);

alter table products enable row level security;

create policy "products: store read" on products
  for select using (store_id in (select store_id from profiles where id = auth.uid()));
create policy "products: store insert" on products
  for insert with check (store_id in (select store_id from profiles where id = auth.uid()));
create policy "products: store update" on products
  for update using (store_id in (select store_id from profiles where id = auth.uid()));
create policy "products: store delete" on products
  for delete using (store_id in (select store_id from profiles where id = auth.uid()));

-- ============================================================
-- supplier_products (mapping)
-- ============================================================
create table if not exists supplier_products (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references stores(id) on delete cascade not null,
  supplier_id uuid references suppliers(id) on delete cascade not null,
  product_id uuid references products(id) on delete cascade not null,
  supplier_product_name text not null,
  supplier_sku text,
  unit text not null default 'kg',
  created_at timestamptz not null default now(),
  unique (supplier_id, supplier_product_name)
);

alter table supplier_products enable row level security;

create policy "supplier_products: store read" on supplier_products
  for select using (store_id in (select store_id from profiles where id = auth.uid()));
create policy "supplier_products: store insert" on supplier_products
  for insert with check (store_id in (select store_id from profiles where id = auth.uid()));
create policy "supplier_products: store update" on supplier_products
  for update using (store_id in (select store_id from profiles where id = auth.uid()));
create policy "supplier_products: store delete" on supplier_products
  for delete using (store_id in (select store_id from profiles where id = auth.uid()));

-- ============================================================
-- purchase_orders
-- ============================================================
create table if not exists purchase_orders (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references stores(id) on delete cascade not null,
  supplier_id uuid references suppliers(id) on delete cascade not null,
  order_reference_no text,
  order_date date not null,
  delivery_date date not null,
  status text not null default 'ordered' check (status in ('draft', 'ordered', 'delivered', 'partial', 'cancelled')),
  created_at timestamptz not null default now()
);

alter table purchase_orders enable row level security;

create policy "purchase_orders: store read" on purchase_orders
  for select using (store_id in (select store_id from profiles where id = auth.uid()));
create policy "purchase_orders: store insert" on purchase_orders
  for insert with check (store_id in (select store_id from profiles where id = auth.uid()));
create policy "purchase_orders: store update" on purchase_orders
  for update using (store_id in (select store_id from profiles where id = auth.uid()));
create policy "purchase_orders: store delete" on purchase_orders
  for delete using (store_id in (select store_id from profiles where id = auth.uid()));

-- ============================================================
-- purchase_order_items
-- ============================================================
create table if not exists purchase_order_items (
  id uuid primary key default uuid_generate_v4(),
  purchase_order_id uuid references purchase_orders(id) on delete cascade not null,
  supplier_product_id uuid references supplier_products(id) on delete restrict not null,
  ordered_quantity numeric(10, 2) not null,
  unit text not null,
  created_at timestamptz not null default now()
);

alter table purchase_order_items enable row level security;

create policy "purchase_order_items: read via order" on purchase_order_items
  for select using (
    purchase_order_id in (
      select id from purchase_orders
      where store_id in (select store_id from profiles where id = auth.uid())
    )
  );
create policy "purchase_order_items: insert via order" on purchase_order_items
  for insert with check (
    purchase_order_id in (
      select id from purchase_orders
      where store_id in (select store_id from profiles where id = auth.uid())
    )
  );
create policy "purchase_order_items: update via order" on purchase_order_items
  for update using (
    purchase_order_id in (
      select id from purchase_orders
      where store_id in (select store_id from profiles where id = auth.uid())
    )
  );
create policy "purchase_order_items: delete via order" on purchase_order_items
  for delete using (
    purchase_order_id in (
      select id from purchase_orders
      where store_id in (select store_id from profiles where id = auth.uid())
    )
  );

-- ============================================================
-- deliveries
-- ============================================================
create table if not exists deliveries (
  id uuid primary key default uuid_generate_v4(),
  store_id uuid references stores(id) on delete cascade not null,
  purchase_order_id uuid references purchase_orders(id) on delete cascade not null unique,
  checked_by uuid references auth.users(id) on delete set null,
  checked_at timestamptz,
  notes text,
  overall_status text not null default 'pending' check (overall_status in ('pending', 'matched', 'shortage', 'excess', 'issue')),
  created_at timestamptz not null default now()
);

alter table deliveries enable row level security;

create policy "deliveries: store read" on deliveries
  for select using (store_id in (select store_id from profiles where id = auth.uid()));
create policy "deliveries: store insert" on deliveries
  for insert with check (store_id in (select store_id from profiles where id = auth.uid()));
create policy "deliveries: store update" on deliveries
  for update using (store_id in (select store_id from profiles where id = auth.uid()));
create policy "deliveries: store delete" on deliveries
  for delete using (store_id in (select store_id from profiles where id = auth.uid()));

-- ============================================================
-- delivery_items
-- ============================================================
create table if not exists delivery_items (
  id uuid primary key default uuid_generate_v4(),
  delivery_id uuid references deliveries(id) on delete cascade not null,
  purchase_order_item_id uuid references purchase_order_items(id) on delete cascade not null,
  delivered_quantity numeric(10, 2),
  difference numeric(10, 2),
  status text not null default 'pending' check (status in ('pending', 'matched', 'shortage', 'excess', 'issue')),
  note text,
  created_at timestamptz not null default now(),
  unique (delivery_id, purchase_order_item_id)
);

alter table delivery_items enable row level security;

create policy "delivery_items: read via delivery" on delivery_items
  for select using (
    delivery_id in (
      select id from deliveries
      where store_id in (select store_id from profiles where id = auth.uid())
    )
  );
create policy "delivery_items: insert via delivery" on delivery_items
  for insert with check (
    delivery_id in (
      select id from deliveries
      where store_id in (select store_id from profiles where id = auth.uid())
    )
  );
create policy "delivery_items: update via delivery" on delivery_items
  for update using (
    delivery_id in (
      select id from deliveries
      where store_id in (select store_id from profiles where id = auth.uid())
    )
  );
create policy "delivery_items: delete via delivery" on delivery_items
  for delete using (
    delivery_id in (
      select id from deliveries
      where store_id in (select store_id from profiles where id = auth.uid())
    )
  );

-- ============================================================
-- delivery_photos
-- ============================================================
create table if not exists delivery_photos (
  id uuid primary key default uuid_generate_v4(),
  delivery_id uuid references deliveries(id) on delete cascade not null,
  storage_path text not null,
  file_name text not null,
  created_at timestamptz not null default now()
);

alter table delivery_photos enable row level security;

create policy "delivery_photos: read via delivery" on delivery_photos
  for select using (
    delivery_id in (
      select id from deliveries
      where store_id in (select store_id from profiles where id = auth.uid())
    )
  );
create policy "delivery_photos: insert via delivery" on delivery_photos
  for insert with check (
    delivery_id in (
      select id from deliveries
      where store_id in (select store_id from profiles where id = auth.uid())
    )
  );
create policy "delivery_photos: delete via delivery" on delivery_photos
  for delete using (
    delivery_id in (
      select id from deliveries
      where store_id in (select store_id from profiles where id = auth.uid())
    )
  );

-- ============================================================
-- Indexes
-- ============================================================
create index if not exists idx_purchase_orders_delivery_date on purchase_orders(delivery_date);
create index if not exists idx_purchase_orders_store_id on purchase_orders(store_id);
create index if not exists idx_purchase_orders_supplier_id on purchase_orders(supplier_id);
create index if not exists idx_purchase_order_items_order_id on purchase_order_items(purchase_order_id);
create index if not exists idx_deliveries_purchase_order_id on deliveries(purchase_order_id);
create index if not exists idx_delivery_items_delivery_id on delivery_items(delivery_id);
create index if not exists idx_delivery_photos_delivery_id on delivery_photos(delivery_id);
create index if not exists idx_supplier_products_supplier_id on supplier_products(supplier_id);

-- ============================================================
-- AI Suggestions Table
-- ============================================================

create table if not exists ai_suggestions (
  id uuid primary key default gen_random_uuid(),
  delivery_id uuid not null references deliveries(id) on delete cascade,
  photo_id uuid references delivery_photos(id) on delete set null,
  suggestion_json jsonb not null default '[]',
  model_used text,
  created_at timestamptz not null default now()
);

alter table ai_suggestions enable row level security;

create policy "ai_suggestions: store access"
on ai_suggestions for all
using (
  delivery_id in (
    select d.id from deliveries d
    join purchase_orders po on po.id = d.purchase_order_id
    where po.store_id = (select store_id from profiles where id = auth.uid())
  )
)
with check (
  delivery_id in (
    select d.id from deliveries d
    join purchase_orders po on po.id = d.purchase_order_id
    where po.store_id = (select store_id from profiles where id = auth.uid())
  )
);

create index if not exists idx_ai_suggestions_delivery_id on ai_suggestions(delivery_id);
