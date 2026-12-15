-- Mendaraa Invitation — Row Level Security (RLS), Storage Buckets & Policies

-- Helper function: checks if current authenticated user belongs to a workspace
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

-- Helper function: checks if current authenticated user can access a project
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

-- Enable RLS on every table
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.themes enable row level security;
alter table public.templates enable row level security;
alter table public.template_versions enable row level security;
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

-- Profiles: users only see and edit their own profile
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

-- Workspaces: members can read; owners can modify
create policy "workspaces_select_member" on public.workspaces
  for select using (public.is_workspace_member(id));
create policy "workspaces_insert_owner" on public.workspaces
  for insert with check (owner_id = auth.uid());
create policy "workspaces_update_owner" on public.workspaces
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "workspaces_delete_owner" on public.workspaces
  for delete using (owner_id = auth.uid());

create policy "workspace_members_select" on public.workspace_members
  for select using (public.is_workspace_member(workspace_id));
create policy "workspace_members_manage_owner" on public.workspace_members
  for all using (
    exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
  );

-- Themes: system themes are readable by all authenticated users; custom themes scoped to workspace
create policy "themes_select" on public.themes
  for select using (is_system = true or public.is_workspace_member(workspace_id));
create policy "themes_write" on public.themes
  for all using (is_system = false and public.is_workspace_member(workspace_id))
  with check (is_system = false and public.is_workspace_member(workspace_id));

-- Templates: system/public templates readable by all; custom templates scoped to workspace
create policy "templates_select" on public.templates
  for select using (is_system = true or is_public = true or public.is_workspace_member(workspace_id));
create policy "templates_write" on public.templates
  for all using (is_system = false and public.is_workspace_member(workspace_id))
  with check (is_system = false and public.is_workspace_member(workspace_id));

create policy "template_versions_select" on public.template_versions
  for select using (
    exists (
      select 1 from public.templates t
      where t.id = template_id and (t.is_system = true or t.is_public = true or public.is_workspace_member(t.workspace_id))
    )
  );
create policy "template_versions_write" on public.template_versions
  for all using (
    exists (
      select 1 from public.templates t
      where t.id = template_id and t.is_system = false and public.is_workspace_member(t.workspace_id)
    )
  );

-- Projects: strictly scoped to workspace members / owner
create policy "projects_all_member" on public.projects
  for all using (public.can_access_project(id))
  with check (owner_id = auth.uid() and public.is_workspace_member(workspace_id));

create policy "project_settings_all_member" on public.project_settings
  for all using (public.can_access_project(project_id))
  with check (public.can_access_project(project_id));

create policy "pages_all_member" on public.pages
  for all using (public.can_access_project(project_id))
  with check (public.can_access_project(project_id));

create policy "component_groups_all_member" on public.component_groups
  for all using (
    exists (select 1 from public.pages pg where pg.id = page_id and public.can_access_project(pg.project_id))
  );

create policy "components_all_member" on public.components
  for all using (
    exists (select 1 from public.pages pg where pg.id = page_id and public.can_access_project(pg.project_id))
  );

create policy "animations_all_member" on public.animations
  for all using (public.can_access_project(project_id))
  with check (public.can_access_project(project_id));

create policy "publication_versions_all_member" on public.publication_versions
  for all using (public.can_access_project(project_id))
  with check (public.can_access_project(project_id));

-- Media & Fonts: scoped to workspace
create policy "media_folders_all_member" on public.media_folders
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "media_assets_all_member" on public.media_assets
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "custom_fonts_all_member" on public.custom_fonts
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

-- Guests, Tokens, RSVPs & Analytics: private to project members
-- Public reads/writes happen ONLY through server-side Cloudflare Worker endpoints
-- using narrow, validated queries that never expose private guest PII.
create policy "guest_groups_all_member" on public.guest_groups
  for all using (public.can_access_project(project_id))
  with check (public.can_access_project(project_id));

create policy "guests_all_member" on public.guests
  for all using (public.can_access_project(project_id))
  with check (public.can_access_project(project_id));

create policy "guest_import_jobs_all_member" on public.guest_import_jobs
  for all using (public.can_access_project(project_id))
  with check (public.can_access_project(project_id));

create policy "invitation_tokens_all_member" on public.invitation_tokens
  for all using (public.can_access_project(project_id))
  with check (public.can_access_project(project_id));

create policy "rsvp_responses_all_member" on public.rsvp_responses
  for all using (public.can_access_project(project_id))
  with check (public.can_access_project(project_id));

create policy "analytics_events_select_member" on public.analytics_events
  for select using (public.can_access_project(project_id));

-- Auto-create profile & default workspace on user signup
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
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'User'), '@', 1)));

  insert into public.workspaces (owner_id, name)
  values (new.id, 'My Studio')
  returning id into new_ws_id;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (new_ws_id, new.id, 'owner');

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Supabase Storage Buckets & Policies
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('invitation-media', 'invitation-media', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'video/mp4', 'video/webm']),
  ('custom-fonts', 'custom-fonts', true, 5242880, array['font/woff2', 'font/woff', 'font/ttf', 'font/otf', 'application/octet-stream']),
  ('audio-tracks', 'audio-tracks', true, 15728640, array['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4'])
on conflict (id) do nothing;

-- Storage objects policy: path prefix must be `<workspace_id>/...`
create policy "storage_public_read" on storage.objects
  for select using (bucket_id in ('invitation-media', 'custom-fonts', 'audio-tracks'));

create policy "storage_workspace_upload" on storage.objects
  for insert with check (
    bucket_id in ('invitation-media', 'custom-fonts', 'audio-tracks')
    and auth.role() = 'authenticated'
    and public.is_workspace_member((storage.foldername(name))[1]::uuid)
  );

create policy "storage_workspace_delete" on storage.objects
  for delete using (
    bucket_id in ('invitation-media', 'custom-fonts', 'audio-tracks')
    and auth.role() = 'authenticated'
    and public.is_workspace_member((storage.foldername(name))[1]::uuid)
  );
