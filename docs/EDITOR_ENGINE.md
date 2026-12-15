# Visual Editor Engine — Mendaraa Invitation

Implemented in `src/features/editor/` (`editorStore.ts`, `CanvasWorkspace.tsx`, `LeftSidebar.tsx`, `RightInspector.tsx`, `AnimationTimeline.tsx`, `EditorPage.tsx`).

## Core Architecture
- **Unified DOM/CSS Artboard**: Components render inside a scaled artboard (`transform: scale(zoom)`) using the exact same `ComponentRenderer` used by the Public Invitation Renderer.
- **State Management**: Zustand store (`useEditorStore`) with normalized page/component updates and a capped 100-snapshot immutable Undo/Redo stack (`history` / `future`).
- **Pointer Interactions**:
  - **Drag-to-Move**: Single or multi-selected elements (or grouped elements) move smoothly using pointer events divided by current `zoom`.
  - **8-Handle Resize**: `nw`, `n`, `ne`, `e`, `se`, `s`, `sw`, `w` handles with minimum dimension guards.
  - **Rotation**: Top rotation handle with `Shift` 15° angle snapping.
  - **Smart Snapping & Guides**: Snaps to configurable grid (`10px`) and to canvas/sibling edges and centers, rendering live alignment guide lines.
  - **Marquee Selection**: Dragging on empty canvas selects intersecting layers.
  - **Keyboard Shortcuts**: `⌘/Ctrl+Z` (Undo), `⌘/Ctrl+Shift+Z` / `⌘/Ctrl+Y` (Redo), `⌘/Ctrl+C/V/D` (Copy/Paste/Duplicate), `Delete`/`Backspace`, `Escape`, and Arrow keys (1px nudge, `Shift+Arrow` 10px nudge).
- **Autosave & Recovery**: Edits mark `saveStatus = 'dirty'`, write a local recovery snapshot to `localStorage`, and debounce database persistence by `1.8s` so dragging never floods the backend.
