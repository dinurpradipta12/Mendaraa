# Deployment Guide — Cloudflare Workers + Supabase

## Architecture
Mendaraa Invitation deploys as a **single Cloudflare Worker** (`wrangler.jsonc`) with:
- **Static Assets**: Vite production bundle in `dist/client` bound to `env.ASSETS` with SPA fallback.
- **Worker Entry (`src/worker/index.ts`)**: Runs first (`run_worker_first: ["/api/*", "/i/*", "/g/*"]`) for API routes and dynamic Open Graph tag injection on public invitation links.
- **Supabase Backend**: PostgreSQL, Auth, Storage, and RLS.

## Step 1: Provision Supabase
1. Create a Supabase project.
2. Apply migrations using the Supabase CLI:
   ```bash
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```
3. Configure Auth Site URL (`https://mendaraa.com`) and redirect URLs in Supabase Dashboard.

## Step 2: Configure Environment & Secrets
1. Create `.env` for Vite build:
   ```env
   VITE_SUPABASE_URL=https://<ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon-key>
   VITE_APP_BASE_URL=https://mendaraa.com
   ```
2. Set Cloudflare Worker secrets (never commit these):
   ```bash
   wrangler secret put SUPABASE_URL
   wrangler secret put SUPABASE_ANON_KEY
   wrangler secret put SUPABASE_SERVICE_ROLE_KEY
   ```

## Step 3: Build & Deploy
```bash
pnpm run test
pnpm run build
pnpm run build:worker   # dry-run verification (40.4 KiB gzip worker bundle)
pnpm run deploy         # deploys Worker + Static Assets to Cloudflare
```
