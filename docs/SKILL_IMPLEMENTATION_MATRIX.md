# Skill Implementation Matrix — Mendaraa Invitation

This matrix maps all **20 Vibe Coding Portable Engineering Skills** provided by the user (`/Users/dinurm.pradipta/Downloads/vibe-coding-20-skills/`) plus the installed **Modern Web Guidance** skill directly to Mendaraa Invitation's architecture, source files, and quality gates.

## 1. Complete Skill Mapping (21 Skills Audited)

| # | Skill | Applied To (Modules & Files) | Concrete Implementation & Quality Gates Enforced |
|---:|---|---|---|
| 1 | `product-discovery` | `docs/PROJECT_ARCHITECTURE.md`, `docs/ROADMAP.md` | Clear problem framing (freeform invitation design without rigid layouts), primary users (hosts/planners & recipients), explicit non-goals (no static-only templates, no hardcoded mock production flows). |
| 2 | `requirements-and-acceptance` | `docs/TESTING.md`, `src/core/__tests__/`, `src/services/__tests__/` | Observable Given/When/Then acceptance criteria across all 24 requirements, covering empty/loading/error states, duplicate CSV rows, and unauthorized access. |
| 3 | `architecture-decision-records` | `docs/TECHNICAL_DECISIONS.md` | 8 ADRs documenting context, alternatives, trade-offs, consequences, and revisit triggers (Unified DOM Canvas, Hono Edge Worker, Supabase RLS, Versioned JSON v1, Sandboxed HTML, Audio Gate). |
| 4 | `repository-cartography` | `README.md`, `AGENTS.md`, `docs/PROJECT_ARCHITECTURE.md` | Explicit repo map, route boundaries, code-splitting invariants (`PublicInvitationPage` isolated from `EditorPage`), and exact verification commands. |
| 5 | `design-system-engineering` | `src/index.css`, `src/components/ui/ModalDialog.tsx`, `src/components/ui/ErrorBoundary.tsx` | Semantic intent tokens (`--surface-canvas`, `--ink-primary`, `--status-danger`, `--focus-ring`), accessible `<dialog>` primitive, consistent interactive/focus/disabled states. |
| 6 | `frontend-engineering` | `src/App.tsx`, `src/features/editor/editorStore.ts`, `src/components/ui/ErrorBoundary.tsx` | Code-split lazy routes, normalized Zustand store with capped 100-step undo/redo, explicit loading/empty/error/not-found states, global React ErrorBoundary, zero swallowed errors. |
| 7 | `backend-api-engineering` | `src/worker/index.ts`, `docs/API_REFERENCE.md` | Explicit Zod request schemas, consistent JSON error envelopes with `requestId`, server-side Bearer JWT verification, MIME/size upload checks, rate limiting, and no leaked internals. |
| 8 | `database-and-data-modeling` | `supabase/migrations/202612140001_initial_schema.sql`, `docs/DATABASE_SCHEMA.md` | 22 normalized tables with UUID PKs, FKs, partial/composite indexes matching query patterns, soft deletes (`deleted_at`), `updated_at` triggers, immutable `publication_versions`. |
| 9 | `auth-and-authorization` | `supabase/migrations/202612140002_rls_and_storage.sql`, `src/services/repository.ts`, `src/services/__tests__/repository.test.ts` | Deny-by-default RLS on all 22 tables + Storage buckets, ownership checks (`is_workspace_member`, `can_access_project`), explicit cross-user isolation tests (User B cannot read/write User A's project). |
| 10 | `application-security` | `src/core/utils/sanitize.ts`, `src/core/utils/youtube.ts`, `src/worker/index.ts`, `docs/SECURITY.md` | Sandboxed `<iframe sandbox="">` for custom HTML, `youtube-nocookie.com` allowlist, 192-bit Web Crypto guest tokens, zero PII in `/api/public/guest/:token`, security headers, documented residual risks. |
| 11 | `testing-strategy` | `src/core/__tests__/`, `src/features/editor/__tests__/`, `src/worker/__tests__/`, `src/services/__tests__/` | Layered unit + store + API contract + integration tests derived from acceptance criteria and security boundaries; deterministic, zero skipped/flaky tests; honest reporting of untested areas. |
| 12 | `debugging-and-root-cause` | `src/features/editor/editorStore.ts` | Root-cause fix during verification (`loadDocument` resetting `breakpoint: 'desktop'` rather than weakening test assertions). |
| 13 | `performance-and-scalability` | `vite.config.ts`, `src/App.tsx`, `src/features/editor/EditorPage.tsx` | Route-level code splitting (`PublicInvitationPage` = 2.68 kB gzip vs `EditorPage` = 20 kB gzip), debounced 1.8s autosave, lazy-loaded gallery images, explicit cache headers. |
| 14 | `devops-and-deployment` | `wrangler.jsonc`, `.github/workflows/ci.yml`, `docs/DEPLOYMENT.md` | Reproducible `pnpm-lock.yaml`, automated CI pipeline (tests + typecheck + Vite build + Wrangler dry-run), strict secret separation (`wrangler secret put`). |
| 15 | `observability-and-reliability` | `src/worker/index.ts`, `docs/API_REFERENCE.md` | Separate liveness (`GET /api/health`) and readiness (`GET /api/ready`), structured JSON logs with `X-Request-Id` correlation IDs (redacting PII/tokens), `AbortSignal.timeout(8000)` on upstream Supabase calls. |
| 16 | `documentation-and-project-memory` | `README.md`, `AGENTS.md`, `docs/*.md` | Single-source-of-truth docs matching the actual repository state, updated alongside code changes. |
| 17 | `dependency-and-supply-chain` | `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` | Lean, well-maintained dependency set (no bloated canvas libraries where unified DOM suffices), explicit `allowBuilds` allowlist (`esbuild` only), lockfile preserved. |
| 18 | `accessibility-and-inclusive-ux` | `src/index.css`, `src/features/dashboard/StudioShell.tsx`, `src/features/editor/LeftSidebar.tsx`, `src/components/ui/ModalDialog.tsx` | Skip-to-content link, semantic landmarks, native `<dialog>`, keyboard-accessible layer/page controls, visible `:focus-visible` outlines, WCAG 2.2.2 carousel Pause/Play, `prefers-reduced-motion`. |
| 19 | `release-review-and-anti-slop` | `docs/TESTING.md` (Release Gate Checklist) | Skeptical pre-release audit verifying zero dead buttons, zero swallowed errors, real test execution evidence, and honest residual-risk reporting. |
| 20 | `anti-slop-ui` | `src/features/auth/`, `src/features/dashboard/`, `src/features/editor/` | Minimalist editorial SaaS aesthetic (stone/warm-neutral palette, serif + clean sans hierarchy, purposeful whitespace, zero decorative glassmorphism or lorem ipsum). |
| 21 | `modern-web-guidance` (Agent-installed) | `src/components/ui/ModalDialog.tsx`, `src/services/domSanitizer.ts`, `src/core/animation/engine.ts` | Native `<dialog>` (`showModal()`, `closedby="any"` + fallback, `overscroll-behavior: contain`), native Sanitizer API + dynamic `DOMPurify` fallback, compositor-only motion. |

## 2. Conflict Resolution & Priority Order

1. **Security & Isolation** (`application-security`, `auth-and-authorization`, Supabase RLS, zero secret leakage).
2. **Explicit Master Prompt & Acceptance Criteria** (`requirements-and-acceptance`).
3. **Reliability, Accessibility & Modern Web Standards** (`observability-and-reliability`, `accessibility-and-inclusive-ux`, `modern-web-guidance`, `anti-slop-ui`).
