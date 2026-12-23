import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  GripHorizontal,
  Loader2,
  Lock,
  LockOpen,
  Monitor,
  Music,
  Paintbrush,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Sparkles,
  Tablet,
  X,
} from 'lucide-react';
import type { PreviewDockPosition } from './workspaceLayout';
import type { BlendMode, Breakpoint, ComponentStyle } from '../../core/document/schema';
import { BLEND_MODE_OPTIONS } from '../../services/aiBackgroundRemover';
import { TEXT_EFFECT_PRESETS } from './textEffects';
import { getPageContentBounds, resolveFrame } from '../../core/document/defaults';
import { getCoverGateOverlayStyle } from '../../core/animation/coverGate';
import {
  BackgroundAudioPlayer,
  triggerBackgroundAudioPlayNow,
} from '../../components/renderer/BackgroundAudioPlayer';
import { PageRenderer } from '../../components/renderer/PageRenderer';
import { SlidingPillGroup } from '../../components/ui/SlidingPillGroup';
import { useEditorStore } from './editorStore';

type QuickDockTab = 'transform' | 'effects' | 'palette';

const SHADOW_PRESETS: Array<{ label: string; value: string | undefined }> = [
  { label: 'None', value: undefined },
  { label: 'Soft', value: '0 8px 24px -6px rgba(15, 24, 42, 0.16)' },
  { label: 'Elevated', value: '0 20px 44px -12px rgba(15, 24, 42, 0.28)' },
  { label: 'Glow', value: '0 0 28px rgba(198, 165, 107, 0.45)' },
];

type PreviewPresetId =
  | 'desktop'
  | 'tablet-portrait'
  | 'tablet-landscape'
  | 'mobile-portrait'
  | 'mobile-landscape';

interface PreviewPreset {
  id: PreviewPresetId;
  label: string;
  breakpoint: Breakpoint;
  frameWidth: number;
  frameHeight: number;
  deviceKind: 'desktop' | 'tablet-portrait' | 'tablet-landscape' | 'phone-portrait' | 'phone-landscape';
}

/**
 * Ordered to match the project editor's top breakpoint toolbar:
 * Desktop → Tablet (Portrait / Landscape) → Mobile (Portrait / Landscape).
 * Each preset binds strictly to its own responsive breakpoint so edits on one
 * screen size show up live and accurately without altering other screen previews.
 */
const PREVIEW_PRESETS: PreviewPreset[] = [
  {
    id: 'desktop',
    label: 'Desktop Monitor',
    breakpoint: 'desktop',
    frameWidth: 1024,
    frameHeight: 760,
    deviceKind: 'desktop',
  },
  {
    id: 'tablet-portrait',
    label: 'Tablet Portrait',
    breakpoint: 'tablet',
    frameWidth: 768,
    frameHeight: 1024,
    deviceKind: 'tablet-portrait',
  },
  {
    id: 'tablet-landscape',
    label: 'Tablet Landscape',
    breakpoint: 'tablet',
    frameWidth: 1024,
    frameHeight: 768,
    deviceKind: 'tablet-landscape',
  },
  {
    id: 'mobile-portrait',
    label: 'Mobile Portrait',
    breakpoint: 'mobile',
    frameWidth: 390,
    frameHeight: 844,
    deviceKind: 'phone-portrait',
  },
  {
    id: 'mobile-landscape',
    label: 'Mobile Landscape',
    breakpoint: 'mobile',
    frameWidth: 844,
    frameHeight: 390,
    deviceKind: 'phone-landscape',
  },
];

/**
 * Collapsible Right Live Multi-Device Preview Sidebar with icon-only switcher
 * and realistic metallic hardware device mockups (iPhone Pro, iPad Pro, Studio Display).
 */
