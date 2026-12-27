-- ============================================================================
-- SOFTWARE DEVELOPER MACHINE (SDM) ERP — COMPLETE SUPABASE POSTGRESQL SCHEMA
-- Run this once in Supabase Dashboard -> SQL Editor -> New Query -> Run
-- Safe to re-run (uses IF NOT EXISTS and DROP POLICY IF EXISTS).
-- ============================================================================

-- 1. Company Configuration
create table if not exists public.company_config (
  id text primary key default 'default',
  name text not null default 'Software Developer Machine',
  subtitle text,
  leader text not null default 'SDM Admin',
  leader_title text,
  admin_username text default 'admin',
  admin_password_hash text,
  currency text default '$',
  tax_rate numeric default 8.5,
  logo_url text default '/sdm_logo.svg',
  banner_url text,
  login_bg_url text,
  login_avatar_url text default '/sdm_logo.svg',
  login_title text,
  login_subtitle text,
  theme text default 'macos-light',
  sound_enabled integer default 0,
  "current_role" text,
  splash_mode text default 'macos',
  splash_video_url text,
  google_account_email text,
  tile_names text,
  module_themes text,
  splash_config text,
  team_mode_permissions text,
  menu_configuration text,
  updated_at timestamptz default now()
);

-- 2. Staff Accounts
create table if not exists public.staff_accounts (
  id text primary key,
  name text not null,
  username text not null unique,
  email text not null unique,
  password_hash text not null default '',
  role text not null,
  department text,
  status text default 'Active',
  allowed_modules text, -- JSON array string
  assigned_tasks text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 3. Inventory / Software Assets & Licenses
create table if not exists public.inventory (
  id text primary key,
  name text not null,
  sku text,
  category text not null default 'General',
  stock integer not null default 0,
  min_stock integer not null default 5,
  unit_price numeric not null default 0,
  sale_price numeric not null default 0,
  supplier text,
  location text default 'Units',
  status text default 'In Stock',
  last_restocked text,
  image_url text,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 4. Client Invoices
create table if not exists public.invoices (
  id text primary key,
  client_name text not null,
  client_email text,
  date text,
  due_date text,
  status text default 'Pending',
  items text, -- JSON array string
  subtotal numeric not null default 0,
  tax numeric not null default 0,
  total numeric not null default 0,
  notes text,
  created_at timestamptz default now()
);

-- 5. Finance & Cloud Ledger Transactions
create table if not exists public.transactions (
  id text primary key,
  date text,
  type text not null,
  category text not null,
  amount numeric not null default 0,
  reference text,
  account text,
  description text,
  created_at timestamptz default now()
);

-- 6. Team Directory (HR)
create table if not exists public.operatives (
  id text primary key,
  name text not null,
  rank text,
  role text not null,
  department text,
  email text,
  phone text,
  salary numeric default 0,
  status text default 'Active',
  avatar_url text,
  hire_date text,
  created_at timestamptz default now()
);

-- 7. Sprint Tasks
create table if not exists public.tasks (
  id text primary key,
  title text not null,
  description text,
  module text default 'General',
  priority text default 'High',
  stage text not null default 'todo',
  blocked_reason text,
  assignee text,
  assignee_avatar text,
  due_date text,
  progress integer default 0,
  completed_at text,
  created_at timestamptz default now()
);

-- 8. Software Projects
create table if not exists public.projects (
  id text primary key,
  name text not null,
  client text,
  budget numeric default 0,
  spent numeric default 0,
  start_date text,
  deadline text,
  status text default 'On Track',
  progress integer default 0,
  lead text,
  description text,
  created_at timestamptz default now()
);

-- 9. Specs, Notes & Reminders
create table if not exists public.notes (
  id text primary key,
  title text not null,
  content_html text not null default '',
  is_team integer default 0,
  author_id text default 'system',
  author_name text default 'SDM Admin',
  category text default 'General',
  tags text,
  is_pinned integer default 0,
  color_tag text default '#0071E3',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.reminders (
  id text primary key,
  note_id text,
  title text not null,
  timestamp text not null,
  recurring_interval text default 'none',
  priority text default 'High',
  status text default 'pending',
  assigned_user_id text,
  created_at timestamptz default now()
);

-- 10. Custom Trackers (Client Requirements, Bug Log, etc.)
create table if not exists public.custom_modules (
  id text primary key,
  name text not null,
  slug text not null unique,
  icon text default 'Layers',
  category text default 'Engineering',
  description text,
  fields text,
  records text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 11. Audit Logs
create table if not exists public.audit_logs (
  id text primary key,
  timestamp text not null,
  "user" text not null,
  role text,
  action text not null,
  details text,
  created_at timestamptz default now()
);

-- 12. Media Files Metadata Index (Supabase Storage Bucket: erp-assets)
create table if not exists public.media_files (
  id text primary key,
  filename text not null,
  original_name text not null,
  mime_type text not null,
  size_bytes integer not null,
  storage_type text default 'supabase',
  file_url text not null,
  entity_type text,
  entity_id text,
  uploaded_by text,
  created_at timestamptz default now()
);

-- 13. Exercise Workspace (Dumbbells & Bodyweight Muscle Gain)
create table if not exists public.exercises (
  id text primary key,
  name text not null,
  equipment text not null, -- 'Dumbbells' | 'Bodyweight'
  muscle text not null,
  difficulty text default 'Beginner',
  sets integer default 3,
  reps text default '10-12',
  rest_sec integer default 60,
  cues text,
  created_at timestamptz default now()
);

-- Helpful Indexes
create index if not exists idx_inventory_category on public.inventory(category);
create index if not exists idx_invoices_status on public.invoices(status);
create index if not exists idx_transactions_type on public.transactions(type);
create index if not exists idx_tasks_stage on public.tasks(stage);
create index if not exists idx_media_files_entity on public.media_files(entity_type, entity_id);

-- ============================================================================
-- REALTIME REPLICATION (Enable instant cross-device WebSocket sync)
-- ============================================================================
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'company_config', 'inventory', 'invoices', 'transactions',
    'operatives', 'tasks', 'projects', 'notes', 'reminders',
    'custom_modules', 'exercises'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;

-- ============================================================================
-- SUPABASE STORAGE BUCKET: erp-assets (Logos, Banners, Media Uploads)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('erp-assets', 'erp-assets', true)
on conflict (id) do nothing;

drop policy if exists "Public Access erp-assets" on storage.objects;
create policy "Public Access erp-assets"
  on storage.objects for select
  using (bucket_id = 'erp-assets');

drop policy if exists "Upload Access erp-assets" on storage.objects;
create policy "Upload Access erp-assets"
  on storage.objects for insert
  with check (bucket_id = 'erp-assets');

drop policy if exists "Update Access erp-assets" on storage.objects;
create policy "Update Access erp-assets"
  on storage.objects for update
  with check (bucket_id = 'erp-assets');

-- ============================================================================
-- TABLE GRANTS & RLS POLICIES (Required for sb_publishable_ / anon client keys)
-- ============================================================================
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'company_config', 'staff_accounts', 'inventory', 'invoices', 'transactions',
    'operatives', 'tasks', 'projects', 'notes', 'reminders',
    'custom_modules', 'audit_logs', 'media_files', 'exercises'
  ] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('drop policy if exists "SDM ERP Full Access" on public.%I', tbl);
    execute format('create policy "SDM ERP Full Access" on public.%I for all to anon, authenticated using (true) with check (true)', tbl);
  end loop;
end $$;
