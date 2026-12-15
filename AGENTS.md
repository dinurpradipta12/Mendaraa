# AGENTS.md — Engineering Guidelines for Mendaraa Invitation

## Architecture Invariants
1. **Unified Component Engine**: `src/components/renderer/ComponentRenderer.tsx` and `PageRenderer.tsx` are the single source of truth for Editor, Template Previews, and Public Invitations. Never fork a second renderer.
2. **Public Renderer Isolation**: `/i/:slug` and `/g/:token` MUST stay lazy-loaded (`src/App.tsx`) and must never import from `src/features/editor/`.
3. **Cloudflare Workers Runtime Safety**: Code under `src/worker/` and `src/core/` (excluding `src/core/animation/engine.ts`) MUST use only Web Standard APIs (`fetch`, `crypto.subtle`, `crypto.getRandomValues`, `URL`, `TextEncoder`)—never Node-only modules (`fs`, `node:crypto`, `Buffer`).
4. **Security First**:
   - Never expose `SUPABASE_SERVICE_ROLE_KEY` to `src/` client bundles or `VITE_*` variables.
   - All `custom-html` components MUST render inside `<iframe sandbox="" srcDoc={sanitizeCustomHtmlForSandbox(html)} />`.
   - Public guest token endpoints (`/api/public/guest/:token`) MUST NEVER return guest `id`, `email`, `phone`, or owner/workspace identifiers.
   - All database tables MUST have Supabase RLS enabled.
5. **Modern Web Standards**:
   - Use native `<dialog>` (`showModal()`, `overscroll-behavior: contain`, `closedby="any"` with fallback) for modals and lightboxes.
   - Respect `@media (prefers-reduced-motion: reduce)` and provide Pause/Play controls for auto-running carousels (WCAG 2.2.2).
   - Use native Sanitizer API (`Element.prototype.setHTML`) with dynamic `DOMPurify` fallback (`src/services/domSanitizer.ts`) for untrusted rich HTML.

## Verification Checklist Before Completing Changes
- `pnpm run test` passes with zero failures.
- `pnpm run build` (`tsc -b && vite build`) passes with zero TypeScript errors.
- `pnpm run build:worker` (`wrangler deploy --dry-run`) succeeds cleanly.
- Commit and push all verified changes to `origin main` (`https://github.com/dinurpradipta12/Mendaraa.git`) upon completing each task.
