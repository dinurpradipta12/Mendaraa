import { useEffect, useRef, useState } from 'react';
import type {
  Breakpoint,
  InvitationPage,
  ThemeConfig,
} from '../../core/document/schema';
import { getPageContentBounds, resolveFrame } from '../../core/document/defaults';
import {
  ComponentRenderer,
  type GuestContextInfo,
  type PublicRsvpWish,
  type RsvpSubmissionPayload,
} from './ComponentRenderer';

interface PageRendererProps {
  page: InvitationPage;
  theme: ThemeConfig;
  breakpoint: Breakpoint;
  mode: 'preview' | 'public';
  guest?: GuestContextInfo | null;
  rsvpWishes?: PublicRsvpWish[];
  scale?: number;
  /**
   * When provided, renders the page as an exact 1-page = 1-screen viewport:
   * - Page background (color/gradient/image/video/overlay) fills the full viewport edge-to-edge.
   * - Page components scale uniformly with `contain` (`min(vw/cw, vh/ch)`) and stay centered,
   *   so nothing is ever cropped vertically or horizontally on Desktop, Tablet, or Mobile.
   */
  viewportSize?: { width: number; height: number };
  seamless?: boolean;
  onNavigatePage?: (pageIndex: number) => void;
  onOpenCover?: () => void;
  onSubmitRsvp?: (payload: RsvpSubmissionPayload) => Promise<void>;
}

/**
 * Pure read-only page renderer shared by Template Previews and the Public Invitation Renderer.
 * Contains zero editor dependencies.
 */
