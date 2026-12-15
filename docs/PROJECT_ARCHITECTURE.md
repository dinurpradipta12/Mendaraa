# Project Architecture — Mendaraa Invitation

## 1. High-Level Overview

**Mendaraa Invitation** is a full-stack visual web invitation builder and publishing platform. It separates authoring (the Studio & Visual Editor) from consumption (the lightweight Public Invitation Renderer) while sharing a single, versioned JSON Document Format (`v1`) and unified component rendering engine.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       Cloudflare Workers Edge                           │
│  ┌──────────────────────────────┐  ┌─────────────────────────────────┐  │
│  │ Static Assets (Vite Bundle)  │  │ Hono Worker Runtime (src/worker)│  │
│  │ • Dashboard & Auth (lazy)    │  │ • /api/projects, /api/templates │  │
│  │ • Visual Editor (lazy)       │  │ • /api/guests, /api/import-csv  │  │
│  │ • Public Renderer (minimal)  │  │ • /api/publish, /api/rsvp       │  │
│  └──────────────────────────────┘  │ • /api/analytics, /api/media    │  │
│                                    │ • /i/:slug & /g/:token OG meta  │  │
│                                    └────────────────┬────────────────┘  │
└─────────────────────────────────────────────────────┼───────────────────┘
                                                      │ HTTPS (Web Fetch)
                                                      ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                             Supabase Cloud                              │
│  ┌──────────────────┐  ┌──────────────────┐  ┌───────────────────────┐  │
│  │ PostgreSQL + RLS │  │ Supabase Auth    │  │ Supabase Storage      │  │
│  │ • 20+ tables     │  │ • Email/Password │  │ • invitation-media    │  │
│  │ • Migrations     │  │ • JWT validation │  │ • custom-fonts        │  │
│  │ • Indexes        │  │                  │  │ • audio-tracks        │  │
│  └──────────────────┘  └──────────────────┘  └───────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
```

## 2. Application Layers

### 2.1 Shared Domain & Document Engine (`src/core/`)
Pure TypeScript modules with **zero DOM or Node-only dependencies**, shared across both the browser frontend and the Cloudflare Worker backend:
- `document/schema.ts`: Versioned (`v1`) Zod schemas for `InvitationDocument`, `Page`, `CanvasComponent` (all 20 component types), `LayerGroup`, `ResponsiveTransform`, `AnimationTrack`, `ThemeConfig`, `AudioConfig`, `FontAsset`, and `PublishConfig`.
- `document/migrations.ts`: Forward schema migration pipeline for future document versions.
- `document/defaults.ts`: Component factories, blank document builder, and starter theme presets.
- `templates/catalog.ts`: Editable, component-based invitation templates (Wedding, Engagement, Birthday, Graduation, Corporate, Minimalist, Elegant, Modern, Traditional).
- `utils/csv.ts`: RFC 4180 UTF-8 CSV parser, column mapper, validator, duplicate detector, and downloadable CSV template generator.
- `utils/tokens.ts`: Cryptographically secure URL-safe guest token generator using Web Crypto API (`crypto.getRandomValues`).
- `utils/youtube.ts`: Strict YouTube URL parser/validator producing privacy-enhanced `youtube-nocookie.com` embed URLs.

### 2.2 Frontend Studio & Editor (`src/app/`, `src/features/`)
- **Dashboard (`src/features/dashboard/`)**: Project cards, status filters (Draft, Published, Unpublished, Archived), search, duplicate/delete, analytics summary, and quick-launch into Editor, Guests, or Publishing.
- **Template Library (`src/features/templates/`)**: Category filter, search, interactive live desktop/tablet/mobile preview (rendered with the real engine, never static images), "Use Template", "Duplicate", "Start Blank", and "Save as Template".
- **Visual Editor (`src/features/editor/`)**:
  - **Store (`editorStore.ts`)**: Zustand store with normalized component/page state, immutable undo/redo history stack (capped at 100 snapshots), clipboard, multi-selection, grouping, snap settings, zoom/pan, active breakpoint (`desktop` | `tablet` | `mobile`), and debounced autosave + local recovery draft.
  - **Canvas Workspace**: Interactive freeform canvas with rulers, snap-to-grid, smart alignment guides, drag-to-move, 8-handle resize, rotation handle, marquee multi-select, keyboard nudging/shortcuts, and right-click context menu.
  - **Left Sidebar**: Pages, Layers (hierarchy, rename, reorder, lock, hide, group/ungroup), Templates, Elements (all 20 component types), Text, Images/Gallery, Audio/YouTube, Background, Uploads/Media Library, Shapes, Icons, and Animations.
  - **Right Inspector**: Context-sensitive property inspector for Position/Size/Rotation (per breakpoint), Typography (Google Fonts + custom uploaded fonts), Colors/Gradients, Borders, Shadows, Opacity, Component-specific settings, Responsive Visibility, and Animation config.
  - **Bottom Animation Timeline**: Multi-track timeline editor with keyframe bars, delay/duration dragging, easing, trigger selection, and live playhead preview.
- **Guest & RSVP Manager (`src/features/guests/`)**: Manual CRUD, guest groups, search/filter, 4-step CSV Import Wizard (Template Download → Upload & Preview → Column Mapping & Duplicate/Error Validation → Confirm Import), unique personalized link generator (`/g/:token`), copy/WhatsApp share helpers, QR code modal, and RSVP response dashboard.
- **Publishing & Analytics (`src/features/publishing/`)**: Custom slug management, Draft/Published/Unpublished/Archived workflow, SEO & Open Graph metadata editor, QR code generator (SVG/PNG), and visit/RSVP analytics charts.

### 2.3 Unified Component Renderer (`src/components/renderer/`)
- Renders all 20 component types (`text`, `image`, `video`, `audio`, `shape`, `button`, `divider`, `icon`, `countdown`, `event-info`, `map`, `calendar`, `rsvp`, `couple-profile`, `gallery`, `slider`, `banner`, `navigation`, `custom-html`, `reusable-block`).
- Resolves per-breakpoint transforms (`desktop`, `tablet`, `mobile`) and visibility.
- Interpolates dynamic guest tokens (`{{guest.name}}`, `{{guest.displayName}}`, `{{guest.group}}`) in greeting/text components.
- Executes animations via Web Animations API / CSS keyframes while honoring `prefers-reduced-motion`.
- Isolates `custom-html` components inside a restricted `<iframe sandbox="" srcDoc={sanitizedHtml}>` and sanitizes rich text with native `Sanitizer` API / `DOMPurify` fallback.

### 2.4 Public Invitation Renderer (`src/features/public/`)
- Code-split route (`/i/:slug` and `/g/:token`) that loads **zero editor code**.
- Displays an optional interactive "Open Invitation" cover screen to satisfy browser audio autoplay policies cleanly via user gesture.
- Renders published snapshot data only—never exposes draft state, private guest emails/phones, or internal database IDs.
- Records privacy-respecting page visit analytics and submits validated RSVP responses to the Worker API.

### 2.5 Cloudflare Worker API (`src/worker/`)
- Built with **Hono** (`hono`) using 100% Web Standard APIs.
- Validates all payloads with **Zod**.
- Authenticates private studio routes via Supabase JWT verification.
- Resolves public slugs (`/api/public/slug/:slug`) and secure guest tokens (`/api/public/guest/:token`) server-side using scoped queries, returning only public snapshot + guest display name.
- Injects dynamic `<title>`, `<meta name="description">`, and Open Graph tags on `/i/:slug` and `/g/:token` responses before serving the SPA shell.
- Enforces upload MIME/size validation, rate limiting, and security headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`).
