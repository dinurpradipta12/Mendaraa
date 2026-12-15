import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { MailOpen, Music, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { Breakpoint, InvitationDocument } from '../../core/document/schema';
import { parseYouTubeUrl } from '../../core/utils/youtube';
import { getCoverGateOverlayStyle } from '../../core/animation/coverGate';
import { repository } from '../../services/repository';
import { FontLoader } from '../../components/renderer/FontLoader';
import { PageRenderer } from '../../components/renderer/PageRenderer';
import type { GuestContextInfo, RsvpSubmissionPayload } from '../../components/renderer/ComponentRenderer';

function useResponsiveBreakpoint(): {
  breakpoint: Breakpoint;
  viewportWidth: number;
  viewportHeight: number;
} {
  const get = () => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const h = typeof window !== 'undefined' ? window.innerHeight : 760;
    const bp: Breakpoint = w < 640 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop';
    return { breakpoint: bp, viewportWidth: w, viewportHeight: h };
  };
  const [state, setState] = useState(get);
  useEffect(() => {
    const onResize = () => setState(get());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return state;
}

/**
 * Standalone Public Invitation Renderer (/i/:slug and /g/:token).
 * Completely decoupled from the Visual Editor bundle.
 */
export function PublicInvitationPage() {
  const { slug, token } = useParams<{ slug?: string; token?: string }>();
  const { breakpoint, viewportWidth, viewportHeight } = useResponsiveBreakpoint();

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [resolvedSlug, setResolvedSlug] = useState('');
  const [doc, setDoc] = useState<InvitationDocument | null>(null);
  const [guest, setGuest] = useState<GuestContextInfo | null>(null);
  const [opened, setOpened] = useState(false);

  // Audio playback state (respects browser autoplay policy via Cover Gate click)
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);

    const load = async () => {
      const result = token
        ? await repository.resolvePublicByGuestToken(token)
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
      setOpened(!result.document.publish.coverGateEnabled);
      setLoading(false);

      if (result.document.publish.seoTitle) {
        window.document.title = result.document.publish.seoTitle;
      }

      repository.recordPublicVisit({
        projectId: result.projectId,
        slug: result.slug,
        token,
        eventType: token ? 'guest_view' : 'page_view',
      });
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [slug, token]);

  const handleOpenInvitation = () => {
    setOpened(true);
    if (doc?.audio.enabled && doc.audio.autoplayAfterCover) {
      if (doc.audio.sourceType === 'upload' && audioRef.current) {
        audioRef.current.volume = doc.audio.volume;
        audioRef.current
          .play()
          .then(() => setPlaying(true))
          .catch(() => setPlaying(false));
      } else if (doc.audio.sourceType === 'youtube') {
        setPlaying(true);
      }
    }
  };

  const toggleMusic = () => {
    if (!doc) return;
    if (doc.audio.sourceType === 'upload' && audioRef.current) {
      if (playing) {
        audioRef.current.pause();
        setPlaying(false);
      } else {
        audioRef.current.volume = doc.audio.volume;
        audioRef.current
          .play()
          .then(() => setPlaying(true))
          .catch(() => {});
      }
    } else {
      setPlaying((p) => !p);
    }
  };

  const handleSubmitRsvp = async (payload: RsvpSubmissionPayload) => {
    await repository.submitPublicRsvp({
      projectId,
      slug: resolvedSlug,
      token,
      ...payload,
    });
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

  const yt = doc.audio.sourceType === 'youtube' ? parseYouTubeUrl(doc.audio.youtubeUrl) : null;
  const coverPage = doc.pages[0];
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
          : 'min-h-screen'
      }
      style={{ backgroundColor: doc.theme.backgroundColor, color: doc.theme.textColor }}
    >
      <FontLoader document={doc} />

      {/* Custom Visual Cover Gate: renders Page 1 full-screen & locks scroll until "Buka Undangan" is clicked */}
      {useCustomCoverGate && coverPage && (
        <div
          aria-hidden={opened}
          className="fixed inset-0 z-40 overflow-hidden motion-reduce:transition-none"
          style={{
            backgroundColor: doc.theme.backgroundColor,
            ...getCoverGateOverlayStyle(
              doc.publish.coverGateAnimation ?? 'slide-up',
              opened,
              doc.publish.coverGateDurationMs ?? 750,
              doc.publish.coverGateEasing
            ),
          }}
        >
          <PageRenderer
            page={coverPage}
            theme={doc.theme}
            breakpoint={breakpoint}
            mode="public"
            viewportSize={{ width: viewportWidth, height: viewportHeight }}
            seamless
            guest={guest}
            onOpenCover={handleOpenInvitation}
            onNavigatePage={handleOpenInvitation}
            onSubmitRsvp={handleSubmitRsvp}
          />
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
          {contentPages.map((page, idx) => {
            const actualPageIdx = idx + contentPageOffset;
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
                className={`flex justify-center ${transClass}`}
                style={transStyle}
              >
                <PageRenderer
                  page={page}
                  theme={doc.theme}
                  breakpoint={breakpoint}
                  mode="public"
                  viewportSize={{ width: viewportWidth, height: viewportHeight }}
                  seamless
                  guest={guest}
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
        </main>
      )}

      {/* Audio Element & Floating Music Control */}
      {doc.audio.enabled && (
        <>
          {doc.audio.sourceType === 'upload' && doc.audio.audioUrl && (
            <audio
              ref={audioRef}
              src={doc.audio.audioUrl}
              loop={doc.audio.loop}
              muted={muted}
            />
          )}

          {opened && doc.audio.sourceType === 'youtube' && yt?.valid && yt.embedUrl && playing && (
            <iframe
              title="Background YouTube Music"
              src={`${yt.embedUrl}&autoplay=1&loop=${doc.audio.loop ? 1 : 0}&mute=${muted ? 1 : 0}`}
              className="pointer-events-none fixed bottom-20 right-4 h-0 w-0 opacity-0"
              allow="autoplay; encrypted-media"
            />
          )}

          {opened && doc.audio.playerDesign !== 'hidden-control' && (
            <div
              className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full border px-3 py-2 text-xs shadow-lg backdrop-blur-md"
              style={{
                backgroundColor: `${doc.theme.surfaceColor}ee`,
                borderColor: doc.theme.secondaryColor,
                color: doc.theme.textColor,
              }}
            >
              <button
                type="button"
                onClick={toggleMusic}
                aria-label={playing ? 'Pause music' : 'Play music'}
                className="flex h-7 w-7 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: doc.theme.primaryColor }}
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-0.5" />}
              </button>
              {doc.audio.playerDesign === 'floating-pill' && (
                <div className="flex items-center gap-1.5 pr-1">
                  <Music className="h-3.5 w-3.5 opacity-60" />
                  <span className="max-w-32 truncate font-medium">{doc.audio.title}</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Unmute music' : 'Mute music'}
                className="rounded-full p-1 opacity-70 hover:opacity-100"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