export function RightPreviewSidebar({
  dock = 'right',
  onHide,
}: {
  dock?: PreviewDockPosition;
  onHide?: () => void;
} = {}) {
  const {
    document,
    activePageId,
    breakpoint,
    selectedIds,
    aiProcessing,
    runAiBackgroundRemoval,
    restoreOriginalImage,
    openCutoutRefiner,
    pageTransitionPlayKey,
    setActivePage,
    updateComponent,
    updateComponentFrame,
    alignSelected,
    updatePageBackground,
    applyTheme,
  } = useEditorStore();
  const [open, setOpen] = useState(true);
  const [presetId, setPresetId] = useState<PreviewPresetId>(() =>
    breakpoint === 'tablet'
      ? 'tablet-portrait'
      : breakpoint === 'mobile'
        ? 'mobile-portrait'
        : 'desktop'
  );
  const [visiblePageIdx, setVisiblePageIdx] = useState(0);
  const [coverOpened, setCoverOpened] = useState(false);
  const [mockupMusicPlaying, setMockupMusicPlaying] = useState(false);
  const [previewToast, setPreviewToast] = useState<string | null>(null);
  const screenScrollRef = useRef<HTMLDivElement | null>(null);
  const isProgrammaticScrollRef = useRef(false);
  const [dockTab, setDockTab] = useState<QuickDockTab>('transform');

  // Keep the right preview mockup synced when the user switches the editor's active breakpoint
  useEffect(() => {
    setPresetId((current) => {
      if (breakpoint === 'desktop') return 'desktop';
      if (breakpoint === 'tablet') {
        return current === 'tablet-portrait' || current === 'tablet-landscape'
          ? current
          : 'tablet-portrait';
      }
      return current === 'mobile-portrait' || current === 'mobile-landscape'
        ? current
        : 'mobile-portrait';
    });
  }, [breakpoint]);

  const scrollToPreviewPage = useCallback(
    (targetIdx: number, behavior: ScrollBehavior = 'smooth') => {
      const container = screenScrollRef.current;
      if (!container) return;
      const clamped = Math.max(0, Math.min((document?.pages.length ?? 1) - 1, targetIdx));
      const targetEl = container.querySelector<HTMLElement>(
        `[data-preview-page-index="${clamped}"]`
      );
      if (targetEl) {
        isProgrammaticScrollRef.current = true;
        setVisiblePageIdx(clamped);
        container.scrollTo({
          top: targetEl.offsetTop,
          behavior,
        });
        window.setTimeout(() => {
          isProgrammaticScrollRef.current = false;
        }, 420);
      }
    },
    [document?.pages.length]
  );

  // When the user selects another page in the editor, sync Cover Gate state and scroll preview
  useEffect(() => {
    if (!document) return;
    const idx = document.pages.findIndex((p) => p.id === activePageId);
    if (idx < 0) return;
    const gateActive = Boolean(document.publish.coverGateEnabled && document.pages.length > 1);
    if (gateActive && idx === 0) {
      setCoverOpened(false);
      setVisiblePageIdx(0);
    } else {
      if (gateActive && idx > 0) {
        setCoverOpened(true);
      }
      scrollToPreviewPage(idx, 'smooth');
    }
  }, [activePageId, document, scrollToPreviewPage]);

  // Clear preview toast automatically
  useEffect(() => {
    if (!previewToast) return;
    const t = window.setTimeout(() => setPreviewToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [previewToast]);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('mendaraa_right_sidebar_w'));
      return Number.isFinite(saved) && saved >= 290 && saved <= 540 ? saved : 344;
    } catch {
      return 344;
    }
  });
  const [previewHeight, setPreviewHeight] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('mendaraa_right_preview_h'));
      return Number.isFinite(saved) && saved >= 200 && saved <= 640 ? saved : 440;
    } catch {
      return 440;
    }
  });
  const [cardsSwapped, setCardsSwapped] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mendaraa_right_cards_swapped') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('mendaraa_right_sidebar_w', String(sidebarWidth));
      localStorage.setItem('mendaraa_right_preview_h', String(previewHeight));
      localStorage.setItem('mendaraa_right_cards_swapped', cardsSwapped ? '1' : '0');
    } catch {
      // ignore
    }
  }, [sidebarWidth, previewHeight, cardsSwapped]);

  const startResizeWidth = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebarWidth;
    const dir = dock === 'left' ? 1 : -1;
    const onMove = (ev: PointerEvent) => {
      const nextW = Math.max(290, Math.min(540, Math.round(startW + (ev.clientX - startX) * dir)));
      setSidebarWidth(nextW);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResizeSplit = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = previewHeight;
    const dir = cardsSwapped ? -1 : 1;
    const onMove = (ev: PointerEvent) => {
      const delta = (ev.clientY - startY) * dir;
      const nextH = Math.max(200, Math.min(640, Math.round(startH + delta)));
      setPreviewHeight(nextH);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  if (!document) return null;
  const activePage = document.pages.find((p) => p.id === activePageId) ?? document.pages[0];
  if (!activePage) return null;

  const selectedComp =
    selectedIds.length === 1
      ? activePage.components.find((c) => c.id === selectedIds[0]) ?? null
      : null;
  const selectedFrame = selectedComp
    ? resolveFrame(
        selectedComp.layout,
        breakpoint,
        activePage.canvas,
        getPageContentBounds(activePage)
      )
    : null;

  const updateSelectedStyle = (patch: Partial<ComponentStyle>) => {
    if (!selectedComp) return;
    updateComponent(selectedComp.id, (c) => ({
      ...c,
      style: { ...c.style, ...patch },
    }));
  };

  const applySwatchColor = (hex: string) => {
    const selectedComps = activePage.components.filter((c) => selectedIds.includes(c.id));
    if (selectedComps.length === 0) {
      updatePageBackground({ type: 'color', color: hex });
      return;
    }
    for (const cmp of selectedComps) {
      if (
        cmp.type === 'text' ||
        cmp.type === 'icon' ||
        cmp.type === 'divider' ||
        (cmp.type === 'shape' &&
          (cmp.props.shapeKind === 'vector-asset' ||
            cmp.props.shapeKind === 'iconify-svg' ||
            cmp.props.shapeKind === 'decorative-graphic'))
      ) {
        updateComponent(cmp.id, (c) => ({ ...c, style: { ...c.style, color: hex } }));
      } else {
        updateComponent(cmp.id, (c) => ({ ...c, style: { ...c.style, backgroundColor: hex } }));
      }
    }
  };

  const preset = PREVIEW_PRESETS.find((p) => p.id === presetId) ?? PREVIEW_PRESETS[0];
  // Match device mockup aspect ratio directly to the active page's canvas for portrait/desktop
  // so full-bleed photos fill 100% edge-to-edge with zero letterbox gaps!
  const pageDimsForPreset = activePage.canvas[preset.breakpoint];
  const targetFrameW =
    preset.deviceKind === 'phone-landscape'
      ? Math.max(pageDimsForPreset.width, pageDimsForPreset.height)
      : preset.deviceKind === 'tablet-landscape'
        ? Math.max(pageDimsForPreset.width, pageDimsForPreset.height)
        : pageDimsForPreset.width;
  const targetFrameH =
    preset.deviceKind === 'phone-landscape'
      ? Math.min(pageDimsForPreset.width, pageDimsForPreset.height)
      : preset.deviceKind === 'tablet-landscape'
        ? Math.min(pageDimsForPreset.width, pageDimsForPreset.height)
        : pageDimsForPreset.height;

  // Reserve exact space for card padding, page switcher bar, and hardware bezel/stand so mockup is NEVER clipped
  const pagerReserve = document.pages.length > 1 ? 30 : 0;
  const bezelReserveH =
    preset.deviceKind === 'desktop'
      ? 92
      : preset.deviceKind === 'tablet-portrait' || preset.deviceKind === 'tablet-landscape'
        ? 44
        : 40;
  const bezelReserveW = preset.deviceKind === 'desktop' ? 48 : 54;
  const availW = Math.max(140, sidebarWidth - 24 - bezelReserveW);
  const availH = Math.max(120, previewHeight - 32 - pagerReserve - bezelReserveH);

  const scale = Math.min(1, availW / Math.max(1, targetFrameW), availH / Math.max(1, targetFrameH));
  const viewportW = Math.max(96, Math.round(targetFrameW * scale));
  const viewportH = Math.max(96, Math.round(targetFrameH * scale));

  const coverPage = document.pages[0];
  const hasCoverGate = Boolean(
    document.publish.coverGateEnabled && coverPage && document.pages.length > 1
  );
  const isCoverLocked = hasCoverGate && !coverOpened;

  const hasAudioTrack = Boolean(
    document.audio.enabled &&
      (document.audio.sourceType === 'youtube'
        ? document.audio.youtubeUrl
        : document.audio.audioUrl)
  );

  const handleOpenMockupCover = () => {
    setCoverOpened(true);
    if (hasAudioTrack && document.audio.autoplayAfterCover) {
      triggerBackgroundAudioPlayNow();
      setMockupMusicPlaying(true);
    }
    const secondPage = document.pages[1];
    if (secondPage) {
      setActivePage(secondPage.id);
      window.setTimeout(() => scrollToPreviewPage(1, 'smooth'), 30);
    }
  };

  const currentPreviewIdx = isCoverLocked
    ? 0
    : Math.max(0, Math.min(document.pages.length - 1, visiblePageIdx));
  const currentPreviewPage = document.pages[currentPreviewIdx] ?? activePage;

  const handleScreenScroll = () => {
    if (isProgrammaticScrollRef.current || isCoverLocked) return;
    const container = screenScrollRef.current;
    if (!container) return;
    const pageEls = container.querySelectorAll<HTMLElement>('[data-preview-page-index]');
    const mid = container.scrollTop + container.clientHeight * 0.35;
    let found = 0;
    pageEls.forEach((el) => {
      const idx = Number(el.dataset.previewPageIndex ?? 0);
      if (el.offsetTop <= mid) found = idx;
    });
    if (found !== visiblePageIdx) {
      setVisiblePageIdx(found);
    }
  };

  const renderScreen = (radius: number) => (
    <div
      className="relative overflow-hidden"
      style={{
        width: viewportW,
        height: viewportH,
        borderRadius: radius,
        backgroundColor:
          activePage.background.type === 'color'
            ? activePage.background.color
            : document.theme.backgroundColor,
      }}
    >
      {/* Custom Visual Cover Gate Overlay inside device mockup */}
      {hasCoverGate && coverPage && (
        <div
          aria-hidden={coverOpened}
          className="absolute inset-0 z-20 overflow-hidden motion-reduce:transition-none"
          style={{
            backgroundColor: document.theme.backgroundColor,
            ...getCoverGateOverlayStyle(
              document.publish.coverGateAnimation ?? 'slide-up',
              coverOpened,
              document.publish.coverGateDurationMs ?? 750,
              document.publish.coverGateEasing
            ),
          }}
        >
          <PageRenderer
            page={coverPage}
            theme={document.theme}
            breakpoint={preset.breakpoint}
            mode="preview"
            viewportSize={{ width: viewportW, height: viewportH }}
            seamless
            guest={{ displayName: 'Budi Santoso', groupName: 'Family' }}
            onOpenCover={handleOpenMockupCover}
            onNavigatePage={handleOpenMockupCover}
          />
        </div>
      )}

      <div
        ref={screenScrollRef}
        onScroll={handleScreenScroll}
        className={`h-full w-full overflow-x-hidden overscroll-contain scroll-smooth ${
          isCoverLocked ? 'overflow-hidden' : 'overflow-y-auto'
        }`}
        style={{ scrollbarWidth: 'thin', scrollSnapType: 'y proximity' }}
      >
        <div className="flex flex-col items-stretch">
          {(hasCoverGate ? document.pages.slice(1) : document.pages).map((page, idx) => {
            const actualIdx = hasCoverGate ? idx + 1 : idx;
            const transitionClass =
              page.transition !== 'none' ? `page-transition-${page.transition}` : '';
            const transitionStyle = {
              '--page-tr-dur': `${page.transitionDurationMs ?? 520}ms`,
              '--page-tr-delay': `${page.transitionDelayMs ?? 0}ms`,
              '--page-tr-ease': page.transitionEasing ?? 'cubic-bezier(0.22, 1, 0.36, 1)',
              scrollSnapAlign: 'start',
            } as React.CSSProperties;

            return (
              <div
                key={`${page.id}-${preset.breakpoint}-${page.transition}-${pageTransitionPlayKey}`}
                data-preview-page-index={actualIdx}
                className={`${idx > 0 ? '-mt-px ' : ''}${transitionClass}`}
                style={transitionStyle}
              >
                <PageRenderer
                  page={page}
                  theme={document.theme}
                  breakpoint={preset.breakpoint}
                  mode="preview"
                  scale={viewportW / Math.max(1, page.canvas[preset.breakpoint].width)}
                  seamless
                  guest={{ displayName: 'Budi Santoso', groupName: 'Family' }}
                  onNavigatePage={(targetIdx) => {
                    const clamped = Math.max(0, Math.min(document.pages.length - 1, targetIdx));
                    if (hasCoverGate && clamped === 0) {
                      setCoverOpened(false);
                      setVisiblePageIdx(0);
                      setActivePage(document.pages[0].id);
                      return;
                    }
                    scrollToPreviewPage(clamped, 'smooth');
                    const target = document.pages[clamped];
                    if (target) setActivePage(target.id);
                  }}
                  onSubmitRsvp={async (payload) => {
                    setPreviewToast(
                      `RSVP simulasi: ${payload.respondentName} (${payload.attendance})`
                    );
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive RSVP feedback pill inside preview screen */}
      {previewToast && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 z-30 max-w-[90%] -translate-x-1/2 truncate rounded-full bg-slate-900/90 px-2.5 py-1 text-[9.5px] font-semibold text-white shadow-md">
          {previewToast}
        </div>
      )}

      {/* Subtle glass reflection sheen (fixed over viewport, never blocks interaction) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0) 36%)',
        }}
      />
    </div>
  );

  return (
    <aside
      className={`relative flex shrink-0 bg-[var(--card)] ${
        dock === 'bottom'
          ? 'h-[290px] w-full border-t border-[var(--line)]'
          : dock === 'left'
            ? 'h-full border-r border-[var(--line)]'
            : 'h-full border-l border-[var(--line)]'
      }`}
    >
      {/* Width Resize Handle (left edge when right-docked, right edge when left-docked) */}
      {open && dock !== 'bottom' && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize preview sidebar width"
          title="Drag kiri/kanan untuk ubah lebar panel"
          onPointerDown={startResizeWidth}
          className={`absolute top-0 bottom-0 z-20 w-2 cursor-col-resize transition-colors hover:bg-[var(--accent)]/40 ${
            dock === 'left' ? '-right-1' : '-left-1'
          }`}
        />
      )}

      {/* Edge Toggle Handle */}
      {dock !== 'bottom' && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? 'Hide device preview' : 'Show device preview'}
          title={open ? 'Hide device preview' : 'Show device preview'}
          className={`absolute top-1/2 z-20 flex h-14 w-5 -translate-y-1/2 items-center justify-center border border-[var(--line-2)] bg-[var(--card)] text-[var(--muted)] shadow-sm transition-colors hover:bg-[var(--card-2)] hover:text-[var(--ink)] ${
            dock === 'left'
              ? '-right-5 rounded-r-lg border-l-0'
              : '-left-5 rounded-l-lg border-r-0'
          }`}
        >
          {dock === 'left' ? (
            open ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />
          ) : open ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>
      )}

      {/* Smooth Collapsible & Resizable Preview Panel */}
      <div
        aria-hidden={!open}
        style={dock === 'bottom' ? { width: '100%' } : { width: open ? sidebarWidth : 0 }}
        className={`h-full overflow-hidden transition-[opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div
          style={dock === 'bottom' ? { width: '100%' } : { width: sidebarWidth }}
          className={`flex h-full flex-col p-3 text-xs transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            open ? 'translate-x-0' : 'translate-x-3'
          }`}
        >
          {/* Icon-only Sliding Pill Device Switcher + Card Reorder Button */}
          <div className="flex shrink-0 items-center gap-1.5 pb-2.5">
            <div className="min-w-0 flex-1">
              <SlidingPillGroup
                ariaLabel="Device mockup preview"
                value={presetId}
                onChange={setPresetId}
                variant="accent"
                size="sm"
                fullWidth
                options={[
                  {
                    value: 'desktop',
                    label: <Monitor className="h-4 w-4" />,
                    ariaLabel: 'Desktop Monitor',
                    title: 'Desktop (1024 × 760)',
                  },
                  {
                    value: 'tablet-portrait',
                    label: <Tablet className="h-4 w-4" />,
                    ariaLabel: 'Tablet Portrait',
                    title: 'Tablet Portrait (768 × 1024)',
                  },
                  {
                    value: 'tablet-landscape',
                    label: <Tablet className="h-4 w-4 rotate-90" />,
                    ariaLabel: 'Tablet Landscape',
                    title: 'Tablet Landscape (1024 × 768)',
                  },
                  {
                    value: 'mobile-portrait',
                    label: <Smartphone className="h-4 w-4" />,
                    ariaLabel: 'Mobile Portrait',
                    title: 'Mobile Portrait (390 × 844)',
                  },
                  {
                    value: 'mobile-landscape',
                    label: <Smartphone className="h-4 w-4 rotate-90" />,
                    ariaLabel: 'Mobile Landscape',
                    title: 'Mobile Landscape (844 × 390)',
                  },
                ]}
              />
            </div>
            <button
              type="button"
              onClick={() => setCardsSwapped((v) => !v)}
              title="Tukar posisi atas/bawah Card Preview & Controls"
              aria-label="Swap Preview and Controls cards"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--card-2)] text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--ink)]"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
            </button>
            {onHide && (
              <button
                type="button"
                onClick={onHide}
                title="Sembunyikan Panel Preview"
                aria-label="Hide preview panel"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--card-2)] text-[var(--muted)] transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Resizable Two-Card Stack (can be dragged to resize & swapped top/bottom) */}
          <div className={`flex min-h-0 flex-1 ${cardsSwapped ? 'flex-col-reverse' : 'flex-col'}`}>
            {/* CARD 1: Studio Stage with Realistic Hardware Mockups */}
            <div
              style={{ height: previewHeight }}
              className="flex shrink-0 flex-col items-center justify-center overflow-hidden rounded-[16px] px-3 py-2"
            >
              <div
                className="flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-[16px] p-2"
                style={{
                  background:
                    'radial-gradient(circle at 50% 35%, rgba(255,255,255,0.85) 0%, var(--bg) 78%)',
                  boxShadow: 'inset 0 0 0 1px var(--line)',
                }}
              >
            {/* 1. Realistic Titanium Smartphone Portrait */}
            {preset.deviceKind === 'phone-portrait' && (
              <div className="relative">
                {/* Physical Side Hardware Buttons */}
                <span className="absolute -left-[3px] top-16 h-5 w-[3px] rounded-l bg-[#525866]" />
                <span className="absolute -left-[3px] top-24 h-9 w-[3px] rounded-l bg-[#525866]" />
                <span className="absolute -left-[3px] top-36 h-9 w-[3px] rounded-l bg-[#525866]" />
                <span className="absolute -right-[3px] top-28 h-12 w-[3px] rounded-r bg-[#525866]" />

                {/* Brushed Titanium Outer Frame */}
                <div
                  className="rounded-[38px] p-[3px]"
                  style={{
                    background:
                      'linear-gradient(145deg, #687080 0%, #242933 30%, #4b5260 65%, #1a1e26 100%)',
                    boxShadow:
                      '0 28px 50px -18px rgba(15, 24, 42, 0.45), 0 6px 14px -6px rgba(15, 24, 42, 0.25)',
                  }}
                >
                  {/* Glossy Inner Black Glass Bezel */}
                  <div className="relative rounded-[35px] bg-[#0b0d11] p-[8px]">
                    {/* Dynamic Island + Camera Lens Reflection */}
                    <div className="pointer-events-none absolute left-1/2 top-[14px] z-20 flex h-[16px] w-[64px] -translate-x-1/2 items-center justify-end rounded-full bg-black px-2 shadow-inner">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{
                          background:
                            'radial-gradient(circle at 35% 35%, #4f7cff 0%, #101b3d 55%, #000 100%)',
                        }}
                      />
                    </div>

                    {renderScreen(28)}

                    {/* Bottom Home Indicator Bar */}
                    <span className="pointer-events-none absolute bottom-[13px] left-1/2 z-20 h-[3px] w-20 -translate-x-1/2 rounded-full bg-black/35" />
                  </div>
                </div>
              </div>
            )}

            {/* 2. Realistic Titanium Smartphone Landscape */}
            {preset.deviceKind === 'phone-landscape' && (
              <div className="relative">
                {/* Top/Bottom Hardware Buttons */}
                <span className="absolute -top-[3px] left-16 h-[3px] w-7 rounded-t bg-[#525866]" />
                <span className="absolute -top-[3px] left-26 h-[3px] w-7 rounded-t bg-[#525866]" />
                <span className="absolute -bottom-[3px] left-20 h-[3px] w-10 rounded-b bg-[#525866]" />

                <div
                  className="rounded-[28px] p-[3px]"
                  style={{
                    background:
                      'linear-gradient(145deg, #687080 0%, #242933 35%, #4b5260 70%, #1a1e26 100%)',
                    boxShadow:
                      '0 24px 44px -16px rgba(15, 24, 42, 0.45), 0 6px 14px -6px rgba(15, 24, 42, 0.25)',
                  }}
                >
                  <div className="relative rounded-[25px] bg-[#0b0d11] p-[7px]">
                    {/* Side Dynamic Island */}
                    <div className="pointer-events-none absolute left-[12px] top-1/2 z-20 flex h-[48px] w-[13px] -translate-y-1/2 flex-col items-center justify-end rounded-full bg-black py-1.5">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          background:
                            'radial-gradient(circle at 35% 35%, #4f7cff 0%, #101b3d 60%, #000 100%)',
                        }}
                      />
                    </div>
                    {renderScreen(19)}
                  </div>
                </div>
              </div>
            )}

            {/* 3. Realistic Space Black Tablet Portrait */}
            {preset.deviceKind === 'tablet-portrait' && (
              <div
                className="rounded-[24px] p-[3px]"
                style={{
                  background:
                    'linear-gradient(145deg, #757c8a 0%, #232832 40%, #525968 75%, #181c24 100%)',
                  boxShadow:
                    '0 28px 52px -18px rgba(15, 24, 42, 0.42), 0 6px 14px -6px rgba(15, 24, 42, 0.22)',
                }}
              >
                <div className="relative rounded-[21px] bg-[#0d1015] p-[11px]">
                  {/* Front Camera Sensor */}
                  <span
                    className="pointer-events-none absolute left-1/2 top-[4px] h-[4px] w-[4px] -translate-x-1/2 rounded-full"
                    style={{
                      background: 'radial-gradient(circle, #4f7cff 0%, #111827 70%)',
                    }}
                  />
                  {renderScreen(10)}
                </div>
              </div>
            )}

            {/* 4. Realistic Space Black Tablet Landscape */}
            {preset.deviceKind === 'tablet-landscape' && (
              <div
                className="rounded-[20px] p-[3px]"
                style={{
                  background:
                    'linear-gradient(145deg, #757c8a 0%, #232832 40%, #525968 75%, #181c24 100%)',
                  boxShadow:
                    '0 24px 48px -16px rgba(15, 24, 42, 0.42), 0 6px 14px -6px rgba(15, 24, 42, 0.22)',
                }}
              >
                <div className="relative rounded-[17px] bg-[#0d1015] p-[10px]">
                  <span
                    className="pointer-events-none absolute left-1/2 top-[4px] h-[4px] w-[4px] -translate-x-1/2 rounded-full"
                    style={{
                      background: 'radial-gradient(circle, #4f7cff 0%, #111827 70%)',
                    }}
                  />
                  {renderScreen(8)}
                </div>
              </div>
            )}

            {/* 5. Realistic Aluminum Studio Display Desktop Monitor */}
            {preset.deviceKind === 'desktop' && (
              <div className="flex flex-col items-center">
                {/* Aluminum Outer Rim */}
                <div
                  className="rounded-[14px] p-[2.5px]"
                  style={{
                    background:
                      'linear-gradient(155deg, #d6dae2 0%, #7d8594 45%, #b6bcc8 100%)',
                    boxShadow: '0 24px 48px -16px rgba(15, 24, 42, 0.38)',
                  }}
                >
                  <div className="rounded-[12px] bg-[#0d1015] p-[8px] pb-[10px]">
                    {/* Camera Dot */}
                    <div className="mb-1.5 flex items-center justify-center">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          background: 'radial-gradient(circle, #4f7cff 0%, #111827 70%)',
                        }}
                      />
                    </div>
                    {renderScreen(4)}
                  </div>
                </div>

                {/* Brushed Aluminum Neck */}
                <div
                  className="h-9 w-12"
                  style={{
                    background:
                      'linear-gradient(90deg, #9ca3af 0%, #e5e7eb 35%, #d1d5db 65%, #8b92a1 100%)',
                    clipPath: 'polygon(12% 0%, 88% 0%, 100% 100%, 0% 100%)',
                  }}
                />
                {/* Brushed Aluminum Base Foot */}
                <div
                  className="h-2 w-28 rounded-full"
                  style={{
                    background:
                      'linear-gradient(180deg, #e5e7eb 0%, #9ca3af 100%)',
                    boxShadow: '0 6px 14px -2px rgba(15, 24, 42, 0.3)',
                  }}
                />
              </div>
            )}
              </div>

              {/* Page Transition Switcher Pager */}
              {document.pages.length > 1 && (
                <div className="mt-1.5 flex w-full shrink-0 items-center justify-between gap-2 rounded-full bg-[var(--card-2)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--ink-2)]">
                  <button
                    type="button"
                    disabled={currentPreviewIdx <= 0}
                    onClick={() => {
                      const prevIdx = currentPreviewIdx - 1;
                      const prev = document.pages[prevIdx];
                      if (prev) {
                        scrollToPreviewPage(prevIdx, 'smooth');
                        setActivePage(prev.id);
                      }
                    }}
                    aria-label="Previous page"
                    className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-[var(--card)] disabled:opacity-35"
                  >
                    <ChevronLeft className="h-3 w-3" />
                  </button>
                  <span className="flex items-center gap-1.5 truncate text-[10px]">
                    {hasCoverGate && (
                      <button
                        type="button"
                        onClick={() => {
                          if (coverOpened) {
                            setCoverOpened(false);
                            setMockupMusicPlaying(false);
                            setVisiblePageIdx(0);
                            setActivePage(document.pages[0].id);
                          } else {
                            handleOpenMockupCover();
                          }
                        }}
                        title={
                          coverOpened
                            ? 'Tutup kembali Cover Gate (Page 1)'
                            : 'Buka Cover Gate ke Page 2'
                        }
                        className="inline-flex items-center text-[var(--accent)] hover:opacity-80"
                      >
                        {coverOpened ? (
                          <LockOpen className="h-3 w-3" />
                        ) : (
                          <Lock className="h-3 w-3" />
                        )}
                      </button>
                    )}
                    <span className="truncate">
                      {currentPreviewIdx + 1} / {document.pages.length} · {currentPreviewPage.name}
                    </span>
                    {hasAudioTrack && (
                      <button
                        type="button"
                        onClick={() => setMockupMusicPlaying((p) => !p)}
                        title={
                          mockupMusicPlaying
                            ? `Pause musik (${document.audio.title})`
                            : `Putar musik (${document.audio.title})`
                        }
                        aria-label={mockupMusicPlaying ? 'Pause preview music' : 'Play preview music'}
                        className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold transition ${
                          mockupMusicPlaying
                            ? 'bg-[var(--accent)] text-white'
                            : 'bg-[var(--card)] text-[var(--muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {mockupMusicPlaying ? (
                          <Pause className="h-2.5 w-2.5" />
                        ) : (
                          <Play className="h-2.5 w-2.5" />
                        )}
                        <Music className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </span>
                  <button
                    type="button"
                    disabled={currentPreviewIdx >= document.pages.length - 1}
                    onClick={() => {
                      const nextIdx = currentPreviewIdx + 1;
                      const next = document.pages[nextIdx];
                      if (next) {
                        scrollToPreviewPage(nextIdx, 'smooth');
                        setActivePage(next.id);
                      }
                    }}
                    aria-label="Next page"
                    className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-[var(--card)] disabled:opacity-35"
                  >
                    <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>

            {/* Draggable Horizontal Resize Splitter Between Card 1 & Card 2 */}
            <div
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize preview and controls cards"
              title="Drag atas/bawah untuk ubah tinggi Card Preview & Controls"
              onPointerDown={startResizeSplit}
              className="group my-1 flex h-3.5 shrink-0 cursor-row-resize items-center justify-center rounded-full transition-colors hover:bg-[var(--accent-soft)]"
            >
              <GripHorizontal className="h-3.5 w-3.5 text-[var(--muted)] transition-colors group-hover:text-[var(--accent)]" />
            </div>

            {/* CARD 2: Quick Studio Controls Dock: Transform, Effects, and Color Palette */}
            <div className="flex min-h-[150px] flex-1 flex-col overflow-hidden rounded-[16px] border border-[var(--line)] bg-[var(--card-2)]/60">
            <div className="shrink-0 border-b border-[var(--line)] p-2">
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--card)] p-1">
                {(
                  [
                    { id: 'transform', label: 'Transform' },
                    { id: 'effects', label: 'Effects' },
                    { id: 'palette', label: 'Palette' },
                  ] as Array<{ id: QuickDockTab; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDockTab(tab.id)}
                    className={`rounded-lg py-1.5 text-[10.5px] font-semibold transition ${
                      dockTab === tab.id
                        ? 'bg-[var(--panel)] text-white shadow-xs'
                        : 'text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-3">
              {/* TAB 1: TRANSFORM */}
              {dockTab === 'transform' && (
                <>
                  {selectedComp && selectedFrame ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="truncate text-[11px] font-semibold text-[var(--ink)]">
                          {selectedComp.name}
                        </span>
                        <span className="rounded-full bg-[var(--card)] px-2 py-0.5 text-[9.5px] font-semibold uppercase text-[var(--muted)]">
                          {breakpoint}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            ['X', 'x', selectedFrame.x],
                            ['Y', 'y', selectedFrame.y],
                            ['W', 'width', selectedFrame.width],
                            ['H', 'height', selectedFrame.height],
                          ] as const
                        ).map(([label, field, val]) => (
                          <label
                            key={field}
                            className="flex items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1"
                          >
                            <span className="w-3 text-[10px] font-bold text-[var(--muted)]">
                              {label}
                            </span>
                            <input
                              type="number"
                              value={Math.round(val)}
                              onChange={(e) => {
                                const n = Number(e.target.value);
                                if (Number.isFinite(n)) {
                                  updateComponentFrame(selectedComp.id, {
                                    [field]:
                                      field === 'width'
                                        ? Math.max(16, n)
                                        : field === 'height'
                                          ? Math.max(8, n)
                                          : n,
                                  });
                                }
                              }}
                              className="w-full bg-transparent text-[11px] font-semibold text-[var(--ink)] outline-none"
                            />
                          </label>
                        ))}
                      </div>

                      {/* Rotation */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10.5px]">
                          <span className="font-semibold text-[var(--muted)]">Rotation</span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[10.5px] font-semibold text-[var(--ink)]">
                              {Math.round(selectedFrame.rotation ?? 0)}°
                            </span>
                            <button
                              type="button"
                              onClick={() => updateComponentFrame(selectedComp.id, { rotation: 0 })}
                              title="Reset rotation"
                              className="rounded p-0.5 text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--ink)]"
                            >
                              <RotateCcw className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          value={Math.round(selectedFrame.rotation ?? 0)}
                          onChange={(e) =>
                            updateComponentFrame(selectedComp.id, {
                              rotation: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[var(--accent)]"
                        />
                      </div>

                      {/* Quick Alignment */}
                      <div className="space-y-1">
                        <span className="text-[10.5px] font-semibold text-[var(--muted)]">
                          Align on Canvas
                        </span>
                        <div className="grid grid-cols-6 gap-1">
                          {(
                            [
                              ['left', AlignStartHorizontal, 'Align Left'],
                              ['center-h', AlignCenterHorizontal, 'Center Horizontally'],
                              ['right', AlignEndHorizontal, 'Align Right'],
                              ['top', AlignStartVertical, 'Align Top'],
                              ['center-v', AlignCenterVertical, 'Center Vertically'],
                              ['bottom', AlignEndVertical, 'Align Bottom'],
                            ] as const
                          ).map(([dir, Icon, title]) => (
                            <button
                              key={dir}
                              type="button"
                              title={title}
                              aria-label={title}
                              onClick={() => alignSelected(dir)}
                              className="flex h-7 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--card)] text-[var(--ink-2)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--card)]/70 p-3 text-center text-[11px] text-[var(--muted)]">
                      Pilih objek di kanvas untuk mengatur posisi, ukuran, rotasi, dan perataan.
                    </div>
                  )}
                </>
              )}

              {/* TAB 2: EFFECTS */}
              {dockTab === 'effects' && (
                <>
                  {selectedComp ? (
                    <div className="space-y-2.5">
                      {/* Opacity */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10.5px]">
                          <span className="font-semibold text-[var(--muted)]">Opacity</span>
                          <span className="font-mono font-semibold text-[var(--ink)]">
                            {Math.round((selectedComp.style.opacity ?? 1) * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={Math.round((selectedComp.style.opacity ?? 1) * 100)}
                          onChange={(e) =>
                            updateSelectedStyle({ opacity: Number(e.target.value) / 100 })
                          }
                          className="w-full accent-[var(--accent)]"
                        />
                      </div>

                      {/* Corner Radius */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10.5px]">
                          <span className="font-semibold text-[var(--muted)]">Corner Radius</span>
                          <span className="font-mono font-semibold text-[var(--ink)]">
                            {selectedComp.style.borderRadius ?? 0}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={160}
                          value={selectedComp.style.borderRadius ?? 0}
                          onChange={(e) =>
                            updateSelectedStyle({ borderRadius: Number(e.target.value) })
                          }
                          className="w-full accent-[var(--accent)]"
                        />
                      </div>

                      {/* Layer Blur & Glass Blur */}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px]">
                            <span className="font-semibold text-[var(--muted)]">Blur</span>
                            <span className="font-mono text-[var(--ink)]">
                              {selectedComp.style.filterBlur ?? 0}px
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={24}
                            step={0.5}
                            value={selectedComp.style.filterBlur ?? 0}
                            onChange={(e) =>
                              updateSelectedStyle({ filterBlur: Number(e.target.value) })
                            }
                            className="w-full accent-[var(--accent)]"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px]">
                            <span className="font-semibold text-[var(--muted)]">Glass</span>
                            <span className="font-mono text-[var(--ink)]">
                              {selectedComp.style.backdropBlur ?? 0}px
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={24}
                            value={selectedComp.style.backdropBlur ?? 0}
                            onChange={(e) =>
                              updateSelectedStyle({ backdropBlur: Number(e.target.value) })
                            }
                            className="w-full accent-[var(--accent)]"
                          />
                        </div>
                      </div>

                      {/* Text Glow & Retro Halation Presets */}
                      {(selectedComp.type === 'text' || Boolean(selectedComp.style.typography)) && (
                        <div className="space-y-1">
                          <span className="text-[10.5px] font-semibold text-[var(--muted)]">
                            Text Glow / Halation
                          </span>
                          <div className="grid grid-cols-3 gap-1">
                            {TEXT_EFFECT_PRESETS.map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                title={preset.description}
                                onClick={() =>
                                  updateSelectedStyle(
                                    preset.buildPatch(
                                      selectedComp.style.color ?? document.theme.textColor ?? '#ff1a0a'
                                    )
                                  )
                                }
                                className="flex flex-col items-center gap-0.5 rounded-lg border border-[var(--line)] bg-[var(--card)] p-1 transition hover:border-[var(--accent)]"
                              >
                                <span
                                  className="flex h-6 w-full items-center justify-center rounded text-[11px] font-extrabold"
                                  style={{
                                    backgroundColor: preset.previewBg,
                                    color: preset.previewColor,
                                    textShadow: preset.previewShadow,
                                    filter: preset.previewBlur
                                      ? `blur(${preset.previewBlur}px)`
                                      : undefined,
                                  }}
                                >
                                  Aa
                                </span>
                                <span className="line-clamp-1 text-[9px] font-semibold text-[var(--ink-2)]">
                                  {preset.label}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Shadow Presets */}
                      <div className="space-y-1">
                        <span className="text-[10.5px] font-semibold text-[var(--muted)]">
                          Shadow / Glow
                        </span>
                        <div className="grid grid-cols-4 gap-1">
                          {SHADOW_PRESETS.map((presetItem) => {
                            const active = selectedComp.style.boxShadow === presetItem.value;
                            return (
                              <button
                                key={presetItem.label}
                                type="button"
                                onClick={() =>
                                  updateSelectedStyle({ boxShadow: presetItem.value })
                                }
                                className={`rounded-lg py-1 text-[10px] font-semibold transition ${
                                  active
                                    ? 'bg-[var(--accent)] text-white'
                                    : 'border border-[var(--line)] bg-[var(--card)] text-[var(--ink-2)] hover:border-[var(--accent)]'
                                }`}
                              >
                                {presetItem.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Blend Mode (Photoshop Style) */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10.5px] font-semibold text-[var(--muted)]">
                            Blend Mode
                          </span>
                          <select
                            value={selectedComp.style.blendMode ?? 'normal'}
                            onChange={(e) =>
                              updateSelectedStyle({
                                blendMode: e.target.value as BlendMode,
                              })
                            }
                            className="inv-input h-7 px-2 text-[10.5px]"
                          >
                            {BLEND_MODE_OPTIONS.map((bm) => (
                              <option key={bm.value} value={bm.value}>
                                {bm.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <p className="text-[9.5px] text-[var(--muted)]">
                          {
                            BLEND_MODE_OPTIONS.find(
                              (bm) => bm.value === (selectedComp.style.blendMode ?? 'normal')
                            )?.hint
                          }
                        </p>
                      </div>

                      {/* Quick AI Remove Background for Image layers */}
                      {selectedComp.type === 'image' && (() => {
                        const aiJob = aiProcessing[selectedComp.id];
                        const hasSrc = Boolean(
                          typeof selectedComp.props.src === 'string' && selectedComp.props.src.trim()
                        );
                        const hasOrig = Boolean(
                          typeof selectedComp.props.originalSrc === 'string' &&
                            selectedComp.props.originalSrc &&
                            selectedComp.props.bgRemoved
                        );
                        return (
                          <div className="flex items-center gap-1.5 border-t border-[var(--line)] pt-2">
                            <button
                              type="button"
                              disabled={!hasSrc || Boolean(aiJob)}
                              onClick={() => void runAiBackgroundRemoval(selectedComp.id)}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#D9653B] to-[#E28743] px-2.5 py-1.5 text-[10.5px] font-semibold text-white shadow-xs transition hover:brightness-105 disabled:opacity-60"
                            >
                              {aiJob ? (
                                <>
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                  <span>{aiJob.error ? 'Gagal' : `AI ${aiJob.progress}%`}</span>
                                </>
                              ) : (
                                <>
                                  <Sparkles className="h-3 w-3" />
                                  <span>Hapus BG (AI)</span>
                                </>
                              )}
                            </button>
                            {hasSrc && !aiJob && (
                              <button
                                type="button"
                                onClick={() => openCutoutRefiner(selectedComp.id)}
                                title="Rapikan potongan dengan kuas Restore / Erase"
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300/80 bg-emerald-50 px-2 py-1.5 text-[10.5px] font-semibold text-emerald-800 hover:bg-emerald-100"
                              >
                                <Paintbrush className="h-3 w-3" />
                                <span>Rapikan</span>
                              </button>
                            )}
                            {hasOrig && !aiJob && (
                              <button
                                type="button"
                                onClick={() => restoreOriginalImage(selectedComp.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-2)] bg-white px-2 py-1.5 text-[10.5px] font-semibold text-[var(--ink-2)] hover:bg-[var(--well)]"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>Asli</span>
                              </button>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--card)]/70 p-3 text-center text-[11px] text-[var(--muted)]">
                      Pilih objek di kanvas untuk mengatur opacity, blur, shadow, dan blend mode.
                    </div>
                  )}
                </>
              )}

              {/* TAB 3: COLOR PALETTE */}
              {dockTab === 'palette' && (
                <div className="space-y-3">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[10.5px] font-semibold text-[var(--muted)]">
                        {selectedComp ? `Apply to ${selectedComp.name}` : 'Apply to Page Background'}
                      </span>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {[
                        { label: 'Primary', hex: document.theme.primaryColor },
                        { label: 'Secondary', hex: document.theme.secondaryColor },
                        { label: 'Accent', hex: document.theme.accentColor },
                        { label: 'Background', hex: document.theme.backgroundColor },
                        { label: 'Surface', hex: document.theme.surfaceColor },
                        { label: 'Text', hex: document.theme.textColor },
                        { label: 'Muted', hex: document.theme.mutedTextColor },
                      ].map((sw) => (
                        <button
                          key={sw.label}
                          type="button"
                          onClick={() => applySwatchColor(sw.hex)}
                          title={`${sw.label}: ${sw.hex}`}
                          className="h-7 w-full rounded-lg border border-black/15 shadow-xs transition hover:scale-110"
                          style={{ backgroundColor: sw.hex }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Direct Object or Background Color Pickers */}
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1.5">
                      <span className="text-[10px] font-semibold text-[var(--muted)]">
                        {selectedComp ? 'Fill / Ink' : 'Page BG'}
                      </span>
                      <input
                        type="color"
                        value={
                          selectedComp
                            ? selectedComp.style.color ||
                              selectedComp.style.backgroundColor ||
                              document.theme.primaryColor
                            : activePage.background.color || document.theme.backgroundColor
                        }
                        onChange={(e) => applySwatchColor(e.target.value)}
                        className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1.5">
                      <span className="text-[10px] font-semibold text-[var(--muted)]">
                        Stroke
                      </span>
                      <input
                        type="color"
                        disabled={!selectedComp}
                        value={selectedComp?.style.borderColor || document.theme.accentColor}
                        onChange={(e) =>
                          updateSelectedStyle({
                            borderColor: e.target.value,
                            borderWidth: Math.max(1, selectedComp?.style.borderWidth ?? 1),
                          })
                        }
                        className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0 disabled:opacity-40"
                      />
                    </label>
                  </div>

                  {/* Quick Edit Theme Palette */}
                  <div className="space-y-1.5 border-t border-[var(--line)] pt-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                      Edit Global Theme Palette
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          ['Primary', 'primaryColor', document.theme.primaryColor],
                          ['Accent', 'accentColor', document.theme.accentColor],
                          ['Paper BG', 'backgroundColor', document.theme.backgroundColor],
                        ] as const
                      ).map(([lbl, key, val]) => (
                        <label
                          key={key}
                          className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1"
                        >
                          <span className="truncate text-[9.5px] font-medium text-[var(--muted)]">
                            {lbl}
                          </span>
                          <input
                            type="color"
                            value={val}
                            onChange={(e) =>
                              applyTheme({ ...document.theme, [key]: e.target.value }, false)
                            }
                            className="h-4 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
          </div>
        </div>
      </div>
      {/* Background Audio Engine for Mockup Live Preview */}
      <BackgroundAudioPlayer
        audio={document.audio}
        active={open}
        playing={mockupMusicPlaying}
        muted={false}
        onPlayingChange={setMockupMusicPlaying}
      />
    </aside>
  );
}
