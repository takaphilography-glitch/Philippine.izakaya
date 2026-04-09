-- ============================================================
-- Inventory Management Migration
-- Run AFTER schema.sql and cost-migration.sql
-- ============================================================

-- storage_locations: physical storage spots (fridge, shelf, etc.)
create table if not exists storage_locations (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  name text not null,
  type text not null default 'shelf', -- 'refrigerator'|'freezer'|'shelf'|'dry_storage'
  zone text,                           -- 'kitchen'|'bar'|'storage_room'
  camera_id text,                      -- future: camera device ID for auto-capture
  created_at timestamptz not null default now()
);

alter table storage_locations enable row level security;

create policy "storage_locations: store access"
on storage_locations for all
using (store_id = (select store_id from profiles where id = auth.uid()))
with check (store_id = (select store_id from profiles where id = auth.uid()));

create index if not exists idx_storage_locations_store_id on storage_locations(store_id);

-- ----------------------------------------------------------------

-- inventory_snapshots: photo snapshots of a storage location
create table if not exists inventory_snapshots (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  storage_location_id uuid not null references storage_locations(id) on delete cascade,
  image_path text not null,            -- Supabase Storage path (or camera capture path)
  captured_at timestamptz not null default now(),
  analyzed_at timestamptz,            -- set when AI analysis completes
  status text not null default 'pending', -- 'pending'|'analyzed'|'confirmed'
  created_at timestamptz not null default now()
);

alter table inventory_snapshots enable row level security;

create policy "inventory_snapshots: store access"
on inventory_snapshots for all
using (store_id = (select store_id from profiles where id = auth.uid()))
with check (store_id = (select store_id from profiles where id = auth.uid()));

create index if not exists idx_inventory_snapshots_store_id
  on inventory_snapshots(store_id, status);
create index if not exists idx_inventory_snapshots_location
  on inventory_snapshots(storage_location_id);

-- ----------------------------------------------------------------

-- inventory_estimates: AI-estimated items per snapshot
-- Human confirms/overrides before writing to inventory_balances
create table if not exists inventory_estimates (
  id uuid primary key default gen_random_uuid(),
  snapshot_id uuid not null references inventory_snapshots(id) on delete cascade,
  detected_name text not null,                          -- what AI saw
  estimated_quantity numeric(10,3) not null,
  unit text not null,
  confidence numeric(4,3) not null check (confidence between 0 and 1),
  matched_product_id uuid references products(id) on delete set null, -- auto-matched product
  confirmed_quantity numeric(10,3),                     -- human override
  confirmed_by uuid references auth.users(id) on delete set null,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table inventory_estimates enable row level security;

create policy "inventory_estimates: store access"
on inventory_estimates for all
using (
  snapshot_id in (
    select id from inventory_snapshots
    where store_id = (select store_id from profiles where id = auth.uid())
  )
)
with check (
  snapshot_id in (
    select id from inventory_snapshots
    where store_id = (select store_id from profiles where id = auth.uid())
  )
);

create index if not exists idx_inventory_estimates_snapshot_id
  on inventory_estimates(snapshot_id);
create index if not exists idx_inventory_estimates_product_id
  on inventory_estimates(matched_product_id);

-- ----------------------------------------------------------------

-- inventory_balances: current confirmed stock per product
-- updated when estimates are confirmed
create table if not exists inventory_balances (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  storage_location_id uuid references storage_locations(id) on delete set null,
  quantity numeric(10,3) not null default 0 check (quantity >= 0),
  unit text not null,
  safety_stock numeric(10,3) not null default 0,
  updated_at timestamptz not null default now(),
  unique (store_id, product_id)
);

alter table inventory_balances enable row level security;

create policy "inventory_balances: store access"
on inventory_balances for all
using (store_id = (select store_id from profiles where id = auth.uid()))
with check (store_id = (select store_id from profiles where id = auth.uid()));

create index if not exists idx_inventory_balances_store_id on inventory_balances(store_id);
create index if not exists idx_inventory_balances_product_id on inventory_balances(product_id);
