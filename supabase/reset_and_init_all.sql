-- ============================================================================
-- MENDARAA INVITATION — FULL RESET (DATA = 0) & COMPLETE SCHEMA INITIALIZATION
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 0. RESET TOTAL: HAPUS SEMUA TABEL, POLICY STORAGE, & OBJEK LAMA
-- ----------------------------------------------------------------------------
drop trigger if exists on_auth_user_created on auth.users;

drop table if exists public.template_import_jobs cascade;
drop table if exists public.template_assets cascade;
drop table if exists public.template_versions cascade;
drop table if exists public.template_library cascade;
drop table if exists public.template_licenses cascade;
drop table if exists public.template_sources cascade;

drop table if exists public.analytics_events cascade;
drop table if exists public.rsvp_responses cascade;
drop table if exists public.invitation_tokens cascade;
drop table if exists public.guest_import_jobs cascade;
drop table if exists public.guests cascade;
drop table if exists public.guest_groups cascade;
drop table if exists public.custom_fonts cascade;
drop table if exists public.media_assets cascade;
drop table if exists public.media_folders cascade;
drop table if exists public.publication_versions cascade;
drop table if exists public.animations cascade;
drop table if exists public.components cascade;
drop table if exists public.component_groups cascade;
drop table if exists public.pages cascade;
drop table if exists public.project_settings cascade;
drop table if exists public.projects cascade;
drop table if exists public.templates cascade;
drop table if exists public.themes cascade;
drop table if exists public.workspace_members cascade;
drop table if exists public.workspaces cascade;
drop table if exists public.profiles cascade;

-- Catatan: Supabase melarang DELETE langsung pada storage.objects via SQL.
-- Untuk mengosongkan file Storage, gunakan menu Storage -> Empty Bucket di Supabase Dashboard.

-- ----------------------------------------------------------------------------
-- 1. CORE TABLES: PROFILES, WORKSPACES, THEMES
-- ----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  description text default '',
  slug text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table public.themes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete set null,
  name text not null,
  is_system boolean not null default false,
  config jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. TEMPLATE LIBRARY, IMPORTER, LICENSES, SOURCES, ASSETS, VERSIONS & JOBS
