import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { MailOpen, Music, Pause, Play } from 'lucide-react';
import type { Breakpoint, InvitationDocument } from '../../core/document/schema';
import { resolveEffectiveBreakpoint } from '../../core/document/defaults';
import { getCoverGateOverlayStyle } from '../../core/animation/coverGate';
import { repository } from '../../services/repository';
import {
  BackgroundAudioPlayer,
  triggerBackgroundAudioPlayNow,
} from '../../components/renderer/BackgroundAudioPlayer';
import { FontLoader } from '../../components/renderer/FontLoader';
import { PageRenderer } from '../../components/renderer/PageRenderer';
import type {
  GuestContextInfo,
  PublicRsvpWish,
  RsvpSubmissionPayload,
} from '../../components/renderer/ComponentRenderer';

function useResponsiveBreakpoint(): {
  breakpoint: Breakpoint;
  viewportWidth: number;
  viewportHeight: number;
} {
  const get = () => {
    const w =
      typeof window !== 'undefined'
        ? Math.min(window.innerWidth, window.document.documentElement.clientWidth || window.innerWidth)
        : 1024;
    const h = typeof window !== 'undefined' ? window.innerHeight : 760;
    const bp: Breakpoint = w < 640 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop';
    return { breakpoint: bp, viewportWidth: w, viewportHeight: h };
  };
  const [state, setState] = useState(get);
  useEffect(() => {
    const onResize = () => setState(get());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);
  return state;
}

/**
 * Standalone Public Invitation Renderer (/i/:slug and /g/:token).
 * Completely decoupled from the Visual Editor bundle.
 */
export function PublicInvitationPage() {
  const { slug, token, guestSlug } = useParams<{
    slug?: string;
    token?: string;
    guestSlug?: string;
  }>();
  const { breakpoint, viewportWidth, viewportHeight } = useResponsiveBreakpoint();

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [resolvedSlug, setResolvedSlug] = useState('');
  const [doc, setDoc] = useState<InvitationDocument | null>(null);
  const [guest, setGuest] = useState<GuestContextInfo | null>(null);
  const [rsvpWishes, setRsvpWishes] = useState<PublicRsvpWish[]>([]);
  const [opened, setOpened] = useState(false);

  // Audio playback state (respects browser autoplay policy via Cover Gate click)
  const [playing, setPlaying] = useState(false);
  const [musicPillCollapsed, setMusicPillCollapsed] = useState(false);

  // Auto-collapse the music pill into a compact play/pause icon right after opening
  useEffect(() => {
    if (!opened) {
      setMusicPillCollapsed(false);
      return;
    }
    const timer = window.setTimeout(() => setMusicPillCollapsed(true), 2200);
    return () => window.clearTimeout(timer);
  }, [opened]);

  // Eagerly warm browser cache for ALL invitation photos while guest is on the Cover Gate
  useEffect(() => {
    if (!doc) return;
    const urls = new Set<string>();
    const addUrl = (u: unknown) => {
      if (typeof u === 'string' && /^https?:\/\//i.test(u.trim())) {
        urls.add(u.trim());
      }
    };
    for (const pg of doc.pages) {
      if (pg.background.type === 'image') addUrl(pg.background.imageUrl);
      for (const cmp of pg.components) {
        if (cmp.hidden) continue;
        const p = cmp.props as Record<string, unknown>;
        if (cmp.type === 'image') addUrl(p.src);
        if (cmp.type === 'couple-profile') {
          addUrl(p.personOnePhoto);
          addUrl(p.personTwoPhoto);
        }
        if (cmp.type === 'slider' && Array.isArray(p.slides)) {
          for (const sl of p.slides) addUrl((sl as { url?: string })?.url);
        }
        if (cmp.type === 'gallery' && Array.isArray(p.images)) {
          for (const im of p.images) addUrl((im as { url?: string })?.url);
        }
      }
    }
    const preloaded: HTMLImageElement[] = [];
    for (const url of urls) {
      const img = new window.Image();
      img.decoding = 'async';
      img.src = url;
      preloaded.push(img);
    }
    return () => {
      preloaded.length = 0;
    };
  }, [doc]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);

    const load = async () => {
      const result = token
        ? await repository.resolvePublicByGuestToken(token)
        : slug && guestSlug
          ? await repository.resolvePublicBySlugAndGuest(slug, guestSlug)
          : slug
            ? await repository.resolvePublicBySlug(slug)
            : null;

      if (cancelled) return;
      if (!result) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      setProjectId(result.projectId);
      setResolvedSlug(result.slug);
      setDoc(result.document);
      setGuest(result.guest);
      const startsOpened = !result.document.publish.coverGateEnabled;
      setOpened(startsOpened);
      if (
        result.document.audio.enabled &&
        (startsOpened || !result.document.audio.autoplayAfterCover)
      ) {
        setPlaying(true);
      }
      setLoading(false);

      if (result.document.publish.seoTitle) {
        window.document.title = result.document.publish.seoTitle;
      }

      repository
        .listPublicRsvps({ projectId: result.projectId, slug: result.slug })
        .then((wishes) => {
          if (!cancelled) setRsvpWishes(wishes);
        })
        .catch(() => {});

      repository.recordPublicVisit({
        projectId: result.projectId,
        slug: result.slug,
        token,
        eventType: token || guestSlug ? 'guest_view' : 'page_view',
      });
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [slug, token, guestSlug]);

  const handleOpenInvitation = () => {
    if (doc?.audio.enabled && doc.audio.autoplayAfterCover) {
      triggerBackgroundAudioPlayNow();
      setPlaying(true);
    }
    setOpened(true);
  };

  const toggleMusic = () => {
    if (!doc) return;
    setPlaying((p) => !p);
  };

  const handleSubmitRsvp = async (payload: RsvpSubmissionPayload) => {
    const saved = await repository.submitPublicRsvp({
      projectId,
      slug: resolvedSlug,
      token,
      ...payload,
    });
    setRsvpWishes((prev) => [
      {
        id: saved.id,
        respondentName: saved.respondentName,
        attendance: saved.attendance,
        message: saved.message,
        submittedAt: saved.submittedAt,
      },
      ...prev.filter((w) => w.id !== saved.id),
    ]);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50 text-sm text-stone-500">
        Opening invitation...
      </div>
    );
  }

  if (notFound || !doc) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-stone-50 p-6 text-center">
        <h1 className="font-serif text-3xl font-semibold text-stone-900">Invitation Unavailable</h1>
        <p className="mt-2 max-w-md text-sm text-stone-500">
          This invitation link may have been unpublished, expired, or mistyped.
        </p>
      </div>
    );
  }

  const coverPage = doc.pages[0];
  const effectiveBreakpoint = resolveEffectiveBreakpoint(breakpoint, doc.publish);
  const isFramedFallback = effectiveBreakpoint !== breakpoint;
  const fallbackStageWidth = isFramedFallback
    ? effectiveBreakpoint === 'mobile'
      ? Math.min(viewportWidth, Math.max(360, Math.min(440, Math.round((viewportHeight * 390) / 760))))
      : Math.min(viewportWidth, Math.max(640, Math.min(820, Math.round((viewportHeight * 768) / 860))))
    : viewportWidth;
  const renderViewportSize = { width: fallbackStageWidth, height: viewportHeight };
  const useCustomCoverGate = Boolean(doc.publish.coverGateEnabled && coverPage);
  const coverHasButton = Boolean(
    coverPage?.components.some((c) => !c.hidden && c.type === 'button')
  );
  const contentPages =
    useCustomCoverGate && doc.pages.length > 1 ? doc.pages.slice(1) : doc.pages;
  const contentPageOffset = useCustomCoverGate && doc.pages.length > 1 ? 1 : 0;

  return (
    <div
      className={
        useCustomCoverGate && !opened
          ? 'h-screen overflow-hidden'
          : 'min-h-screen overflow-x-clip'
      }
      style={{
        backgroundColor: isFramedFallback ? '#141416' : doc.theme.backgroundColor,
        color: doc.theme.textColor,
      }}
    >
      <FontLoader document={doc} />

      {/* Custom Visual Cover Gate: renders Page 1 full-screen & locks scroll until "Buka Undangan" is clicked */}
      {useCustomCoverGate && coverPage && (
        <div
          aria-hidden={opened}
          className={`fixed inset-0 z-40 overflow-hidden motion-reduce:transition-none ${
            isFramedFallback ? 'flex items-center justify-center' : ''
          }`}
          style={{
            backgroundColor: isFramedFallback ? '#141416' : doc.theme.backgroundColor,
            ...getCoverGateOverlayStyle(
              doc.publish.coverGateAnimation ?? 'slide-up',
              opened,
              doc.publish.coverGateDurationMs ?? 750,
              doc.publish.coverGateEasing
            ),
          }}
        >
          <div className={isFramedFallback ? 'relative shadow-2xl ring-1 ring-white/10' : 'relative h-full w-full'}>
            <PageRenderer
              page={coverPage}
              theme={doc.theme}
              breakpoint={effectiveBreakpoint}
              mode="public"
              viewportSize={renderViewportSize}
              seamless
              guest={guest}
              rsvpWishes={rsvpWishes}
              onOpenCover={handleOpenInvitation}
              onNavigatePage={handleOpenInvitation}
              onSubmitRsvp={handleSubmitRsvp}
            />
          </div>
          {/* Safety fallback button if Page 1 doesn't include a custom button yet */}
          {!coverHasButton && !opened && (
            <div className="pointer-events-none absolute inset-x-0 bottom-10 z-50 flex justify-center px-4">
              <button
                type="button"
                onClick={handleOpenInvitation}
                className="pointer-events-auto inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold text-white shadow-xl transition-transform hover:scale-[1.03] active:scale-95"
                style={{ backgroundColor: doc.theme.primaryColor }}
              >
                <MailOpen className="h-4 w-4" />
                <span>{doc.publish.coverButtonLabel || 'Buka Undangan'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Invitation Pages (revealed after Cover Gate opens, or immediately if Cover Gate is off) */}
      {(opened || !useCustomCoverGate) && (
        <main className="flex flex-col items-center">
          <div
            className={`flex flex-col items-center overflow-hidden ${
              isFramedFallback ? 'shadow-2xl ring-1 ring-white/10' : ''
            }`}
            style={{ backgroundColor: doc.theme.backgroundColor }}
          >
            {contentPages.map((page, idx) => {
              const actualPageIdx = idx + contentPageOffset;
              const pageDims = page.canvas[effectiveBreakpoint];
              const pageScale = fallbackStageWidth / Math.max(1, pageDims.width);
              const transClass =
                page.transition !== 'none' ? `page-transition-${page.transition}` : '';
              const transStyle = {
                '--page-tr-dur': `${page.transitionDurationMs ?? 520}ms`,
                '--page-tr-delay': `${page.transitionDelayMs ?? 0}ms`,
                '--page-tr-ease': page.transitionEasing ?? 'cubic-bezier(0.22, 1, 0.36, 1)',
              } as React.CSSProperties;
              return (
                <div
                  key={page.id}
                  id={`page-${actualPageIdx}`}
                  className={`flex justify-center ${idx > 0 ? '-mt-px' : ''} ${transClass}`}
                  style={transStyle}
                >
                  <PageRenderer
                    page={page}
                    theme={doc.theme}
                    breakpoint={effectiveBreakpoint}
                    mode="public"
                    scale={pageScale}
                    seamless
                    guest={guest}
                    rsvpWishes={rsvpWishes}
                    onNavigatePage={(targetIdx) => {
                      window.document
                        .getElementById(`page-${targetIdx}`)
                        ?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    onSubmitRsvp={handleSubmitRsvp}
                  />
                </div>
              );
            })}
          </div>
        </main>
      )}

      {/* Audio Element & Floating Music Control (preloaded immediately so Cover Gate click plays instantaneously) */}
      {doc.audio.enabled && (
        <>
          <BackgroundAudioPlayer
            audio={doc.audio}
            active
            playing={playing}
            muted={false}
            onPlayingChange={setPlaying}
          />

          {opened && doc.audio.playerDesign !== 'hidden-control' && (
            <button
              type="button"
              onClick={toggleMusic}
              aria-label={playing ? 'Pause music' : 'Play music'}
              title={playing ? `Pause · ${doc.audio.title}` : `Play · ${doc.audio.title}`}
              className={`fixed bottom-3.5 right-3.5 z-40 flex items-center rounded-full border shadow-lg backdrop-blur-md transition-all duration-500 active:scale-95 ${
                musicPillCollapsed ? 'h-9 w-9 justify-center p-0' : 'h-9 gap-1.5 pl-1 pr-3 text-[11px]'
              }`}
              style={{
                backgroundColor: `${doc.theme.surfaceColor}e8`,
                borderColor: doc.theme.secondaryColor,
                color: doc.theme.textColor,
              }}
            >
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white transition-transform"
                style={{ backgroundColor: doc.theme.primaryColor }}
              >
                {playing ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5 translate-x-0.5" />
                )}
              </span>
              <span
                className={`flex items-center gap-1 overflow-hidden whitespace-nowrap font-medium transition-all duration-500 ${
                  musicPillCollapsed ? 'max-w-0 opacity-0' : 'max-w-28 opacity-100'
                }`}
              >
                <Music className="h-3 w-3 shrink-0 opacity-60" />
                <span className="truncate">{doc.audio.title}</span>
              </span>
            </button>
          )}
        </>
      )}
    </div>
  );
}
