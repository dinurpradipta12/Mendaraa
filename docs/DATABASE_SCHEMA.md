# Database Schema — Mendaraa Invitation

Migrations live in `supabase/migrations/`:
- `202612140001_initial_schema.sql`: Core relational schema, constraints, indexes, and `updated_at` triggers.
- `202612140002_rls_and_storage.sql`: Row Level Security (RLS) policies, `handle_new_user()` profile/workspace trigger, and Storage bucket policies.

## Core Entities (22 Tables)

| Table | Purpose | Key Columns & Constraints |
|---|---|---|
| `profiles` | User profile (1:1 with `auth.users`) | `id uuid PK`, `email`, `full_name` |
| `workspaces` | Team/studio container | `id uuid PK`, `owner_id FK`, `deleted_at` |
| `workspace_members` | Role-based membership | `(workspace_id, user_id) PK`, `role` |
| `themes` | System & custom global themes | `id uuid PK`, `is_system`, `config jsonb` |
| `templates` | Reusable invitation templates | `id uuid PK`, `category`, `is_system`, `is_public` |
| `template_versions` | Versioned template JSON snapshots | `(template_id, version_number) UNIQUE` |
| `projects` | Invitation projects | `id uuid PK`, `slug UNIQUE`, `status`, `document_json`, `published_version_id FK` |
| `project_settings` | SEO, RSVP policy, custom domain | `project_id PK FK`, `allow_rsvp`, `allow_rsvp_update` |
| `pages` | Normalized page metadata | `id uuid PK`, `project_id FK`, `sort_order` |
| `component_groups` | Nested layer groups | `id uuid PK`, `page_id FK`, `parent_group_id FK` |
| `components` | Normalized component mirror | `id uuid PK`, `page_id FK`, `z_index`, `layout_json`, `props_json` |
| `animations` | Normalized component animations | `id uuid PK`, `component_id FK`, `trigger`, `preset`, `keyframes_json` |
| `publication_versions` | Immutable published snapshots | `id uuid PK`, `(project_id, version_number) UNIQUE`, `snapshot_json` |
| `media_folders` | Asset collections | `id uuid PK`, `workspace_id FK`, `parent_folder_id FK` |
| `media_assets` | Uploaded images/audio/video/fonts | `id uuid PK`, `kind`, `mime_type`, `size_bytes`, `storage_bucket`, `storage_path` |
| `custom_fonts` | Registered custom `@font-face` fonts | `id uuid PK`, `family_name`, `format`, `file_url` |
| `guest_groups` | Guest categories per project | `id uuid PK`, `(project_id, name) UNIQUE` |
| `guests` | Recipient roster | `id uuid PK`, `full_name`, `display_name`, `email`, `phone`, `rsvp_status` |
| `guest_import_jobs` | Audit trail for CSV imports | `id uuid PK`, `total_rows`, `imported_rows`, `duplicate_rows`, `errors_json` |
| `invitation_tokens` | Unpredictable personalized tokens | `id uuid PK`, `token UNIQUE`, `(project_id, guest_id) UNIQUE`, `revoked_at` |
| `rsvp_responses` | Submitted RSVP records | `id uuid PK`, `project_id FK`, `guest_id FK`, `attendance`, `guest_count` |
| `analytics_events` | Privacy-minimal visit/RSVP events | `id uuid PK`, `event_type`, `device_category`, `visitor_hash` |

## Storage Buckets
- `invitation-media` (10 MB limit — JPEG, PNG, WebP, GIF, SVG, MP4, WebM)
- `custom-fonts` (5 MB limit — WOFF2, WOFF, TTF, OTF)
- `audio-tracks` (15 MB limit — MP3, WAV, OGG, MP4)

All uploads are path-prefixed by `<workspace_id>/...` and verified by RLS via `public.is_workspace_member()`.
