-- ============================================================================
-- LabStock — Initial PostgreSQL Schema, RLS Policies, Triggers & Atomic RPCs
-- Target: Supabase PostgreSQL 15+
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Utility Trigger Functions
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.prevent_received_plan_mutation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.status = 'RECEIVED' then
    raise exception 'Rencana belanja yang sudah berstatus RECEIVED tidak dapat diubah kembali';
  end if;
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. Table: public.products
-- ----------------------------------------------------------------------------

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  sku text,
  brand_supplier text,
  category text not null check (
    category in ('Consumable', 'Chemical', 'Medium', 'Others')
  ),
  storage_temp text not null check (
    storage_temp in (
      'Suhu Ruang (15–25°C)',
      'Suhu Pendingin / Chiller (2–8°C)',
      'Freezer (-20°C)',
      'Deep Freezer (-80°C)'
    )
  ),
  storage_notes text,
  unit text not null check (
    unit in ('pcs', 'box', 'pack', 'botol', 'mL', 'gram', 'liter')
  ),
  current_stock numeric not null default 0 check (current_stock >= 0),
  min_stock numeric not null default 0 check (min_stock >= 0),
  unit_price numeric not null default 0 check (unit_price >= 0),
  expired_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_products_set_updated_at on public.products;
create trigger trg_products_set_updated_at
before update on public.products
for each row
execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Table: public.stock_transactions
--
-- Notes on ADJUSTMENT direction:
--   `quantity` is strictly positive (> 0).
--   - For 'IN': product.current_stock increases by `quantity`.
--   - For 'OUT': product.current_stock decreases by `quantity`.
--   - For 'ADJUSTMENT': `quantity` stores ABS(target_stock - previous_stock),
--     and `notes` records "[Penyesuaian: <old> -> <new> (+/-<delta>)]" so both
--     magnitude and exact stock-opname direction are preserved unambiguously.
--   Spending analytics aggregates `total_cost` strictly for `transaction_type = 'IN'`.
-- ----------------------------------------------------------------------------

create table if not exists public.stock_transactions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  transaction_type text not null check (
    transaction_type in ('IN', 'OUT', 'ADJUSTMENT')
  ),
  quantity numeric not null check (quantity > 0),
  unit_price_at_time numeric not null default 0 check (unit_price_at_time >= 0),
  total_cost numeric generated always as (quantity * unit_price_at_time) stored,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. Table: public.restock_plans
-- ----------------------------------------------------------------------------

create table if not exists public.restock_plans (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  target_qty numeric not null check (target_qty > 0),
  estimated_cost numeric not null check (estimated_cost >= 0),
  status text not null default 'PENDING' check (
    status in ('PENDING', 'ORDERED', 'RECEIVED')
  ),
  created_at timestamptz not null default now()
);

drop trigger if exists trg_restock_plans_prevent_received_mutation on public.restock_plans;
create trigger trg_restock_plans_prevent_received_mutation
before update on public.restock_plans
for each row
execute function public.prevent_received_plan_mutation();

-- ----------------------------------------------------------------------------
-- 5. Indexes
-- ----------------------------------------------------------------------------

create index if not exists idx_products_category
  on public.products (category);

create index if not exists idx_products_storage_temp
  on public.products (storage_temp);

create index if not exists idx_products_name
  on public.products (name);

create index if not exists idx_products_expired_date
  on public.products (expired_date)
  where expired_date is not null;

create index if not exists idx_stock_transactions_product_id
  on public.stock_transactions (product_id);

create index if not exists idx_stock_transactions_type
  on public.stock_transactions (transaction_type);

create index if not exists idx_stock_transactions_created_at
  on public.stock_transactions (created_at desc);

create index if not exists idx_stock_transactions_type_created_at
  on public.stock_transactions (transaction_type, created_at desc);

create index if not exists idx_restock_plans_product_id
  on public.restock_plans (product_id);

create index if not exists idx_restock_plans_status
  on public.restock_plans (status);

create index if not exists idx_restock_plans_created_at
  on public.restock_plans (created_at desc);

-- ----------------------------------------------------------------------------
-- 6. Row Level Security (RLS)
--    Configured for direct small-team internal lab access (1–2 users, no login
--    gate required): grants access to `anon` and `authenticated` roles.
--
--    NOTE (Optional Commercial / Multi-User Hardening):
--    If LabStock is ever expanded to require Supabase Auth accounts, replace
--    `to anon, authenticated` with `to authenticated` and change
--    `using (true)` / `with check (true)` to `using (auth.uid() is not null)`
--    / `with check (auth.uid() is not null)`, then revoke RPC execute from `anon`.
-- ----------------------------------------------------------------------------