-- ----------------------------------------------------------------------------
create table public.templates (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete set null,
  name text not null,
  description text,
  category text not null check (
    category in (
      'wedding', 'engagement', 'birthday', 'graduation', 'corporate',
      'minimalist', 'elegant', 'luxury', 'modern', 'traditional', 'custom'
    )
  ),
  is_system boolean not null default false,
  is_public boolean not null default false,
  thumbnail_url text,
  tags text[] not null default '{}',
  current_version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.template_sources (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  source_name text not null,
  source_type text not null check (
    source_type in ('native_json', 'compatible_json', 'html_css', 'zip_package', 'git_repo', 'url')
  ),
  source_url text,
  repository_url text,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.template_licenses (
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

create table public.template_library (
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

create table public.template_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid references public.templates(id) on delete cascade,
  library_template_id uuid references public.template_library(id) on delete cascade,
  version_number int not null default 1,
  version_tag text not null default '1.0.0',
  changelog text not null default '',
  author text not null default 'System',
  compatibility_status text not null default 'compatible',
  validation_report jsonb not null default '{}'::jsonb,
  document jsonb not null default '{}'::jsonb,
  document_json jsonb,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.template_assets (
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

create table public.template_import_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  library_template_id uuid references public.template_library(id) on delete set null,
  source_id uuid references public.template_sources(id) on delete set null,
  source_file_name text not null,
  detected_format text not null,
  status text not null check (status in ('succeeded', 'failed', 'needs_review')),
  compatibility_status text not null default 'needs_review',
  error_count int not null default 0,
  warning_count int not null default 0,
  unsupported_count int not null default 0,
  validation_report jsonb not null default '{}'::jsonb,
  pipeline_stages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. PROJECTS, PAGES, COMPONENTS, ANIMATIONS & PUBLICATIONS
-- ----------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  template_id uuid references public.templates(id) on delete set null,
  name text not null,
  event_type text not null check (
    event_type in ('wedding', 'engagement', 'birthday', 'graduation', 'corporate', 'custom')
  ),
  status text not null default 'draft' check (status in ('draft', 'published', 'unpublished', 'archived')),
  slug text unique,
  thumbnail_url text,
  schema_version int not null default 1,
  document_json jsonb not null,
  version_number int not null default 1,
  published_version_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  deleted_at timestamptz
);

create table public.project_settings (
  project_id uuid primary key references public.projects(id) on delete cascade,
  seo_title text,
  seo_description text,
  og_image_url text,
  allow_rsvp boolean not null default true,
  allow_rsvp_update boolean not null default true,
  rsvp_deadline timestamptz,
  require_guest_token boolean not null default false,
  custom_domain text,
  updated_at timestamptz not null default now()
);

create table public.pages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  canvas_config jsonb not null default '{}'::jsonb,
  background_config jsonb not null default '{}'::jsonb,
  transition_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.component_groups (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.pages(id) on delete cascade,
  parent_group_id uuid references public.component_groups(id) on delete cascade,
  name text not null,
  locked boolean not null default false,
  hidden boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.components (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.pages(id) on delete cascade,
  group_id uuid references public.component_groups(id) on delete set null,
  type text not null,
  name text not null,
  z_index int not null default 0,
  locked boolean not null default false,
  hidden boolean not null default false,
  layout_json jsonb not null,
  props_json jsonb not null,
  style_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.animations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  component_id uuid not null references public.components(id) on delete cascade,
  trigger text not null check (trigger in ('entrance', 'exit', 'loop', 'hover', 'scroll', 'click')),
  preset text not null,
  duration_ms int not null default 600,
  delay_ms int not null default 0,
  easing text not null default 'ease-out',
  iterations int not null default 1,
  keyframes_json jsonb,
  created_at timestamptz not null default now()
);

create table public.publication_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  version_number int not null,
  slug text not null,
  snapshot_json jsonb not null,
  seo_json jsonb not null default '{}'::jsonb,
  published_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (project_id, version_number)
);

alter table public.projects
  add constraint projects_published_version_fk
  foreign key (published_version_id) references public.publication_versions(id) on delete set null;

-- ----------------------------------------------------------------------------
-- 4. MEDIA, CUSTOM FONTS, GUESTS, TOKENS, RSVPS & ANALYTICS
-- ----------------------------------------------------------------------------
create table public.media_folders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  parent_folder_id uuid references public.media_folders(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  folder_id uuid references public.media_folders(id) on delete set null,
  uploaded_by uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('image', 'audio', 'video', 'font')),
  filename text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  storage_bucket text not null,
  storage_path text not null,
  public_url text,
  width int,
  height int,
  duration_sec numeric,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.custom_fonts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  media_asset_id uuid references public.media_assets(id) on delete cascade,
  family_name text not null,
  font_weight text not null default '400',
  font_style text not null default 'normal',
  format text not null check (format in ('woff2', 'woff', 'ttf', 'otf')),
  file_url text not null,
  created_at timestamptz not null default now()
);

create table public.guest_groups (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  color text default '#78716c',
  created_at timestamptz not null default now(),
  unique (project_id, name)
);

create table public.guests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  group_id uuid references public.guest_groups(id) on delete set null,
  full_name text not null,
  display_name text not null,
  email text,
  phone text,
  group_name text,
  invitation_status text not null default 'pending' check (invitation_status in ('pending', 'sent', 'opened')),
  rsvp_status text not null default 'pending' check (rsvp_status in ('pending', 'attending', 'not_attending', 'maybe')),
  custom_fields jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.guest_import_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  filename text not null,
  total_rows int not null default 0,
  imported_rows int not null default 0,
  duplicate_rows int not null default 0,
  error_rows int not null default 0,
  errors_json jsonb not null default '[]'::jsonb,
  status text not null default 'completed' check (status in ('pending', 'processing', 'completed', 'failed')),
  created_at timestamptz not null default now()
);

create table public.invitation_tokens (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  guest_id uuid not null references public.guests(id) on delete cascade,
  token text not null unique,
  revoked_at timestamptz,
  last_opened_at timestamptz,
  open_count int not null default 0,
  created_at timestamptz not null default now(),
  unique (project_id, guest_id)
);

create table public.rsvp_responses (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  guest_id uuid references public.guests(id) on delete set null,
  token_id uuid references public.invitation_tokens(id) on delete set null,
  respondent_name text not null,
  attendance text not null check (attendance in ('attending', 'not_attending', 'maybe')),
  guest_count int not null default 1 check (guest_count >= 0 and guest_count <= 20),
  message text,
  custom_answers jsonb not null default '{}'::jsonb,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  token_id uuid references public.invitation_tokens(id) on delete set null,
  event_type text not null check (event_type in ('page_view', 'guest_view', 'rsvp_submit', 'share_click')),
  device_category text not null default 'unknown' check (device_category in ('mobile', 'tablet', 'desktop', 'unknown')),
  visitor_hash text,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 5. INDEXES & UPDATED_AT TRIGGERS
-- ----------------------------------------------------------------------------
create index idx_projects_workspace on public.projects(workspace_id) where deleted_at is null;
create index idx_projects_slug on public.projects(slug) where status = 'published' and deleted_at is null;
create index idx_pages_project on public.pages(project_id, sort_order);
create index idx_components_page on public.components(page_id, z_index);
create index idx_guests_project on public.guests(project_id) where deleted_at is null;
create index idx_invitation_tokens_token on public.invitation_tokens(token) where revoked_at is null;
create index idx_rsvp_project on public.rsvp_responses(project_id, submitted_at desc);
create index idx_analytics_project_time on public.analytics_events(project_id, created_at desc);
create index idx_media_workspace on public.media_assets(workspace_id, kind) where deleted_at is null;
create index idx_template_sources_workspace on public.template_sources(workspace_id);
create index idx_template_licenses_workspace on public.template_licenses(workspace_id);
create index idx_template_library_workspace on public.template_library(workspace_id) where deleted_at is null;
create index idx_template_library_category on public.template_library(category) where deleted_at is null;
create index idx_template_library_tags on public.template_library using gin(style_tags);
create index idx_template_versions_library on public.template_versions(library_template_id, created_at desc);
create index idx_template_assets_template on public.template_assets(library_template_id);
create index idx_template_import_jobs_workspace on public.template_import_jobs(workspace_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_workspaces_updated_at before update on public.workspaces for each row execute function public.set_updated_at();
create trigger trg_projects_updated_at before update on public.projects for each row execute function public.set_updated_at();
create trigger trg_guests_updated_at before update on public.guests for each row execute function public.set_updated_at();
create trigger trg_rsvp_updated_at before update on public.rsvp_responses for each row execute function public.set_updated_at();
create trigger trg_template_sources_updated_at before update on public.template_sources for each row execute function public.set_updated_at();
create trigger trg_template_licenses_updated_at before update on public.template_licenses for each row execute function public.set_updated_at();
create trigger trg_template_library_updated_at before update on public.template_library for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. SECURITY HELPER FUNCTIONS & ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
create or replace function public.is_workspace_member(ws_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.workspaces w
    where w.id = ws_id and w.owner_id = auth.uid() and w.deleted_at is null
  )
  or exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = ws_id and wm.user_id = auth.uid()
  );
$$;

create or replace function public.can_access_project(proj_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.projects p
    where p.id = proj_id
      and p.deleted_at is null
      and (p.owner_id = auth.uid() or public.is_workspace_member(p.workspace_id))
  );
$$;

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.themes enable row level security;
alter table public.templates enable row level security;
alter table public.template_sources enable row level security;
alter table public.template_licenses enable row level security;
alter table public.template_library enable row level security;
alter table public.template_versions enable row level security;
alter table public.template_assets enable row level security;
alter table public.template_import_jobs enable row level security;
alter table public.projects enable row level security;
alter table public.project_settings enable row level security;
alter table public.pages enable row level security;
alter table public.component_groups enable row level security;
alter table public.components enable row level security;
alter table public.animations enable row level security;
alter table public.publication_versions enable row level security;
alter table public.media_folders enable row level security;
alter table public.media_assets enable row level security;
alter table public.custom_fonts enable row level security;
alter table public.guest_groups enable row level security;
alter table public.guests enable row level security;
alter table public.guest_import_jobs enable row level security;
alter table public.invitation_tokens enable row level security;
alter table public.rsvp_responses enable row level security;
alter table public.analytics_events enable row level security;

-- Profiles
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);

-- Workspaces
create policy "workspaces_select_member" on public.workspaces for select using (public.is_workspace_member(id));
create policy "workspaces_insert_owner" on public.workspaces for insert with check (owner_id = auth.uid());
create policy "workspaces_update_owner" on public.workspaces for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "workspaces_delete_owner" on public.workspaces for delete using (owner_id = auth.uid());

create policy "workspace_members_select" on public.workspace_members for select using (public.is_workspace_member(workspace_id));
create policy "workspace_members_manage_owner" on public.workspace_members
  for all using (exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid()));

-- Themes & Legacy Templates
create policy "themes_select" on public.themes for select using (is_system = true or public.is_workspace_member(workspace_id));
create policy "themes_write" on public.themes
  for all using (is_system = false and public.is_workspace_member(workspace_id))
  with check (is_system = false and public.is_workspace_member(workspace_id));

create policy "templates_select" on public.templates for select using (is_system = true or is_public = true or public.is_workspace_member(workspace_id));
create policy "templates_write" on public.templates
  for all using (is_system = false and public.is_workspace_member(workspace_id))
  with check (is_system = false and public.is_workspace_member(workspace_id));

-- Template Importer & Library Tables
create policy "template_sources_select" on public.template_sources for select using (public.is_workspace_member(workspace_id));
create policy "template_sources_write" on public.template_sources
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id) and owner_id = auth.uid());