export function PageRenderer({
  page,
  theme,
  breakpoint,
  mode,
  guest,
  rsvpWishes,
  scale = 1,
  viewportSize,
  seamless = false,
  onNavigatePage,
  onOpenCover,
  onSubmitRsvp,
}: PageRendererProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [pageInView, setPageInView] = useState(false);
  const dims = page.canvas[breakpoint];
  const bg = page.background;
  const contentBounds = getPageContentBounds(page);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    if (
      typeof IntersectionObserver === 'undefined' ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    ) {
      setPageInView(true);
      return;
    }

    // Find nearest vertical scroll container (for Editor Preview / Modal) or fall back to window viewport
    let scrollRoot: Element | null = null;
    let parent = node.parentElement;
    while (parent) {
      const ovY = window.getComputedStyle(parent).overflowY;
      if (ovY === 'auto' || ovY === 'scroll') {
        scrollRoot = parent;
        break;
      }
      parent = parent.parentElement;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setPageInView(true);
            observer.disconnect();
            break;
          }
        }
      },
      { root: scrollRoot, threshold: 0.12 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [page.id]);

  const sorted = [...page.components]
    .filter((c) => !c.hidden)
    .sort((a, b) => a.zIndex - b.zIndex);

  const effectiveScale = viewportSize
    ? Math.min(
        viewportSize.width / Math.max(1, dims.width),
        viewportSize.height / Math.max(1, dims.height)
      )
    : scale;

  const outerWidth = viewportSize ? viewportSize.width : dims.width * effectiveScale;
  const outerHeight = viewportSize ? viewportSize.height : dims.height * effectiveScale;

  // Separate only contiguous bottom-most full-bleed background components (e.g., base photo covering >=94%)
  // so they expand edge-to-edge without letterbox bars, while NEVER breaking z-order for mid-stack layers
  // (such as text sandwiched behind an AI-cutout photo or foreground gradient overlays).
  const fullBleedIds = new Set<string>();
  if (viewportSize) {
    for (const cmp of sorted) {
      const isBgRemoved = Boolean(cmp.props && (cmp.props as Record<string, unknown>).bgRemoved);
      if ((cmp.type === 'image' || cmp.type === 'shape') && !isBgRemoved) {
        const frame = resolveFrame(cmp.layout, breakpoint, page.canvas, contentBounds);
        if (
          frame.visible &&
          !frame.rotation &&
          frame.width >= dims.width * 0.94 &&
          frame.height >= dims.height * 0.94
        ) {
          fullBleedIds.add(cmp.id);
          continue;
        }
      }
      // Stop as soon as a non-full-bleed or cutout layer is encountered so higher layers keep exact z-order
      break;
    }
  }

  const fullBleedComps = sorted.filter((c) => fullBleedIds.has(c.id));
  const stageComps = sorted.filter((c) => !fullBleedIds.has(c.id));

  return (
    <section
      ref={sectionRef}
      aria-label={page.name}
      className={`relative flex items-center justify-center overflow-hidden ${seamless ? '' : 'shadow-sm'}`}
      style={{
        width: outerWidth,
        height: outerHeight,
        isolation: 'isolate',
        fontVariantNumeric: 'normal',
        WebkitTextSizeAdjust: '100%',
        textSizeAdjust: '100%',
        backgroundColor: bg.type === 'color' ? bg.color : theme.backgroundColor,
        backgroundImage: bg.type === 'gradient' ? bg.gradient : undefined,
      }}
    >
      {/* Full-bleed page background media & overlay */}
      {bg.type === 'image' && bg.imageUrl && (
        <img
          src={bg.imageUrl}
          alt=""
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${
            bg.animation === 'ken-burns' ? 'bg-anim-ken-burns' : ''
          }`}
        />
      )}
      {bg.type === 'video' && bg.videoUrl && (
        <video
          src={bg.videoUrl}
          autoPlay
          muted
          loop
          playsInline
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

      {/* Full-bleed bottom canvas components (always painted behind stageComps via DOM order) */}
      {fullBleedComps.map((cmp) => (
        <div
          key={cmp.id}
          className="absolute inset-0 h-full w-full"
          style={{
            mixBlendMode:
              cmp.style.blendMode && cmp.style.blendMode !== 'normal'
                ? cmp.style.blendMode
                : undefined,
          }}
        >
          <ComponentRenderer
            component={cmp}
            theme={theme}
            breakpoint={breakpoint}
            canvasDims={page.canvas}
            contentBounds={contentBounds}
            mode={mode}
            guest={guest}
            rsvpWishes={rsvpWishes}
            pageIndex={page.order}
            pageInView={pageInView}
            onNavigatePage={onNavigatePage}
            onOpenCover={onOpenCover}
            onSubmitRsvp={onSubmitRsvp}
          />
        </div>
      ))}

      {/* Uniformly contained & centered component canvas */}
      <div
        className="relative shrink-0 overflow-hidden"
        style={{
          width: dims.width * effectiveScale,
          height: dims.height * effectiveScale,
        }}
      >
        <div
          className="relative origin-top-left overflow-hidden"
          style={{
            width: dims.width,
            height: dims.height,
            transform: effectiveScale !== 1 ? `scale(${effectiveScale})` : undefined,
          }}
        >
          {stageComps.map((cmp) => {
            const frame = resolveFrame(cmp.layout, breakpoint, page.canvas, contentBounds);
            if (!frame.visible) return null;
            return (
              <div
                key={cmp.id}
                style={{
                  position: 'absolute',
                  left: frame.x,
                  top: frame.y,
                  width: frame.width,
                  height: frame.height,
                  zIndex: cmp.zIndex,
                  mixBlendMode:
                    cmp.style.blendMode && cmp.style.blendMode !== 'normal'
                      ? cmp.style.blendMode
                      : undefined,
                }}
              >
                <ComponentRenderer
                  component={cmp}
                  theme={theme}
                  breakpoint={breakpoint}
                  canvasDims={page.canvas}
                  contentBounds={contentBounds}
                  mode={mode}
                  guest={guest}
                  rsvpWishes={rsvpWishes}
                  pageIndex={page.order}
                  pageInView={pageInView}
                  rotation={frame.rotation}
                  onNavigatePage={onNavigatePage}
                  onOpenCover={onOpenCover}
                  onSubmitRsvp={onSubmitRsvp}
                />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
