# Testing, Acceptance Criteria & Release Review — Mendaraa Invitation

## 1. Automated Test Suite (`pnpm run test`)

| Test File | Scope | Result |
|---|---|---|
| `src/core/__tests__/core.test.ts` | 20 component types, schema validation & migration, system templates, responsive breakpoint resolution, `{{guest.name}}` interpolation, UTF-8 CSV parse/dedupe/validate/export, YouTube URL validation, custom HTML sanitization, secure tokens, animation keyframes | **10 / 10 passed** |
| `src/features/editor/__tests__/editorStore.test.ts` | Add/move/resize components, independent desktop/mobile layouts, Undo/Redo stack, multi-select alignment & grouping, multi-page add/duplicate, selective theme application | **3 / 3 passed** |
| `src/worker/__tests__/worker.test.ts` | Cloudflare Worker Hono `/api/health` (liveness), `/api/ready` (readiness), `X-Request-Id` correlation header, security headers, `/api/uploads/validate` MIME & size limits, slug/token validation, `/api/public/rsvp` Zod validation | **3 / 3 passed** |
| `src/services/__tests__/repository.test.ts` | End-to-end register, template creation, unauthorized user isolation, publish, public slug resolution, guest import, personalized token resolution (no PII leak), RSVP persistence, analytics summary | **1 / 1 passed** |

## 2. Observable Acceptance Criteria (Given / When / Then)
- **Auth & Isolation**: *Given* User A creates a private invitation project, *when* User B attempts to read or save it, *then* access is denied (`null` read / rejected write; enforced by Supabase RLS in cloud mode).
- **Freeform Responsive Editing**: *Given* a component on the desktop canvas, *when* the user switches to `mobile` and changes `x`/`width`, *then* `desktop` coordinates remain untouched and Undo/Redo cleanly reverts/reapplies the change.
- **CSV Guest Import & Personalization**: *Given* a UTF-8 CSV containing valid rows, duplicate rows, and malformed emails, *when* imported, *then* valid rows receive unique 32-char Web Crypto tokens, duplicates are skipped, errors are reported by row, and `/g/:token` resolves `displayName` without exposing `email`, `phone`, or `guest.id`.
- **Public Renderer Isolation**: *Given* a published invitation, *when* opened at `/i/:slug` or `/g/:token`, *then* the public chunk (`PublicInvitationPage`, 2.68 kB gzip) renders without loading `EditorPage`.

## 3. Release Review & Anti-Slop Gate
- [x] **No fake buttons or dead flows**: Every toolbar action, inspector control, CSV import/export, QR generator, and RSVP submission is wired to real state/persistence.
- [x] **No swallowed errors or type suppression**: Strict `tsc -b` passes with 0 errors; global `ErrorBoundary` and Worker `onError` handle unexpected failures cleanly.
- [x] **Build & Edge Verification**: `pnpm run test`, `pnpm run build`, and `pnpm run build:worker` (`wrangler deploy --dry-run`) all executed and verified green.
- [ ] **Untested Areas (Honest Disclosure)**:
  - Live browser visual/E2E clicks (Playwright) and screen-reader manual walkthrough (VoiceOver/NVDA) were not executed in this headless CLI run.
  - Live Supabase PostgreSQL migration execution (`supabase db push`) and Cloudflare production deploy (`wrangler deploy`) require your target Supabase & Cloudflare account credentials.
