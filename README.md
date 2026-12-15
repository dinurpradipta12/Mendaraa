# Mendaraa Invitation

**Mendaraa Invitation** is a full-stack visual web invitation builder and publishing platform built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Zustand**, **Zod**, **Supabase** (PostgreSQL + Auth + Storage + RLS), and **Hono on Cloudflare Workers**.

## Key Capabilities

- **Dashboard & Project Management**: Create, search, filter (Draft / Published / Unpublished / Archived), duplicate, and delete invitation projects.
- **Component-Based Template Library**: Editable multi-page templates (Wedding, Engagement, Birthday, Graduation, Corporate) with live Desktop, Tablet, and Mobile previews plus "Save as Reusable Template".
- **Freeform Visual Canvas Editor**: Drag, 8-handle resize, rotate, marquee multi-select, group/ungroup, snap-to-grid, smart alignment guides, rulers, zoom, keyboard nudging/shortcuts, context menu, 100-step undo/redo, debounced autosave, and local recovery drafts.
- **20 Interactive Components**: Text (with `{{guest.name}}` dynamic interpolation), Image (with masks), Video, Audio Player, Shape, Button, Divider, Icon, Live Countdown, Event Info, Interactive Map, `.ics` Calendar Download, RSVP Form, Couple Profile, Multi-Layout Photo Gallery (Grid, Masonry, Carousel, Sliders + native `<dialog>` Lightbox), Image Slider, Hero Banner, Navigation, Reusable Card, and Sandboxed Custom HTML.
- **Independent Responsive Layouts**: Per-breakpoint (`desktop`, `tablet`, `mobile`) positioning, sizing, visibility, and typography.
- **Animation Engine & Timeline**: Entrance, exit, loop, hover, scroll, and click animations with presets, custom keyframes, bottom timeline track viewer, and full `prefers-reduced-motion` accessibility compliance.
- **Media, Custom Fonts & Music**: Batch image uploads, custom `.woff2`/`.woff`/`.ttf`/`.otf` font uploads (`@font-face`), Google Fonts integration, MP3/WAV uploads, and validated `youtube-nocookie.com` embeds with user-gesture autoplay compliance.
- **Publishing & Public Renderer**: Code-split `/i/:slug` and `/g/:token` renderer (~2.7 kB gzip) with dynamic Open Graph meta tags, QR code generation, and visit/RSVP analytics.
- **Guest Management & CSV Import**: Downloadable CSV template, UTF-8 CSV import wizard with column mapping, duplicate detection, error reporting, cryptographically secure personalized links (`/g/:token`), CSV export, and RSVP dashboard.

## Quick Start

```bash
pnpm install
cp .env.example .env
pnpm run dev
```

### Connecting Supabase (Cloud Persistence & Auth)
1. Create a Supabase project and run the SQL migrations in `supabase/migrations/`:
   - `202612140001_initial_schema.sql`
   - `202612140002_rls_and_storage.sql`
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env`.
3. For Cloudflare Workers, set secrets via `wrangler secret put SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.

Without Supabase env vars configured, Mendaraa runs in **Local Studio Mode** using browser storage so every workflow can be tested immediately.

## Scripts

- `pnpm run dev` — Start Vite frontend dev server (`http://localhost:5173`)
- `pnpm run dev:worker` — Start Cloudflare Worker locally via Wrangler (`http://localhost:8787`)
- `pnpm run test` — Run Vitest automated test suite
- `pnpm run build` — Strict TypeScript check (`tsc -b`) + Vite production bundle (`dist/client`)
- `pnpm run build:worker` — Verify Cloudflare Workers bundle (`wrangler deploy --dry-run`)
- `pnpm run deploy` — Build and deploy to Cloudflare Workers

## Documentation

See the `docs/` directory for full architectural, database, API, security, deployment, and testing documentation.
