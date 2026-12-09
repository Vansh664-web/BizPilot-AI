-- ============================================================================
-- BizPilot AI — database schema (source of truth)
-- ----------------------------------------------------------------------------
-- Apply once to a fresh Supabase project:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f docs/schema.sql
-- or paste this file into the Supabase SQL editor.
--
-- What this file creates:
--   * enums + 15 tables (multi-tenant, business_id on every business table)
--   * Row Level Security policies scoped to business membership + role
--   * append-only guards for stock, payments, audit and AI messages
--   * stock / invoice / purchase recalculation triggers (server-side truth)
--   * document numbering (INV/2026-27/0001) that is concurrency-safe
--   * reporting views (party balances, receivables aging, profit, GST, low stock)
--   * storage buckets + path-scoped storage policies
--
-- Accounting rules encoded here:
--   * GST is pass-through; revenue = taxable value after discount, ex-GST.
--   * COGS uses unit_cost snapshotted on each sale line (moving average cost).
--   * Document totals round to the rupee; the delta is round_off.
--   * Stock is the sum of signed stock_movements; products.current_stock is a cache.
-- ============================================================================

begin;

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. Enums
-- ============================================================================

do $$ begin
  create type public.member_role as enum ('owner', 'admin', 'accountant', 'staff');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.contact_type as enum ('customer', 'supplier', 'both');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.stock_movement_type as enum (
    'opening', 'purchase', 'sale', 'purchase_return', 'sale_return', 'adjustment'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.document_status as enum (
    'draft', 'sent', 'partial', 'paid', 'overdue', 'cancelled'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_kind as enum ('receipt', 'payment');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_mode as enum ('cash', 'upi', 'bank', 'cheque', 'card', 'credit');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.expense_category as enum (
    'rent', 'salary', 'freight', 'utilities', 'packaging', 'marketing', 'transport', 'misc',
    'electricity', 'raw_material', 'maintenance', 'other'
  );
exception when duplicate_object then null; end $$;

-- Existing workspaces created before the maintenance category was added.
alter type public.expense_category add value if not exists 'maintenance';

do $$ begin
  create type public.ai_insight_kind as enum (
    'margin', 'stock', 'receivables', 'growth', 'cashflow', 'anomaly'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.ai_severity as enum ('info', 'success', 'warning', 'critical');
exception when duplicate_object then null; end $$;

-- ============================================================================
-- 2. Tables
-- ============================================================================

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete restrict,
  name text not null,
  legal_name text,
  gstin text,
  pan text,
  phone text,
  email text,
  address_line1 text,
  address_line2 text,
  city text,
  state text,
  pincode text,
  logo_url text,
  business_type text not null default 'shop'
    check (business_type in ('shop', 'wholesaler', 'manufacturer', 'distributor', 'other')),
  currency text not null default 'INR',
  fiscal_year_start_month smallint not null default 4
    check (fiscal_year_start_month between 1 and 12),
  invoice_prefix text not null default 'INV',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  default_business_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$ begin
  alter table public.profiles
    add constraint profiles_default_business_fk
    foreign key (default_business_id) references public.businesses (id) on delete set null;
exception when duplicate_object then null; end $$;

create table if not exists public.business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null default 'staff',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, user_id)
);

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  type public.contact_type not null default 'customer',
  name text not null,
  contact_person text,
  phone text,
  email text,
  gstin text,
  billing_address text,
  city text,
  state text,
  pincode text,
  credit_limit numeric(14, 2) not null default 0 check (credit_limit >= 0),
  opening_balance numeric(14, 2) not null default 0,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Extended client profile (Phase 11). All additive and idempotent.
alter table public.contacts add column if not exists company_name text;
alter table public.contacts add column if not exists category text not null default 'Retailer';
alter table public.contacts add column if not exists whatsapp text;
alter table public.contacts add column if not exists payment_terms text not null default 'Net 30';
alter table public.contacts add column if not exists last_order_date date;
alter table public.contacts add column if not exists total_lifetime_value numeric(14, 2) not null default 0;
alter table public.contacts add column if not exists outstanding_balance numeric(14, 2) not null default 0;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null,
  sku text,
  hsn_code text,
  category text,
  unit text not null default 'pcs',
  purchase_price numeric(14, 2) not null default 0 check (purchase_price >= 0),
  selling_price numeric(14, 2) not null default 0 check (selling_price >= 0),
  gst_rate numeric(5, 2) not null default 18
    check (gst_rate >= 0 and gst_rate <= 28),
  min_stock_alert numeric(14, 3) not null default 0 check (min_stock_alert >= 0),
  current_stock numeric(14, 3) not null default 0,
  avg_cost numeric(14, 4) not null default 0 check (avg_cost >= 0),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  type public.stock_movement_type not null,
  -- signed: positive = stock in, negative = stock out
  qty numeric(14, 3) not null check (qty <> 0),
  unit_cost numeric(14, 4) not null default 0 check (unit_cost >= 0),
  reference_type text,
  reference_id uuid,
  note text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  invoice_no text not null,
  contact_id uuid not null references public.contacts (id) on delete restrict,
  date date not null default current_date,
  due_date date,
  status public.document_status not null default 'draft',
  place_of_supply text,
  subtotal numeric(14, 2) not null default 0,
  discount_total numeric(14, 2) not null default 0,
  taxable_total numeric(14, 2) not null default 0,
  cgst_total numeric(14, 2) not null default 0,
  sgst_total numeric(14, 2) not null default 0,
  igst_total numeric(14, 2) not null default 0,
  tax_total numeric(14, 2) not null default 0,
  round_off numeric(14, 2) not null default 0,
  total numeric(14, 2) not null default 0,
  amount_paid numeric(14, 2) not null default 0,
  balance numeric(14, 2) not null default 0,
  notes text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, invoice_no)
);

