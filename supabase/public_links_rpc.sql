-- ============================================================================
-- MENDARAA INVITATION — SAFE PUBLIC INVITATION & GUEST TOKEN RPCs
-- Jalankan sekali di Supabase Dashboard -> SQL Editor.
-- Memungkinkan link publik (/i/:slug, /:slug, dan /g/:token) langsung terbuka
-- dengan aman TANPA pernah membocorkan PII tamu (id, email, phone, owner_id).
-- ============================================================================

create or replace function public.resolve_public_invitation_by_slug(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slug text := lower(trim(coalesce(p_slug, '')));
  v_result jsonb;
begin
  if v_slug = '' or v_slug !~ '^[a-z0-9-]{2,64}$' then
    return null;
  end if;

  select jsonb_build_object(
    'slug', p.slug,
    'eventType', p.event_type,
    'publishedAt', p.published_at,
    'document', coalesce(pv.snapshot_json, p.document_json),
    'seo', coalesce(pv.seo_json, '{}'::jsonb),
    'guest', null
  )
  into v_result
  from public.projects p
  left join public.publication_versions pv on pv.id = p.published_version_id
  where p.slug = v_slug
    and p.status = 'published'
    and p.deleted_at is null
  limit 1;

  return v_result;
end;
$$;

create or replace function public.resolve_public_invitation_by_token(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text := trim(coalesce(p_token, ''));
  v_result jsonb;
  v_token_id uuid;
  v_guest_id uuid;
begin
  if v_token = '' or v_token !~ '^[A-Za-z0-9_-]{12,128}$' then
    return null;
  end if;

  select
    it.id,
    it.guest_id,
    jsonb_build_object(
      'slug', p.slug,
      'eventType', p.event_type,
      'publishedAt', p.published_at,
      'document', coalesce(pv.snapshot_json, p.document_json),
      'seo', coalesce(pv.seo_json, '{}'::jsonb),
      'guest', jsonb_build_object(
        'displayName', coalesce(nullif(g.display_name, ''), g.full_name, 'Tamu Undangan'),
        'groupName', coalesce(g.group_name, 'Guest'),
        'rsvpStatus', coalesce(g.rsvp_status, 'pending')
      )
    )
  into v_token_id, v_guest_id, v_result
  from public.invitation_tokens it
  join public.projects p on p.id = it.project_id
  left join public.publication_versions pv on pv.id = p.published_version_id
  left join public.guests g on g.id = it.guest_id and g.deleted_at is null
  where it.token = v_token
    and it.revoked_at is null
    and (it.expires_at is null or it.expires_at > now())
    and p.status = 'published'
    and p.deleted_at is null
  limit 1;

  if v_result is null then
    return null;
  end if;

  -- Increment open count & mark guest as opened without exposing PII
  update public.invitation_tokens
  set open_count = coalesce(open_count, 0) + 1,
      last_opened_at = now()
  where id = v_token_id;

  if v_guest_id is not null then
    update public.guests
    set invitation_status = 'opened'
    where id = v_guest_id
      and invitation_status in ('pending', 'sent');
  end if;

  return v_result;
end;
$$;

grant execute on function public.resolve_public_invitation_by_slug(text) to anon, authenticated;
grant execute on function public.resolve_public_invitation_by_token(text) to anon, authenticated;
