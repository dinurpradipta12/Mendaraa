import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, Copy, Keyboard, Layers, Lock, LockOpen, Maximize2, Minus, Plus, RotateCw, Sparkles, Trash2, Upload, Wand2, X } from 'lucide-react';
import type { CanvasComponent, Frame } from '../../core/document/schema';
import { getPageContentBounds, resolveFrame } from '../../core/document/defaults';
import { parseYouTubeUrl } from '../../core/utils/youtube';
import { sanitizeIconifySvg } from '../../core/assets/assetHubService';
import { repository } from '../../services/repository';
import { useAuthStore } from '../../services/authStore';
import { ComponentRenderer } from '../../components/renderer/ComponentRenderer';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { useEditorStore } from './editorStore';
import { PageTransitionModal } from './PageTransitionModal';
import { COVER_GATE_ANIMATION_LABELS } from '../../core/animation/coverGate';
import {
  classifyMediaFile,
  computeFittedMediaBox,
  extractImageUrlFromHtml,
  fileToDataUrl,
  isDirectImageUrl,
  measureImageDimensions,
  MENDARAA_CLIPBOARD_MARKER,
  parseDragAsset,
  type MendaraaDragAssetPayload,
} from './canvasMediaIntake';

export const SHORTCUT_GROUPS = [
  {
    title: 'History & Clipboard',
    items: [
      ['Undo', 'Cmd + Z'],
      ['Redo', 'Cmd + Shift + Z'],
      ['Duplicate in Position', 'Cmd + D'],
      ['Copy', 'Cmd + C'],
      ['Cut', 'Cmd + X'],
      ['Paste Layer / Photo / Text', 'Cmd + V'],
      ['Paste in Place', 'Cmd + Shift + V'],
      ['Drop Photo / Video / Audio', 'Drag to Canvas'],
    ],
  },
  {
    title: 'Selection & Grouping',
    items: [
      ['Select All Layers', 'Cmd + A'],
      ['Deselect', 'Esc'],
      ['Delete Selected', 'Backspace / Del'],
      ['Group Selection', 'Cmd + G'],
      ['Ungroup Selection', 'Cmd + Shift + G'],
      ['Group Isolation Mode', 'Double-Click Group'],
    ],
  },
  {
    title: 'Layers & Transform',
    items: [
      ['Bring Forward', 'Cmd + ]'],
      ['Send Backward', 'Cmd + ['],
      ['Bring to Front', 'Cmd + Shift + ]'],
      ['Send to Back', 'Cmd + Shift + ['],
      ['Lock / Unlock Layer', 'Cmd + Shift + L'],
      ['Hide / Show Layer', 'Cmd + Shift + H'],
      ['Nudge 1px / 10px', 'Arrow / Shift + Arrow'],
      ['Resize from Center', 'Cmd + Drag Handle'],
      ['Proportional (Anchor Edge)', 'Shift + Drag Handle'],
    ],
  },
  {
    title: 'Canvas & Playback',
    items: [
      ['Zoom In / Out', 'Cmd + + / Cmd + -'],
      ['Fit to Viewport', 'Cmd + 0'],
      ['Zoom 100%', 'Cmd + 1'],
      ['Toggle Rulers', 'Shift + R'],
      ['Toggle Grid', "Cmd + '"],
      ['Play Animations', 'Space'],
      ['Shortcuts Guide', '? / Cmd + /'],
    ],
  },
] as const;

interface GuideLine {
  orientation: 'v' | 'h';
  pos: number;
}

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const RESIZE_HANDLES: Array<{ key: ResizeHandle; className: string; cursor: string }> = [
  { key: 'nw', className: '-left-1.5 -top-1.5', cursor: 'nwse-resize' },
  { key: 'n', className: 'left-1/2 -top-1.5 -translate-x-1/2', cursor: 'ns-resize' },
  { key: 'ne', className: '-right-1.5 -top-1.5', cursor: 'nesw-resize' },
  { key: 'e', className: '-right-1.5 top-1/2 -translate-y-1/2', cursor: 'ew-resize' },
  { key: 'se', className: '-bottom-1.5 -right-1.5', cursor: 'nwse-resize' },
  { key: 's', className: '-bottom-1.5 left-1/2 -translate-x-1/2', cursor: 'ns-resize' },
  { key: 'sw', className: '-bottom-1.5 -left-1.5', cursor: 'nesw-resize' },
  { key: 'w', className: '-left-1.5 top-1/2 -translate-y-1/2', cursor: 'ew-resize' },
];

