import { useEffect, useRef, useState } from 'react';
import {
  Lock,
  LockOpen,
  Monitor,
  Music,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Tablet,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Breakpoint, InvitationDocument } from '../../core/document/schema';
import { resolveEffectiveBreakpoint } from '../../core/document/defaults';
import { getCoverGateOverlayStyle } from '../../core/animation/coverGate';
import {
  BackgroundAudioPlayer,
  triggerBackgroundAudioPlayNow,
} from '../../components/renderer/BackgroundAudioPlayer';
import { PageRenderer } from '../../components/renderer/PageRenderer';
import { SlidingPillGroup } from '../../components/ui/SlidingPillGroup';

export type PreviewViewportMode =
  | 'desktop'
  | 'tablet-p'
  | 'tablet-l'
  | 'mobile-p'
  | 'mobile-l';

interface FullScreenPreviewModalProps {
  open: boolean;
  onClose: () => void;
  document: InvitationDocument;
  initialMode?: PreviewViewportMode;
}

const VIEWPORT_CONFIG: Record<
  PreviewViewportMode,
  {
    label: string;
    breakpoint: Breakpoint;
    frameWidth: number | 'full';
    frameHeight?: number;
  }
> = {
  desktop: {
    label: 'Desktop',
    breakpoint: 'desktop',
    frameWidth: 'full',
  },
  'tablet-p': {
    label: 'Tablet P',
    breakpoint: 'tablet',
    frameWidth: 768,
    frameHeight: 1024,
  },
  'tablet-l': {
    label: 'Tablet L',
    breakpoint: 'tablet',
    frameWidth: 1024,
    frameHeight: 768,
  },
  'mobile-p': {
    label: 'Mobile P',
    breakpoint: 'mobile',
    frameWidth: 390,
    frameHeight: 844,
  },
  'mobile-l': {
    label: 'Mobile L',
    breakpoint: 'mobile',
    frameWidth: 844,
    frameHeight: 390,
  },
};

