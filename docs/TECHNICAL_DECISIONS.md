# Technical Decisions (ADRs) — Mendaraa Invitation

## ADR-01: Unified DOM/CSS Freeform Canvas Engine vs. HTML5 `<canvas>` (Konva / Fabric)

- **Decision**: Build a **Unified DOM/CSS Freeform Canvas Engine** with custom pointer-event transform overlays (drag, 8-point resize, rotate, marquee select, snap guides, rulers, zoom) rather than Konva.js or Fabric.js.
- **Trade-offs**:
  - *HTML5 `<canvas>` (Konva/Fabric)* excels at bitmap painting and thousands of vector strokes, but cannot natively host interactive HTML forms (RSVP), embedded YouTube players, interactive maps, accessible semantic text, CSS web fonts, or responsive CSS layouts. Using `<canvas>` for the editor would force maintaining a second DOM renderer for published invitations, causing layout/font drift.
  - *Unified DOM/CSS Canvas* uses real DOM elements positioned inside a scaled artboard (`transform: scale(zoom)`) with pointer-captured interaction handles. Both the Editor and the Public Renderer use the exact same component renderers.
- **Outcome**: 100% WYSIWYG parity between Editor, Device Preview, and Published Invitations, full accessibility, and native web font/media support.

## ADR-02: Frontend Stack — React 19, TypeScript, Vite 6, Tailwind CSS v4, Zustand, Zod

- **Decision**: Use React 19 + strict TypeScript + Vite 6 + Tailwind CSS v4 + Zustand + Zod.
- **Trade-offs**:
  - Vite 6 provides fast HMR and clean route-based code splitting so the Public Invitation Renderer never downloads Editor code.
  - Zustand enables fine-grained selector subscriptions so dragging a single element on the canvas does not re-render unrelated panels.
  - Zod provides a single source of truth for runtime validation of the Document Format, CSV imports, and Worker API payloads.

## ADR-03: Edge Runtime — Hono on Cloudflare Workers with Static Assets

- **Decision**: Deploy as a single **Cloudflare Worker** using `wrangler.jsonc` with Static Assets (`assets.directory = "./dist/client"`) and a Hono API/router worker (`src/worker/index.ts`).
- **Trade-offs**:
  - Avoids Node.js-only APIs (`fs`, `crypto` node module, `Buffer`) by using Web Standards (`fetch`, `crypto.subtle`, `crypto.getRandomValues`, `TextEncoder`, `URL`).
  - Handles `/api/*` endpoints, `/i/:slug` and `/g/:token` dynamic Open Graph metadata injection, and SPA fallback cleanly in one deployment unit.

## ADR-04: Backend — Supabase (PostgreSQL, Auth, Storage, RLS)

- **Decision**: Use Supabase for relational persistence, JWT authentication, and media/font/audio object storage, with strict Row Level Security (RLS) on all tables.
- **Trade-offs**:
  - Private studio operations pass the user's Supabase JWT so RLS enforces workspace/project ownership at the database level.
  - Public invitation lookups (`/i/:slug`, `/g/:token`) and RSVP submissions go through Cloudflare Worker endpoints that use scoped server-side queries (or security-definer RPCs) and strip all private fields (guest email, phone, internal IDs, draft pages).
  - Never expose `SUPABASE_SERVICE_ROLE_KEY` to the client bundle.

## ADR-05: Versioned JSON Document Format (`v1`) with Independent Breakpoint Layouts

- **Decision**: Store each project's design as a versioned JSON document (`schemaVersion: 1`) where every component has a `layout` map with independent `desktop`, `tablet`, and `mobile` frames (`x`, `y`, `width`, `height`, `rotation`, `visible`, plus optional typography overrides).
- **Trade-offs**:
  - Simply scaling desktop coordinates down to mobile produces unreadable text and awkward spacing. Independent per-breakpoint frames (with smart inheritance from `desktop` when not explicitly overridden) give users true responsive control while keeping authoring fast.
  - Binary media is never embedded in project JSON; media is stored in Supabase Storage and referenced by asset ID + URL.

## ADR-06: Animation Engine — CSS Keyframes / WAAPI + Timeline Editor

- **Decision**: Implement a declarative `AnimationConfig` model per component supporting entrance, exit, loop, hover, scroll, and click triggers, backed by CSS `@keyframes` and Web Animations API (`element.animate()`), plus a visual Timeline Editor for sequencing, delays, durations, and custom keyframes.
- **Accessibility**: All animations honor `@media (prefers-reduced-motion: reduce)` / `window.matchMedia('(prefers-reduced-motion: reduce)')`, ensure final states remain visible when motion is disabled, and provide Pause/Play controls for continuous carousels/animations.

## ADR-07: Security — Custom HTML Sandboxing & Sanitization

- **Decision**:
  - Rich text content uses the native Sanitizer API (`Element.prototype.setHTML`) with a dynamically imported `DOMPurify` fallback.
  - Custom HTML components render strictly inside `<iframe sandbox="" srcDoc={sanitizedHtml}>` (no `allow-scripts`, no `allow-same-origin`) so user-supplied markup can never execute scripts or access the application origin.
  - YouTube embeds are restricted to validated `youtube-nocookie.com/embed/<id>` URLs.
  - Guest links use 192-bit cryptographically random URL-safe tokens (`32` chars) stored in `invitation_tokens`.

## ADR-08: Audio & Autoplay Policy Compliance

- **Decision**: Respect browser autoplay policies natively. Published invitations with background music provide an interactive "Open Invitation" cover button that initiates audio playback on user gesture, plus a persistent floating Play/Pause/Volume control.