export function CanvasWorkspace() {
  const { user } = useAuthStore();
  const {
    document,
    activePageId,
    selectedIds,
    isolatedGroupId,
    breakpoint,
    zoom,
    autoFit,
    showGrid,
    snapToGrid,
    snapToElements,
    showRulers,
    rulerUnit,
    gridSize,
    nudgeStep,
    animationPlayKey,
    aiProcessing,
    setZoom,
    setFitZoom,
    setAutoFit,
    setActivePage,
    addPage,
    duplicatePage,
    deletePage,
    addComponent,
    addMediaAsset,
    updateAudio,
    setSelectedIds,
    enterGroupIsolation,
    exitGroupIsolation,
    selectCanvasBackground,
    toggleSelectId,
    updateComponent,
    updateComponentFrame,
    pushSnapshot,
    deleteSelected,
    duplicateSelected,
    copySelected,
    cutSelected,
    pasteClipboard,
    toggleLock,
    toggleHide,
    toggleGrid,
    toggleRulers,
    syncBreakpointFromDesktop,
    autoAdjustFromMobile,
    triggerReplay,
    reorderLayer,
    groupSelected,
    ungroupSelected,
    undo,
    redo,
  } = useEditorStore();

  const viewportRef = useRef<HTMLDivElement>(null);
  const artboardRef = useRef<HTMLDivElement>(null);
  const [guides, setGuides] = useState<GuideLine[]>([]);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; cmpId: string } | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [transitionModal, setTransitionModal] = useState<{
    pageId: string;
    tab: 'transition' | 'cover-gate';
  } | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [intakeToast, setIntakeToast] = useState<{ message: string; tone: 'ok' | 'error' } | null>(null);
  const dragDepthRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const [rulerMetrics, setRulerMetrics] = useState({
    viewportW: 1200,
    viewportH: 800,
    originX: 80,
    originY: 48,
  });

  const showIntakeToast = useCallback((message: string, tone: 'ok' | 'error' = 'ok') => {
    setIntakeToast({ message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setIntakeToast(null), 2600);
  }, []);

  const insertImageToCanvas = useCallback(
    async (
      url: string,
      name: string,
      opts?: {
        dropX?: number;
        dropY?: number;
        offsetIndex?: number;
        isTransparent?: boolean;
        naturalWidth?: number;
        naturalHeight?: number;
        alt?: string;
      }
    ) => {
      const state = useEditorStore.getState();
      const doc = state.document;
      if (!doc) return;
      const curPage = doc.pages.find((p) => p.id === state.activePageId);
      if (!curPage) return;
      const desktopDims = curPage.canvas.desktop;
      const measured =
        opts?.naturalWidth && opts?.naturalHeight
          ? { width: opts.naturalWidth, height: opts.naturalHeight }
          : await measureImageDimensions(url);

      const box = computeFittedMediaBox(
        measured.width,
        measured.height,
        desktopDims.width,
        desktopDims.height,
        opts?.dropX,
        opts?.dropY,
        opts?.offsetIndex ?? 0
      );

      const isTrans = opts?.isTransparent ?? /\.(png|svg|webp)(\?|$)/i.test(url);

      addComponent('image', {
        name: name || 'Photo',
        layout: {
          desktop: {
            x: box.x,
            y: box.y,
            width: box.width,
            height: box.height,
            rotation: 0,
            visible: true,
          },
        },
        style: {
          borderWidth: 0,
          borderStyle: 'solid',
          borderRadius: isTrans ? 0 : 12,
          opacity: 1,
          padding: 0,
          objectFit: isTrans ? 'contain' : 'cover',
          objectPosition: 'center',
          imageMask: 'none',
        },
        props: {
          src: url,
          alt: opts?.alt ?? (name || 'Uploaded image'),
          caption: '',
        },
      });
    },
    [addComponent]
  );

  const ingestFilesToCanvas = useCallback(
    async (files: File[], dropCoords?: { x: number; y: number }, targetPageId?: string) => {
      if (files.length === 0) return;
      if (targetPageId && targetPageId !== useEditorStore.getState().activePageId) {
        setActivePage(targetPageId);
      }

      let addedImages = 0;
      let addedVideos = 0;
      let addedAudios = 0;
      let skipped = 0;
      let lastError: string | null = null;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const kind = classifyMediaFile(file);
        if (!kind) {
          skipped++;
          continue;
        }
        try {
          let url = '';
          if (user) {
            const asset = await repository.uploadAsset(
              user,
              file,
              kind,
              kind === 'image' ? 'Canvas Media' : kind === 'video' ? 'Videos' : 'Audio'
            );
            addMediaAsset(asset);
            url = asset.url;
          } else {
            url = await fileToDataUrl(file);
          }

          const cleanName = file.name.replace(/\.[^.]+$/, '') || 'Pasted Media';
          const state = useEditorStore.getState();
          const curPage = state.document?.pages.find((p) => p.id === state.activePageId);
          const cw = curPage?.canvas.desktop.width ?? 1024;
          const ch = curPage?.canvas.desktop.height ?? 760;

          if (kind === 'image') {
            const isTransparent =
              file.type === 'image/png' ||
              file.type === 'image/svg+xml' ||
              file.type === 'image/webp' ||
              /\.(png|svg|webp)$/i.test(file.name);
            await insertImageToCanvas(url, cleanName, {
              dropX: dropCoords?.x,
              dropY: dropCoords?.y,
              offsetIndex: i,
              isTransparent,
            });
            addedImages++;
          } else if (kind === 'video') {
            const box = computeFittedMediaBox(480, 270, cw, ch, dropCoords?.x, dropCoords?.y, i);
            addComponent('video', {
              name: cleanName,
              layout: {
                desktop: {
                  x: box.x,
                  y: box.y,
                  width: box.width,
                  height: box.height,
                  rotation: 0,
                  visible: true,
                },
              },
              props: { src: url, controls: true, muted: true, loop: true },
            });
            addedVideos++;
          } else if (kind === 'audio') {
            const box = computeFittedMediaBox(280, 56, cw, ch, dropCoords?.x, dropCoords?.y, i);
            updateAudio({
              enabled: true,
              sourceType: 'upload',
              audioUrl: url,
              title: cleanName,
            });
            addComponent('audio', {
              name: cleanName,
              layout: {
                desktop: {
                  x: box.x,
                  y: box.y,
                  width: 280,
                  height: 56,
                  rotation: 0,
                  visible: true,
                },
              },
              props: { title: cleanName, showControls: true },
            });
            addedAudios++;
          }
        } catch (err) {
          lastError = err instanceof Error ? err.message : 'Gagal memproses file';
        }
      }

      const parts: string[] = [];
      if (addedImages > 0) parts.push(`${addedImages} foto`);
      if (addedVideos > 0) parts.push(`${addedVideos} video`);
      if (addedAudios > 0) parts.push(`${addedAudios} audio`);

      if (parts.length > 0) {
        showIntakeToast(`${parts.join(', ')} ditambahkan ke kanvas`);
      } else if (lastError) {
        showIntakeToast(lastError, 'error');
      } else if (skipped > 0) {
        showIntakeToast('Format file tidak didukung (gunakan foto, video, atau audio)', 'error');
      }
    },
    [user, addMediaAsset, addComponent, updateAudio, setActivePage, insertImageToCanvas, showIntakeToast]
  );

  const ingestDragPayload = useCallback(
    async (payload: MendaraaDragAssetPayload, dropCoords?: { x: number; y: number }, targetPageId?: string) => {
      if (targetPageId && targetPageId !== useEditorStore.getState().activePageId) {
        setActivePage(targetPageId);
      }
      const state = useEditorStore.getState();
      const curPage = state.document?.pages.find((p) => p.id === state.activePageId);
      const cw = curPage?.canvas.desktop.width ?? 1024;
      const ch = curPage?.canvas.desktop.height ?? 760;

      if (payload.kind === 'image' && payload.url) {
        await insertImageToCanvas(payload.url, payload.name, {
          dropX: dropCoords?.x,
          dropY: dropCoords?.y,
          isTransparent: payload.isTransparent,
          naturalWidth: payload.width,
          naturalHeight: payload.height,
          alt: payload.alt,
        });
        showIntakeToast(`"${payload.name}" ditambahkan ke kanvas`);
        return;
      }

      if (payload.kind === 'iconify-svg' && payload.svgMarkup) {
        const sanitized = sanitizeIconifySvg(payload.svgMarkup);
        if (!sanitized) return;
        const box = computeFittedMediaBox(
          payload.width ?? 140,
          payload.height ?? 140,
          cw,
          ch,
          dropCoords?.x,
          dropCoords?.y
        );
        addComponent('shape', {
          name: payload.name,
          layout: {
            desktop: {
              x: box.x,
              y: box.y,
              width: box.width,
              height: box.height,
              rotation: 0,
              visible: true,
            },
          },
          style: {
            backgroundColor: 'transparent',
            color: payload.color ?? state.document?.theme.primaryColor ?? '#1c1917',
            borderWidth: 0,
            borderStyle: 'solid',
            borderRadius: 0,
            opacity: 1,
            padding: 0,
            objectFit: 'contain',
            objectPosition: 'center',
            imageMask: 'none',
          },
          props: {
            shapeKind: 'iconify-svg',
            svgViewBox: sanitized.viewBox,
            svgInner: sanitized.innerSvg,
          },
        });
        showIntakeToast(`"${payload.name}" ditambahkan ke kanvas`);
        return;
      }

      if (payload.kind === 'text' && payload.text) {
        const box = computeFittedMediaBox(360, 72, cw, ch, dropCoords?.x, dropCoords?.y);
        addComponent('text', {
          name: payload.name || 'Text',
          layout: {
            desktop: {
              x: box.x,
              y: box.y,
              width: 360,
              height: 72,
              rotation: 0,
              visible: true,
            },
          },
          props: { text: payload.text },
        });
        showIntakeToast('Teks ditambahkan ke kanvas');
      }
    },
    [setActivePage, insertImageToCanvas, addComponent, showIntakeToast]
  );

  const page = document?.pages.find((p) => p.id === activePageId);
  const contentBounds = page ? getPageContentBounds(page) : undefined;

  // Keep Adobe Illustrator-style viewport-edge rulers synced & Auto-Fit artboard when sidebars/viewport resize
  const canvasWidth = page?.canvas[breakpoint].width ?? 1024;
  const canvasHeight = page?.canvas[breakpoint].height ?? 760;

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const computeFitAndSync = () => {
      const vpRect = vp.getBoundingClientRect();
      if (autoFit && vpRect.width > 80 && vpRect.height > 80) {
        const pad = 64;
        const fitScale = Math.min(
          (vpRect.width - pad) / canvasWidth,
          (vpRect.height - pad) / canvasHeight,
          1.25
        );
        const clamped = Math.max(0.2, Math.min(3, Number(fitScale.toFixed(2))));
        if (Math.abs(clamped - useEditorStore.getState().zoom) >= 0.01) {
          setFitZoom(clamped);
        }
      }

      const ab = artboardRef.current;
      if (!ab) {
        setRulerMetrics({
          viewportW: vpRect.width,
          viewportH: vpRect.height,
          originX: 48,
          originY: 48,
        });
        return;
      }
      const abRect = ab.getBoundingClientRect();
      setRulerMetrics({
        viewportW: vpRect.width,
        viewportH: vpRect.height,
        originX: abRect.left - vpRect.left,
        originY: abRect.top - vpRect.top,
      });
    };

    computeFitAndSync();
    const rafId = window.requestAnimationFrame(computeFitAndSync);
    vp.addEventListener('scroll', computeFitAndSync, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(computeFitAndSync);
      ro.observe(vp);
    } else {
      window.addEventListener('resize', computeFitAndSync);
    }
    return () => {
      window.cancelAnimationFrame(rafId);
      vp.removeEventListener('scroll', computeFitAndSync);
      ro?.disconnect();
      window.removeEventListener('resize', computeFitAndSync);
    };
  }, [zoom, autoFit, breakpoint, activePageId, showRulers, canvasWidth, canvasHeight, setFitZoom]);

  // Smoothly scroll the newly activated page into view when switching pages
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp || !activePageId) return;
    const targetEl = vp.querySelector<HTMLElement>(`[data-canvas-page-id="${activePageId}"]`);
    if (targetEl && typeof targetEl.scrollIntoView === 'function') {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activePageId]);

  // Ctrl/Cmd + Wheel (and trackpad pinch) zoom directly on canvas
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const delta = -e.deltaY * 0.0025;
      const cur = useEditorStore.getState().zoom;
      setZoom(cur + delta);
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [setZoom]);

  // Keyboard shortcuts & arrow-key nudging
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      // Help / Shortcuts guide (? or Cmd+/)
      if ((mod && e.key === '/') || (!mod && e.key === '?')) {
        e.preventDefault();
        setShortcutsOpen((o) => !o);
        return;
      }

      // Zoom & View
      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setZoom(useEditorStore.getState().zoom + 0.1);
        return;
      }
      if (mod && e.key === '-') {
        e.preventDefault();
        setZoom(useEditorStore.getState().zoom - 0.1);
        return;
      }
      if (mod && e.key === '0') {
        e.preventDefault();
        setAutoFit(true);
        return;
      }
      if (mod && e.key === '1') {
        e.preventDefault();
        setZoom(1);
        return;
      }
      if (mod && e.key === "'") {
        e.preventDefault();
        toggleGrid();
        return;
      }
      if (!mod && e.shiftKey && key === 'r') {
        e.preventDefault();
        toggleRulers();
        return;
      }
      if (!mod && e.code === 'Space') {
        e.preventDefault();
        triggerReplay();
        return;
      }

      // History
      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && key === 'y') {
        e.preventDefault();
        redo();
        return;
      }

      // Clipboard & Duplicate in Position
      if (mod && key === 'c') {
        e.preventDefault();
        copySelected();
        if (useEditorStore.getState().selectedIds.length > 0) {
          navigator.clipboard?.writeText?.(MENDARAA_CLIPBOARD_MARKER).catch(() => {});
        }
        return;
      }
      if (mod && key === 'x') {
        e.preventDefault();
        cutSelected();
        navigator.clipboard?.writeText?.(MENDARAA_CLIPBOARD_MARKER).catch(() => {});
        return;
      }
      if (mod && key === 'v' && e.shiftKey) {
        e.preventDefault();
        pasteClipboard(true);
        return;
      }
      if (mod && key === 'd') {
        e.preventDefault();
        duplicateSelected();
        return;
      }

      // Select All
      if (mod && key === 'a' && page) {
        e.preventDefault();
        const curIsolated = useEditorStore.getState().isolatedGroupId;
        const selectable = page.components
          .filter((c) => !c.hidden && !c.locked && (!curIsolated || c.groupId === curIsolated))
          .map((c) => c.id);
        setSelectedIds(selectable);
        return;
      }

      // Group / Ungroup
      if (mod && key === 'g') {
        e.preventDefault();
        if (e.shiftKey) ungroupSelected();
        else groupSelected();
        return;
      }

      // Layer Reorder: Cmd+] / Cmd+[ / Cmd+Shift+] / Cmd+Shift+[
      if (mod && (e.key === ']' || e.key === '}') && selectedIds.length > 0) {
        e.preventDefault();
        for (const id of selectedIds) {
          reorderLayer(id, e.shiftKey ? 'front' : 'up');
        }
        return;
      }
      if (mod && (e.key === '[' || e.key === '{') && selectedIds.length > 0) {
        e.preventDefault();
        for (const id of selectedIds) {
          reorderLayer(id, e.shiftKey ? 'back' : 'down');
        }
        return;
      }

      // Lock / Unlock (Cmd+Shift+L) & Hide / Show (Cmd+Shift+H)
      if (mod && e.shiftKey && key === 'l' && selectedIds.length > 0) {
        e.preventDefault();
        for (const id of selectedIds) toggleLock(id);
        return;
      }
      if (mod && e.shiftKey && key === 'h' && selectedIds.length > 0) {
        e.preventDefault();
        for (const id of selectedIds) toggleHide(id);
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) {
          e.preventDefault();
          deleteSelected();
        }
        return;
      }
      if (e.key === 'Escape') {
        if (useEditorStore.getState().isolatedGroupId) {
          exitGroupIsolation(true);
        } else {
          setSelectedIds([]);
        }
        setContextMenu(null);
        setShortcutsOpen(false);
        return;
      }

      // Arrow nudging
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && selectedIds.length > 0 && page) {
        e.preventDefault();
        const step = e.shiftKey ? nudgeStep * 10 : nudgeStep;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        pushSnapshot();
        for (const id of selectedIds) {
          const cmp = page.components.find((c) => c.id === id);
          if (!cmp || cmp.locked) continue;
          const f = resolveFrame(cmp.layout, breakpoint, page.canvas, contentBounds);
          updateComponentFrame(id, { x: f.x + dx, y: f.y + dy }, false);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedIds,
    page,
    breakpoint,
    undo,
    redo,
    copySelected,
    pasteClipboard,
    duplicateSelected,
    deleteSelected,
    setSelectedIds,
    pushSnapshot,
    updateComponentFrame,
  ]);

  // Native System Clipboard Paste (Cmd+V / Ctrl+V): photos, screenshots, SVG, image URLs, YouTube, text, or internal layers
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const dt = e.clipboardData;
      if (!dt) {
        if (useEditorStore.getState().clipboard.length > 0) {
          e.preventDefault();
          pasteClipboard(false);
        }
        return;
      }

      // 1. Check pasted media files (screenshots, copied images from Finder/browser, video/audio files)
      const mediaFiles: File[] = [];
      if (dt.files && dt.files.length > 0) {
        for (const f of Array.from(dt.files)) {
          if (classifyMediaFile(f)) mediaFiles.push(f);
        }
      }
      if (mediaFiles.length === 0 && dt.items) {
        for (const item of Array.from(dt.items)) {
          if (item.kind === 'file') {
            const f = item.getAsFile();
            if (f && classifyMediaFile(f)) mediaFiles.push(f);
          }
        }
      }
      if (mediaFiles.length > 0) {
        e.preventDefault();
        void ingestFilesToCanvas(mediaFiles);
        return;
      }

      const plainText = dt.getData('text/plain') || '';
      const html = dt.getData('text/html') || '';

      // 2. Internal Mendaraa layer clipboard
      if (
        plainText === MENDARAA_CLIPBOARD_MARKER ||
        (!plainText.trim() && !html.trim() && useEditorStore.getState().clipboard.length > 0)
      ) {
        e.preventDefault();
        pasteClipboard(false);
        return;
      }

      // 3. Copied HTML image element (e.g., Right-click -> Copy Image from another tab)
      const htmlImgUrl = extractImageUrlFromHtml(html);
      if (htmlImgUrl && !plainText.trim()) {
        e.preventDefault();
        void insertImageToCanvas(htmlImgUrl, 'Pasted Image').then(() =>
          showIntakeToast('Foto dari clipboard ditempel ke kanvas')
        );
        return;
      }

      const trimmed = plainText.trim();
      if (!trimmed) {
        if (useEditorStore.getState().clipboard.length > 0) {
          e.preventDefault();
          pasteClipboard(false);
        }
        return;
      }

      // 4. Direct image URL
      if (isDirectImageUrl(trimmed)) {
        e.preventDefault();
        void insertImageToCanvas(trimmed, 'Pasted Photo').then(() =>
          showIntakeToast('Foto dari URL ditempel ke kanvas')
        );
        return;
      }

      // 5. YouTube video URL
      const yt = parseYouTubeUrl(trimmed);
      if (yt.valid && yt.embedUrl) {
        e.preventDefault();
        const state = useEditorStore.getState();
        const curPage = state.document?.pages.find((p) => p.id === state.activePageId);
        const cw = curPage?.canvas.desktop.width ?? 1024;
        const ch = curPage?.canvas.desktop.height ?? 760;
        const box = computeFittedMediaBox(480, 270, cw, ch);
        addComponent('video', {
          name: 'YouTube Video',
          layout: {
            desktop: {
              x: box.x,
              y: box.y,
              width: box.width,
              height: box.height,
              rotation: 0,
              visible: true,
            },
          },
          props: { youtubeUrl: trimmed, controls: true },
        });
        showIntakeToast('Video YouTube ditempel ke kanvas');
        return;
      }

      // 6. Raw SVG markup (e.g., copied from Figma/Illustrator)
      if (trimmed.startsWith('<svg') && trimmed.includes('</svg>')) {
        e.preventDefault();
        void ingestDragPayload({
          kind: 'iconify-svg',
          name: 'Pasted Vector SVG',
          svgMarkup: trimmed,
          width: 160,
          height: 160,
        });
        return;
      }

      // 7. Plain text -> create a text layer on canvas
      e.preventDefault();
      const state = useEditorStore.getState();
      const curPage = state.document?.pages.find((p) => p.id === state.activePageId);
      const cw = curPage?.canvas.desktop.width ?? 1024;
      const ch = curPage?.canvas.desktop.height ?? 760;
      const lines = trimmed.split('\n').length;
      const estHeight = Math.min(320, Math.max(52, lines * 28 + 24));
      const estWidth = Math.min(Math.round(cw * 0.72), Math.max(240, Math.min(trimmed.length * 10, 480)));
      addComponent('text', {
        name: trimmed.slice(0, 24) || 'Pasted Text',
        layout: {
          desktop: {
            x: Math.round((cw - estWidth) / 2),
            y: Math.round((ch - estHeight) / 2),
            width: estWidth,
            height: estHeight,
            rotation: 0,
            visible: true,
          },
        },
        props: { text: trimmed },
      });
      showIntakeToast('Teks dari clipboard ditempel ke kanvas');
    };

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [
    pasteClipboard,
    ingestFilesToCanvas,
    insertImageToCanvas,
    ingestDragPayload,
    addComponent,
    showIntakeToast,
  ]);

  if (!document || !page) return null;

  const dims = page.canvas[breakpoint];
  const visibleComponents = [...page.components]
    .filter((c) => !c.hidden)
    .sort((a, b) => a.zIndex - b.zIndex);

  const snapValue = (v: number) => (snapToGrid ? Math.round(v / gridSize) * gridSize : Math.round(v));

  const computeSnappedPosition = (
    movingId: string,
    rawX: number,
    rawY: number,
    width: number,
    height: number
  ): { x: number; y: number; lines: GuideLine[] } => {
    let x = snapValue(rawX);
    let y = snapValue(rawY);
    const lines: GuideLine[] = [];

    if (!snapToElements) {
      return { x, y, lines };
    }

    const threshold = 6;
    const vTargets = [0, dims.width / 2, dims.width];
    const hTargets = [0, dims.height / 2, dims.height];

    for (const other of visibleComponents) {
      if (other.id === movingId || selectedIds.includes(other.id)) continue;
      const f = resolveFrame(other.layout, breakpoint, page.canvas, contentBounds);
      vTargets.push(f.x, f.x + f.width / 2, f.x + f.width);
      hTargets.push(f.y, f.y + f.height / 2, f.y + f.height);
    }

    // Check left, center, right
    for (const target of vTargets) {
      if (Math.abs(rawX - target) <= threshold) {
        x = Math.round(target);
        lines.push({ orientation: 'v', pos: target });
        break;
      }
      if (Math.abs(rawX + width / 2 - target) <= threshold) {
        x = Math.round(target - width / 2);
        lines.push({ orientation: 'v', pos: target });
        break;
      }
      if (Math.abs(rawX + width - target) <= threshold) {
        x = Math.round(target - width);
        lines.push({ orientation: 'v', pos: target });
        break;
      }
    }

    for (const target of hTargets) {
      if (Math.abs(rawY - target) <= threshold) {
        y = Math.round(target);
        lines.push({ orientation: 'h', pos: target });
        break;
      }
      if (Math.abs(rawY + height / 2 - target) <= threshold) {
        y = Math.round(target - height / 2);
        lines.push({ orientation: 'h', pos: target });
        break;
      }
      if (Math.abs(rawY + height - target) <= threshold) {
        y = Math.round(target - height);
        lines.push({ orientation: 'h', pos: target });
        break;
      }
    }

    return { x, y, lines };
  };

  // Drag to move one or multiple selected components
  const startDrag = (e: React.PointerEvent, cmp: CanvasComponent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    setContextMenu(null);

    // During Group Isolation Mode, ignore clicks on objects outside the isolated group
    if (isolatedGroupId && cmp.groupId !== isolatedGroupId) {
      return;
    }

    let activeSel = selectedIds;
    if (e.shiftKey) {
      toggleSelectId(cmp.id);
      return;
    } else if (!selectedIds.includes(cmp.id)) {
      // If component belongs to a group (and we are NOT isolating that group), select all group members
      if (cmp.groupId && cmp.groupId !== isolatedGroupId) {
        activeSel = page.components.filter((c) => c.groupId === cmp.groupId).map((c) => c.id);
      } else {
        activeSel = [cmp.id];
      }
      setSelectedIds(activeSel);
    }

    if (cmp.locked) return;

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const initialFrames = new Map<string, Frame>();
    for (const id of activeSel) {
      const target = page.components.find((c) => c.id === id);
      if (target && !target.locked) {
        initialFrames.set(id, resolveFrame(target.layout, breakpoint, page.canvas, contentBounds));
      }
    }

    let hasMoved = false;
    const primaryInitial = initialFrames.get(cmp.id);
    if (!primaryInitial) return;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startClientX) / zoom;
      const dy = (ev.clientY - startClientY) / zoom;
      if (!hasMoved && Math.hypot(dx, dy) < 2) return;
      if (!hasMoved) {
        pushSnapshot();
        hasMoved = true;
      }

      const snapped = computeSnappedPosition(
        cmp.id,
        primaryInitial.x + dx,
        primaryInitial.y + dy,
        primaryInitial.width,
        primaryInitial.height
      );
      const snappedDx = snapped.x - primaryInitial.x;
      const snappedDy = snapped.y - primaryInitial.y;
      setGuides(snapped.lines);

      for (const [id, init] of initialFrames.entries()) {
        updateComponentFrame(id, { x: init.x + snappedDx, y: init.y + snappedDy }, false);
      }
    };

    const onUp = () => {
      setGuides([]);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Resize from 8 handles:
  // - Hold Cmd/Ctrl/Alt: resize symmetrically from center (center stays fixed)
  // - Hold Shift: lock aspect ratio while opposite anchor edge/corner stays fixed
  // - Text corners scale both box & font size proportionally
  const startResize = (e: React.PointerEvent, cmp: CanvasComponent, handle: ResizeHandle) => {
    e.stopPropagation();
    if (cmp.locked) return;
    pushSnapshot();

    const startX = e.clientX;
    const startY = e.clientY;
    const init = resolveFrame(cmp.layout, breakpoint, page.canvas, contentBounds);
    const cx = init.x + init.width / 2;
    const cy = init.y + init.height / 2;
    const isCorner = handle === 'nw' || handle === 'ne' || handle === 'se' || handle === 'sw';
    const hasTypography = cmp.type === 'text' || Boolean(cmp.style.typography);
    const initFontSize =
      breakpoint === 'mobile'
        ? cmp.style.typography?.mobileFontSize ?? cmp.style.typography?.fontSize ?? 24
        : breakpoint === 'tablet'
          ? cmp.style.typography?.tabletFontSize ?? cmp.style.typography?.fontSize ?? 24
          : cmp.style.typography?.fontSize ?? 24;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / zoom;
      const dy = (ev.clientY - startY) / zoom;
      const fromCenter = ev.metaKey || ev.ctrlKey || ev.altKey;
      const lockAspect = ev.shiftKey;
      const mult = fromCenter ? 2 : 1;

      // Corner drag on text/typography scales box AND font size proportionally
      if (isCorner && hasTypography) {
        const rawW = handle.includes('e') ? init.width + dx * mult : init.width - dx * mult;
        const rawH = handle.includes('s') ? init.height + dy * mult : init.height - dy * mult;
        const scaleW = rawW / Math.max(1, init.width);
        const scaleH = rawH / Math.max(1, init.height);
        const scale = Math.max(
          0.2,
          Math.min(6, Math.abs(scaleW - 1) >= Math.abs(scaleH - 1) ? scaleW : scaleH)
        );

        const nextW = Math.max(32, Math.round(init.width * scale));
        const nextH = Math.max(20, Math.round(init.height * scale));
        const nextX = fromCenter
          ? Math.round(cx - nextW / 2)
          : handle.includes('w')
            ? init.x + (init.width - nextW)
            : init.x;
        const nextY = fromCenter
          ? Math.round(cy - nextH / 2)
          : handle.includes('n')
            ? init.y + (init.height - nextH)
            : init.y;
        const nextFontSize = Math.max(8, Math.min(220, Math.round(initFontSize * scale)));

        updateComponentFrame(cmp.id, { x: nextX, y: nextY, width: nextW, height: nextH }, false);
        updateComponent(
          cmp.id,
          (c) => {
            const existingTypo = c.style.typography ?? {
              fontFamily: document?.theme.headingFont ?? 'Inter',
              fontSize: initFontSize,
              fontWeight: 500,
              lineHeight: 1.25,
              letterSpacing: 0,
              textAlign: 'center' as const,
              textTransform: 'none' as const,
              textDecoration: 'none' as const,
            };
            const fontPatch =
              breakpoint === 'mobile'
                ? { mobileFontSize: nextFontSize }
                : breakpoint === 'tablet'
                  ? { tabletFontSize: nextFontSize }
                  : { fontSize: nextFontSize };
            return {
              ...c,
              style: {
                ...c.style,
                typography: {
                  ...existingTypo,
                  ...fontPatch,
                },
              },
            };
          },
          false
        );
        return;
      }

      // Edge handles (all components) & Corner handles (shapes, images, cards, etc.)
      let nextW = init.width;
      let nextH = init.height;
      if (handle.includes('e')) nextW = Math.max(24, snapValue(init.width + dx * mult));
      if (handle.includes('w')) nextW = Math.max(24, snapValue(init.width - dx * mult));
      if (handle.includes('s')) nextH = Math.max(16, snapValue(init.height + dy * mult));
      if (handle.includes('n')) nextH = Math.max(16, snapValue(init.height - dy * mult));

      if (lockAspect && isCorner) {
        const scaleW = nextW / Math.max(1, init.width);
        const scaleH = nextH / Math.max(1, init.height);
        const s = Math.max(0.1, Math.abs(scaleW - 1) >= Math.abs(scaleH - 1) ? scaleW : scaleH);
        nextW = Math.max(24, Math.round(init.width * s));
        nextH = Math.max(16, Math.round(init.height * s));
      }

      const nextX = fromCenter
        ? handle.includes('e') || handle.includes('w')
          ? Math.round(cx - nextW / 2)
          : init.x
        : handle.includes('w')
          ? init.x + (init.width - nextW)
          : init.x;

      const nextY = fromCenter
        ? handle.includes('n') || handle.includes('s')
          ? Math.round(cy - nextH / 2)
          : init.y
        : handle.includes('n')
          ? init.y + (init.height - nextH)
          : init.y;

      updateComponentFrame(cmp.id, { x: nextX, y: nextY, width: nextW, height: nextH }, false);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Unified Group / Multi-Selection Resize from 8 outer handles
  const startGroupResize = (
    e: React.PointerEvent,
    groupBounds: { x: number; y: number; width: number; height: number },
    handle: ResizeHandle
  ) => {
    e.stopPropagation();
    const members = visibleComponents.filter((c) => selectedIds.includes(c.id) && !c.locked);
    if (members.length < 2) return;
    pushSnapshot();

    const startX = e.clientX;
    const startY = e.clientY;
    const cx = groupBounds.x + groupBounds.width / 2;
    const cy = groupBounds.y + groupBounds.height / 2;
    const isCorner = handle === 'nw' || handle === 'ne' || handle === 'se' || handle === 'sw';

    const initialMembers = members.map((m) => {
      const f = resolveFrame(m.layout, breakpoint, page.canvas, contentBounds);
      const typo = m.style.typography;
      const initFont =
        breakpoint === 'mobile'
          ? typo?.mobileFontSize ?? typo?.fontSize
          : breakpoint === 'tablet'
            ? typo?.tabletFontSize ?? typo?.fontSize
            : typo?.fontSize;
      return { id: m.id, frame: f, hasTypo: m.type === 'text' || Boolean(typo), initFont };
    });

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / zoom;
      const dy = (ev.clientY - startY) / zoom;
      const fromCenter = ev.metaKey || ev.ctrlKey || ev.altKey;
      const lockAspect = ev.shiftKey || isCorner;
      const mult = fromCenter ? 2 : 1;

      let nextW = groupBounds.width;
      let nextH = groupBounds.height;
      if (handle.includes('e')) nextW = Math.max(32, groupBounds.width + dx * mult);
      if (handle.includes('w')) nextW = Math.max(32, groupBounds.width - dx * mult);
      if (handle.includes('s')) nextH = Math.max(24, groupBounds.height + dy * mult);
      if (handle.includes('n')) nextH = Math.max(24, groupBounds.height - dy * mult);

      if (lockAspect && isCorner) {
        const sW = nextW / Math.max(1, groupBounds.width);
        const sH = nextH / Math.max(1, groupBounds.height);
        const s = Math.max(0.15, Math.min(6, Math.abs(sW - 1) >= Math.abs(sH - 1) ? sW : sH));
        nextW = Math.max(32, Math.round(groupBounds.width * s));
        nextH = Math.max(24, Math.round(groupBounds.height * s));
      }

      const nextX = fromCenter
        ? handle.includes('e') || handle.includes('w')
          ? Math.round(cx - nextW / 2)
          : groupBounds.x
        : handle.includes('w')
          ? groupBounds.x + (groupBounds.width - nextW)
          : groupBounds.x;

      const nextY = fromCenter
        ? handle.includes('n') || handle.includes('s')
          ? Math.round(cy - nextH / 2)
          : groupBounds.y
        : handle.includes('n')
          ? groupBounds.y + (groupBounds.height - nextH)
          : groupBounds.y;

      const scaleX = nextW / Math.max(1, groupBounds.width);
      const scaleY = nextH / Math.max(1, groupBounds.height);
      const fontScale = Math.sqrt(scaleX * scaleY);

      for (const item of initialMembers) {
        const childX = Math.round(nextX + (item.frame.x - groupBounds.x) * scaleX);
        const childY = Math.round(nextY + (item.frame.y - groupBounds.y) * scaleY);
        const childW = Math.max(16, Math.round(item.frame.width * scaleX));
        const childH = Math.max(12, Math.round(item.frame.height * scaleY));

        updateComponentFrame(
          item.id,
          { x: childX, y: childY, width: childW, height: childH },
          false
        );

        if (isCorner && item.hasTypo && item.initFont) {
          const nextFontSize = Math.max(8, Math.min(220, Math.round(item.initFont * fontScale)));
          updateComponent(
            item.id,
            (c) => {
              if (!c.style.typography) return c;
              const fontPatch =
                breakpoint === 'mobile'
                  ? { mobileFontSize: nextFontSize }
                  : breakpoint === 'tablet'
                    ? { tabletFontSize: nextFontSize }
                    : { fontSize: nextFontSize };
              return {
                ...c,
                style: {
                  ...c.style,
                  typography: { ...c.style.typography, ...fontPatch },
                },
              };
            },
            false
          );
        }
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Rotate handle
  const startRotate = (e: React.PointerEvent, cmp: CanvasComponent) => {
    e.stopPropagation();
    if (cmp.locked || !artboardRef.current) return;
    pushSnapshot();

    const rect = artboardRef.current.getBoundingClientRect();
    const init = resolveFrame(cmp.layout, breakpoint, page.canvas, contentBounds);
    const centerX = rect.left + (init.x + init.width / 2) * zoom;
    const centerY = rect.top + (init.y + init.height / 2) * zoom;

    const onMove = (ev: PointerEvent) => {
      const angle = (Math.atan2(ev.clientY - centerY, ev.clientX - centerX) * 180) / Math.PI + 90;
      const snappedAngle = ev.shiftKey ? Math.round(angle / 15) * 15 : Math.round(angle);
      updateComponentFrame(cmp.id, { rotation: ((snappedAngle % 360) + 360) % 360 }, false);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Marquee multi-select on empty canvas; plain click selects canvas background
  const startMarquee = (e: React.PointerEvent) => {
    if (e.button !== 0 || !artboardRef.current) return;
    setContextMenu(null);
    const rect = artboardRef.current.getBoundingClientRect();
    const startX = (e.clientX - rect.left) / zoom;
    const startY = (e.clientY - rect.top) / zoom;
    let dragged = false;

    setSelectedIds([]);

    const onMove = (ev: PointerEvent) => {
      const curX = (ev.clientX - rect.left) / zoom;
      const curY = (ev.clientY - rect.top) / zoom;
      if (!dragged && Math.hypot(curX - startX, curY - startY) < 4) return;
      dragged = true;
      const box = {
        x: Math.min(startX, curX),
        y: Math.min(startY, curY),
        w: Math.abs(curX - startX),
        h: Math.abs(curY - startY),
      };
      setMarquee(box);

      const hitIds = visibleComponents
        .filter((c) => {
          if (isolatedGroupId && c.groupId !== isolatedGroupId) return false;
          const f = resolveFrame(c.layout, breakpoint, page.canvas, contentBounds);
          return (
            f.visible &&
            f.x < box.x + box.w &&
            f.x + f.width > box.x &&
            f.y < box.y + box.h &&
            f.y + f.height > box.y
          );
        })
        .map((c) => c.id);
      setSelectedIds(hitIds);
    };

    const onUp = () => {
      if (!dragged) {
        if (isolatedGroupId) {
          exitGroupIsolation(false);
        }
        selectCanvasBackground();
      }
      setMarquee(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const bg = page.background;

  // Compute Adobe Illustrator-style viewport-spanning ruler ticks aligned to artboard (0, 0)
  const pxPerUnit =
    rulerUnit === 'cm'
      ? 96 / 2.54
      : rulerUnit === 'mm'
        ? 96 / 25.4
        : rulerUnit === 'in'
          ? 96
          : 1;
  const stepUnit =
    rulerUnit === 'cm'
      ? zoom < 0.6
        ? 5
        : zoom >= 1.2
          ? 1
          : 2
      : rulerUnit === 'mm'
        ? zoom < 0.6
          ? 50
          : 20
        : rulerUnit === 'in'
          ? zoom < 0.6
            ? 2
            : 1
          : zoom < 0.6
            ? 200
            : 100;

  const startH = Math.floor(-rulerMetrics.originX / zoom / pxPerUnit / stepUnit) * stepUnit;
  const endH = Math.ceil((rulerMetrics.viewportW - rulerMetrics.originX) / zoom / pxPerUnit / stepUnit) * stepUnit;
  const hTicks: number[] = [];
  for (let t = startH; t <= endH; t += stepUnit) hTicks.push(t);

  const startV = Math.floor(-rulerMetrics.originY / zoom / pxPerUnit / stepUnit) * stepUnit;
  const endV = Math.ceil((rulerMetrics.viewportH - rulerMetrics.originY) / zoom / pxPerUnit / stepUnit) * stepUnit;
  const vTicks: number[] = [];
  for (let t = startV; t <= endV; t += stepUnit) vTicks.push(t);

  return (
    <div
      className="relative flex-1 overflow-hidden bg-[var(--bg)]"
      onClick={() => setContextMenu(null)}
    >
      {/* Adobe Illustrator-style Top-Left Corner Square with active unit */}
      {showRulers && (
        <div
          aria-hidden="true"
          title={`Ruler unit: ${rulerUnit}`}
          className="absolute left-0 top-0 z-20 flex h-5 w-5 items-center justify-center border-b border-r border-[var(--line-2)] bg-[var(--card)] text-[7.5px] font-bold uppercase text-[var(--muted)] select-none"
        >
          {rulerUnit}
        </div>
      )}

      {/* Viewport-Edge Horizontal Top Ruler */}
      {showRulers && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-5 right-0 top-0 z-20 h-5 overflow-hidden border-b border-[var(--line-2)] bg-[var(--card)] text-[9px] font-medium text-[var(--muted)] select-none"
        >
          {hTicks.map((t) => {
            const screenX = rulerMetrics.originX + t * pxPerUnit * zoom;
            return (
              <span
                key={t}
                className="absolute top-0 bottom-0 border-l border-[var(--line-2)] pl-1 pt-0.5 leading-none"
                style={{ left: screenX }}
              >
                {t}
              </span>
            );
          })}
        </div>
      )}

      {/* Viewport-Edge Vertical Left Ruler */}
      {showRulers && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 top-5 z-20 w-5 overflow-hidden border-r border-[var(--line-2)] bg-[var(--card)] text-[9px] font-medium text-[var(--muted)] select-none"
        >
          {vTicks.map((t) => {
            const screenY = rulerMetrics.originY + t * pxPerUnit * zoom;
            return (
              <span
                key={t}
                className="absolute left-0 right-0 border-t border-[var(--line-2)] pl-0.5 pt-0.5 leading-none"
                style={{ top: screenY }}
              >
                <span className="block origin-top-left -rotate-90 translate-y-4">{t}</span>
              </span>
            );
          })}
        </div>
      )}

      {/* Full Pasteboard Scrollable Viewport with Vertically Stacked Multi-Page Artboards (Canva-style) */}
      <div
        ref={viewportRef}
        onDragEnter={(e) => {
          e.preventDefault();
          dragDepthRef.current += 1;
          setIsDragOver(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          if (!isDragOver) setIsDragOver(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
          if (dragDepthRef.current === 0) {
            setIsDragOver(false);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          dragDepthRef.current = 0;
          setIsDragOver(false);

          const dt = e.dataTransfer;
          if (!dt) return;

          // Resolve exact drop coordinates relative to the artboard under the cursor (if any)
          let targetPageId: string | undefined;
          let dropCoords: { x: number; y: number } | undefined;
          const targetEl = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-canvas-page-id]');
          if (targetEl) {
            targetPageId = targetEl.dataset.canvasPageId || undefined;
            const abEl = targetEl.querySelector<HTMLElement>('[data-artboard-surface="true"]');
            if (abEl) {
              const rect = abEl.getBoundingClientRect();
              const pg = document.pages.find((p) => p.id === targetPageId);
              const bpW = pg?.canvas[breakpoint].width ?? dims.width;
              const bpH = pg?.canvas[breakpoint].height ?? dims.height;
              const deskW = pg?.canvas.desktop.width ?? bpW;
              const deskH = pg?.canvas.desktop.height ?? bpH;
              const relX = (e.clientX - rect.left) / Math.max(0.1, zoom);
              const relY = (e.clientY - rect.top) / Math.max(0.1, zoom);
              dropCoords = {
                x: Math.round((relX / Math.max(1, bpW)) * deskW),
                y: Math.round((relY / Math.max(1, bpH)) * deskH),
              };
            }
          }

          // 1. Internal sidebar dragged asset
          const internalAsset = parseDragAsset(dt);
          if (internalAsset) {
            void ingestDragPayload(internalAsset, dropCoords, targetPageId);
            return;
          }

          // 2. Dropped local files from Finder / Desktop (images, PNGs, videos, audio)
          if (dt.files && dt.files.length > 0) {
            void ingestFilesToCanvas(Array.from(dt.files), dropCoords, targetPageId);
            return;
          }

          // 3. Dragged image or link from another browser tab
          const htmlImg = extractImageUrlFromHtml(dt.getData('text/html') || '');
          if (htmlImg) {
            if (targetPageId) setActivePage(targetPageId);
            void insertImageToCanvas(htmlImg, 'Dropped Photo', {
              dropX: dropCoords?.x,
              dropY: dropCoords?.y,
            }).then(() => showIntakeToast('Foto ditambahkan ke kanvas'));
            return;
          }

          const uri = (dt.getData('text/uri-list') || dt.getData('text/plain') || '').trim();
          if (uri && isDirectImageUrl(uri)) {
            if (targetPageId) setActivePage(targetPageId);
            void insertImageToCanvas(uri, 'Dropped Photo', {
              dropX: dropCoords?.x,
              dropY: dropCoords?.y,
            }).then(() => showIntakeToast('Foto ditambahkan ke kanvas'));
            return;
          }

          if (uri) {
            const yt = parseYouTubeUrl(uri);
            if (yt.valid && yt.embedUrl) {
              if (targetPageId) setActivePage(targetPageId);
              const box = computeFittedMediaBox(480, 270, dims.width, dims.height, dropCoords?.x, dropCoords?.y);
              addComponent('video', {
                name: 'YouTube Video',
                layout: {
                  desktop: {
                    x: box.x,
                    y: box.y,
                    width: box.width,
                    height: box.height,
                    rotation: 0,
                    visible: true,
                  },
                },
                props: { youtubeUrl: uri, controls: true },
              });
              showIntakeToast('Video YouTube ditambahkan ke kanvas');
            }
          }
        }}
        className="absolute inset-0 overflow-auto"
        style={{
          top: showRulers ? 20 : 0,
          left: showRulers ? 20 : 0,
        }}
      >
        <div className="flex min-h-full min-w-full flex-col items-center gap-8 px-10 py-8 pb-20">
          {document.pages.map((pg, pgIdx) => {
            const isActivePg = pg.id === page.id;
            const pgDims = pg.canvas[breakpoint];
            const visualW = pgDims.width * zoom;
            const minHeaderW = pgIdx === 0 ? 420 : 280;
            const headerScale = Math.max(0.42, Math.min(1, visualW / minHeaderW));
            const pgBg = pg.background;
            const pgBounds = getPageContentBounds(pg);
            const pgVisible = [...pg.components]
              .filter((c) => !c.hidden)
              .sort((a, b) => a.zIndex - b.zIndex);

            return (
              <div
                key={pg.id}
                data-canvas-page-id={pg.id}
                className="flex flex-col items-center gap-2 shrink-0"
              >
                {/* Page Header Strip (scales proportionally when canvas is zoomed out or narrow) */}
                <div
                  className="relative flex shrink-0 items-center"
                  style={{
                    width: visualW,
                    height: Math.round(28 * headerScale),
                  }}
                >
                  <div
                    className="flex origin-left items-center justify-between gap-2 whitespace-nowrap text-[11px] font-semibold"
                    style={{
                      width: visualW / headerScale,
                      height: 28,
                      transform: headerScale < 1 ? `scale(${headerScale})` : undefined,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setActivePage(pg.id)}
                      className="flex shrink-0 items-center gap-1.5 text-left transition-colors hover:text-[var(--ink)]"
                    >
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          isActivePg ? 'bg-[var(--accent)]' : 'bg-[var(--line-2)]'
                        }`}
                      />
                      <span className={isActivePg ? 'text-[var(--ink)]' : 'text-[var(--muted)]'}>
                        Page {pgIdx + 1} · {pg.name}
                      </span>
                      <span className="text-[10px] font-medium text-[var(--muted)]">
                        {pgDims.width} × {pgDims.height}
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {(breakpoint === 'desktop' || breakpoint === 'tablet') && (
                        <button
                          type="button"
                          onClick={() => {
                            setActivePage(pg.id);
                            autoAdjustFromMobile(breakpoint, 'active-page', pg.id);
                            showIntakeToast(
                              `Layout ${breakpoint === 'desktop' ? 'Desktop' : 'Tablet'} "${pg.name}" disesuaikan dari Mobile · Mobile tetap aman`,
                              'ok'
                            );
                          }}
                          title={`Sesuaikan otomatis layout ${breakpoint === 'desktop' ? 'Desktop' : 'Tablet'} halaman ini mengikuti desain Mobile tanpa mengubah Mobile`}
                          aria-label={`Auto adjust ${breakpoint} layout for ${pg.name} from mobile`}
                          className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 text-[10px] font-semibold text-[var(--accent-text)] ring-1 ring-[var(--accent)]/35 transition hover:bg-[var(--accent)] hover:text-white"
                        >
                          <Wand2 className="h-3 w-3 shrink-0" />
                          <span>Auto Adjust</span>
                        </button>
                      )}
                      {pgIdx === 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setActivePage(pg.id);
                            setTransitionModal({ pageId: pg.id, tab: 'cover-gate' });
                          }}
                          title={
                            document.publish.coverGateEnabled
                              ? `Cover Gate Aktif (${COVER_GATE_ANIMATION_LABELS[document.publish.coverGateAnimation ?? 'slide-up']}) — klik untuk atur animasi buka sampul atau nonaktifkan`
                              : 'Cover Gate Nonaktif — klik untuk aktifkan & pilih animasi buka sampul'
                          }
                          aria-label="Configure Cover Gate and opening animation"
                          className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-[10px] font-semibold ring-1 transition ${
                            document.publish.coverGateEnabled
                              ? 'bg-[var(--accent-soft)] text-[var(--accent)] ring-[var(--accent)]/40 hover:bg-[var(--accent)] hover:text-white'
                              : 'bg-[var(--card)] text-[var(--muted)] ring-[var(--line-2)] hover:text-[var(--ink)]'
                          }`}
                        >
                          {document.publish.coverGateEnabled ? (
                            <Lock className="h-3 w-3 shrink-0" />
                          ) : (
                            <LockOpen className="h-3 w-3 shrink-0" />
                          )}
                          <span>
                            {document.publish.coverGateEnabled
                              ? `Cover Gate · ${COVER_GATE_ANIMATION_LABELS[document.publish.coverGateAnimation ?? 'slide-up']}`
                              : 'Cover Gate'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setActivePage(pg.id);
                          setTransitionModal({ pageId: pg.id, tab: 'transition' });
                        }}
                        title={`Page Transition (${pg.transition})`}
                        aria-label={`Edit transition for ${pg.name}`}
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-1 transition ${
                          pg.transition !== 'none'
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)] ring-[var(--accent)]/40 hover:bg-[var(--accent)] hover:text-white'
                            : 'bg-[var(--card)] text-[var(--muted)] ring-[var(--line-2)] hover:text-[var(--ink)]'
                        }`}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicatePage(pg.id)}
                        title="Duplicate page"
                        aria-label={`Duplicate ${pg.name}`}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--card)] text-[var(--muted)] ring-1 ring-[var(--line-2)] transition hover:text-[var(--ink)]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={document.pages.length <= 1}
                        onClick={() => deletePage(pg.id)}
                        title={
                          document.pages.length <= 1
                            ? 'Minimal harus ada 1 halaman'
                            : 'Delete page'
                        }
                        aria-label={`Delete ${pg.name}`}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--card)] text-[var(--muted)] ring-1 ring-[var(--line-2)] transition hover:bg-rose-50 hover:text-rose-600 hover:ring-rose-200 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-[var(--card)] disabled:hover:text-[var(--muted)] disabled:hover:ring-[var(--line-2)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Artboard */}
                {isActivePg ? (
                  <div
                    ref={artboardRef}
                    data-artboard-surface="true"
                    onPointerDown={startMarquee}
                    className={`relative shrink-0 overflow-hidden shadow-[0_14px_40px_-14px_rgba(15,24,42,0.22)] ring-2 ring-[var(--accent)]/60 ${
                      showGrid ? 'editor-grid-bg' : ''
                    }`}
                    style={{
                      width: dims.width * zoom,
                      height: dims.height * zoom,
                      isolation: 'isolate',
                      backgroundColor:
                        bg.type === 'color' ? bg.color : document.theme.backgroundColor,
                      backgroundImage: bg.type === 'gradient' ? bg.gradient : undefined,
                    }}
                  >
                    <div
                      className="relative origin-top-left"
                      style={{
                        width: dims.width,
                        height: dims.height,
                        transform: `scale(${zoom})`,
                      }}
                    >
                      {bg.type === 'image' && bg.imageUrl && (
                        <img
                          src={bg.imageUrl}
                          alt=""
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                        />
                      )}
                      {bg.overlayOpacity > 0 && (
                        <div
                          className="pointer-events-none absolute inset-0"
                          style={{
                            backgroundColor: bg.overlayColor || '#000000',
                            opacity: bg.overlayOpacity,
                          }}
                        />
                      )}

                      {/* Active Page Components */}
                      {visibleComponents.map((cmp) => {
              const frame = resolveFrame(cmp.layout, breakpoint, page.canvas, contentBounds);
              if (!frame.visible) return null;
              const isSelected = selectedIds.includes(cmp.id);
              const isDimmedByIsolation =
                Boolean(isolatedGroupId) && cmp.groupId !== isolatedGroupId;

              return (
                <div
                  key={cmp.id}
                  data-component-id={cmp.id}
                  onPointerDown={(e) => startDrag(e, cmp)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (cmp.groupId && isolatedGroupId !== cmp.groupId) {
                      enterGroupIsolation(cmp.groupId, cmp.id);
                    }
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (isDimmedByIsolation) return;
                    if (!selectedIds.includes(cmp.id)) setSelectedIds([cmp.id]);
                    setContextMenu({ x: e.clientX, y: e.clientY, cmpId: cmp.id });
                  }}
                  style={{
                    position: 'absolute',
                    left: frame.x,
                    top: frame.y,
                    width: frame.width,
                    height: frame.height,
                    transform: frame.rotation ? `rotate(${frame.rotation}deg)` : undefined,
                    zIndex: cmp.zIndex,
                    mixBlendMode:
                      cmp.style.blendMode && cmp.style.blendMode !== 'normal'
                        ? cmp.style.blendMode
                        : undefined,
                    opacity: isDimmedByIsolation ? 0.24 : undefined,
                    pointerEvents: isDimmedByIsolation ? 'none' : undefined,
                    cursor: cmp.locked ? 'not-allowed' : 'move',
                  }}
                  className={`group select-none transition-opacity duration-200 ${
                    isSelected
                      ? selectedIds.length > 1
                        ? 'ring-1 ring-amber-400/35'
                        : 'ring-2 ring-amber-500'
                      : isDimmedByIsolation
                        ? ''
                        : 'hover:ring-1 hover:ring-amber-400/70'
                  }`}
                >
                  <div className="pointer-events-none relative h-full w-full">
                    <ComponentRenderer
                      component={cmp}
                      theme={document.theme}
                      breakpoint={breakpoint}
                      canvasDims={page.canvas}
                      contentBounds={contentBounds}
                      mode="editor"
                      animationPlayKey={animationPlayKey}
                      parentRotation={frame.rotation}
                      guest={{ displayName: 'Budi Santoso', groupName: 'Family' }}
                    />

                    {/* Canva-style AI Background Removal Scanning & Shimmer Overlay */}
                    {aiProcessing[cmp.id] && (
                      <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden rounded-[inherit]">
                        <div className="ai-shimmer-veil absolute inset-0" />
                        {!aiProcessing[cmp.id].error && (
                          <div className="ai-scan-beam absolute right-0 left-0 h-8" />
                        )}
                        <div className="absolute inset-0 flex flex-col items-center justify-center p-2">
                          <div
                            className={`flex max-w-[92%] flex-col items-center gap-1.5 rounded-2xl px-3.5 py-2 shadow-lg backdrop-blur-md ${
                              aiProcessing[cmp.id].error
                                ? 'bg-rose-950/85 text-rose-100 ring-1 ring-rose-400/50'
                                : 'bg-[#1c1917]/80 text-white ring-1 ring-white/20'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                              <Sparkles className="ai-sparkle-twinkle h-3.5 w-3.5 shrink-0 text-amber-300" />
                              <span className="truncate">{aiProcessing[cmp.id].stage}</span>
                              {!aiProcessing[cmp.id].error && (
                                <span className="tabular-nums text-amber-200">
                                  {aiProcessing[cmp.id].progress}%
                                </span>
                              )}
                            </div>
                            {!aiProcessing[cmp.id].error && (
                              <div className="h-1 w-28 overflow-hidden rounded-full bg-white/20">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 transition-all duration-300"
                                  style={{ width: `${Math.max(8, aiProcessing[cmp.id].progress)}%` }}
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Selection Transform Handles */}
                  {isSelected && !cmp.locked && selectedIds.length === 1 && (() => {
                    const isTextLike = cmp.type === 'text' || Boolean(cmp.style.typography);
                    const liveFontSize = isTextLike
                      ? breakpoint === 'mobile'
                        ? cmp.style.typography?.mobileFontSize ?? cmp.style.typography?.fontSize
                        : breakpoint === 'tablet'
                          ? cmp.style.typography?.tabletFontSize ?? cmp.style.typography?.fontSize
                          : cmp.style.typography?.fontSize
                      : undefined;

                    return (
                      <>
                        {RESIZE_HANDLES.map((h) => {
                          const isHorizEdge = h.key === 'n' || h.key === 's';
                          const isVertEdge = h.key === 'e' || h.key === 'w';
                          const sizeClass =
                            isTextLike && isHorizEdge
                              ? 'h-2 w-5'
                              : isTextLike && isVertEdge
                                ? 'h-5 w-2'
                                : 'h-3 w-3';
                          const handleTitle = isTextLike
                            ? isHorizEdge || isVertEdge
                              ? 'Tarik sisi untuk mengatur ukuran box'
                              : 'Tarik sudut untuk mengatur ukuran box & font (tahan Alt untuk box saja)'
                            : 'Resize';

                          return (
                            <div
                              key={h.key}
                              title={handleTitle}
                              onPointerDown={(e) => startResize(e, cmp, h.key)}
                              style={{ cursor: h.cursor }}
                              className={`absolute ${h.className} ${sizeClass} rounded-full border-2 border-amber-500 bg-white shadow-xs`}
                            />
                          );
                        })}

                        {/* Rotation Handle */}
                        <button
                          type="button"
                          aria-label="Rotate element"
                          onPointerDown={(e) => startRotate(e, cmp)}
                          className="absolute -top-8 left-1/2 flex h-6 w-6 -translate-x-1/2 cursor-grab items-center justify-center rounded-full border border-amber-500 bg-white text-amber-600 shadow-xs hover:bg-amber-50"
                        >
                          <RotateCw className="h-3 w-3" />
                        </button>

                        {/* Floating dimension & live font-size badge */}
                        <div className="pointer-events-none absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-stone-900 px-1.5 py-0.5 text-[10px] font-medium text-white">
                          {Math.round(frame.width)} × {Math.round(frame.height)}
                          {liveFontSize ? ` · ${Math.round(liveFontSize)}px` : ''}
                          {frame.rotation ? ` · ${Math.round(frame.rotation)}°` : ''}
                        </div>
                      </>
                    );
                  })()}
                </div>
              );
            })}

            {/* Isolated Group Dashed Boundary */}
            {isolatedGroupId && (() => {
              const members = visibleComponents.filter((c) => c.groupId === isolatedGroupId);
              if (members.length === 0) return null;
              let minX = Infinity;
              let minY = Infinity;
              let maxX = -Infinity;
              let maxY = -Infinity;
              for (const c of members) {
                const f = resolveFrame(c.layout, breakpoint, page.canvas, contentBounds);
                if (!f.visible) continue;
                minX = Math.min(minX, f.x);
                minY = Math.min(minY, f.y);
                maxX = Math.max(maxX, f.x + f.width);
                maxY = Math.max(maxY, f.y + f.height);
              }
              if (!Number.isFinite(minX)) return null;
              return (
                <div
                  style={{
                    position: 'absolute',
                    left: minX - 8,
                    top: minY - 8,
                    width: Math.max(32, maxX - minX + 16),
                    height: Math.max(24, maxY - minY + 16),
                    zIndex: 9980,
                  }}
                  className="pointer-events-none rounded-lg border border-dashed border-[var(--accent)]/80 bg-[var(--accent)]/[0.02]"
                />
              );
            })()}

            {/* Unified Group / Multi-Selection Transform Box */}
            {selectedIds.length > 1 && (() => {
              const selectedVisible = visibleComponents.filter(
                (c) => selectedIds.includes(c.id) && !c.locked
              );
              if (selectedVisible.length < 2) return null;
              let minX = Infinity;
              let minY = Infinity;
              let maxX = -Infinity;
              let maxY = -Infinity;
              for (const c of selectedVisible) {
                const f = resolveFrame(c.layout, breakpoint, page.canvas, contentBounds);
                if (!f.visible) continue;
                minX = Math.min(minX, f.x);
                minY = Math.min(minY, f.y);
                maxX = Math.max(maxX, f.x + f.width);
                maxY = Math.max(maxY, f.y + f.height);
              }
              if (!Number.isFinite(minX)) return null;
              const groupBounds = {
                x: minX,
                y: minY,
                width: Math.max(24, maxX - minX),
                height: Math.max(16, maxY - minY),
              };
              const isSharedGroup =
                Boolean(selectedVisible[0].groupId) &&
                selectedVisible.every((c) => c.groupId === selectedVisible[0].groupId);

              return (
                <div
                  style={{
                    position: 'absolute',
                    left: groupBounds.x,
                    top: groupBounds.y,
                    width: groupBounds.width,
                    height: groupBounds.height,
                    zIndex: 9990,
                  }}
                  className="pointer-events-none ring-2 ring-amber-500"
                >
                  {RESIZE_HANDLES.map((h) => (
                    <div
                      key={h.key}
                      onPointerDown={(e) => startGroupResize(e, groupBounds, h.key)}
                      style={{ cursor: h.cursor }}
                      className={`pointer-events-auto absolute ${h.className} h-3 w-3 rounded-full border-2 border-amber-500 bg-white shadow-xs`}
                    />
                  ))}
                  <div className="pointer-events-none absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-stone-900 px-1.5 py-0.5 text-[10px] font-medium text-white">
                    {Math.round(groupBounds.width)} × {Math.round(groupBounds.height)} ·{' '}
                    {isSharedGroup
                      ? `Group (${selectedVisible.length}) · 2× klik isolasi`
                      : `${selectedVisible.length} items`}
                  </div>
                </div>
              );
            })()}

            {/* Smart Alignment Guides */}
            {guides.map((g, idx) =>
              g.orientation === 'v' ? (
                <div
                  key={idx}
                  className="pointer-events-none absolute inset-y-0 w-px bg-rose-500"
                  style={{ left: g.pos, zIndex: 9999 }}
                />
              ) : (
                <div
                  key={idx}
                  className="pointer-events-none absolute inset-x-0 h-px bg-rose-500"
                  style={{ top: g.pos, zIndex: 9999 }}
                />
              )
            )}

            {/* Marquee Box */}
            {marquee && (
              <div
                className="pointer-events-none absolute border border-[var(--accent)] bg-[var(--accent)]/10"
                style={{
                  left: marquee.x,
                  top: marquee.y,
                  width: marquee.w,
                  height: marquee.h,
                  zIndex: 9999,
                }}
              />
            )}
                    </div>
                  </div>
                ) : (
                  /* Inactive Page Artboard — click anywhere or on a component to activate & edit */
                  <div
                    data-artboard-surface="true"
                    onClick={() => {
                      setActivePage(pg.id);
                      selectCanvasBackground();
                    }}
                    className={`relative shrink-0 cursor-pointer overflow-hidden opacity-95 shadow-[0_10px_28px_-14px_rgba(15,24,42,0.18)] ring-1 ring-[var(--line-2)] transition-all hover:opacity-100 hover:ring-[var(--accent)]/50 ${
                      showGrid ? 'editor-grid-bg' : ''
                    }`}
                    style={{
                      width: pgDims.width * zoom,
                      height: pgDims.height * zoom,
                      backgroundColor:
                        pgBg.type === 'color' ? pgBg.color : document.theme.backgroundColor,
                      backgroundImage: pgBg.type === 'gradient' ? pgBg.gradient : undefined,
                    }}
                  >
                    <div
                      className="relative origin-top-left"
                      style={{
                        width: pgDims.width,
                        height: pgDims.height,
                        transform: `scale(${zoom})`,
                      }}
                    >
                      {pgBg.type === 'image' && pgBg.imageUrl && (
                        <img
                          src={pgBg.imageUrl}
                          alt=""
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                        />
                      )}
                      {pgBg.overlayOpacity > 0 && (
                        <div
                          className="pointer-events-none absolute inset-0"
                          style={{
                            backgroundColor: pgBg.overlayColor || '#000000',
                            opacity: pgBg.overlayOpacity,
                          }}
                        />
                      )}
                      {pgVisible.map((cmp) => {
                        const f = resolveFrame(cmp.layout, breakpoint, pg.canvas, pgBounds);
                        if (!f.visible) return null;
                        return (
                          <div
                            key={cmp.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActivePage(pg.id);
                              setSelectedIds([cmp.id]);
                            }}
                            style={{
                              position: 'absolute',
                              left: f.x,
                              top: f.y,
                              width: f.width,
                              height: f.height,
                              transform: f.rotation ? `rotate(${f.rotation}deg)` : undefined,
                              zIndex: cmp.zIndex,
                              mixBlendMode:
                                cmp.style.blendMode && cmp.style.blendMode !== 'normal'
                                  ? cmp.style.blendMode
                                  : undefined,
                            }}
                            className="hover:ring-1 hover:ring-amber-400/70"
                          >
                            <div className="pointer-events-none h-full w-full">
                              <ComponentRenderer
                                component={cmp}
                                theme={document.theme}
                                breakpoint={breakpoint}
                                canvasDims={pg.canvas}
                                contentBounds={pgBounds}
                                mode="editor"
                                animationPlayKey={animationPlayKey}
                                guest={{ displayName: 'Budi Santoso', groupName: 'Family' }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Add Page CTA directly beneath the last artboard (scales proportionally with canvas) */}
          {(() => {
            const ctaVisualW = dims.width * zoom;
            const ctaScale = Math.max(0.55, Math.min(1, ctaVisualW / 300));
            return (
              <button
                type="button"
                onClick={() => addPage()}
                style={{
                  width: ctaVisualW,
                  height: Math.round(44 * ctaScale),
                  fontSize: Math.round(12 * ctaScale),
                  borderRadius: Math.round(16 * ctaScale),
                }}
                className="flex shrink-0 items-center justify-center gap-1.5 border border-dashed border-[var(--line-2)] bg-[var(--card)]/70 font-semibold text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)]"
              >
                <Plus
                  style={{
                    width: Math.round(16 * ctaScale),
                    height: Math.round(16 * ctaScale),
                  }}
                />
                <span>Add Page</span>
              </button>
            );
          })()}
        </div>
      </div>

      {/* Right-click Context Menu */}
      {contextMenu && (
        <div
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 w-48 rounded-xl border border-stone-200 bg-white py-1.5 text-xs text-stone-700 shadow-xl"
        >
          <button
            type="button"
            onClick={() => {
              duplicateSelected();
              setContextMenu(null);
            }}
            className="flex w-full items-center justify-between px-3 py-1.5 hover:bg-stone-100"
          >
            <span>Duplicate</span>
            <span className="text-[10px] text-stone-400">⌘D</span>
          </button>
          <button
            type="button"
            onClick={() => {
              copySelected();
              setContextMenu(null);
            }}
            className="flex w-full items-center justify-between px-3 py-1.5 hover:bg-stone-100"
          >
            <span>Copy</span>
            <span className="text-[10px] text-stone-400">⌘C</span>
          </button>
          <button
            type="button"
            onClick={() => {
              reorderLayer(contextMenu.cmpId, 'front');
              setContextMenu(null);
            }}
            className="flex w-full px-3 py-1.5 hover:bg-stone-100"
          >
            Bring to Front
          </button>
          <button
            type="button"
            onClick={() => {
              reorderLayer(contextMenu.cmpId, 'back');
              setContextMenu(null);
            }}
            className="flex w-full px-3 py-1.5 hover:bg-stone-100"
          >
            Send to Back
          </button>
          {selectedIds.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                groupSelected();
                setContextMenu(null);
              }}
              className="flex w-full px-3 py-1.5 hover:bg-stone-100"
            >
              Group Selection
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              ungroupSelected();
              setContextMenu(null);
            }}
            className="flex w-full px-3 py-1.5 hover:bg-stone-100"
          >
            Ungroup
          </button>
          <div className="my-1 border-t border-stone-100" />
          <button
            type="button"
            onClick={() => {
              deleteSelected();
              setContextMenu(null);
            }}
            className="flex w-full px-3 py-1.5 text-rose-600 hover:bg-rose-50"
          >
            Delete
          </button>
        </div>
      )}
      {/* Floating Canvas Zoom & Auto-Fit Controls */}
      <div
        className="absolute bottom-3 right-3 z-20 flex items-center gap-1 rounded-full bg-[var(--card)]/95 p-1 text-[11px] font-semibold text-[var(--ink)] shadow-lg ring-1 ring-[var(--line-2)] backdrop-blur-md"
        onClick={(e) => e.stopPropagation()}
      >
        {(breakpoint === 'desktop' || breakpoint === 'tablet') && (
          <>
            {breakpoint === 'tablet' && (
              <span
                title="Perubahan posisi, ukuran, dan font di mode tablet tersimpan terpisah dan tidak mengubah Desktop atau Mobile"
                className="inline-flex h-7 items-center gap-1 rounded-full bg-[var(--card-2)] px-2.5 text-[10px] font-semibold text-[var(--ink-2)]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span>Tablet Independen</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                autoAdjustFromMobile(breakpoint, 'active-page');
                showIntakeToast(
                  `Layout ${breakpoint === 'desktop' ? 'Desktop' : 'Tablet'} disesuaikan otomatis dari Mobile · Mobile tetap aman`,
                  'ok'
                );
              }}
              title={`Sesuaikan otomatis halaman aktif di ${breakpoint === 'desktop' ? 'Desktop' : 'Tablet'} mengikuti tampilan Mobile tanpa mengubah Mobile`}
              className="inline-flex h-7 items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 text-[10.5px] font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
            >
              <Wand2 className="h-3 w-3 shrink-0" />
              <span>Auto Adjust</span>
            </button>
            {document.pages.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  autoAdjustFromMobile(breakpoint, 'all-pages');
                  showIntakeToast(
                    `Semua ${document.pages.length} halaman di ${breakpoint === 'desktop' ? 'Desktop' : 'Tablet'} disesuaikan dari Mobile · Mobile tetap aman`,
                    'ok'
                  );
                }}
                title={`Auto Adjust semua ${document.pages.length} halaman di ${breakpoint === 'desktop' ? 'Desktop' : 'Tablet'} dari layout Mobile tanpa mengubah Mobile`}
                className="inline-flex h-7 items-center rounded-full bg-[var(--card-2)] px-2.5 text-[10.5px] font-semibold text-[var(--ink-2)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)]"
              >
                Semua Hal.
              </button>
            )}
            <span className="mx-0.5 h-4 w-px bg-[var(--line-2)]" />
          </>
        )}
        {breakpoint === 'mobile' && (
          <>
            <span
              title="Perubahan posisi, ukuran, dan font di mode mobile tersimpan terpisah dan tidak mengubah Desktop"
              className="inline-flex h-7 items-center gap-1 rounded-full bg-[var(--card-2)] px-2.5 text-[10px] font-semibold capitalize text-[var(--ink-2)]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>mobile Independen</span>
            </span>
            <button
              type="button"
              onClick={() => syncBreakpointFromDesktop('mobile')}
              title="Reset posisi & ukuran font breakpoint ini agar mengikuti susunan Desktop"
              className="inline-flex h-7 items-center rounded-full bg-[var(--accent-soft)] px-2.5 text-[10.5px] font-semibold text-[var(--accent-text)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
            >
              Sync Desktop
            </button>
            <span className="mx-0.5 h-4 w-px bg-[var(--line-2)]" />
          </>
        )}
        <button
          type="button"
          onClick={() => setZoom(zoom - 0.1)}
          title="Zoom Out (Cmd/Ctrl -)"
          aria-label="Zoom out"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-2)] transition-colors hover:bg-[var(--card-2)] hover:text-[var(--ink)]"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setZoom(1)}
          title="Reset to 100%"
          className="min-w-[44px] rounded-full px-1.5 py-1 text-center tabular-nums text-[var(--ink)] hover:bg-[var(--card-2)]"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => setZoom(zoom + 0.1)}
          title="Zoom In (Cmd/Ctrl +)"
          aria-label="Zoom in"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-2)] transition-colors hover:bg-[var(--card-2)] hover:text-[var(--ink)]"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <span className="mx-0.5 h-4 w-px bg-[var(--line-2)]" />
        <button
          type="button"
          onClick={() => setAutoFit(!autoFit)}
          title="Fit canvas to viewport automatically (Cmd/Ctrl 0)"
          className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-semibold transition-colors ${
            autoFit
              ? 'bg-[var(--well)] text-[var(--ink)] ring-1 ring-[var(--line-2)]'
              : 'text-[var(--ink-2)] hover:bg-[var(--card-2)] hover:text-[var(--ink)]'
          }`}
        >
          <Maximize2 className="h-3 w-3" />
          <span>Fit</span>
        </button>
        <span className="mx-0.5 h-4 w-px bg-[var(--line-2)]" />
        <button
          type="button"
          onClick={() => setShortcutsOpen(true)}
          title="Keyboard Shortcuts (?)"
          aria-label="Keyboard shortcuts"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-2)] transition-colors hover:bg-[var(--card-2)] hover:text-[var(--ink)]"
        >
          <Keyboard className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Floating Group Isolation Mode Breadcrumb Bar (bottom-left, clear of top floating editing bar) */}
      {isolatedGroupId && (() => {
        const grp = page.groups.find((g) => g.id === isolatedGroupId);
        const memberCount = page.components.filter((c) => c.groupId === isolatedGroupId).length;
        return (
          <div
            style={{ left: showRulers ? 30 : 14 }}
            className="animate-btn-pop absolute bottom-3 z-30 flex items-center gap-2 rounded-full bg-[var(--panel)]/95 px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-xl ring-1 ring-[var(--accent)]/60 backdrop-blur"
          >
            <button
              type="button"
              onClick={() => exitGroupIsolation(true)}
              className="text-[var(--panel-muted)] transition-colors hover:text-white"
            >
              Canvas
            </button>
            <ChevronRight className="h-3 w-3 text-[var(--panel-muted)]" />
            <span className="inline-flex items-center gap-1.5 text-[var(--accent)]">
              <Layers className="h-3.5 w-3.5" />
              <span>{grp?.name ?? 'Group'}</span>
            </span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-[var(--panel-muted)]">
              Isolation Mode ({memberCount})
            </span>
            <button
              type="button"
              onClick={() => exitGroupIsolation(true)}
              title="Keluar dari Isolation Mode (Esc)"
              className="ml-1 inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-white transition-all hover:bg-[var(--accent)] active:scale-95"
            >
              <X className="h-3 w-3" />
              <span>Exit</span>
            </button>
          </div>
        );
      })()}

      {/* Drag-and-Drop Overlay Indicator */}
      {isDragOver && (
        <div className="pointer-events-none absolute inset-3 z-40 flex items-center justify-center rounded-2xl border-2 border-dashed border-[var(--accent)] bg-[var(--accent-soft)]/45 backdrop-blur-[1px]">
          <div className="flex items-center gap-2.5 rounded-full bg-[var(--panel)] px-5 py-2.5 text-xs font-semibold text-white shadow-xl">
            <Upload className="h-4 w-4 text-[var(--accent)]" />
            <span>Lepaskan untuk menambahkan foto, video, atau audio ke kanvas</span>
          </div>
        </div>
      )}

      {/* Intake Toast Feedback */}
      {intakeToast && (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-none absolute bottom-16 left-1/2 z-40 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-semibold shadow-lg transition-all ${
            intakeToast.tone === 'error'
              ? 'bg-rose-600 text-white'
              : 'bg-[var(--panel)] text-white'
          }`}
        >
          {intakeToast.message}
        </div>
      )}

      {/* Keyboard Shortcuts Cheat Sheet Modal */}
      <ModalDialog
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        title="Keyboard Shortcuts"
        subtitle="Gunakan Cmd di macOS atau Ctrl di Windows/Linux."
        maxWidthClass="max-w-2xl"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {SHORTCUT_GROUPS.map((group) => (
            <div
              key={group.title}
              className="rounded-2xl border border-[var(--line)] bg-[var(--card-2)]/50 p-3.5"
            >
              <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                {group.title}
              </div>
              <div className="space-y-1.5">
                {group.items.map(([label, keys]) => (
                  <div key={label} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--ink-2)]">{label}</span>
                    <kbd className="rounded-md bg-[var(--card)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--ink)] ring-1 ring-[var(--line-2)]">
                      {keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </ModalDialog>

      {/* Page Transition & Cover Gate Animation Modal */}
      <PageTransitionModal
        pageId={transitionModal?.pageId ?? null}
        initialTab={transitionModal?.tab ?? 'transition'}
        onClose={() => setTransitionModal(null)}
      />
    </div>
  );
}
