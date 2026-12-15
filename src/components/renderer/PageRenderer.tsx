import type {
  Breakpoint,
  InvitationPage,
  ThemeConfig,
} from '../../core/document/schema';
import { getPageContentBounds, resolveFrame } from '../../core/document/defaults';
import {
  ComponentRenderer,
  type GuestContextInfo,
  type RsvpSubmissionPayload,
} from './ComponentRenderer';

interface PageRendererProps {
  page: InvitationPage;
  theme: ThemeConfig;
  breakpoint: Breakpoint;
  mode: 'preview' | 'public';
  guest?: GuestContextInfo | null;
  scale?: number;
  seamless?: boolean;
  onNavigatePage?: (pageIndex: number) => void;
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
  scale = 1,
  seamless = false,
  onNavigatePage,
  onSubmitRsvp,
}: PageRendererProps) {
  const dims = page.canvas[breakpoint];
  const bg = page.background;
  const contentBounds = getPageContentBounds(page);

  const sorted = [...page.components]
    .filter((c) => !c.hidden)
    .sort((a, b) => a.zIndex - b.zIndex);

  return (
    <section
      aria-label={page.name}
      className={`relative overflow-hidden ${seamless ? '' : 'shadow-sm'}`}
      style={{
        width: dims.width * scale,
        height: dims.height * scale,
      }}
    >
      <div
        className="relative origin-top-left overflow-hidden"
        style={{
          width: dims.width,
          height: dims.height,
          transform: scale !== 1 ? `scale(${scale})` : undefined,
          backgroundColor: bg.type === 'color' ? bg.color : theme.backgroundColor,
          backgroundImage: bg.type === 'gradient' ? bg.gradient : undefined,
        }}
      >
        {bg.type === 'image' && bg.imageUrl && (
          <img
            src={bg.imageUrl}
            alt=""
            aria-hidden="true"
            className={`absolute inset-0 h-full w-full object-cover ${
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
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        {bg.overlayOpacity > 0 && (
          <div
            className="absolute inset-0"
            style={{
              backgroundColor: bg.overlayColor || '#000000',
              opacity: bg.overlayOpacity,
            }}
          />
        )}

        {sorted.map((cmp) => {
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
                transform: frame.rotation ? `rotate(${frame.rotation}deg)` : undefined,
                zIndex: cmp.zIndex,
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
                pageIndex={page.order}
                onNavigatePage={onNavigatePage}
                onSubmitRsvp={onSubmitRsvp}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