create policy "template_licenses_select" on public.template_licenses
  for select using (
    public.is_workspace_member(workspace_id)
    or exists (
      select 1 from public.template_library tl
      where tl.license_id = id and (tl.is_public = true or tl.is_system = true) and tl.deleted_at is null
    )
  );
create policy "template_licenses_write" on public.template_licenses
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "template_library_select" on public.template_library
  for select using (
    deleted_at is null and (
      is_system = true or is_public = true
      or (workspace_id is not null and public.is_workspace_member(workspace_id))
    )
  );
create policy "template_library_write" on public.template_library
  for all using (is_system = false and workspace_id is not null and public.is_workspace_member(workspace_id))
  with check (is_system = false and workspace_id is not null and public.is_workspace_member(workspace_id));

create policy "template_versions_select" on public.template_versions
  for select using (
    (template_id is not null and exists (
      select 1 from public.templates t
      where t.id = template_id and (t.is_system = true or t.is_public = true or public.is_workspace_member(t.workspace_id))
    ))
    or
    (library_template_id is not null and exists (
      select 1 from public.template_library tl
      where tl.id = library_template_id and tl.deleted_at is null
        and (tl.is_system = true or tl.is_public = true or public.is_workspace_member(tl.workspace_id))
    ))
  );
create policy "template_versions_write" on public.template_versions
  for all using (
    (template_id is not null and exists (
      select 1 from public.templates t
      where t.id = template_id and t.is_system = false and public.is_workspace_member(t.workspace_id)
    ))
    or
    (library_template_id is not null and exists (
      select 1 from public.template_library tl
      where tl.id = library_template_id and tl.is_system = false and public.is_workspace_member(tl.workspace_id)
    ))
  );