export function FullScreenPreviewModal({
  open,
  onClose,
  document: doc,
  initialMode = 'desktop',
}: FullScreenPreviewModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<PreviewViewportMode>(initialMode);
  const [windowSize, setWindowSize] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));
  const [guestName, setGuestName] = useState('Budi Santoso');
  const [replayKey, setReplayKey] = useState(0);
  const [coverOpened, setCoverOpened] = useState(
    () => !doc.publish.coverGateEnabled || doc.pages.length <= 1
  );
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);

  const hasAudioTrack = Boolean(
    doc.audio.enabled &&
      (doc.audio.sourceType === 'youtube' ? doc.audio.youtubeUrl : doc.audio.audioUrl)
  );

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      const startsOpened = !doc.publish.coverGateEnabled || doc.pages.length <= 1;
      setCoverOpened(startsOpened);
      // Autoplay immediately when preview opens if no Cover Gate lock (or if autoplayAfterCover is off)
      setMusicPlaying(
        hasAudioTrack && (startsOpened || !doc.audio.autoplayAfterCover)
      );
      setMusicMuted(false);
    } else {
      setMusicPlaying(false);
    }
  }, [
    open,
    initialMode,
    doc.publish.coverGateEnabled,
    doc.pages.length,
    doc.audio.autoplayAfterCover,
    hasAudioTrack,
  ]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const syncSize = () =>
      setWindowSize({ width: window.innerWidth, height: window.innerHeight });
    syncSize();
    window.addEventListener('resize', syncSize);
    return () => window.removeEventListener('resize', syncSize);
  }, [open]);

  if (!open) return null;

  const cfg = VIEWPORT_CONFIG[mode];
  const effectiveBp = resolveEffectiveBreakpoint(cfg.breakpoint, doc.publish);
  const isFramedFallback = effectiveBp !== cfg.breakpoint;
  const isFullDesktop = cfg.frameWidth === 'full' && !isFramedFallback;
  const stageHeight = Math.max(320, windowSize.height - 52);

  const coverPage = doc.pages[0];
  const hasCoverGate = Boolean(doc.publish.coverGateEnabled && coverPage && doc.pages.length > 1);
  const contentPages = hasCoverGate ? doc.pages.slice(1) : doc.pages;
  const contentPageOffset = hasCoverGate ? 1 : 0;

  let targetViewportW = windowSize.width;
  let targetViewportH = stageHeight;

  if (!isFullDesktop) {
    const bpDims = coverPage?.canvas[effectiveBp];
    const baseW =
      !isFramedFallback && mode === 'tablet-l'
        ? Math.max(bpDims?.width ?? 768, bpDims?.height ?? 860)
        : !isFramedFallback && mode === 'mobile-l'
          ? Math.max(bpDims?.width ?? 390, bpDims?.height ?? 780)
          : bpDims?.width ?? (typeof cfg.frameWidth === 'number' ? cfg.frameWidth : 390);
    const baseH =
      !isFramedFallback && mode === 'tablet-l'
        ? Math.min(bpDims?.width ?? 768, bpDims?.height ?? 860)
        : !isFramedFallback && mode === 'mobile-l'
          ? Math.min(bpDims?.width ?? 390, bpDims?.height ?? 780)
          : bpDims?.height ?? cfg.frameHeight ?? 780;
    const availW = Math.max(280, windowSize.width - 48);
    const availH = Math.max(260, stageHeight - 40);
    const fitRatio = Math.min(1, availW / baseW, availH / baseH);
    targetViewportW = Math.round(baseW * fitRatio);
    targetViewportH = Math.round(baseH * fitRatio);
  }

  const handleOpenCover = () => {
    if (hasAudioTrack && doc.audio.autoplayAfterCover) {
      triggerBackgroundAudioPlayNow();
      setMusicPlaying(true);
    }
    setCoverOpened(true);
    scrollContainerRef.current?.scrollTo({ top: 0 });
  };

  const handleNavigatePage = (pageIndex: number) => {
    if (hasCoverGate && !coverOpened) {
      handleOpenCover();
      return;
    }
    const container = scrollContainerRef.current;
    if (!container) return;
    const el = container.querySelector<HTMLElement>(`[data-preview-section="${pageIndex}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 h-screen max-h-none w-screen max-w-none overflow-hidden border-0 bg-[var(--panel)] p-0 text-white backdrop:bg-black/75"
    >
      <div className="flex h-screen w-screen flex-col overflow-hidden">
        {/* Top Preview Control Bar */}
        <header className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[var(--panel)] px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
            <span className="truncate text-xs font-semibold text-white">
              Live Preview · {doc.name}
            </span>
            <span className="hidden rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-[var(--panel-muted)] lg:inline">
              {isFullDesktop
                ? `Full Desktop (${windowSize.width} × ${stageHeight})`
                : `${cfg.label} (${targetViewportW} × ${targetViewportH})`}
            </span>
          </div>

          {/* Device Viewport Switcher */}
          <SlidingPillGroup
            ariaLabel="Pilih tampilan perangkat preview"
            value={mode}
            onChange={(next) => {
              setMode(next);
              scrollContainerRef.current?.scrollTo({ top: 0 });
            }}
            variant="dark-track"
            size="sm"
            options={[
              {
                value: 'desktop',
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <Monitor className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Desktop</span>
                  </span>
                ),
                ariaLabel: 'Desktop Fullscreen',
                title: 'Desktop Fullscreen',
              },
              {
                value: 'tablet-p',
                label: (
                  <span className="inline-flex items-center gap-1">
                    <Tablet className="h-3.5 w-3.5" />
                    <span className="hidden xl:inline">Tablet P</span>
                  </span>
                ),
                ariaLabel: 'Tablet Portrait',
                title: 'Tablet Portrait (768 × 1024)',
              },
              {
                value: 'tablet-l',
                label: (
                  <span className="inline-flex items-center gap-1">
                    <Tablet className="h-3.5 w-3.5 rotate-90" />
                    <span className="hidden xl:inline">Tablet L</span>
                  </span>
                ),
                ariaLabel: 'Tablet Landscape',
                title: 'Tablet Landscape (1024 × 768)',
              },
              {
                value: 'mobile-p',
                label: (
                  <span className="inline-flex items-center gap-1">
                    <Smartphone className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Mobile</span>
                  </span>
                ),
                ariaLabel: 'Mobile Portrait',
                title: 'Mobile Portrait (390 × 844)',
              },
              {
                value: 'mobile-l',
                label: (
                  <span className="inline-flex items-center gap-1">
                    <Smartphone className="h-3.5 w-3.5 rotate-90" />
                    <span className="hidden xl:inline">Mobile L</span>
                  </span>
                ),
                ariaLabel: 'Mobile Landscape',
                title: 'Mobile Landscape (844 × 390)',
              },
            ]}
          />

          {/* Right Controls: Guest Preview Name, Replay, Close */}
          <div className="flex items-center gap-2">
            <label className="hidden items-center gap-1.5 rounded-full bg-[var(--panel-2)] px-2.5 py-1 text-[11px] text-[var(--panel-muted)] md:flex">
              <User className="h-3 w-3 shrink-0" />
              <input
                type="text"
                aria-label="Nama tamu preview"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Nama tamu..."
                className="w-24 bg-transparent text-[11px] font-medium text-white outline-none placeholder:text-white/40"
              />
            </label>

            {hasAudioTrack && (
              <div className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--panel-2)] px-2 text-xs text-white">
                <button
                  type="button"
                  onClick={() => setMusicPlaying((p) => !p)}
                  title={musicPlaying ? 'Pause musik' : 'Putar musik'}
                  aria-label={musicPlaying ? 'Pause music' : 'Play music'}
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-white transition hover:brightness-110"
                >
                  {musicPlaying ? (
                    <Pause className="h-3 w-3" />
                  ) : (
                    <Play className="h-3 w-3 translate-x-0.5" />
                  )}
                </button>
                <span className="hidden max-w-24 truncate px-1 text-[11px] font-medium xl:inline">
                  <Music className="mr-1 inline h-3 w-3 opacity-70" />
                  {doc.audio.title || 'Music'}
                </span>
                <button
                  type="button"
                  onClick={() => setMusicMuted((m) => !m)}
                  title={musicMuted ? 'Unmute musik' : 'Mute musik'}
                  aria-label={musicMuted ? 'Unmute music' : 'Mute music'}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--panel-muted)] hover:bg-white/10 hover:text-white"
                >
                  {musicMuted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            )}

            {hasCoverGate && (
              <button
                type="button"
                onClick={() => {
                  setCoverOpened((v) => !v);
                  scrollContainerRef.current?.scrollTo({ top: 0 });
                }}
                title={
                  coverOpened
                    ? 'Tutup kembali Cover Gate (Page 1)'
                    : 'Buka Cover Gate langsung ke isi undangan'
                }
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--panel-2)] px-3 text-xs font-semibold text-white transition-all hover:bg-[var(--panel-3)] active:scale-95"
              >
                {coverOpened ? (
                  <>
                    <LockOpen className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="hidden lg:inline">Tutup Cover</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span className="hidden lg:inline">Cover Terkunci</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setReplayKey((k) => k + 1);
                setCoverOpened(!hasCoverGate);
                if (hasAudioTrack) {
                  setMusicPlaying(!hasCoverGate || !doc.audio.autoplayAfterCover);
                }
                scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              title="Ulangi animasi & Cover Gate dari awal"
              className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--panel-2)] px-3 text-xs font-semibold text-white transition-all hover:bg-[var(--panel-3)] active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Replay</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              title="Tutup Preview (Esc)"
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-ink)] transition-all hover:bg-[var(--accent-hi)] active:scale-95"
            >
              <X className="h-3.5 w-3.5" />
              <span>Tutup</span>
            </button>
          </div>
        </header>

        {/* Continuous 1-Page-Per-Screen Website Viewport */}
        <div
          className={`min-h-0 flex-1 overflow-hidden ${
            isFullDesktop ? '' : 'flex items-center justify-center bg-[#141821] px-4 py-4'
          }`}
          style={{
            backgroundColor: isFullDesktop ? doc.theme.backgroundColor : undefined,
          }}
        >
          <div
            key={`${mode}-${replayKey}`}
            className={
              isFullDesktop
                ? 'relative h-full w-full overflow-hidden'
                : 'relative overflow-hidden rounded-[28px] shadow-[0_24px_70px_-16px_rgba(0,0,0,0.65)] ring-1 ring-white/15'
            }
            style={{
              width: targetViewportW,
              height: targetViewportH,
              backgroundColor: doc.theme.backgroundColor,
            }}
          >
            {/* Custom Visual Cover Gate Overlay (locks scroll until "Buka Undangan" is clicked) */}
            {hasCoverGate && coverPage && (
              <div
                aria-hidden={coverOpened}
                className="absolute inset-0 z-30 overflow-hidden motion-reduce:transition-none"
                style={{
                  backgroundColor: doc.theme.backgroundColor,
                  ...getCoverGateOverlayStyle(
                    doc.publish.coverGateAnimation ?? 'slide-up',
                    coverOpened,
                    doc.publish.coverGateDurationMs ?? 750,
                    doc.publish.coverGateEasing
                  ),
                }}
              >
                <PageRenderer
                  page={coverPage}
                  theme={doc.theme}
                  breakpoint={effectiveBp}
                  mode="preview"
                  viewportSize={{ width: targetViewportW, height: targetViewportH }}
                  seamless
                  onOpenCover={handleOpenCover}
                  onNavigatePage={handleOpenCover}
                  guest={{
                    displayName: guestName.trim() || 'Budi Santoso',
                    groupName: 'Family',
                  }}
                />
              </div>
            )}

            {/* Scrollable Invitation Content Pages */}
            <div
              ref={scrollContainerRef}
              className={`h-full w-full overflow-x-hidden overscroll-contain scroll-smooth ${
                hasCoverGate && !coverOpened ? 'overflow-hidden' : 'overflow-y-auto'
              }`}
              style={{ scrollSnapType: 'y proximity' }}
            >
              {(coverOpened || !hasCoverGate) &&
                contentPages.map((page, idx) => {
                  const actualIdx = idx + contentPageOffset;
                  const pageScale = targetViewportW / Math.max(1, page.canvas[effectiveBp].width);
                  return (
                    <div
                      key={page.id}
                      data-preview-section={actualIdx}
                      className={`shrink-0 ${idx > 0 ? '-mt-px' : ''}`}
                      style={{
                        width: targetViewportW,
                        scrollSnapAlign: 'start',
                      }}
                    >
                      <PageRenderer
                        page={page}
                        theme={doc.theme}
                        breakpoint={effectiveBp}
                        mode="preview"
                        scale={pageScale}
                        seamless
                        onNavigatePage={handleNavigatePage}
                        guest={{
                          displayName: guestName.trim() || 'Budi Santoso',
                          groupName: 'Family',
                        }}
                      />
                    </div>
                  );
                })}
            </div>
          </div>
        </div>

        {/* Auto-playing Background Audio Engine (respects Start/End segment & Cover Gate) */}
        <BackgroundAudioPlayer
          audio={doc.audio}
          active={open}
          playing={musicPlaying}
          muted={musicMuted}
          onPlayingChange={setMusicPlaying}
        />
      </div>
    </dialog>
  );
}
