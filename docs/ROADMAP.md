# Implementation Roadmap — Mendaraa Invitation

## Completed Phases (v1.0)
- **Phase 1 — Foundation**: Vite + React 19 + TypeScript + Tailwind v4, Hono Cloudflare Worker, Supabase 22-table PostgreSQL schema, RLS & Storage policies, Authentication, Dashboard, and Native `<dialog>` UI system.
- **Phase 2 — Invitation Builder**: Component-based Template Library with live Desktop/Tablet/Mobile previews, Blank Canvas creation, Multi-page manager, 20-component unified renderer, Layer hierarchy.
- **Phase 3 — Advanced Editor**: Freeform drag, 8-handle resize, rotate, marquee multi-select, grouping, alignment & distribution, smart guides, grid/snap, rulers, zoom, keyboard shortcuts, context menu, independent per-breakpoint layouts, and selective Theme system.
- **Phase 4 — Animation & Media**: WAAPI Animation Engine with presets + custom keyframes + Timeline Editor + `prefers-reduced-motion`, batch image uploads, multi-layout galleries + lightbox, custom font uploads (`@font-face`), MP3/WAV audio & validated YouTube embeds.
- **Phase 5 — Publishing**: Dedicated code-split Public Renderer (`/i/:slug`, `/g/:token`), Draft/Published/Unpublished workflow, dynamic Open Graph tags, QR code generator, and Analytics dashboard.
- **Phase 6 — Guest Management**: Manual CRUD, downloadable CSV template, UTF-8 CSV Import Wizard with column mapping/duplicate/error reporting, cryptographically secure personalized links (`/g/:token`), dynamic `Dear {{guest.name}}` greeting, and RSVP management.
- **Phase 7 — Production Readiness**: Automated test suite (17 tests across core, editor, worker, and repository), strict TypeScript build, Wrangler Cloudflare Workers dry-run verification, and complete architecture/security documentation.

## Planned Enhancements (v1.1+)
- Real-time collaborative editing via Supabase Realtime Broadcast/Presence.
- Cloudflare R2 / Image Resizing edge proxy for automatic WebP/AVIF responsive `srcset`.
- Visual keyframe curve editor and scroll-timeline scrubbing in the bottom timeline panel.
- Custom domain CNAME provisioning via Cloudflare for SaaS.
