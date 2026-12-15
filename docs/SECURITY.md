# Security Architecture — Mendaraa Invitation

## Defense-in-Depth Controls

1. **Supabase Row Level Security (RLS)**:
   - Enabled on all 22 tables (`supabase/migrations/202612140002_rls_and_storage.sql`).
   - Private project, media, guest, token, RSVP, and analytics data are strictly scoped to verified workspace members via `public.is_workspace_member()` and `public.can_access_project()`.
   - `SUPABASE_SERVICE_ROLE_KEY` is strictly server-side (Cloudflare Worker secrets) and never exposed to the Vite frontend bundle.

2. **Secure Personalized Guest Tokens**:
   - Generated with 192-bit Web Crypto entropy (`crypto.getRandomValues`, 32-char URL-safe base64url).
   - Public token resolution (`/api/public/guest/:token`) returns **only** `displayName`, `groupName`, and `rsvpStatus`—never database `guest.id`, `email`, `phone`, or owner identifiers.
   - Personalized routes set `Cache-Control: private, no-store`.

3. **XSS & Custom HTML Isolation**:
   - Custom HTML components render exclusively inside `<iframe sandbox="" srcDoc={sanitizeCustomHtmlForSandbox(html)} />` (no `allow-scripts`, no `allow-same-origin`).
   - Browser rich-HTML sanitization (`src/services/domSanitizer.ts`) uses the native Sanitizer API (`Element.prototype.setHTML`) with a dynamically imported `DOMPurify` fallback.
   - Dynamic Open Graph `<meta>` tags injected by the Worker are escaped via `escapeHtmlAttr()`.

4. **Media & Embed Hardening**:
   - YouTube embeds are restricted by `parseYouTubeUrl()` to validated 11-char IDs on `youtube.com` / `youtu.be` and rendered via `youtube-nocookie.com/embed/<id>`.
   - `/api/uploads/validate` and Supabase Storage bucket policies enforce MIME allowlists and file size ceilings (10 MB images, 5 MB fonts, 15 MB audio).

5. **Edge Rate Limiting & Security Headers**:
   - Per-isolate sliding-window rate limits on `/api/public/rsvp` (20 req/min/IP) and `/api/public/analytics` (60 req/min/IP).
   - All Worker responses emit `X-Request-Id`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, and `Permissions-Policy`.

## Residual Risks & Production Hardening Notes
Per `application-security`, no application should be claimed "100% secure" without documenting remaining boundaries:
- **In-isolate Rate Limiting**: The built-in Worker rate limiter is per-isolate; for high-traffic production launches, add Cloudflare Rate Limiting Rules or a Durable Object / KV counter at the edge.
- **Live Supabase Policy Verification**: SQL migrations and RLS policies are authored and syntax-reviewed, but must be verified against your live Supabase instance using `supabase db push` and two real test accounts before public launch.
- **Local Studio Mode**: Browser `localStorage` fallback is intended solely for local development/evaluation when `VITE_SUPABASE_URL` is not configured. Production deployments must set Supabase credentials.
