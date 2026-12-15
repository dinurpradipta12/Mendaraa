-- Mendaraa Invitation — Template Importer & Template Library Schema + RLS
-- Tables: template_sources, template_licenses, template_library, template_versions, template_assets, template_import_jobs

-- 1. Template Sources (external repositories, URLs, or package origins)
create table if not exists public.template_sources (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  source_name text not null,
  source_type text not null check (source_type in ('native_json', 'compatible_json', 'html_css', 'zip_package', 'git_repo', 'url')),
  source_url text,
  repository_url text,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_template_sources_workspace on public.template_sources(workspace_id);

-- 2. Template Licenses (strict license metadata — unknown licenses NEVER default to commercial_use_allowed = true)
create table if not exists public.template_licenses (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  license_name text not null,
  spdx_id text,
  license_url text,
  source_repository text,
  original_author text not null,
  attribution_required boolean not null default true,
  commercial_use_allowed boolean not null default false,
  modification_allowed boolean not null default false,
  redistribution_allowed boolean not null default false,
  is_unknown_license boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_template_licenses_workspace on public.template_licenses(workspace_id);

-- 3. Template Library (searchable catalog of native + imported templates)
create table if not exists public.template_library (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete cascade,
  owner_id uuid references auth.users(id) on delete set null,
  source_id uuid references public.template_sources(id) on delete set null,
  license_id uuid not null references public.template_licenses(id) on delete restrict,
  name text not null,
  description text not null default '',
  category text not null check (
    category in (
      'wedding', 'engagement', 'birthday', 'graduation', 'corporate',
      'traditional', 'minimalist', 'luxury', 'elegant', 'modern', 'custom'
    )
  ),
  event_type text not null default 'wedding',
  style_tags text[] not null default '{}',
  author text not null default 'Unknown Author',
  version text not null default '1.0.0',
  source_url text,
  thumbnail_url text,
  compatibility_status text not null default 'compatible' check (
    compatibility_status in ('native', 'compatible', 'partial', 'needs_review')
  ),
  is_public boolean not null default false,
  is_system boolean not null default false,
  active_document jsonb not null,
  imported_at timestamptz not null default now(),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_template_library_workspace on public.template_library(workspace_id) where deleted_at is null;
create index if not exists idx_template_library_category on public.template_library(category) where deleted_at is null;
create index if not exists idx_template_library_tags on public.template_library using gin(style_tags);

-- 4. Template Versions (aligns with 0001 template_versions and adds library versioning & rollback columns)
create table if not exists public.template_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid references public.templates(id) on delete cascade,
  version_number integer not null default 1,
  document jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.template_versions
  add column if not exists library_template_id uuid references public.template_library(id) on delete cascade,
  add column if not exists version_tag text not null default '1.0.0',
  add column if not exists changelog text not null default '',
  add column if not exists author text not null default 'System',
  add column if not exists compatibility_status text not null default 'compatible',
  add column if not exists validation_report jsonb not null default '{}'::jsonb,
  add column if not exists is_active boolean not null default false;

create index if not exists idx_template_versions_library on public.template_versions(library_template_id, created_at desc);

-- 5. Template Assets (extracted images, fonts, audio bound to a library template)
create table if not exists public.template_assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  library_template_id uuid not null references public.template_library(id) on delete cascade,
  kind text not null check (kind in ('image', 'font', 'audio', 'video')),
  original_path text not null,
  storage_path text,
  public_url text not null,
  mime_type text not null,
  size_bytes bigint not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_template_assets_template on public.template_assets(library_template_id);

-- 6. Template Import Jobs (audit trail, conversion logs, and validation reports)
create table if not exists public.template_import_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  library_template_id uuid references public.template_library(id) on delete set null,
  source_id uuid references public.template_sources(id) on delete set null,
  source_file_name text not null,
  detected_format text not null,
  status text not null check (status in ('succeeded', 'failed', 'needs_review')),
  compatibility_status text not null default 'needs_review',
  error_count integer not null default 0,
  warning_count integer not null default 0,
  unsupported_count integer not null default 0,
  validation_report jsonb not null default '{}'::jsonb,
  pipeline_stages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_template_import_jobs_workspace on public.template_import_jobs(workspace_id, created_at desc);

-- Updated-at triggers (reusing public.set_updated_at from initial schema)
drop trigger if exists trg_template_sources_updated_at on public.template_sources;
create trigger trg_template_sources_updated_at
  before update on public.template_sources
  for each row execute function public.set_updated_at();

drop trigger if exists trg_template_licenses_updated_at on public.template_licenses;
create trigger trg_template_licenses_updated_at
  before update on public.template_licenses
  for each row execute function public.set_updated_at();

drop trigger if exists trg_template_library_updated_at on public.template_library;
create trigger trg_template_library_updated_at
  before update on public.template_library
  for each row execute function public.set_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
alter table public.template_sources enable row level security;
alter table public.template_licenses enable row level security;
alter table public.template_library enable row level security;
alter table public.template_versions enable row level security;
alter table public.template_assets enable row level security;
alter table public.template_import_jobs enable row level security;

-- template_sources: workspace members only
drop policy if exists "template_sources_select" on public.template_sources;
create policy "template_sources_select" on public.template_sources
  for select using (public.is_workspace_member(workspace_id));

drop policy if exists "template_sources_write" on public.template_sources;
create policy "template_sources_write" on public.template_sources
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id) and owner_id = auth.uid());

-- template_licenses: workspace members can read/write; public library licenses readable
drop policy if exists "template_licenses_select" on public.template_licenses;
create policy "template_licenses_select" on public.template_licenses
  for select using (
    public.is_workspace_member(workspace_id)
    or exists (
      select 1 from public.template_library tl
      where tl.license_id = id and (tl.is_public = true or tl.is_system = true) and tl.deleted_at is null
    )
  );

drop policy if exists "template_licenses_write" on public.template_licenses;
create policy "template_licenses_write" on public.template_licenses
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

-- template_library: public/system readable by authenticated users; workspace-owned readable & writable by members
drop policy if exists "template_library_select" on public.template_library;
create policy "template_library_select" on public.template_library
  for select using (
    deleted_at is null and (
      is_system = true
      or is_public = true
      or (workspace_id is not null and public.is_workspace_member(workspace_id))
    )
  );

drop policy if exists "template_library_write" on public.template_library;
create policy "template_library_write" on public.template_library
  for all using (
    is_system = false
    and workspace_id is not null
    and public.is_workspace_member(workspace_id)
  )
  with check (
    is_system = false
    and workspace_id is not null
    and public.is_workspace_member(workspace_id)
  );

-- template_versions: accessible if parent template_library or legacy template is accessible
drop policy if exists "template_versions_library_select" on public.template_versions;
create policy "template_versions_library_select" on public.template_versions
  for select using (
    library_template_id is not null and exists (
      select 1 from public.template_library tl
      where tl.id = library_template_id
        and tl.deleted_at is null
        and (tl.is_system = true or tl.is_public = true or public.is_workspace_member(tl.workspace_id))
    )
  );

drop policy if exists "template_versions_library_write" on public.template_versions;
create policy "template_versions_library_write" on public.template_versions
  for all using (
    library_template_id is not null and exists (
      select 1 from public.template_library tl
      where tl.id = library_template_id
        and tl.is_system = false
        and public.is_workspace_member(tl.workspace_id)
    )
  )
  with check (
    library_template_id is not null and exists (
      select 1 from public.template_library tl
      where tl.id = library_template_id
        and tl.is_system = false
        and public.is_workspace_member(tl.workspace_id)
    )
  );

-- template_assets: scoped to workspace or public library template
drop policy if exists "template_assets_select" on public.template_assets;
create policy "template_assets_select" on public.template_assets
  for select using (
    public.is_workspace_member(workspace_id)
    or exists (
      select 1 from public.template_library tl
      where tl.id = library_template_id and (tl.is_public = true or tl.is_system = true)
    )
  );

drop policy if exists "template_assets_write" on public.template_assets;
create policy "template_assets_write" on public.template_assets
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

-- template_import_jobs: strictly scoped to workspace members
drop policy if exists "template_import_jobs_select" on public.template_import_jobs;
create policy "template_import_jobs_select" on public.template_import_jobs
  for select using (public.is_workspace_member(workspace_id));

drop policy if exists "template_import_jobs_insert" on public.template_import_jobs;
create policy "template_import_jobs_insert" on public.template_import_jobs
  for insert with check (public.is_workspace_member(workspace_id) and owner_id = auth.uid());