alter table public.products enable row level security;
alter table public.stock_transactions enable row level security;
alter table public.restock_plans enable row level security;

-- Products policies
drop policy if exists "Authenticated users can select products" on public.products;
drop policy if exists "Lab team can select products" on public.products;
create policy "Lab team can select products"
  on public.products for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated users can insert products" on public.products;
drop policy if exists "Lab team can insert products" on public.products;
create policy "Lab team can insert products"
  on public.products for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Authenticated users can update products" on public.products;
drop policy if exists "Lab team can update products" on public.products;
create policy "Lab team can update products"
  on public.products for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated users can delete products" on public.products;
drop policy if exists "Lab team can delete products" on public.products;
create policy "Lab team can delete products"
  on public.products for delete
  to anon, authenticated
  using (true);

-- Stock transactions policies (append-only audit ledger; product deletion cascades via FK)
drop policy if exists "Authenticated users can select stock transactions" on public.stock_transactions;
drop policy if exists "Lab team can select stock transactions" on public.stock_transactions;
create policy "Lab team can select stock transactions"
  on public.stock_transactions for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated users can insert stock transactions" on public.stock_transactions;
drop policy if exists "Lab team can insert stock transactions" on public.stock_transactions;
create policy "Lab team can insert stock transactions"
  on public.stock_transactions for insert
  to anon, authenticated
  with check (true);

-- Restock plans policies
drop policy if exists "Authenticated users can select restock plans" on public.restock_plans;
drop policy if exists "Lab team can select restock plans" on public.restock_plans;
create policy "Lab team can select restock plans"
  on public.restock_plans for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated users can insert restock plans" on public.restock_plans;
drop policy if exists "Lab team can insert restock plans" on public.restock_plans;
create policy "Lab team can insert restock plans"
  on public.restock_plans for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Authenticated users can update restock plans" on public.restock_plans;
drop policy if exists "Lab team can update restock plans" on public.restock_plans;
create policy "Lab team can update restock plans"
  on public.restock_plans for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated users can delete restock plans" on public.restock_plans;
drop policy if exists "Lab team can delete restock plans" on public.restock_plans;
create policy "Lab team can delete restock plans"
  on public.restock_plans for delete
  to anon, authenticated
  using (true);

-- ----------------------------------------------------------------------------
-- 7. Atomic RPC: public.record_stock_movement
--    SECURITY INVOKER ensures caller's RLS policies remain enforced.
-- ----------------------------------------------------------------------------

