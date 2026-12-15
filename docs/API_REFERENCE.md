# API Reference — Cloudflare Worker (Hono)

Implemented in `src/worker/index.ts`. All responses include `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, and `Permissions-Policy`.

## Endpoints

### `GET /api/health` (Liveness)
Returns worker runtime status, `X-Request-Id` correlation header, and whether Supabase credentials are configured.

### `GET /api/ready` (Readiness)
Verifies upstream Supabase reachability with a bounded `4s` timeout when cloud credentials are configured (`200 ready` or `503 degraded`).

### Observability & Failure Handling
- Every request receives a correlation ID (`X-Request-Id`) and emits structured JSON logs with `/g/[redacted]` and `/api/public/guest/[redacted]` PII scrubbing.
- All upstream Supabase REST/Auth calls enforce bounded timeouts (`AbortSignal.timeout`).
- Unhandled exceptions return a stable `{ error: { code, message, requestId } }` envelope without leaking stack traces.

### `POST /api/uploads/validate` (Authenticated)
Validates file MIME type and size limits before uploading to Supabase Storage.
- **Headers**: `Authorization: Bearer <supabase_jwt>`
- **Body**: `{ kind: 'image' | 'audio' | 'font' | 'video', filename: string, mimeType: string, sizeBytes: number }`
- **Responses**: `200 { valid: true }`, `401 Unauthorized`, `413 Payload Too Large`, `415 Unsupported Media Type`.

### `GET /api/public/slug/:slug` (Public)
Resolves a published invitation snapshot by URL slug.
- **Validation**: `^[a-z0-9-]{2,64}$`
- **Returns**: `{ slug, eventType, publishedAt, document, seo, guest: null }`. Never exposes draft documents or private guest data.

### `GET /api/public/guest/:token` (Public)
Resolves a personalized invitation by cryptographically random token (`/g/:token`).
- **Validation**: `^[A-Za-z0-9_-]{12,128}$`
- **Returns**: `{ slug, eventType, publishedAt, document, seo, guest: { displayName, groupName, rsvpStatus } }`.
- **Privacy Guarantee**: Never exposes `guest.id`, `email`, `phone`, or workspace/owner identifiers.

### `POST /api/public/rsvp` (Public, Rate-Limited: 20 req/min/IP)
Validates and persists an RSVP submission.
- **Body**: `{ slug?, token?, respondentName, attendance: 'attending' | 'not_attending' | 'maybe', guestCount: 0..20, message?, customAnswers? }`

### `POST /api/public/analytics` (Public, Rate-Limited: 60 req/min/IP)
Records privacy-minimal visit telemetry using a SHA-256 hashed visitor key (never stores raw IP addresses).

### `GET /i/:slug` & `GET /g/:token`
Serves the SPA shell from `env.ASSETS`. For `/i/:slug`, injects escaped dynamic `<title>`, `<meta name="description">`, and Open Graph (`og:title`, `og:description`, `og:image`) tags. Sets `Cache-Control: private, no-store` on personalized `/g/:token` routes.