create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  description text not null,
  hsn_code text,
  qty numeric(14, 3) not null check (qty > 0),
  unit text not null default 'pcs',
  rate numeric(14, 2) not null check (rate >= 0),
  discount_pct numeric(5, 2) not null default 0
    check (discount_pct >= 0 and discount_pct <= 100),
  discount_amount numeric(14, 2) not null default 0,
  taxable_value numeric(14, 2) not null default 0,
  gst_rate numeric(5, 2) not null default 0 check (gst_rate >= 0 and gst_rate <= 28),
  cgst_amount numeric(14, 2) not null default 0,
  sgst_amount numeric(14, 2) not null default 0,
  igst_amount numeric(14, 2) not null default 0,
  tax_amount numeric(14, 2) not null default 0,
  line_total numeric(14, 2) not null default 0,
  -- moving-average cost snapshot at the time of sale (COGS truth)
  unit_cost numeric(14, 4) not null default 0 check (unit_cost >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  bill_no text,
  contact_id uuid not null references public.contacts (id) on delete restrict,
  date date not null default current_date,
  due_date date,
  status public.document_status not null default 'draft',
  place_of_supply text,
  freight_inward numeric(14, 2) not null default 0 check (freight_inward >= 0),
  other_charges numeric(14, 2) not null default 0 check (other_charges >= 0),
  subtotal numeric(14, 2) not null default 0,
  discount_total numeric(14, 2) not null default 0,
  taxable_total numeric(14, 2) not null default 0,
  cgst_total numeric(14, 2) not null default 0,
  sgst_total numeric(14, 2) not null default 0,
  igst_total numeric(14, 2) not null default 0,
  tax_total numeric(14, 2) not null default 0,
  round_off numeric(14, 2) not null default 0,
  total numeric(14, 2) not null default 0,
  amount_paid numeric(14, 2) not null default 0,
  balance numeric(14, 2) not null default 0,
  notes text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  purchase_id uuid not null references public.purchases (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  description text not null,
  hsn_code text,
  qty numeric(14, 3) not null check (qty > 0),
  unit text not null default 'pcs',
  rate numeric(14, 2) not null check (rate >= 0),
  discount_pct numeric(5, 2) not null default 0
    check (discount_pct >= 0 and discount_pct <= 100),
  discount_amount numeric(14, 2) not null default 0,
  taxable_value numeric(14, 2) not null default 0,
  gst_rate numeric(5, 2) not null default 0 check (gst_rate >= 0 and gst_rate <= 28),
  cgst_amount numeric(14, 2) not null default 0,
  sgst_amount numeric(14, 2) not null default 0,
  igst_amount numeric(14, 2) not null default 0,
  tax_amount numeric(14, 2) not null default 0,
  line_total numeric(14, 2) not null default 0,
  -- rate + allocated freight/other charges per unit (feeds moving average cost)
  landed_unit_cost numeric(14, 4) not null default 0 check (landed_unit_cost >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  kind public.payment_kind not null,
  contact_id uuid not null references public.contacts (id) on delete restrict,
  invoice_id uuid references public.invoices (id) on delete restrict,
  purchase_id uuid references public.purchases (id) on delete restrict,
  amount numeric(14, 2) not null check (amount <> 0),
  mode public.payment_mode not null default 'cash',
  reference text,
  paid_on date not null default current_date,
  notes text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint payments_one_target check (num_nonnulls(invoice_id, purchase_id) <= 1),
  constraint payments_kind_target check (
    (kind = 'receipt' and purchase_id is null)
    or (kind = 'payment' and invoice_id is null)
  )
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  category public.expense_category not null default 'misc',
  vendor text,
  amount numeric(14, 2) not null check (amount > 0),
  expense_date date not null default current_date,
  payment_mode public.payment_mode not null default 'cash',
  reference text,
  notes text,
  receipt_url text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_insights (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  kind public.ai_insight_kind not null,
  severity public.ai_severity not null default 'info',
  title text not null,
  body text not null,
  payload jsonb not null default '{}'::jsonb,
  model text,
  period_start date,
  period_end date,
  dismissed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_chat_history (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  tokens integer,
  created_at timestamptz not null default now()
);

-- Pending AI voice actions: financial mutations are proposed, never executed
-- inside the model tool loop. They run only after the user explicitly approves.
create table if not exists public.voice_pending_actions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  token text not null unique,
  tool_name text not null,
  tool_args jsonb not null default '{}'::jsonb,
  summary text not null,
  transcript text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'expired')),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  created_at timestamptz not null default now()
);

create index if not exists voice_pending_actions_business_idx
  on public.voice_pending_actions (business_id, status, created_at desc);

alter table public.voice_pending_actions enable row level security;

grant select, insert, update, delete on public.voice_pending_actions to service_role;
grant select on public.voice_pending_actions to authenticated;

drop policy if exists voice_pending_actions_select on public.voice_pending_actions;
create policy voice_pending_actions_select on public.voice_pending_actions
  for select to authenticated using (public.is_business_member(business_id));

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id uuid,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.document_sequences (
  business_id uuid not null references public.businesses (id) on delete cascade,
  kind text not null,
  fiscal_year text not null,
  last_no integer not null default 0,
  primary key (business_id, kind, fiscal_year)
);

-- Additional uniqueness that allows blank supplier bill numbers.

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (name in ('cash', 'bank', 'UPI', 'cheque')),
  currency text not null default 'INR',
  balance numeric(14, 2) not null default 0 check (balance >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  contact_id uuid references public.contacts (id) on delete set null,
  type text not null check (type in ('invoice', 'bill', 'receipt', 'expense', 'other')),
  source text not null check (source in ('upload', 'ocr', 'manual')),
  file_url text not null,
  mime_type text,
  gstin text,
  ocr_result jsonb not null default '{}'::jsonb,
  status public.document_status not null default 'draft',
  related_invoice_id uuid references public.invoices (id) on delete set null,
  related_purchase_id uuid references public.purchases (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_actions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  kind public.ai_action_kind not null,
  title text not null,
  description text,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'expired')),
  suggested_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz,
  executed_at timestamptz,
  created_at timestamptz not null default now()
);

grant select, insert, update, delete on public.accounts to service_role;
grant select on public.accounts to authenticated;
grant select, insert, update, delete on public.documents to service_role;
grant select on public.documents to authenticated;
grant select, insert, update, delete on public.ai_actions to service_role;
grant select on public.ai_actions to authenticated;

drop policy if exists accounts_select on public.accounts;
create policy accounts_select on public.accounts for select to authenticated using (public.is_business_member(business_id));

drop policy if exists documents_select on public.documents;
create policy documents_select on public.documents for select to authenticated using (public.is_business_member(business_id));

drop policy if exists ai_actions_select on public.ai_actions;
create policy ai_actions_select on public.ai_actions for select to authenticated using (public.is_business_member(business_id));
do $$ begin
  create unique index if not exists products_business_sku_key
    on public.products (business_id, sku) where sku is not null and sku <> '';
exception when duplicate_table then null; end $$;

do $$ begin
  create unique index if not exists purchases_business_supplier_bill_key
    on public.purchases (business_id, contact_id, bill_no)
    where bill_no is not null and bill_no <> '';
exception when duplicate_table then null; end $$;

do $$ begin
  create unique index if not exists contacts_business_gstin_key
    on public.contacts (business_id, gstin) where gstin is not null and gstin <> '';
exception when duplicate_table then null; end $$;

-- ============================================================================
-- 3. Indexes
-- ============================================================================

create index if not exists business_members_user_idx on public.business_members (user_id);
create index if not exists business_members_business_idx on public.business_members (business_id);

create index if not exists contacts_business_type_idx on public.contacts (business_id, type);
create index if not exists contacts_business_name_idx on public.contacts (business_id, lower(name));

create index if not exists products_business_active_idx on public.products (business_id, is_active);
create index if not exists products_business_name_idx on public.products (business_id, lower(name));
create index if not exists products_low_stock_idx on public.products (business_id, current_stock)
  where is_active;

create index if not exists stock_movements_product_idx
  on public.stock_movements (business_id, product_id, created_at desc);
create index if not exists stock_movements_reference_idx
  on public.stock_movements (business_id, reference_id);
create index if not exists stock_movements_created_idx
  on public.stock_movements (business_id, created_at desc);

create index if not exists invoices_business_date_idx on public.invoices (business_id, date desc);
create index if not exists invoices_business_contact_idx on public.invoices (business_id, contact_id);
create index if not exists invoices_business_status_idx on public.invoices (business_id, status);
create index if not exists invoices_open_idx on public.invoices (business_id, due_date)
  where balance > 0 and status not in ('draft', 'cancelled');

