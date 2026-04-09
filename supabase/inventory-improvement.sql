-- ============================================================
-- Inventory Accuracy Improvement Migration
-- Run AFTER inventory-migration.sql
-- ============================================================

-- 1. products: add default_safety_stock so new balances can inherit it
alter table products
  add column if not exists default_safety_stock numeric(10,3) not null default 0;

-- 2. inventory_balances: track AI confidence + when stock was physically counted
alter table inventory_balances
  add column if not exists confidence numeric(4,3) default null
    check (confidence is null or (confidence between 0 and 1)),
  add column if not exists last_counted_at timestamptz default null;

-- 3. unit_conversions: static reference table for unit normalization
create table if not exists unit_conversions (
  from_unit text not null,
  to_unit   text not null,
  factor    numeric(15,6) not null,  -- multiply from_unit qty by factor → to_unit qty
  primary key (from_unit, to_unit)
);

alter table unit_conversions enable row level security;

-- Public read — no sensitive data
create policy "unit_conversions: public read"
  on unit_conversions for select using (true);

insert into unit_conversions (from_unit, to_unit, factor) values
  -- weight
  ('g',  'kg',  0.001),
  ('kg', 'g',   1000),
  ('mg', 'g',   0.001),
  ('g',  'mg',  1000),
  ('mg', 'kg',  0.000001),
  ('kg', 'mg',  1000000),
  -- volume
  ('mL', 'L',   0.001),
  ('L',  'mL',  1000),
  ('ml', 'L',   0.001),
  ('L',  'ml',  1000),
  ('ml', 'mL',  1),
  ('mL', 'ml',  1),
  ('cc', 'mL',  1),
  ('mL', 'cc',  1),
  ('cc', 'L',   0.001),
  ('L',  'cc',  1000),
  -- count aliases (no conversion, just normalize)
  ('本', '本',  1),
  ('個', '個',  1),
  ('袋', '袋',  1),
  ('箱', '箱',  1)
on conflict do nothing;

-- 4. Index for faster product name matching in AI route
create index if not exists idx_products_internal_name
  on products using gin (to_tsvector('simple', internal_name));
