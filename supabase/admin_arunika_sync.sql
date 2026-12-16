-- ============================================================================
-- MENDARAA INVITATION — PROVISION ADMIN ACCOUNT "arunika" IN SUPABASE AUTH
-- Jalankan sekali di Supabase Dashboard -> SQL Editor.
-- Setelah dijalankan, kamu bisa login dari browser & device mana saja dengan:
--   Username : arunika
--   Password : Ar4925
-- ============================================================================

create extension if not exists pgcrypto;

do $$
declare
  v_user_id uuid;
  v_ws_id uuid;
  v_email text := 'arunika@mendaraa.com';
  v_password text := 'Ar4925';
begin
  select id into v_user_id
  from auth.users
  where email = v_email
  limit 1;

  if v_user_id is null then
    v_user_id := gen_random_uuid();

    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      confirmation_sent_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_user_id,
      'authenticated',
      'authenticated',
      v_email,
      crypt(v_password, gen_salt('bf')),
      now(),
      now(),
      '{"provider":"email","providers":["email"],"role":"admin"}'::jsonb,
      '{"full_name":"Arunika","username":"arunika","role":"admin"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    );

    insert into auth.identities (
      id,
      user_id,
      provider_id,
      identity_data,
      provider,
      last_sign_in_at,
      created_at,
      updated_at
    ) values (
      gen_random_uuid(),
      v_user_id,
      v_user_id::text,
      jsonb_build_object(
        'sub', v_user_id::text,
        'email', v_email,
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      now(),
      now(),
      now()
    );
  else
    update auth.users
    set
      encrypted_password = crypt(v_password, gen_salt('bf')),
      email_confirmed_at = coalesce(email_confirmed_at, now()),
      raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb,
      raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"full_name":"Arunika","username":"arunika","role":"admin"}'::jsonb,
      updated_at = now()
    where id = v_user_id;
  end if;

  -- Pastikan profile & workspace utama tersedia (idempotent jika trigger belum berjalan)
  insert into public.profiles (id, email, full_name)
  values (v_user_id, v_email, 'Arunika')
  on conflict (id) do update
    set email = excluded.email,
        full_name = excluded.full_name,
        updated_at = now();

  select id into v_ws_id
  from public.workspaces
  where owner_id = v_user_id
    and deleted_at is null
  limit 1;

  if v_ws_id is null then
    insert into public.workspaces (owner_id, name, description)
    values (v_user_id, 'Arunika Studio', 'Main admin workspace for Mendaraa invitations.')
    returning id into v_ws_id;
  end if;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_ws_id, v_user_id, 'owner')
  on conflict (workspace_id, user_id) do nothing;
end;
$$;