create index if not exists invoice_items_invoice_idx on public.invoice_items (invoice_id);
create index if not exists invoice_items_product_idx on public.invoice_items (business_id, product_id);

create index if not exists purchases_business_date_idx on public.purchases (business_id, date desc);
create index if not exists purchases_business_contact_idx on public.purchases (business_id, contact_id);
create index if not exists purchases_business_status_idx on public.purchases (business_id, status);
create index if not exists purchases_open_idx on public.purchases (business_id, due_date)
  where balance > 0 and status not in ('draft', 'cancelled');

create index if not exists purchase_items_purchase_idx on public.purchase_items (purchase_id);
create index if not exists purchase_items_product_idx on public.purchase_items (business_id, product_id);

create index if not exists payments_business_contact_idx on public.payments (business_id, contact_id);
create index if not exists payments_business_date_idx on public.payments (business_id, paid_on desc);
create index if not exists payments_invoice_idx on public.payments (invoice_id);
create index if not exists payments_purchase_idx on public.payments (purchase_id);

create index if not exists expenses_business_date_idx on public.expenses (business_id, expense_date desc);
create index if not exists expenses_business_category_idx on public.expenses (business_id, category);

create index if not exists ai_insights_business_idx on public.ai_insights (business_id, created_at desc);
create index if not exists ai_chat_history_business_idx on public.ai_chat_history (business_id, created_at desc);
create index if not exists audit_log_business_idx on public.audit_log (business_id, created_at desc);

-- ============================================================================
-- 4. Helper functions (RLS)
-- ============================================================================

create or replace function public.is_business_member(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.business_members m
    where m.business_id = p_business_id
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.has_business_role(p_business_id uuid, p_roles public.member_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.business_members m
    where m.business_id = p_business_id
      and m.user_id = auth.uid()
      and m.role = any (p_roles)
  );
$$;

create or replace function public.can_access_business_path(p_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.business_members m
    where m.user_id = auth.uid()
      and m.business_id::text = split_part(p_name, '/', 1)
  );
$$;

-- ============================================================================
-- 5. Generic triggers
-- ============================================================================

create or replace function public.fn_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'businesses', 'profiles', 'business_members', 'contacts', 'products',
    'invoices', 'purchases', 'expenses'
  ]
  loop
    execute format('drop trigger if exists trg_%s_updated_at on public.%I', t, t);
    execute format(
      'create trigger trg_%s_updated_at before update on public.%I
       for each row execute function public.fn_set_updated_at()',
      t, t
    );
  end loop;
end $$;

create or replace function public.fn_block_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Table %.% is append-only: % is not allowed', TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_OP
    using errcode = '42501';
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['stock_movements', 'payments', 'ai_chat_history', 'audit_log']
  loop
    execute format('drop trigger if exists trg_%s_append_only on public.%I', t, t);
    execute format(
      'create trigger trg_%s_append_only before update or delete on public.%I
       for each row execute function public.fn_block_mutation()',
      t, t
    );
  end loop;
end $$;

-- ============================================================================
-- 6. Stock: movements are the truth, products.current_stock/avg_cost are caches
-- ============================================================================

create or replace function public.fn_apply_stock_movement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stock numeric(14, 3);
  v_avg numeric(14, 4);