create or replace function public.record_stock_movement(
  p_product_id uuid,
  p_transaction_type text,
  p_quantity numeric,
  p_unit_price numeric default null,
  p_notes text default null,
  p_adjustment_target numeric default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_updated_product public.products%rowtype;
  v_transaction public.stock_transactions%rowtype;
  v_effective_price numeric;
  v_new_stock numeric;
  v_logged_qty numeric;
  v_delta numeric;
  v_direction text;
  v_trimmed_notes text;
  v_final_notes text;
begin
  -- NOTE: Direct small-team mode allows `anon` (auth.uid() safely stores NULL in created_by).
  -- If Supabase Auth is enabled later, add: if auth.uid() is null then raise exception ...; end if;

  if p_transaction_type not in ('IN', 'OUT', 'ADJUSTMENT') then
    raise exception 'Tipe transaksi tidak valid: %', coalesce(p_transaction_type, 'NULL');
  end if;

  -- Lock target product row to prevent race conditions
  select *
  into v_product
  from public.products
  where id = p_product_id
  for update;

  if not found then
    raise exception 'Produk tidak ditemukan';
  end if;

  v_effective_price := coalesce(p_unit_price, v_product.unit_price);
  if v_effective_price < 0 then
    raise exception 'Harga satuan tidak boleh negatif';
  end if;

  v_trimmed_notes := nullif(trim(coalesce(p_notes, '')), '');

  if p_transaction_type = 'IN' then
    if p_quantity is null or p_quantity <= 0 then
      raise exception 'Jumlah barang masuk harus lebih dari 0';
    end if;
    v_new_stock := v_product.current_stock + p_quantity;
    v_logged_qty := p_quantity;
    v_final_notes := v_trimmed_notes;

  elsif p_transaction_type = 'OUT' then
    if p_quantity is null or p_quantity <= 0 then
      raise exception 'Jumlah pemakaian harus lebih dari 0';
    end if;
    if v_product.current_stock < p_quantity then
      raise exception 'Stok tidak mencukupi. Stok tersedia: % %', v_product.current_stock, v_product.unit;
    end if;
    v_new_stock := v_product.current_stock - p_quantity;
    v_logged_qty := p_quantity;
    v_final_notes := v_trimmed_notes;

  else
    -- ADJUSTMENT (Stock Opname)
    if p_adjustment_target is null or p_adjustment_target < 0 then
      raise exception 'Target stok penyesuaian wajib diisi dan tidak boleh negatif';
    end if;

    v_delta := p_adjustment_target - v_product.current_stock;
    if v_delta = 0 then
      raise exception 'Target stok sama dengan stok saat ini; tidak ada perubahan yang perlu dicatat';
    end if;

    v_new_stock := p_adjustment_target;
    v_logged_qty := abs(v_delta);
    v_direction := case when v_delta > 0 then '+' || v_delta::text else v_delta::text end;
    v_final_notes :=
      '[Penyesuaian: ' || v_product.current_stock::text || ' -> ' || v_new_stock::text || ' (' || v_direction || ')]'
      || case when v_trimmed_notes is not null then ' ' || v_trimmed_notes else '' end;
  end if;

  update public.products
  set current_stock = v_new_stock
  where id = p_product_id
  returning * into v_updated_product;

  insert into public.stock_transactions (
    product_id,
    transaction_type,
    quantity,
    unit_price_at_time,
    notes,
    created_by
  )
  values (
    p_product_id,
    p_transaction_type,
    v_logged_qty,
    v_effective_price,
    v_final_notes,
    auth.uid()
  )
  returning * into v_transaction;

  return jsonb_build_object(
    'product', to_jsonb(v_updated_product),
    'transaction', to_jsonb(v_transaction)
  );
end;
$$;

revoke execute on function public.record_stock_movement(uuid, text, numeric, numeric, text, numeric)
  from public;
grant execute on function public.record_stock_movement(uuid, text, numeric, numeric, text, numeric)
  to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 8. Atomic RPC: public.receive_restock_plan
--    Marks a PENDING/ORDERED plan as RECEIVED, adds target_qty to products,
--    and inserts the matching 'IN' row in stock_transactions atomically.
-- ----------------------------------------------------------------------------

create or replace function public.receive_restock_plan(
  p_plan_id uuid,
  p_actual_unit_price numeric default null,
  p_notes text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_plan public.restock_plans%rowtype;
  v_updated_plan public.restock_plans%rowtype;
  v_product public.products%rowtype;
  v_updated_product public.products%rowtype;
  v_transaction public.stock_transactions%rowtype;
  v_effective_price numeric;
  v_final_notes text;
begin
  -- NOTE: Direct small-team mode allows `anon` (auth.uid() safely stores NULL in created_by).
  -- If Supabase Auth is enabled later, add: if auth.uid() is null then raise exception ...; end if;

  -- Lock plan row to prevent duplicate concurrent receives
  select *
  into v_plan
  from public.restock_plans
  where id = p_plan_id
  for update;

  if not found then
    raise exception 'Rencana belanja tidak ditemukan';
  end if;

  if v_plan.status = 'RECEIVED' then
    raise exception 'Rencana belanja ini sudah berstatus RECEIVED dan tidak dapat diterima ulang';
  end if;

  -- Lock associated product row
  select *
  into v_product
  from public.products
  where id = v_plan.product_id
  for update;

  if not found then
    raise exception 'Produk terkait rencana belanja tidak ditemukan';
  end if;

  v_effective_price := coalesce(p_actual_unit_price, v_product.unit_price);
  if v_effective_price < 0 then
    raise exception 'Harga satuan aktual tidak boleh negatif';
  end if;

  v_final_notes := coalesce(
    nullif(trim(coalesce(p_notes, '')), ''),
    'Penerimaan rencana belanja #' || left(p_plan_id::text, 8)
  );

  update public.restock_plans
  set
    status = 'RECEIVED',
    estimated_cost = v_plan.target_qty * v_effective_price
  where id = p_plan_id
  returning * into v_updated_plan;

  update public.products
  set current_stock = current_stock + v_plan.target_qty
  where id = v_plan.product_id
  returning * into v_updated_product;

  insert into public.stock_transactions (
    product_id,
    transaction_type,
    quantity,
    unit_price_at_time,
    notes,
    created_by
  )
  values (
    v_plan.product_id,
    'IN',
    v_plan.target_qty,
    v_effective_price,
    v_final_notes,
    auth.uid()
  )
  returning * into v_transaction;

  return jsonb_build_object(
    'plan', to_jsonb(v_updated_plan),
    'product', to_jsonb(v_updated_product),
    'transaction', to_jsonb(v_transaction)
  );
end;
$$;

revoke execute on function public.receive_restock_plan(uuid, numeric, text)
  from public;
grant execute on function public.receive_restock_plan(uuid, numeric, text)
  to anon, authenticated;
