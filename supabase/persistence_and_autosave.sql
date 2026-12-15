-- ============================================================================
-- MENDARAA INVITATION — CONTINUOUS AUTOSAVE, REVISIONS & ATOMIC PUBLISH SQL
-- ============================================================================
-- Aman dijalankan kapan saja di Supabase SQL Editor (TIDAK menghapus data).
-- Menambahkan:
--   1. Tabel public.project_revisions (riwayat autosave agar edit tidak pernah hilang)
--   2. Policy RLS eksplisit untuk pemilik project (select/insert/update/delete)
--   3. RPC public.save_project_document_atomic (simpan dokumen + naikkan versi + backup revisi)
--   4. RPC public.publish_project_atomic (simpan dokumen terbaru + buat snapshot publik atomik)
-- ============================================================================

-- 1. Tabel riwayat autosave / revisi proyek
create table if not exists public.project_revisions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  version_number integer not null default 1,
  document_json jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_project_revisions_project_version
  on public.project_revisions (project_id, version_number desc);

alter table public.project_revisions enable row level security;

drop policy if exists "project_revisions_owner_all" on public.project_revisions;
create policy "project_revisions_owner_all" on public.project_revisions
  for all
  using (owner_id = auth.uid() or public.can_access_project(project_id))
  with check (owner_id = auth.uid() or public.can_access_project(project_id));

-- 2. Pastikan RLS tabel projects mengizinkan owner secara langsung (anti gagal simpan)
drop policy if exists "projects_all_member" on public.projects;
create policy "projects_all_member" on public.projects
  for all
  using (owner_id = auth.uid() or public.can_access_project(id))
  with check (owner_id = auth.uid());

-- 3. RPC Atomik: Simpan & Autosave Dokumen Proyek + Simpan Revisi
create or replace function public.save_project_document_atomic(
  p_project_id uuid,
  p_name text,
  p_document_json jsonb,
  p_thumbnail_url text default null,
  p_status text default null
)
returns setof public.projects
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_ws_id uuid;
  v_row public.projects;
begin
  if v_uid is null then
    raise exception 'Unauthorized: user not authenticated';
  end if;

  update public.projects
  set
    name = coalesce(nullif(trim(p_name), ''), name),
    document_json = p_document_json,
    thumbnail_url = coalesce(p_thumbnail_url, thumbnail_url),
    status = coalesce(p_status, status),
    version_number = coalesce(version_number, 1) + 1,
    updated_at = now()
  where id = p_project_id
    and (owner_id = v_uid or public.can_access_project(id))
    and deleted_at is null
  returning * into v_row;

  if not found then
    select w.id into v_ws_id
    from public.workspaces w
    where w.owner_id = v_uid and w.deleted_at is null
    order by w.created_at asc
    limit 1;

    if v_ws_id is null then
      insert into public.workspaces (owner_id, name, description)
      values (v_uid, 'Main Workspace', 'Default workspace for your invitations.')
      returning id into v_ws_id;

      insert into public.workspace_members (workspace_id, user_id, role)
      values (v_ws_id, v_uid, 'owner')
      on conflict do nothing;
    end if;

    insert into public.projects (
      id,
      workspace_id,
      owner_id,
      name,
      event_type,
      status,
      document_json,
      thumbnail_url,
      version_number,
      updated_at
    )
    values (
      p_project_id,
      v_ws_id,
      v_uid,
      coalesce(nullif(trim(p_name), ''), 'Untitled Invitation'),
      coalesce(p_document_json->>'eventType', 'wedding'),
      coalesce(p_status, 'draft'),
      p_document_json,
      p_thumbnail_url,
      1,
      now()
    )
    on conflict (id) do update
      set name = excluded.name,
          document_json = excluded.document_json,
          thumbnail_url = excluded.thumbnail_url,
          status = coalesce(p_status, public.projects.status),
          version_number = coalesce(public.projects.version_number, 1) + 1,
          updated_at = now()
    returning * into v_row;
  end if;

  -- Simpan backup revisi terbaru (otomatis pangkas jika > 20 revisi per proyek)
  insert into public.project_revisions (project_id, owner_id, version_number, document_json)
  values (v_row.id, v_uid, v_row.version_number, p_document_json);

  delete from public.project_revisions
  where id in (
    select id from public.project_revisions
    where project_id = v_row.id
    order by version_number desc
    offset 20
  );

  return next v_row;
end;
$$;

grant execute on function public.save_project_document_atomic(uuid, text, jsonb, text, text) to authenticated;

-- 4. RPC Atomik: Publish Proyek (simpan dokumen terbaru + snapshot publik sekaligus)
create or replace function public.publish_project_atomic(
  p_project_id uuid,
  p_slug text,
  p_document_json jsonb,
  p_seo_json jsonb default '{}'::jsonb
)
returns setof public.projects
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_next_ver integer;
  v_pub_id uuid;
  v_row public.projects;
begin
  if v_uid is null then
    raise exception 'Unauthorized: user not authenticated';
  end if;

  select coalesce(version_number, 1) + 1 into v_next_ver
  from public.projects
  where id = p_project_id
    and (owner_id = v_uid or public.can_access_project(id))
    and deleted_at is null;

  if v_next_ver is null then
    raise exception 'Project not found or access denied';
  end if;

  insert into public.publication_versions (
    project_id,
    version_number,
    slug,
    snapshot_json,
    seo_json,
    published_by
  )
  values (
    p_project_id,
    v_next_ver,
    p_slug,
    p_document_json,
    coalesce(p_seo_json, '{}'::jsonb),
    v_uid
  )
  returning id into v_pub_id;

  update public.projects
  set
    slug = p_slug,
    status = 'published',
    document_json = p_document_json,
    version_number = v_next_ver,
    published_version_id = v_pub_id,
    published_at = now(),
    updated_at = now()
  where id = p_project_id
  returning * into v_row;

  return next v_row;
end;
$$;

grant execute on function public.publish_project_atomic(uuid, text, jsonb, jsonb) to authenticated;