create policy "template_assets_select" on public.template_assets
  for select using (
    public.is_workspace_member(workspace_id)
    or exists (
      select 1 from public.template_library tl
      where tl.id = library_template_id and (tl.is_public = true or tl.is_system = true)
    )
  );
create policy "template_assets_write" on public.template_assets
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "template_import_jobs_select" on public.template_import_jobs for select using (public.is_workspace_member(workspace_id));
create policy "template_import_jobs_insert" on public.template_import_jobs
  for insert with check (public.is_workspace_member(workspace_id) and owner_id = auth.uid());

-- Projects & Editor Children
create policy "projects_all_member" on public.projects
  for all using (public.can_access_project(id))
  with check (owner_id = auth.uid() and public.is_workspace_member(workspace_id));
create policy "project_settings_all_member" on public.project_settings for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
create policy "pages_all_member" on public.pages for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
create policy "component_groups_all_member" on public.component_groups
  for all using (exists (select 1 from public.pages pg where pg.id = page_id and public.can_access_project(pg.project_id)));
create policy "components_all_member" on public.components
  for all using (exists (select 1 from public.pages pg where pg.id = page_id and public.can_access_project(pg.project_id)));
create policy "animations_all_member" on public.animations for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
create policy "publication_versions_all_member" on public.publication_versions for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

