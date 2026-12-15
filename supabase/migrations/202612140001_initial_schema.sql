-- Mendaraa Invitation — Initial PostgreSQL Schema
-- UUID primary keys, foreign keys, indexes, timestamps, soft deletion

create extension if not exists pgcrypto;

-- 1. Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Workspaces
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  slug text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

-- 3. Themes (reusable global visual identities)
create table if not exists public.themes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete set null,
  name text not null,
  is_system boolean not null default false,
  config jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Templates & Template Versions
create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete cascade,
  owner_id uuid references public.profiles(id) on delete set null,
  name text not null,
  description text,
  category text not null check (
    category in ('wedding', 'engagement', 'birthday', 'graduation', 'corporate', 'minimalist', 'elegant', 'modern', 'traditional', 'custom')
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

create table if not exists public.template_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.templates(id) on delete cascade,
  version_number int not null,
  document_json jsonb not null,
  created_at timestamptz not null default now(),
  unique (template_id, version_number)
);

-- 5. Invitation Projects & Project Settings
create table if not exists public.projects (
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

create table if not exists public.project_settings (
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

-- 6. Normalized Pages, Component Groups, Components, Animations (optional relational mirror / indexing)
create table if not exists public.pages (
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

create table if not exists public.component_groups (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.pages(id) on delete cascade,
  parent_group_id uuid references public.component_groups(id) on delete cascade,
  name text not null,
  locked boolean not null default false,
  hidden boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.components (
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

create table if not exists public.animations (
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

-- 7. Publication Versions (immutable published snapshots)
create table if not exists public.publication_versions (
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

-- 8. Media Folders, Media Assets & Custom Fonts
create table if not exists public.media_folders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  parent_folder_id uuid references public.media_folders(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.media_assets (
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

create table if not exists public.custom_fonts (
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

-- 9. Guests, Guest Groups, CSV Import Jobs & Secure Invitation Tokens
create table if not exists public.guest_groups (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  color text default '#78716c',
  created_at timestamptz not null default now(),
  unique (project_id, name)
);

create table if not exists public.guests (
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

create table if not exists public.guest_import_jobs (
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

create table if not exists public.invitation_tokens (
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

-- 10. RSVP Responses
create table if not exists public.rsvp_responses (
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

-- 11. Analytics Events (privacy-minimal)
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  token_id uuid references public.invitation_tokens(id) on delete set null,
  event_type text not null check (event_type in ('page_view', 'guest_view', 'rsvp_submit', 'share_click')),
  device_category text not null default 'unknown' check (device_category in ('mobile', 'tablet', 'desktop', 'unknown')),
  visitor_hash text,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_projects_workspace on public.projects(workspace_id) where deleted_at is null;
create index if not exists idx_projects_slug on public.projects(slug) where status = 'published' and deleted_at is null;
create index if not exists idx_pages_project on public.pages(project_id, sort_order);
create index if not exists idx_components_page on public.components(page_id, z_index);
create index if not exists idx_guests_project on public.guests(project_id) where deleted_at is null;
create index if not exists idx_invitation_tokens_token on public.invitation_tokens(token) where revoked_at is null;
create index if not exists idx_rsvp_project on public.rsvp_responses(project_id, submitted_at desc);
create index if not exists idx_analytics_project_time on public.analytics_events(project_id, created_at desc);
create index if not exists idx_media_workspace on public.media_assets(workspace_id, kind) where deleted_at is null;

-- Updated-at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at before update on public.projects
  for each row execute function public.set_updated_at();

drop trigger if exists trg_guests_updated_at on public.guests;
create trigger trg_guests_updated_at before update on public.guests
  for each row execute function public.set_updated_at();

drop trigger if exists trg_rsvp_updated_at on public.rsvp_responses;
create trigger trg_rsvp_updated_at before update on public.rsvp_responses
  for each row execute function public.set_updated_at();
