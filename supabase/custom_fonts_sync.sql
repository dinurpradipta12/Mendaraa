-- ============================================================================
-- MENDARAA INVITATION — CUSTOM & LOCAL FONT CLOUD SYNC (SUPABASE SQL)
-- Aman dijalankan berkali-kali (idempotent) tanpa menghapus data yang ada.
-- Jalankan langsung di Supabase Dashboard -> SQL Editor -> Run.
-- ============================================================================

-- 1. Pastikan tabel public.custom_fonts tersedia & lengkap untuk sinkronisasi lintas device
create table if not exists public.custom_fonts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  owner_id uuid references auth.users(id) on delete cascade,
  media_asset_id uuid references public.media_assets(id) on delete set null,
  family_name text not null,
  font_weight text not null default '400',
  font_style text not null default 'normal',
  format text not null check (format in ('woff2', 'woff', 'ttf', 'otf')),
  file_url text not null,
  source text not null default 'upload' check (source in ('upload', 'local-sync')),
  size_bytes bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Tambahkan kolom baru jika tabel sudah dibuat sebelumnya
alter table public.custom_fonts
  add column if not exists owner_id uuid references auth.users(id) on delete cascade,
  add column if not exists source text not null default 'upload',
  add column if not exists size_bytes bigint not null default 0,
  add column if not exists updated_at timestamptz not null default now();

-- Pastikan constraint check source valid
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'custom_fonts_source_check'
      and conrelid = 'public.custom_fonts'::regclass
  ) then
    alter table public.custom_fonts
      add constraint custom_fonts_source_check check (source in ('upload', 'local-sync'));
  end if;
end $$;

-- Index untuk query cepat lintas workspace & akun
create index if not exists idx_custom_fonts_workspace on public.custom_fonts (workspace_id, created_at desc);
create index if not exists idx_custom_fonts_owner on public.custom_fonts (owner_id, created_at desc);
create unique index if not exists idx_custom_fonts_ws_family_unique
  on public.custom_fonts (workspace_id, lower(family_name), font_weight, font_style);

-- 2. Aktifkan RLS & Policies untuk public.custom_fonts
alter table public.custom_fonts enable row level security;

drop policy if exists "custom_fonts_all_member" on public.custom_fonts;
drop policy if exists "custom_fonts_select_sync" on public.custom_fonts;
drop policy if exists "custom_fonts_insert_member" on public.custom_fonts;
drop policy if exists "custom_fonts_update_member" on public.custom_fonts;
drop policy if exists "custom_fonts_delete_member" on public.custom_fonts;

-- Publik & semua device dapat membaca metadata font agar halaman undangan & preview selalu sinkron
create policy "custom_fonts_select_sync"
  on public.custom_fonts
  for select
  using (true);

-- Pemilik / anggota workspace dapat menambah, mengubah, dan menghapus font miliknya
create policy "custom_fonts_insert_member"
  on public.custom_fonts
  for insert
  with check (
    auth.uid() = owner_id
    or public.is_workspace_member(workspace_id)
  );

create policy "custom_fonts_update_member"
  on public.custom_fonts
  for update
  using (
    auth.uid() = owner_id
    or public.is_workspace_member(workspace_id)
  )
  with check (
    auth.uid() = owner_id
    or public.is_workspace_member(workspace_id)
  );

create policy "custom_fonts_delete_member"
  on public.custom_fonts
  for delete
  using (
    auth.uid() = owner_id
    or public.is_workspace_member(workspace_id)
  );

-- 3. Storage Bucket 'custom-fonts' (Public read, 15 MB limit, mendukung WOFF2/WOFF/TTF/OTF & local font blobs)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'custom-fonts',
  'custom-fonts',
  true,
  15728640,
  array[
    'font/woff2',
    'font/woff',
    'font/ttf',
    'font/otf',
    'font/sfnt',
    'application/font-woff',
    'application/font-woff2',
    'application/x-font-ttf',
    'application/x-font-opentype',
    'application/vnd.ms-opentype',
    'application/octet-stream'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Pastikan Storage RLS policies mengizinkan public read & authenticated member write untuk bucket custom-fonts
drop policy if exists "custom_fonts_storage_public_read" on storage.objects;
drop policy if exists "custom_fonts_storage_member_insert" on storage.objects;
drop policy if exists "custom_fonts_storage_member_update" on storage.objects;
drop policy if exists "custom_fonts_storage_member_delete" on storage.objects;

create policy "custom_fonts_storage_public_read"
  on storage.objects
  for select
  using (bucket_id = 'custom-fonts');

create policy "custom_fonts_storage_member_insert"
  on storage.objects
  for insert
  with check (
    bucket_id = 'custom-fonts'
    and auth.role() = 'authenticated'
  );

create policy "custom_fonts_storage_member_update"
  on storage.objects
  for update
  using (
    bucket_id = 'custom-fonts'
    and auth.role() = 'authenticated'
  );

create policy "custom_fonts_storage_member_delete"
  on storage.objects
  for delete
  using (
    bucket_id = 'custom-fonts'
    and auth.role() = 'authenticated'
  );