begin
  select current_stock, avg_cost
    into v_stock, v_avg
  from public.products
  where id = new.product_id
  for update;

  if not found then
    raise exception 'Product % does not exist', new.product_id;
  end if;

  -- Movements that do not specify a cost inherit the current average cost
  -- (this is what makes a sale line's COGS snapshot correct).
  if new.unit_cost = 0 and v_avg > 0 then
    new.unit_cost := v_avg;
  end if;

  if new.qty > 0 then
    if v_stock > 0 then
      v_avg := round(((v_stock * v_avg) + (new.qty * new.unit_cost)) / (v_stock + new.qty), 4);
    else
      v_avg := round(new.unit_cost, 4);
    end if;
  end if;

  update public.products
     set current_stock = round(v_stock + new.qty, 3),
         avg_cost = v_avg,
         updated_at = now()
   where id = new.product_id;

  return new;
end;
$$;

drop trigger if exists trg_stock_movements_apply on public.stock_movements;
create trigger trg_stock_movements_apply
  before insert on public.stock_movements
  for each row execute function public.fn_apply_stock_movement();

-- ============================================================================
-- 7. Document totals: recompute from line items, never from client input
-- ============================================================================

create or replace function public.fn_recalc_invoice(p_invoice_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_business uuid;
  v_due date;
  v_status public.document_status;
  v_paid numeric(14, 2);
  v_subtotal numeric(14, 2) := 0;
  v_discount numeric(14, 2) := 0;
  v_taxable numeric(14, 2) := 0;
  v_cgst numeric(14, 2) := 0;
  v_sgst numeric(14, 2) := 0;
  v_igst numeric(14, 2) := 0;
  v_tax numeric(14, 2) := 0;
  v_raw numeric(14, 2);
  v_total numeric(14, 2);
begin
  select business_id, due_date, status, amount_paid
    into v_business, v_due, v_status, v_paid
  from public.invoices
  where id = p_invoice_id;

  if not found then
    return;
  end if;

  if auth.uid() is not null and not public.is_business_member(v_business) then
    raise exception 'Not a member of this business' using errcode = '42501';
  end if;

  select
    coalesce(sum(taxable_value + discount_amount), 0),
    coalesce(sum(discount_amount), 0),
    coalesce(sum(taxable_value), 0),
    coalesce(sum(cgst_amount), 0),
    coalesce(sum(sgst_amount), 0),
    coalesce(sum(igst_amount), 0),
    coalesce(sum(tax_amount), 0)
  into v_subtotal, v_discount, v_taxable, v_cgst, v_sgst, v_igst, v_tax
  from public.invoice_items
  where invoice_id = p_invoice_id;

  v_raw := round(v_taxable + v_tax, 2);
  v_total := round(v_raw, 0);

  update public.invoices
     set subtotal = v_subtotal,
         discount_total = v_discount,
         taxable_total = v_taxable,
         cgst_total = v_cgst,
         sgst_total = v_sgst,
         igst_total = v_igst,
         tax_total = v_tax,
         round_off = v_total - v_raw,
         total = v_total,
         balance = v_total - coalesce(v_paid, 0),
         status = case
           when v_status = 'cancelled' then 'cancelled'::public.document_status
           when v_status = 'draft' then 'draft'::public.document_status
           when v_total > 0 and coalesce(v_paid, 0) >= v_total - 0.01 then 'paid'::public.document_status
           when coalesce(v_paid, 0) > 0 then 'partial'::public.document_status
           when v_due is not null and v_due < current_date then 'overdue'::public.document_status
           else 'sent'::public.document_status
         end,
         updated_at = now()
   where id = p_invoice_id;
end;
$$;

create or replace function public.fn_recalc_purchase(p_purchase_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_business uuid;
  v_due date;
  v_status public.document_status;
  v_paid numeric(14, 2);
  v_freight numeric(14, 2) := 0;
  v_other numeric(14, 2) := 0;
  v_subtotal numeric(14, 2) := 0;
  v_discount numeric(14, 2) := 0;
  v_taxable numeric(14, 2) := 0;
  v_cgst numeric(14, 2) := 0;
  v_sgst numeric(14, 2) := 0;
  v_igst numeric(14, 2) := 0;
  v_tax numeric(14, 2) := 0;
  v_raw numeric(14, 2);
  v_total numeric(14, 2);
begin
  select business_id, due_date, status, amount_paid, freight_inward, other_charges
    into v_business, v_due, v_status, v_paid, v_freight, v_other
  from public.purchases
  where id = p_purchase_id;

  if not found then
    return;
  end if;

  if auth.uid() is not null and not public.is_business_member(v_business) then
    raise exception 'Not a member of this business' using errcode = '42501';
  end if;

  select
    coalesce(sum(taxable_value + discount_amount), 0),
    coalesce(sum(discount_amount), 0),
    coalesce(sum(taxable_value), 0),
    coalesce(sum(cgst_amount), 0),
    coalesce(sum(sgst_amount), 0),
    coalesce(sum(igst_amount), 0),
    coalesce(sum(tax_amount), 0)
  into v_subtotal, v_discount, v_taxable, v_cgst, v_sgst, v_igst, v_tax
  from public.purchase_items
  where purchase_id = p_purchase_id;

  v_raw := round(v_taxable + v_tax + coalesce(v_freight, 0) + coalesce(v_other, 0), 2);
  v_total := round(v_raw, 0);

  update public.purchases
     set subtotal = v_subtotal,
         discount_total = v_discount,
         taxable_total = v_taxable,
         cgst_total = v_cgst,
         sgst_total = v_sgst,
         igst_total = v_igst,
         tax_total = v_tax,
         round_off = v_total - v_raw,
         total = v_total,
         balance = v_total - coalesce(v_paid, 0),
         status = case
           when v_status = 'cancelled' then 'cancelled'::public.document_status
           when v_status = 'draft' then 'draft'::public.document_status
           when v_total > 0 and coalesce(v_paid, 0) >= v_total - 0.01 then 'paid'::public.document_status
           when coalesce(v_paid, 0) > 0 then 'partial'::public.document_status
           when v_due is not null and v_due < current_date then 'overdue'::public.document_status
           else 'sent'::public.document_status
         end,
         updated_at = now()
   where id = p_purchase_id;
end;
$$;

create or replace function public.fn_invoice_items_totals()
returns trigger
language plpgsql
as $$
begin
  perform public.fn_recalc_invoice(coalesce(new.invoice_id, old.invoice_id));
  return null;
end;
$$;

drop trigger if exists trg_invoice_items_totals on public.invoice_items;
create trigger trg_invoice_items_totals
  after insert or update or delete on public.invoice_items
  for each row execute function public.fn_invoice_items_totals();

create or replace function public.fn_purchase_items_totals()
returns trigger
language plpgsql
as $$
begin
  perform public.fn_recalc_purchase(coalesce(new.purchase_id, old.purchase_id));
  return null;
end;
$$;

drop trigger if exists trg_purchase_items_totals on public.purchase_items;
create trigger trg_purchase_items_totals
  after insert or update or delete on public.purchase_items
  for each row execute function public.fn_purchase_items_totals();

-- Payments update the document's amount_paid, then the totals/status.
create or replace function public.fn_apply_payment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.invoice_id is not null then
    update public.invoices i
       set amount_paid = coalesce(
             (select sum(p.amount) from public.payments p
               where p.invoice_id = new.invoice_id and p.kind = 'receipt'), 0)
     where i.id = new.invoice_id;
    perform public.fn_recalc_invoice(new.invoice_id);
  end if;

  if new.purchase_id is not null then
    update public.purchases u
       set amount_paid = coalesce(
             (select sum(p.amount) from public.payments p
               where p.purchase_id = new.purchase_id and p.kind = 'payment'), 0)
     where u.id = new.purchase_id;
    perform public.fn_recalc_purchase(new.purchase_id);
  end if;

  return new;
end;
$$;

drop trigger if exists trg_payments_apply on public.payments;
create trigger trg_payments_apply
  after insert on public.payments
  for each row execute function public.fn_apply_payment();

-- ============================================================================
-- 8. Automatic stock sync for sales and purchases
--    Desired effect is derived from items + document status, then compared with
--    the movements already recorded for that document. Only the delta is posted,
--    so edits, cancellations and deletes can never double-count.
-- ============================================================================

create or replace function public.fn_invoice_item_default_cost()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cost numeric(14, 4);
begin
  if new.product_id is not null and coalesce(new.unit_cost, 0) = 0 then
    select avg_cost into v_cost from public.products where id = new.product_id;
    new.unit_cost := coalesce(v_cost, 0);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_invoice_items_cost on public.invoice_items;
create trigger trg_invoice_items_cost
  before insert on public.invoice_items
  for each row execute function public.fn_invoice_item_default_cost();

create or replace function public.fn_purchase_item_default_cost()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(new.landed_unit_cost, 0) = 0 then
    new.landed_unit_cost := round(new.rate * (1 - coalesce(new.discount_pct, 0) / 100), 4);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_purchase_items_cost on public.purchase_items;
create trigger trg_purchase_items_cost
  before insert on public.purchase_items
  for each row execute function public.fn_purchase_item_default_cost();

create or replace function public.fn_sync_invoice_stock(p_invoice_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_business uuid;
  v_status public.document_status;
  r record;
  v_qty numeric(14, 3);
  v_cost numeric(14, 4);
  v_actual numeric(14, 3);
  v_desired numeric(14, 3);
  v_delta numeric(14, 3);
begin
  select business_id, status into v_business, v_status
  from public.invoices where id = p_invoice_id;

  if not found then
    return;
  end if;

  if auth.uid() is not null and not public.is_business_member(v_business) then
    raise exception 'Not a member of this business' using errcode = '42501';
  end if;

  for r in
    select product_id from (
      select ii.product_id
      from public.invoice_items ii
      where ii.invoice_id = p_invoice_id and ii.product_id is not null
      union
      select m.product_id
      from public.stock_movements m
      where m.reference_type = 'invoice'
        and m.reference_id = p_invoice_id
        and m.product_id is not null
    ) src
  loop
    select
      coalesce(sum(ii.qty), 0),
      case when coalesce(sum(ii.qty), 0) > 0
        then sum(ii.qty * ii.unit_cost) / sum(ii.qty)
        else 0
      end
    into v_qty, v_cost
    from public.invoice_items ii
    where ii.invoice_id = p_invoice_id and ii.product_id = r.product_id;

    select coalesce(sum(m.qty), 0) into v_actual
    from public.stock_movements m
    where m.reference_type = 'invoice'
      and m.reference_id = p_invoice_id
      and m.product_id = r.product_id;

    v_desired := case when v_status in ('draft', 'cancelled') then 0 else -v_qty end;
    v_delta := v_desired - v_actual;

    if v_delta <> 0 then
      insert into public.stock_movements
        (business_id, product_id, type, qty, unit_cost, reference_type, reference_id, note)
      values (
        v_business,
        r.product_id,
        case when v_delta < 0
          then 'sale'::public.stock_movement_type
          else 'sale_return'::public.stock_movement_type
        end,
        v_delta,
        coalesce(
          nullif(v_cost, 0),
          (select avg_cost from public.products where id = r.product_id),
          0
        ),
        'invoice',
        p_invoice_id,
        'auto stock sync'
      );
    end if;
  end loop;
end;
$$;

create or replace function public.fn_sync_purchase_stock(p_purchase_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_business uuid;
  v_status public.document_status;
  r record;
  v_qty numeric(14, 3);
  v_cost numeric(14, 4);
  v_actual numeric(14, 3);
  v_desired numeric(14, 3);
  v_delta numeric(14, 3);
begin
  select business_id, status into v_business, v_status
  from public.purchases where id = p_purchase_id;

  if not found then
    return;
  end if;

  if auth.uid() is not null and not public.is_business_member(v_business) then
    raise exception 'Not a member of this business' using errcode = '42501';
  end if;

  for r in
    select product_id from (
      select pi.product_id
      from public.purchase_items pi
      where pi.purchase_id = p_purchase_id and pi.product_id is not null
      union
      select m.product_id
      from public.stock_movements m
      where m.reference_type = 'purchase'
        and m.reference_id = p_purchase_id
        and m.product_id is not null
    ) src
  loop
    select
      coalesce(sum(pi.qty), 0),
      case when coalesce(sum(pi.qty), 0) > 0
        then sum(pi.qty * pi.landed_unit_cost) / sum(pi.qty)
        else 0
      end
    into v_qty, v_cost
    from public.purchase_items pi
    where pi.purchase_id = p_purchase_id and pi.product_id = r.product_id;

    select coalesce(sum(m.qty), 0) into v_actual
    from public.stock_movements m
    where m.reference_type = 'purchase'
      and m.reference_id = p_purchase_id
      and m.product_id = r.product_id;

    v_desired := case when v_status in ('draft', 'cancelled') then 0 else v_qty end;
    v_delta := v_desired - v_actual;

    if v_delta <> 0 then
      insert into public.stock_movements
        (business_id, product_id, type, qty, unit_cost, reference_type, reference_id, note)
      values (
        v_business,
        r.product_id,
        case when v_delta > 0
          then 'purchase'::public.stock_movement_type
          else 'purchase_return'::public.stock_movement_type
        end,
        v_delta,
        coalesce(
          nullif(v_cost, 0),
          (select avg_cost from public.products where id = r.product_id),
          0
        ),
        'purchase',
        p_purchase_id,
        'auto stock sync'
      );
    end if;
  end loop;
end;
$$;

create or replace function public.fn_invoice_items_stock()
returns trigger
language plpgsql
as $$
begin
  perform public.fn_sync_invoice_stock(coalesce(new.invoice_id, old.invoice_id));
  return null;
end;
$$;

drop trigger if exists trg_invoice_items_stock on public.invoice_items;
create trigger trg_invoice_items_stock
  after insert or update or delete on public.invoice_items
  for each row execute function public.fn_invoice_items_stock();

create or replace function public.fn_purchase_items_stock()
returns trigger
language plpgsql
as $$
begin
  perform public.fn_sync_purchase_stock(coalesce(new.purchase_id, old.purchase_id));
  return null;
end;
$$;

drop trigger if exists trg_purchase_items_stock on public.purchase_items;
create trigger trg_purchase_items_stock
  after insert or update or delete on public.purchase_items
  for each row execute function public.fn_purchase_items_stock();

create or replace function public.fn_document_status_stock()
returns trigger
language plpgsql
as $$
begin
  if tg_table_name = 'invoices' then
    perform public.fn_sync_invoice_stock(new.id);
  else
    perform public.fn_sync_purchase_stock(new.id);
  end if;
  return null;
end;
$$;

drop trigger if exists trg_invoices_stock_sync on public.invoices;
create trigger trg_invoices_stock_sync
  after update of status on public.invoices
  for each row when (old.status is distinct from new.status)
  execute function public.fn_document_status_stock();

drop trigger if exists trg_purchases_stock_sync on public.purchases;
create trigger trg_purchases_stock_sync
  after update of status on public.purchases
  for each row when (old.status is distinct from new.status)
  execute function public.fn_document_status_stock();

-- Committed documents are cancelled, not deleted (stock and payments must reverse).
create or replace function public.fn_guard_document_delete()
returns trigger
language plpgsql
as $$
begin
  if old.status not in ('draft', 'cancelled') then
    raise exception 'Only draft or cancelled documents can be deleted. Cancel the document instead.'
      using errcode = '42501';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_invoices_delete_guard on public.invoices;
create trigger trg_invoices_delete_guard
  before delete on public.invoices
  for each row execute function public.fn_guard_document_delete();

drop trigger if exists trg_purchases_delete_guard on public.purchases;
create trigger trg_purchases_delete_guard
  before delete on public.purchases
  for each row execute function public.fn_guard_document_delete();

-- ============================================================================
-- 9. Document numbering (FY-aware, concurrency-safe)
-- ============================================================================

create or replace function public.fn_next_doc_no(
  p_business_id uuid,
  p_kind text,
  p_prefix text default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_start smallint;
  v_prefix text;
  v_fy text;
  v_year integer := extract(year from current_date)::integer;
  v_month integer := extract(month from current_date)::integer;
  v_no integer;
begin
  if auth.uid() is not null and not public.is_business_member(p_business_id) then
    raise exception 'Not a member of this business' using errcode = '42501';
  end if;

  select fiscal_year_start_month, coalesce(nullif(btrim(p_prefix), ''), invoice_prefix)
    into v_start, v_prefix
  from public.businesses
  where id = p_business_id;

  if not found then
    raise exception 'Business % does not exist', p_business_id;
  end if;

  if v_month >= v_start then
    v_fy := v_year::text || '-' || lpad(((v_year + 1) % 100)::text, 2, '0');
  else
    v_fy := (v_year - 1)::text || '-' || lpad((v_year % 100)::text, 2, '0');
  end if;

  insert into public.document_sequences (business_id, kind, fiscal_year, last_no)
  values (p_business_id, p_kind, v_fy, 1)
  on conflict (business_id, kind, fiscal_year)
  do update set last_no = public.document_sequences.last_no + 1
  returning last_no into v_no;

  return v_prefix || '/' || v_fy || '/' || lpad(v_no::text, 4, '0');
end;
$$;

-- ============================================================================
-- 10. Reporting views (security_invoker so RLS is never bypassed)
-- ============================================================================

create or replace view public.v_party_balances
with (security_invoker = true) as
select
  p.id as contact_id,
  p.business_id,
  p.name,
  p.type,
  p.phone,
  p.credit_limit,
  coalesce(inv.outstanding, 0) as receivable,
  coalesce(pur.outstanding, 0) as payable,
  coalesce(inv.outstanding, 0) - coalesce(pur.outstanding, 0) as net_balance,
  -- New columns are appended so CREATE OR REPLACE stays backward compatible
  -- with an existing deployment of this view.
  p.email,
  p.gstin,
  coalesce(inv.billed, 0) as sales_total,
  coalesce(inv.paid, 0) as sales_paid,
  coalesce(pur.billed, 0) as purchase_total,
  coalesce(pur.paid, 0) as purchase_paid,
  coalesce(inv.oldest_days, 0) as oldest_receivable_days,
  coalesce(pur.oldest_days, 0) as oldest_payable_days,
  inv.last_order_date as last_order_date
from public.contacts p
left join (
  select
    contact_id,
    sum(balance) as outstanding,
    sum(total) as billed,
    sum(amount_paid) as paid,
    max(case
      when balance > 0 and due_date is not null and due_date < current_date
      then current_date - due_date else 0 end) as oldest_days,
    max(date) as last_order_date
  from public.invoices
  where status not in ('draft', 'cancelled')
  group by contact_id
) inv on inv.contact_id = p.id
left join (
  select
    contact_id,
    sum(balance) as outstanding,
    sum(total) as billed,
    sum(amount_paid) as paid,
    max(case
      when balance > 0 and due_date is not null and due_date < current_date
      then current_date - due_date else 0 end) as oldest_days
  from public.purchases
  where status not in ('draft', 'cancelled')
  group by contact_id
) pur on pur.contact_id = p.id;

create or replace view public.v_receivables_aging
with (security_invoker = true) as
select
  i.business_id,
  i.contact_id,
  p.name as party_name,
  p.phone,
  count(*) as open_invoices,
  sum(i.balance) as outstanding,
  sum(case when i.due_date is null or i.due_date >= current_date then i.balance else 0 end) as not_due,
  sum(case when current_date - i.due_date between 1 and 30 then i.balance else 0 end) as days_1_30,
  sum(case when current_date - i.due_date between 31 and 60 then i.balance else 0 end) as days_31_60,
  sum(case when current_date - i.due_date between 61 and 90 then i.balance else 0 end) as days_61_90,
  sum(case when current_date - i.due_date > 90 then i.balance else 0 end) as days_90_plus,
  max(case
    when i.balance > 0 and i.due_date is not null and i.due_date < current_date
    then current_date - i.due_date else 0 end) as oldest_days
from public.invoices i
join public.contacts p on p.id = i.contact_id
where i.status not in ('draft', 'cancelled')
  and i.balance > 0
group by i.business_id, i.contact_id, p.name, p.phone;

create or replace view public.v_payables_aging
with (security_invoker = true) as
select
  pu.business_id,
  pu.contact_id,
  c.name as party_name,
  c.phone,
  count(*) as open_purchases,
  sum(pu.balance) as outstanding,
  sum(case when pu.due_date is null or pu.due_date >= current_date then pu.balance else 0 end) as not_due,
  sum(case when current_date - pu.due_date between 1 and 30 then pu.balance else 0 end) as days_1_30,
  sum(case when current_date - pu.due_date between 31 and 60 then pu.balance else 0 end) as days_31_60,
  sum(case when current_date - pu.due_date between 61 and 90 then pu.balance else 0 end) as days_61_90,
  sum(case when current_date - pu.due_date > 90 then pu.balance else 0 end) as days_90_plus,
  max(case
    when pu.balance > 0 and pu.due_date is not null and pu.due_date < current_date
    then current_date - pu.due_date else 0 end) as oldest_days
from public.purchases pu
join public.contacts c on c.id = pu.contact_id
where pu.status not in ('draft', 'cancelled')
  and pu.balance > 0
group by pu.business_id, pu.contact_id, c.name, c.phone;

create or replace view public.v_invoice_profit
with (security_invoker = true) as
select
  i.id as invoice_id,
  i.business_id,
  i.invoice_no,
  i.date,
  i.contact_id,
  i.status,
  coalesce(sum(ii.taxable_value), 0) as net_sales,
  coalesce(sum(ii.qty * ii.unit_cost), 0) as cogs,
  coalesce(sum(ii.taxable_value - ii.qty * ii.unit_cost), 0) as gross_profit,
  case
    when coalesce(sum(ii.taxable_value), 0) > 0
      then round(coalesce(sum(ii.taxable_value - ii.qty * ii.unit_cost), 0)
                 / sum(ii.taxable_value) * 100, 2)
    else 0
  end as margin_pct
from public.invoices i
left join public.invoice_items ii on ii.invoice_id = i.id
group by i.id, i.business_id, i.invoice_no, i.date, i.contact_id, i.status;

create or replace view public.v_product_margins
with (security_invoker = true) as
with sold as (
  select
    ii.business_id,
    ii.product_id,
    sum(ii.qty) as units_sold,
    sum(ii.taxable_value) as revenue,
    sum(ii.qty * ii.unit_cost) as cogs
  from public.invoice_items ii
  join public.invoices i on i.id = ii.invoice_id
  where i.status not in ('draft', 'cancelled')
    and ii.product_id is not null
  group by ii.business_id, ii.product_id
)
select
  p.id as product_id,
  p.business_id,
  p.name,
  p.sku,
  p.category,
  p.current_stock,
  p.avg_cost,
  coalesce(s.units_sold, 0) as units_sold,
  coalesce(s.revenue, 0) as revenue,
  coalesce(s.cogs, 0) as cogs,
  coalesce(s.revenue, 0) - coalesce(s.cogs, 0) as gross_profit,
  case
    when coalesce(s.revenue, 0) > 0
      then round((coalesce(s.revenue, 0) - coalesce(s.cogs, 0)) / s.revenue * 100, 2)
    else 0
  end as margin_pct
from public.products p
left join sold s on s.product_id = p.id;

create or replace view public.v_low_stock
with (security_invoker = true) as
select
  p.id as product_id,
  p.business_id,
  p.name,
  p.sku,
  p.unit,
  p.current_stock,
  p.min_stock_alert,
  p.avg_cost,
  round(p.current_stock * p.avg_cost, 2) as stock_value,
  case
    when p.current_stock <= 0 then 'out_of_stock'
    when p.current_stock <= p.min_stock_alert then 'low'
    else 'ok'
  end as stock_status
from public.products p
where p.is_active
  and p.current_stock <= p.min_stock_alert;

create or replace view public.v_monthly_profit
with (security_invoker = true) as
select
  i.business_id,
  date_trunc('month', i.date)::date as month,
  coalesce(sum(ii.taxable_value), 0) as net_sales,
  coalesce(sum(ii.qty * ii.unit_cost), 0) as cogs,
  coalesce(sum(ii.taxable_value - ii.qty * ii.unit_cost), 0) as gross_profit,
  count(distinct i.id) as invoice_count
from public.invoices i
join public.invoice_items ii on ii.invoice_id = i.id
where i.status <> 'cancelled'
group by i.business_id, date_trunc('month', i.date)::date;

create or replace view public.v_gst_monthly
with (security_invoker = true) as
with output as (
  select
    i.business_id,
    date_trunc('month', i.date)::date as month,
    sum(ii.cgst_amount) as cgst,
    sum(ii.sgst_amount) as sgst,
    sum(ii.igst_amount) as igst,
    sum(ii.tax_amount) as tax
  from public.invoices i
  join public.invoice_items ii on ii.invoice_id = i.id
  where i.status <> 'cancelled'
  group by i.business_id, date_trunc('month', i.date)::date
),
input as (
  select
    u.business_id,
    date_trunc('month', u.date)::date as month,
    sum(pi.cgst_amount) as cgst,
    sum(pi.sgst_amount) as sgst,
    sum(pi.igst_amount) as igst,
    sum(pi.tax_amount) as tax
  from public.purchases u
  join public.purchase_items pi on pi.purchase_id = u.id
  where u.status <> 'cancelled'
  group by u.business_id, date_trunc('month', u.date)::date
)
select business_id, month, 'output'::text as kind, cgst, sgst, igst, tax from output
union all
select business_id, month, 'input'::text as kind, cgst, sgst, igst, tax from input;

-- ============================================================================
-- 11. Row Level Security
-- ============================================================================

alter table public.businesses enable row level security;
alter table public.profiles enable row level security;
alter table public.business_members enable row level security;
alter table public.contacts enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.ai_insights enable row level security;
alter table public.ai_chat_history enable row level security;
alter table public.audit_log enable row level security;
grant select, insert on public.audit_log to service_role;
grant select on public.audit_log to authenticated;
alter table public.document_sequences enable row level security;

-- businesses -----------------------------------------------------------------
drop policy if exists businesses_select on public.businesses;
create policy businesses_select on public.businesses
  for select to authenticated using (public.is_business_member(id));

drop policy if exists businesses_insert on public.businesses;
create policy businesses_insert on public.businesses
  for insert to authenticated with check (owner_id = auth.uid());

drop policy if exists businesses_update on public.businesses;
create policy businesses_update on public.businesses
  for update to authenticated
  using (public.has_business_role(id, array['owner', 'admin']::public.member_role[]))
  with check (public.has_business_role(id, array['owner', 'admin']::public.member_role[]));

drop policy if exists businesses_delete on public.businesses;
create policy businesses_delete on public.businesses
  for delete to authenticated
  using (owner_id = auth.uid());

-- profiles -------------------------------------------------------------------
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles
  for insert to authenticated with check (id = auth.uid());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- business_members -----------------------------------------------------------
drop policy if exists business_members_select on public.business_members;
create policy business_members_select on public.business_members
  for select to authenticated
  using (user_id = auth.uid() or public.is_business_member(business_id));

drop policy if exists business_members_insert on public.business_members;
create policy business_members_insert on public.business_members
  for insert to authenticated
  with check (
    public.has_business_role(business_id, array['owner', 'admin']::public.member_role[])
    or exists (
      select 1 from public.businesses b
      where b.id = business_id and b.owner_id = auth.uid()
    )
  );

drop policy if exists business_members_update on public.business_members;
create policy business_members_update on public.business_members
  for update to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin']::public.member_role[]))
  with check (public.has_business_role(business_id, array['owner', 'admin']::public.member_role[]));

drop policy if exists business_members_delete on public.business_members;
create policy business_members_delete on public.business_members
  for delete to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin']::public.member_role[]));

-- masters: contacts, products -------------------------------------------------
drop policy if exists contacts_select on public.contacts;
create policy contacts_select on public.contacts
  for select to authenticated using (public.is_business_member(business_id));

drop policy if exists contacts_write on public.contacts;
create policy contacts_write on public.contacts
  for all to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin', 'accountant']::public.member_role[]))
  with check (public.has_business_role(business_id, array['owner', 'admin', 'accountant']::public.member_role[]));

drop policy if exists products_select on public.products;
create policy products_select on public.products
  for select to authenticated using (public.is_business_member(business_id));

drop policy if exists products_write on public.products;
create policy products_write on public.products
  for all to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin', 'accountant']::public.member_role[]))
  with check (public.has_business_role(business_id, array['owner', 'admin', 'accountant']::public.member_role[]));

-- stock movements ------------------------------------------------------------
drop policy if exists stock_movements_select on public.stock_movements;
create policy stock_movements_select on public.stock_movements
  for select to authenticated using (public.is_business_member(business_id));

drop policy if exists stock_movements_insert on public.stock_movements;
create policy stock_movements_insert on public.stock_movements
  for insert to authenticated
  with check (public.has_business_role(business_id, array['owner', 'admin', 'accountant']::public.member_role[]));

-- invoices -------------------------------------------------------------------
drop policy if exists invoices_select on public.invoices;
create policy invoices_select on public.invoices
  for select to authenticated using (public.is_business_member(business_id));

drop policy if exists invoices_insert on public.invoices;
create policy invoices_insert on public.invoices
  for insert to authenticated
  with check (public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff']::public.member_role[]));

drop policy if exists invoices_update on public.invoices;
create policy invoices_update on public.invoices
  for update to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff']::public.member_role[]))
  with check (public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff']::public.member_role[]));

drop policy if exists invoices_delete on public.invoices;
create policy invoices_delete on public.invoices
  for delete to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin', 'accountant']::public.member_role[]));

drop policy if exists invoice_items_select on public.invoice_items;
create policy invoice_items_select on public.invoice_items
  for select to authenticated using (public.is_business_member(business_id));

drop policy if exists invoice_items_write on public.invoice_items;
create policy invoice_items_write on public.invoice_items
  for all to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff']::public.member_role[]))
  with check (public.has_business_role(business_id, array['owner', 'admin', 'accountant', 'staff']::public.member_role[]));

-- purchases ------------------------------------------------------------------
drop policy if exists purchases_select on public.purchases;
create policy purchases_select on public.purchases
  for select to authenticated using (public.is_business_member(business_id));

drop policy if exists purchases_write on public.purchases;
create policy purchases_write on public.purchases
  for all to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin', 'accountant']::public.member_role[]))
  with check (public.has_business_role(business_id, array['owner', 'admin', 'accountant']::public.member_role[]));

drop policy if exists purchase_items_select on public.purchase_items;
create policy purchase_items_select on public.purchase_items
  for select to authenticated using (public.is_business_member(business_id));

drop policy if exists purchase_items_write on public.purchase_items;
create policy purchase_items_write on public.purchase_items
  for all to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin', 'accountant']::public.member_role[]))
  with check (public.has_business_role(business_id, array['owner', 'admin', 'accountant']::public.member_role[]));

-- payments -------------------------------------------------------------------
drop policy if exists payments_select on public.payments;
create policy payments_select on public.payments
  for select to authenticated using (public.is_business_member(business_id));

drop policy if exists payments_insert on public.payments;
create policy payments_insert on public.payments
  for insert to authenticated
  with check (public.has_business_role(business_id, array['owner', 'admin', 'accountant']::public.member_role[]));

-- expenses -------------------------------------------------------------------
drop policy if exists expenses_select on public.expenses;
create policy expenses_select on public.expenses
  for select to authenticated using (public.is_business_member(business_id));

drop policy if exists expenses_write on public.expenses;
create policy expenses_write on public.expenses
  for all to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin', 'accountant']::public.member_role[]))
  with check (public.has_business_role(business_id, array['owner', 'admin', 'accountant']::public.member_role[]));

-- AI + audit: read via API, writes only by the service role -------------------
drop policy if exists ai_insights_select on public.ai_insights;
create policy ai_insights_select on public.ai_insights
  for select to authenticated using (public.is_business_member(business_id));

drop policy if exists ai_chat_history_select on public.ai_chat_history;
create policy ai_chat_history_select on public.ai_chat_history
  for select to authenticated using (public.is_business_member(business_id));

drop policy if exists audit_log_select on public.audit_log;
create policy audit_log_select on public.audit_log
  for select to authenticated
  using (public.has_business_role(business_id, array['owner', 'admin']::public.member_role[]));

-- ============================================================================
-- 12. Function privileges
-- ============================================================================

revoke all on function public.fn_recalc_invoice(uuid) from public;
revoke all on function public.fn_recalc_purchase(uuid) from public;
revoke all on function public.fn_next_doc_no(uuid, text, text) from public;
revoke all on function public.fn_apply_stock_movement() from public;
revoke all on function public.fn_apply_payment() from public;
revoke all on function public.fn_sync_invoice_stock(uuid) from public;
revoke all on function public.fn_sync_purchase_stock(uuid) from public;

-- Recalc/trigger helpers must be executable by authenticated users because the
-- line-item triggers run with the caller's privileges. Each function re-checks
-- business membership (service_role is exempt because auth.uid() is null).
grant execute on function public.fn_recalc_invoice(uuid) to service_role, authenticated;
grant execute on function public.fn_recalc_purchase(uuid) to service_role, authenticated;
grant execute on function public.fn_apply_stock_movement() to service_role, authenticated;
grant execute on function public.fn_apply_payment() to service_role, authenticated;
grant execute on function public.fn_sync_invoice_stock(uuid) to service_role, authenticated;
grant execute on function public.fn_sync_purchase_stock(uuid) to service_role, authenticated;

-- Numbering stays service-role only: the API allocates document numbers.
grant execute on function public.fn_next_doc_no(uuid, text, text) to service_role;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.is_business_member(uuid) to authenticated;
grant execute on function public.has_business_role(uuid, public.member_role[]) to authenticated;
grant execute on function public.can_access_business_path(text) to authenticated;

-- Additive idempotency for reruns on an existing project.
grant select, insert, update, delete on all tables in schema public to service_role;

-- ============================================================================
-- 13. Storage buckets + path-scoped policies
--    Objects live under {business_id}/... so access follows membership.
-- ============================================================================

do $do$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public)
    values
      ('receipts', 'receipts', false),
      ('product-images', 'product-images', true),
      ('logos', 'logos', true),
      ('avatars', 'avatars', true)
    on conflict (id) do nothing;

    execute $sql$drop policy if exists biz_files_select on storage.objects$sql$;
    execute $sql$
      create policy biz_files_select on storage.objects
      for select to authenticated
      using (
        bucket_id in ('receipts', 'product-images', 'logos')
        and public.can_access_business_path(name)
      )
    $sql$;

    execute $sql$drop policy if exists biz_files_insert on storage.objects$sql$;
    execute $sql$
      create policy biz_files_insert on storage.objects
      for insert to authenticated
      with check (
        bucket_id in ('receipts', 'product-images', 'logos')
        and public.can_access_business_path(name)
      )
    $sql$;

    execute $sql$drop policy if exists biz_files_update on storage.objects$sql$;
    execute $sql$
      create policy biz_files_update on storage.objects
      for update to authenticated
      using (
        bucket_id in ('receipts', 'product-images', 'logos')
        and public.can_access_business_path(name)
      )
    $sql$;

    execute $sql$drop policy if exists biz_files_delete on storage.objects$sql$;
    execute $sql$
      create policy biz_files_delete on storage.objects
      for delete to authenticated
      using (
        bucket_id in ('receipts', 'product-images', 'logos')
        and public.can_access_business_path(name)
      )
    $sql$;

    execute $sql$drop policy if exists avatars_owner_write on storage.objects$sql$;
    execute $sql$
      create policy avatars_owner_write on storage.objects
      for all to authenticated
      using (
        bucket_id = 'avatars'
        and split_part(name, '/', 1) = auth.uid()::text
      )
      with check (
        bucket_id = 'avatars'
        and split_part(name, '/', 1) = auth.uid()::text
      )
    $sql$;
  end if;
end
$do$;

commit;

-- ============================================================================
-- Done. Next: docs/seed.sql (demo business) and the API layer.
-- ============================================================================

-- ============================================================================
-- 7b. Compatibility views (spec aliases) -------------------------------------
-- Thin read-only views over the canonical tables so the product surfaces the
-- names from the spec: contacts/transactions/transaction_items.
-- ============================================================================

create or replace view public.transactions
with (security_invoker = true)
as
select
  i.id,
  i.business_id,
  i.contact_id,
  'sale'::text as type,
  i.invoice_no as invoice_number,
  i.subtotal,
  0::numeric(14, 2) as transport_cost,
  i.discount_total as discount,
  i.total as total_amount,
  i.amount_paid as paid_amount,
  case i.status
    when 'paid' then 'paid'
    when 'partial' then 'partial'
    else 'pending'
  end as payment_status,
  i.date as transaction_date,
  i.notes,
  i.created_at
from public.invoices i
union all
select
  p.id,
  p.business_id,
  p.contact_id,
  'purchase'::text as type,
  p.bill_no as invoice_number,
  p.subtotal,
  (p.freight_inward + coalesce(p.other_charges, 0)) as transport_cost,
  p.discount_total as discount,
  p.total as total_amount,
  p.amount_paid as paid_amount,
  case p.status
    when 'paid' then 'paid'
    when 'partial' then 'partial'
    else 'pending'
  end as payment_status,
  p.date as transaction_date,
  p.notes,
  p.created_at
from public.purchases p;

create or replace view public.transaction_items
with (security_invoker = true)
as
select
  ii.id,
  ii.business_id,
  ii.invoice_id as transaction_id,
  ii.product_id,
  ii.description,
  ii.qty as quantity,
  ii.rate as unit_price,
  ii.unit_cost as cost_price_at_time,
  ii.line_total as total_price
from public.invoice_items ii
union all
select
  pi.id,
  pi.business_id,
  pi.purchase_id as transaction_id,
  pi.product_id,
  pi.description,
  pi.qty as quantity,
  pi.rate as unit_price,
  pi.landed_unit_cost as cost_price_at_time,
  pi.line_total as total_price
from public.purchase_items pi;

-- ============================================================================
-- 14. AI Operator — daily briefing, approvals and prepared documents
--     One operation per kind per business per day. The API (service role)
--     writes these after verifying business membership and owner/admin role.
-- ============================================================================

create table if not exists public.ai_operations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  operation_date date not null default current_date,
  kind text not null check (kind in ('restock_purchase', 'payment_followups', 'replenishment_invoices')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  priority text not null default 'medium' check (priority in ('critical', 'high', 'medium', 'low')),
  title text not null,
  summary text not null,
  reason text not null default '',
  impact_amount numeric(14, 2) not null default 0,
  confidence integer not null default 80 check (confidence between 0 and 100),
  payload jsonb not null default '{}'::jsonb,
  prepared_docs jsonb not null default '[]'::jsonb,
  approved_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz,
  rejected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, operation_date, kind)
);

create index if not exists ai_operations_business_day_idx
  on public.ai_operations (business_id, operation_date desc, created_at desc);

alter table public.ai_operations enable row level security;

grant select, insert, update, delete on public.ai_operations to service_role;
grant select on public.ai_operations to authenticated;

drop policy if exists ai_operations_select on public.ai_operations;
create policy ai_operations_select on public.ai_operations
  for select to authenticated using (public.is_business_member(business_id));
