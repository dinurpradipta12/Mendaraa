-- ============================================================================
-- MENDARAA INVITATION — CUSTOMIZABLE STUDIO WORKSPACE LAYOUTS (SUPABASE SQL)
-- Aman dijalankan berkali-kali (idempotent) tanpa menghapus data yang ada.
-- Jalankan langsung di Supabase Dashboard -> SQL Editor -> Run.
-- ============================================================================

create table if not exists public.user_studio_layouts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  layout_config jsonb not null,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_studio_layouts_owner
  on public.user_studio_layouts (owner_id, updated_at desc);

create unique index if not exists idx_user_studio_layouts_owner_name
  on public.user_studio_layouts (owner_id, lower(name));

alter table public.user_studio_layouts enable row level security;

drop policy if exists "user_studio_layouts_owner_select" on public.user_studio_layouts;
drop policy if exists "user_studio_layouts_owner_insert" on public.user_studio_layouts;
drop policy if exists "user_studio_layouts_owner_update" on public.user_studio_layouts;
drop policy if exists "user_studio_layouts_owner_delete" on public.user_studio_layouts;

create policy "user_studio_layouts_owner_select"
  on public.user_studio_layouts
  for select
  using (auth.uid() = owner_id);

create policy "user_studio_layouts_owner_insert"
  on public.user_studio_layouts
  for insert
  with check (auth.uid() = owner_id);

create policy "user_studio_layouts_owner_update"
  on public.user_studio_layouts
  for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "user_studio_layouts_owner_delete"
  on public.user_studio_layouts
  for delete
  using (auth.uid() = owner_id);