-- Media & Custom Fonts
create policy "media_folders_all_member" on public.media_folders for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy "media_assets_all_member" on public.media_assets for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy "custom_fonts_all_member" on public.custom_fonts for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));

-- Guests, Tokens, RSVPs & Analytics
create policy "guest_groups_all_member" on public.guest_groups for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
create policy "guests_all_member" on public.guests for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
create policy "guest_import_jobs_all_member" on public.guest_import_jobs for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
create policy "invitation_tokens_all_member" on public.invitation_tokens for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
create policy "rsvp_responses_all_member" on public.rsvp_responses for all using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));
create policy "analytics_events_select_member" on public.analytics_events for select using (public.can_access_project(project_id));

-- ----------------------------------------------------------------------------
-- 7. AUTH SIGNUP TRIGGER & RE-PROVISION EXISTING AUTH USERS
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_ws_id uuid;
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'User'), '@', 1))
  );

  insert into public.workspaces (owner_id, name, description)
  values (new.id, 'Main Workspace', 'Default workspace for your invitations.')
  returning id into new_ws_id;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (new_ws_id, new.id, 'owner');

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Re-create clean profile + 1 empty "Main Workspace" for any existing auth.users
do $$
declare
  u record;
  ws_id uuid;
begin
  for u in select id, email, raw_user_meta_data from auth.users loop
    insert into public.profiles (id, email, full_name)
    values (
      u.id,
      coalesce(u.email, ''),
      coalesce(u.raw_user_meta_data->>'full_name', split_part(coalesce(u.email, 'User'), '@', 1))
    )
    on conflict (id) do nothing;

    insert into public.workspaces (owner_id, name, description)
    values (u.id, 'Main Workspace', 'Default workspace for your invitations.')
    returning id into ws_id;

    insert into public.workspace_members (workspace_id, user_id, role)
    values (ws_id, u.id, 'owner')
    on conflict do nothing;
  end loop;
end;
$$;

-- ----------------------------------------------------------------------------
-- 8. SUPABASE STORAGE BUCKETS & POLICIES
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('invitation-media', 'invitation-media', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'video/mp4', 'video/webm']),
  ('custom-fonts', 'custom-fonts', true, 5242880, array['font/woff2', 'font/woff', 'font/ttf', 'font/otf', 'application/octet-stream']),
  ('audio-tracks', 'audio-tracks', true, 15728640, array['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4'])
on conflict (id) do nothing;

drop policy if exists "storage_public_read" on storage.objects;
create policy "storage_public_read" on storage.objects
  for select using (bucket_id in ('invitation-media', 'custom-fonts', 'audio-tracks'));

drop policy if exists "storage_workspace_upload" on storage.objects;
create policy "storage_workspace_upload" on storage.objects
  for insert with check (
    bucket_id in ('invitation-media', 'custom-fonts', 'audio-tracks')
    and auth.role() = 'authenticated'
    and public.is_workspace_member((storage.foldername(name))[1]::uuid)
  );

drop policy if exists "storage_workspace_delete" on storage.objects;
create policy "storage_workspace_delete" on storage.objects
  for delete using (
    bucket_id in ('invitation-media', 'custom-fonts', 'audio-tracks')
    and auth.role() = 'authenticated'
    and public.is_workspace_member((storage.foldername(name))[1]::uuid)
  );
