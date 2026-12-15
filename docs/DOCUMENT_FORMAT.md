# Versioned Document Format (`v1`)

Defined and validated with Zod in `src/core/document/schema.ts` and migrated via `src/core/document/migrations.ts`.

## Top-Level Structure

```json
{
  "schemaVersion": 1,
  "projectId": "uuid",
  "name": "Alya & Rafi Wedding",
  "eventType": "wedding",
  "theme": { "id": "theme-ivory-gold", "primaryColor": "#8b6f47", "headingFont": "Cormorant Garamond", "...": "..." },
  "audio": { "enabled": true, "sourceType": "youtube", "youtubeUrl": "https://www.youtube.com/watch?v=...", "autoplayAfterCover": true },
  "customFonts": [{ "id": "fnt_1", "familyName": "MySerif", "format": "woff2", "url": "https://..." }],
  "mediaAssets": [{ "id": "ast_1", "kind": "image", "url": "https://...", "folder": "Portraits" }],
  "pages": [
    {
      "id": "page_1",
      "name": "Cover",
      "order": 0,
      "canvas": {
        "desktop": { "width": 1024, "height": 760 },
        "tablet": { "width": 768, "height": 860 },
        "mobile": { "width": 390, "height": 780 }
      },
      "background": { "type": "color", "color": "#faf7f2", "overlayOpacity": 0, "animation": "none" },
      "transition": "fade",
      "groups": [],
      "components": [
        {
          "id": "cmp_1",
          "type": "text",
          "name": "Personalized Guest Greeting",
          "groupId": null,
          "zIndex": 4,
          "locked": false,
          "hidden": false,
          "layout": {
            "desktop": { "x": 212, "y": 548, "width": 600, "height": 56, "rotation": 0, "visible": true },
            "mobile": { "x": 20, "y": 460, "width": 350, "height": 60 }
          },
          "style": { "opacity": 1, "typography": { "fontFamily": "Cormorant Garamond", "fontSize": 28, "mobileFontSize": 22 } },
          "props": { "text": "Dear {{guest.name}}" },
          "animations": []
        }
      ]
    }
  ],
  "publish": { "slug": "alya-rafi-wedding", "seoTitle": "...", "coverGateEnabled": true },
  "updatedAt": "2026-12-14T00:00:00.000Z"
}
```

## Design Rules
- Binary media is **never** stored inside production Supabase document JSON; assets live in Supabase Storage and are referenced by URL/ID.
- `resolveFrame(layout, breakpoint)` inherits `tablet` from `desktop`, and `mobile` from `tablet -> desktop`, allowing fast authoring with full per-breakpoint overrides.
- `migrateDocument(raw)` validates and upgrades older schemas forward before loading into the editor or public renderer.
