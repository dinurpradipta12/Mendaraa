import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Flower2,
  Gift,
  Heart,
  Mail,
  MapPin,
  Music,
  Pause,
  Play,
  Sparkles,
  Star,
} from 'lucide-react';
import type {
  Breakpoint,
  CanvasComponent,
  InvitationPage,
  ThemeConfig,
} from '../../core/document/schema';
import {
  type ContentBounds,
  getUniformBreakpointScale,
  interpolateGuestText,
} from '../../core/document/defaults';
import { VECTOR_ASSETS_BY_ID } from '../../core/assets/vectorLibrary';
import { DECORATIVE_GRAPHICS_BY_ID } from '../../core/assets/graphicsLibrary';
import { parseYouTubeUrl } from '../../core/utils/youtube';
import { isSafeHttpUrl, sanitizeCustomHtmlForSandbox } from '../../core/utils/sanitize';
import { playComponentAnimation } from '../../core/animation/engine';

export interface GuestContextInfo {
  displayName: string;
  fullName?: string;
  groupName?: string;
  rsvpStatus?: string;
}

export interface RsvpSubmissionPayload {
  respondentName: string;
  attendance: 'attending' | 'not_attending' | 'maybe';
  guestCount: number;
  message: string;
  customAnswers: Record<string, string>;
}

export interface PublicRsvpWish {
  id: string;
  respondentName: string;
  attendance: 'attending' | 'not_attending' | 'maybe';
  message: string;
  submittedAt: string;
}

interface ComponentRendererProps {
  component: CanvasComponent;
  theme: ThemeConfig;
  breakpoint: Breakpoint;
  canvasDims?: InvitationPage['canvas'];
  contentBounds?: ContentBounds;
  mode: 'editor' | 'preview' | 'public';
  guest?: GuestContextInfo | null;
  rsvpWishes?: PublicRsvpWish[];
  animationPlayKey?: number;
  pageIndex?: number;
  /** True once the page has scrolled into the viewport (triggers entrance & scroll animations). */
  pageInView?: boolean;
  /** Applied inside the animation wrapper so linear animations (Slide Up, etc.) stay screen-aligned. */
  rotation?: number;
  /** When an ancestor (editor transform box) already applies rotation, compensate slide vectors in screen space. */
  parentRotation?: number;
  onNavigatePage?: (pageIndex: number) => void;
  onOpenCover?: () => void;
  onSubmitRsvp?: (payload: RsvpSubmissionPayload) => Promise<void>;
}

const ICON_MAP = {
  sparkles: Sparkles,
  heart: Heart,
  calendar: Calendar,
  'map-pin': MapPin,
  music: Music,
  gift: Gift,
  star: Star,
  flower: Flower2,
  crown: Crown,
  award: Award,
  mail: Mail,
};

function downloadIcsFile(props: Record<string, unknown>) {
  const title = String(props.eventTitle ?? 'Mendaraa Event');
  const location = String(props.location ?? '');
  const description = String(props.description ?? '');
  const start = String(props.startIso ?? new Date().toISOString())
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
  const end = String(props.endIso ?? new Date(Date.now() + 3600_000).toISOString())
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mendaraa Invitation//EN',
    'BEGIN:VEVENT',
    `SUMMARY:${title}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `LOCATION:${location}`,
    `DESCRIPTION:${description}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement('a');
  link.href = url;
  link.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function CountdownBlock({
  props,
  theme,
}: {
  props: Record<string, unknown>;
  theme: ThemeConfig;
}) {
  const targetMs = useMemo(() => {
    const parsed = Date.parse(String(props.targetDate ?? ''));
    return Number.isNaN(parsed) ? Date.now() + 86400_000 * 30 : parsed;
  }, [props.targetDate]);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const diff = Math.max(0, targetMs - now);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  const cells = [
    { label: 'Days', value: days },
    { label: 'Hours', value: hours },
    { label: 'Min', value: minutes },
    { label: 'Sec', value: seconds },
  ];

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2">
      {Boolean(props.label) && (
        <div className="text-[11px] font-medium uppercase tracking-widest opacity-70">
          {String(props.label)}
        </div>
      )}
      <div className="grid w-full grid-cols-4 gap-2">
        {cells.map((c) => (
          <div
            key={c.label}
            className="flex flex-col items-center rounded-lg px-2 py-1.5"
            style={{ backgroundColor: `${theme.secondaryColor}55` }}
          >
            <span className="text-xl font-semibold tabular-nums leading-tight sm:text-2xl">
              {String(c.value).padStart(2, '0')}
            </span>
            <span className="text-[10px] uppercase tracking-wider opacity-70">{c.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function GalleryBlock({
  props,
  theme,
  interactive,
}: {
  props: Record<string, unknown>;
  theme: ThemeConfig;
  interactive: boolean;
}) {
  const images = (Array.isArray(props.images) ? props.images : []) as Array<{
    id: string;
    url: string;
    caption?: string;
    posX?: number;
    posY?: number;
    zoom?: number;
    fit?: 'cover' | 'contain';
  }>;
  const layoutMode = String(props.layoutMode ?? 'grid');
  const columns = Number(props.columns ?? 3);
  const gap = Number(props.gap ?? 10);
  const radius = Number(props.borderRadius ?? 10);
  const showArrows = Boolean(props.showArrows ?? true);
  const showPagination = Boolean(props.showPagination ?? true);
  const autoplay = Boolean(props.autoplay ?? false);
  const transition = String(props.transition ?? 'slide') as
    | 'slide'
    | 'fade'
    | 'ken-burns'
    | 'zoom'
    | 'blur'
    | 'flip';
  const intervalMs = Math.max(1800, Math.min(12000, Number(props.intervalMs ?? 4000) || 4000));
  const editorPreviewIndex =
    typeof props.editorPreviewIndex === 'number' ? props.editorPreviewIndex : null;

  const [index, setIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [paused, setPaused] = useState(!autoplay);
  const [lightboxImg, setLightboxImg] = useState<{ url: string; caption?: string } | null>(null);
  const lightboxRef = useRef<HTMLDialogElement>(null);

  const goToSlide = (nextIdx: number, dir: 1 | -1 = 1) => {
    setIndex((cur) => {
      if (cur === nextIdx) return cur;
      setPrevIndex(cur);
      setDirection(dir);
      return nextIdx;
    });
  };

  useEffect(() => {
    if (!interactive && editorPreviewIndex !== null && images.length > 0) {
      const clamped = Math.max(0, Math.min(images.length - 1, editorPreviewIndex));
      goToSlide(clamped, clamped >= index ? 1 : -1);
    }
  }, [interactive, editorPreviewIndex, images.length]);

  useEffect(() => {
    if (lightboxImg && lightboxRef.current && !lightboxRef.current.open) {
      lightboxRef.current.showModal();
    }
  }, [lightboxImg]);

  useEffect(() => {
    if (!interactive || paused || images.length <= 1) return;
    if (layoutMode !== 'carousel' && layoutMode !== 'fullscreen-slider' && layoutMode !== 'horizontal-slider') {
      return;
    }
    const id = window.setInterval(() => {
      setIndex((prev) => {
        const next = (prev + 1) % images.length;
        setPrevIndex(prev);
        setDirection(1);
        return next;
      });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [interactive, paused, images.length, layoutMode, intervalMs]);

  if (images.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-lg border border-dashed border-stone-300 text-xs text-stone-400">
        No images in gallery
      </div>
    );
  }

  const isSlider =
    layoutMode === 'carousel' ||
    layoutMode === 'fullscreen-slider' ||
    layoutMode === 'horizontal-slider' ||
    layoutMode === 'vertical-slider';

  const getSlideImgStyle = (img: {
    posX?: number;
    posY?: number;
    zoom?: number;
    fit?: 'cover' | 'contain';
  }): React.CSSProperties => {
    const px = img.posX ?? 50;
    const py = img.posY ?? 50;
    const z = img.zoom && img.zoom > 1 ? img.zoom : 1;
    return {
      objectFit: img.fit || 'cover',
      objectPosition: `${px}% ${py}%`,
      transformOrigin: `${px}% ${py}%`,
      transform: z > 1 ? `scale(${z})` : undefined,
    };
  };

  const activeIdx = index % images.length;
  const activeSlide = images[activeIdx];
  const prevSlide =
    prevIndex !== null && prevIndex !== activeIdx && images[prevIndex % images.length]
      ? images[prevIndex % images.length]
      : null;

  const slideAnimClass =
    transition === 'fade'
      ? 'slider-anim-fade'
      : transition === 'ken-burns'
        ? 'slider-anim-ken-burns'
        : transition === 'zoom'
          ? 'slider-anim-zoom'
          : transition === 'blur'
            ? 'slider-anim-blur'
            : transition === 'flip'
              ? 'slider-anim-flip'
              : direction >= 0
                ? 'slider-anim-slide-next'
                : 'slider-anim-slide-prev';

  return (
    <div className="relative h-full w-full overflow-hidden">
      {isSlider ? (
        <div
          className="relative h-full w-full overflow-hidden"
          style={{ borderRadius: radius }}
        >
          {/* Previous slide stays underneath during incoming transition so there is zero flash */}
          {prevSlide && (
            <div className="absolute inset-0 h-full w-full overflow-hidden">
              <img
                src={prevSlide.url}
                alt=""
                aria-hidden="true"
                className="h-full w-full"
                style={getSlideImgStyle(prevSlide)}
              />
            </div>
          )}

          {/* Animated active slide */}
          <div
            key={`${activeSlide.id || activeIdx}-${activeIdx}-${transition}`}
            className={`absolute inset-0 h-full w-full overflow-hidden ${
              prevSlide || transition === 'ken-burns' ? slideAnimClass : ''
            }`}
          >
            <img
              src={activeSlide.url}
              alt={activeSlide.caption || 'Gallery photo'}
              loading={interactive ? 'eager' : 'lazy'}
              decoding="async"
              className="h-full w-full"
              style={getSlideImgStyle(activeSlide)}
            />
          </div>

          {activeSlide.caption && (
            <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/60 to-transparent px-4 py-3 text-xs text-white">
              {activeSlide.caption}
            </div>
          )}
          {showArrows && images.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={(e) => {
                  e.stopPropagation();
                  goToSlide((activeIdx - 1 + images.length) % images.length, -1);
                }}
                className="absolute left-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/85 p-1.5 text-stone-800 shadow hover:bg-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={(e) => {
                  e.stopPropagation();
                  goToSlide((activeIdx + 1) % images.length, 1);
                }}
                className="absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/85 p-1.5 text-stone-800 shadow hover:bg-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          )}
          {autoplay && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPaused((p) => !p);
              }}
              aria-label={paused ? 'Play gallery slideshow' : 'Pause gallery slideshow'}
              className="absolute right-2 top-2 z-10 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm hover:bg-black/75"
            >
              {paused ? 'Play' : 'Pause'}
            </button>
          )}
          {showPagination && images.length > 1 && (
            <div className="absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 gap-1.5">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    goToSlide(idx, idx >= activeIdx ? 1 : -1);
                  }}
                  className="h-1.5 rounded-full transition-all"
                  style={{
                    width: idx === activeIdx ? 18 : 6,
                    backgroundColor: idx === activeIdx ? '#ffffff' : 'rgba(255,255,255,0.55)',
                  }}
                />
              ))}
            </div>
          )}
        </div>
      ) : layoutMode === 'masonry' ? (
        <div
          className="h-full w-full overflow-y-auto pr-0.5"
          style={{ columnCount: Math.max(1, Math.min(4, columns)), columnGap: gap }}
        >
          {images.map((img) => (
            <button
              key={img.id}
              type="button"
              disabled={!interactive}
              onClick={() => interactive && Boolean(props.lightbox) && setLightboxImg(img)}
              className="block w-full break-inside-avoid overflow-hidden text-left"
              style={{ borderRadius: radius, marginBottom: gap, breakInside: 'avoid' }}
            >
              <img
                src={img.url}
                alt={img.caption || 'Gallery photo'}
                loading={interactive ? 'eager' : 'lazy'}
                decoding="async"
                className="block w-full"
                style={getSlideImgStyle(img)}
              />
            </button>
          ))}
        </div>
      ) : (
        <div
          className="grid h-full w-full"
          style={{
            gridTemplateColumns: `repeat(${Math.max(1, Math.min(4, columns))}, minmax(0, 1fr))`,
            gap,
          }}
        >
          {images.map((img) => (
            <button
              key={img.id}
              type="button"
              disabled={!interactive}
              onClick={() => interactive && Boolean(props.lightbox) && setLightboxImg(img)}
              className="group relative h-full w-full overflow-hidden"
              style={{ borderRadius: radius }}
            >
              <img
                src={img.url}
                alt={img.caption || 'Gallery photo'}
                loading={interactive ? 'eager' : 'lazy'}
                decoding="async"
                className="h-full w-full transition-transform duration-300 group-hover:scale-105"
                style={getSlideImgStyle(img)}
              />
              {img.caption && (
                <span className="absolute inset-x-0 bottom-0 bg-black/45 px-2 py-1 text-[10px] text-white">
                  {img.caption}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Native <dialog> lightbox per Modern Web Guidance */}
      <dialog
        ref={lightboxRef}
        aria-label="Photo lightbox"
        {...({ closedby: 'any' } as Record<string, string>)}
        onClose={() => setLightboxImg(null)}
        className="m-auto max-w-3xl rounded-2xl border-0 bg-stone-950 p-2 text-white shadow-2xl backdrop:bg-black/75"
      >
        {lightboxImg && (
          <div className="flex flex-col gap-2">
            <img
              src={lightboxImg.url}
              alt={lightboxImg.caption || 'Enlarged photo'}
              className="max-h-[78vh] w-auto rounded-xl object-contain"
            />
            <div className="flex items-center justify-between px-2 py-1 text-xs">
              <span>{lightboxImg.caption || 'Photo'}</span>
              <button
                type="button"
                onClick={() => lightboxRef.current?.close()}
                className="rounded-lg px-3 py-1 font-medium text-white"
                style={{ backgroundColor: theme.primaryColor }}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}

function RsvpBlock({
  props,
  theme,
  textColor,
  bodyFont,
  guest,
  mode,
  wishes = [],
  onSubmitRsvp,
}: {
  props: Record<string, unknown>;
  theme: ThemeConfig;
  textColor?: string;
  bodyFont?: string;
  guest?: GuestContextInfo | null;
  mode: 'editor' | 'preview' | 'public';
  wishes?: PublicRsvpWish[];
  onSubmitRsvp?: (payload: RsvpSubmissionPayload) => Promise<void>;
}) {
  const [name, setName] = useState(guest?.displayName ?? '');
  const [attendance, setAttendance] = useState<'attending' | 'not_attending' | 'maybe'>('attending');
  const [guestCount, setGuestCount] = useState(1);
  const [message, setMessage] = useState('');
  const [customAnswer, setCustomAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localWishes, setLocalWishes] = useState<PublicRsvpWish[]>([]);

  useEffect(() => {
    if (guest?.displayName && !name) {
      setName(guest.displayName);
    }
  }, [guest?.displayName, name]);

  const maxGuests = Number(props.maxGuests ?? 4);
  const customQuestion = String(props.customQuestion ?? '');
  const showWishes = props.showWishes !== false;
  const wishesHeading = String(props.wishesHeading ?? 'Ucapan & Doa').trim() || 'Ucapan & Doa';
  const btnColor =
    typeof props.buttonColor === 'string' && props.buttonColor.trim()
      ? props.buttonColor
      : theme.primaryColor;
  const btnTextColor =
    typeof props.buttonTextColor === 'string' && props.buttonTextColor.trim()
      ? props.buttonTextColor
      : '#ffffff';
  const resolvedTextColor = textColor || theme.textColor;
  const headingColor =
    typeof props.headingColor === 'string' && props.headingColor.trim()
      ? props.headingColor
      : resolvedTextColor;
  const resolvedHeadingFont =
    typeof props.headingFont === 'string' && props.headingFont.trim()
      ? props.headingFont.trim()
      : theme.headingFont;
  const resolvedBodyFont =
    typeof props.bodyFont === 'string' && props.bodyFont.trim()
      ? props.bodyFont.trim()
      : bodyFont || theme.bodyFont;

  const namePlaceholder = String(props.namePlaceholder ?? 'Your full name') || 'Your full name';
  const attendingLabel = String(props.attendingLabel ?? 'Attending') || 'Attending';
  const maybeLabel = String(props.maybeLabel ?? 'Maybe') || 'Maybe';
  const unableLabel = String(props.unableLabel ?? 'Unable') || 'Unable';
  const guestCountLabel = String(props.guestCountLabel ?? 'Number of guests') || 'Number of guests';
  const messagePlaceholder =
    String(props.messagePlaceholder ?? 'Write a warm wish or note...') ||
    'Write a warm wish or note...';
  const submitLabel = String(props.submitLabel ?? 'Send RSVP') || 'Send RSVP';

  // Merge live wishes from server/parent with local optimistic wishes (deduplicated)
  const mergedWishes: PublicRsvpWish[] = [];
  const seenWishKey = new Set<string>();
  for (const w of [...localWishes, ...wishes]) {
    if (!w.message.trim() && !w.respondentName.trim()) continue;
    const key = `${w.respondentName.toLowerCase()}::${w.message.trim()}`;
    if (seenWishKey.has(key)) continue;
    seenWishKey.add(key);
    mergedWishes.push(w);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'editor') return;
    if (!name.trim()) {
      setError('Please enter your name.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const payload: RsvpSubmissionPayload = {
        respondentName: name.trim(),
        attendance,
        guestCount: attendance === 'not_attending' ? 0 : guestCount,
        message: message.trim(),
        customAnswers: customQuestion ? { [customQuestion]: customAnswer } : {},
      };
      if (onSubmitRsvp) {
        await onSubmitRsvp(payload);
      }
      if (payload.message || payload.respondentName) {
        setLocalWishes((prev) => [
          {
            id: `local-${Date.now()}`,
            respondentName: payload.respondentName,
            attendance: payload.attendance,
            message: payload.message,
            submittedAt: new Date().toISOString(),
          },
          ...prev,
        ]);
      }
      setMessage('');
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit RSVP');
    } finally {
      setSubmitting(false);
    }
  };

  const attendanceLabel = (status: PublicRsvpWish['attendance']) =>
    status === 'attending' ? attendingLabel : status === 'maybe' ? maybeLabel : unableLabel;

  return (
    <div
      id="rsvp"
      className="flex h-full w-full flex-col overflow-y-auto text-left"
      style={{ fontFamily: resolvedBodyFont }}
    >
      <div className="shrink-0">
        <h3
          className="text-lg font-semibold"
          style={{ fontFamily: resolvedHeadingFont, color: headingColor }}
        >
          {String(props.heading ?? 'Kindly Reply (RSVP)')}
        </h3>
        {Boolean(props.subheading) && (
          <p className="mt-0.5 text-xs opacity-75">{String(props.subheading)}</p>
        )}
      </div>

      {submitted ? (
        <div
          className="mt-3 shrink-0 rounded-xl p-4 text-center"
          style={{ backgroundColor: `${btnColor}18` }}
        >
          <p className="text-sm font-semibold">Terima kasih, {name}!</p>
          <p className="mt-1 text-xs opacity-75">
            Konfirmasi ({attendanceLabel(attendance)}) telah tersimpan.
          </p>
          <button
            type="button"
            onClick={() => setSubmitted(false)}
            className="mt-3 text-xs font-medium underline"
            style={{ color: btnColor, fontFamily: resolvedBodyFont }}
          >
            Ubah jawaban
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-3 flex shrink-0 flex-col gap-2.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={namePlaceholder}
            disabled={mode === 'editor'}
            style={{ fontFamily: resolvedBodyFont }}
            className="w-full rounded-lg border border-stone-200 bg-white/90 px-3 py-1.5 text-xs text-stone-900 outline-none focus:border-stone-400"
          />

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['attending', attendingLabel],
                ['maybe', maybeLabel],
                ['not_attending', unableLabel],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                disabled={mode === 'editor'}
                onClick={() => setAttendance(val)}
                className="rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors"
                style={{
                  borderColor: attendance === val ? btnColor : `${btnColor}44`,
                  backgroundColor: attendance === val ? btnColor : 'transparent',
                  color: attendance === val ? btnTextColor : resolvedTextColor,
                  fontFamily: resolvedBodyFont,
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {attendance !== 'not_attending' && (
            <label className="flex items-center justify-between text-xs">
              <span className="opacity-75">{guestCountLabel}</span>
              <select
                value={guestCount}
                disabled={mode === 'editor'}
                onChange={(e) => setGuestCount(Number(e.target.value))}
                style={{ fontFamily: resolvedBodyFont }}
                className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs text-stone-900"
              >
                {Array.from({ length: Math.max(1, maxGuests) }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Tamu' : 'Tamu'}
                  </option>
                ))}
              </select>
            </label>
          )}

          {customQuestion && (
            <input
              type="text"
              value={customAnswer}
              disabled={mode === 'editor'}
              onChange={(e) => setCustomAnswer(e.target.value)}
              placeholder={customQuestion}
              style={{ fontFamily: resolvedBodyFont }}
              className="w-full rounded-lg border border-stone-200 bg-white/90 px-3 py-1.5 text-xs text-stone-900 outline-none"
            />
          )}

          {Boolean(props.askMessage ?? true) && (
            <textarea
              rows={2}
              value={message}
              disabled={mode === 'editor'}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={messagePlaceholder}
              style={{ fontFamily: resolvedBodyFont }}
              className="w-full resize-none rounded-lg border border-stone-200 bg-white/90 px-3 py-1.5 text-xs text-stone-900 outline-none"
            />
          )}

          {error && <p className="text-[11px] text-rose-600">{error}</p>}

          <button
            type="submit"
            disabled={submitting || mode === 'editor'}
            className="w-full rounded-lg py-2 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-75"
            style={{ backgroundColor: btnColor, color: btnTextColor, fontFamily: resolvedBodyFont }}
          >
            {submitting ? 'Mengirim...' : submitLabel}
          </button>
        </form>
      )}

      {/* Live Guest Wishes / Comments Wall */}
      {showWishes && (
        <div
          className="mt-3.5 border-t pt-3"
          style={{ borderColor: `${btnColor}33` }}
        >
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold">
            <span style={{ fontFamily: resolvedHeadingFont, color: headingColor }}>
              {wishesHeading}
            </span>
            <span className="opacity-60">{mergedWishes.length}</span>
          </div>
          {mergedWishes.length === 0 ? (
            <p className="rounded-lg bg-black/[0.03] px-2.5 py-2 text-[11px] opacity-60">
              {mode === 'editor'
                ? 'Ucapan & komentar tamu yang masuk akan otomatis tampil di sini.'
                : 'Belum ada ucapan. Jadilah yang pertama mengirim doa & ucapan!'}
            </p>
          ) : (
            <div className="max-h-44 space-y-2 overflow-y-auto pr-0.5">
              {mergedWishes.map((w) => (
                <div
                  key={w.id}
                  className="rounded-lg border px-2.5 py-2 text-[11px]"
                  style={{
                    borderColor: `${btnColor}2e`,
                    backgroundColor: `${theme.surfaceColor}cc`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold" style={{ color: resolvedTextColor }}>
                      {w.respondentName}
                    </span>
                    <span
                      className="shrink-0 rounded-full px-1.5 py-0.5 text-[9.5px] font-medium"
                      style={{
                        backgroundColor: `${btnColor}1a`,
                        color: btnColor,
                      }}
                    >
                      {attendanceLabel(w.attendance)}
                    </span>
                  </div>
                  {w.message && (
                    <p className="mt-1 whitespace-pre-wrap leading-relaxed opacity-80">
                      {w.message}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AudioInlineBlock({
  props,
  theme,
  interactive,
}: {
  props: Record<string, unknown>;
  theme: ThemeConfig;
  interactive: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const yt = parseYouTubeUrl(String(props.youtubeUrl ?? ''));
  const audioUrl = String(props.audioUrl ?? '');

  const toggle = () => {
    if (!interactive || !audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      audioRef.current.play().then(() => setPlaying(true)).catch(() => {});
    }
  };

  return (
    <div className="flex h-full w-full items-center gap-3 px-2">
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? 'Pause audio' : 'Play audio'}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
        style={{ backgroundColor: theme.primaryColor }}
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-0.5" />}
      </button>
      <div className="min-w-0 flex-1 text-left">
        <div className="truncate text-xs font-semibold">{String(props.title ?? 'Background Music')}</div>
        <div className="truncate text-[10px] opacity-65">
          {yt.valid ? 'YouTube Audio Source' : String(props.artist ?? 'Upload MP3 / WAV or add YouTube URL')}
        </div>
      </div>
      {audioUrl && <audio ref={audioRef} src={audioUrl} loop={Boolean(props.loop ?? true)} />}
    </div>
  );
}

export function ComponentRenderer({
  component,
  theme,
  breakpoint,
  canvasDims,
  contentBounds,
  mode,
  guest,
  rsvpWishes,
  animationPlayKey = 0,
  pageIndex = 0,
  pageInView = true,
  rotation = 0,
  parentRotation = 0,
  onNavigatePage,
  onOpenCover,
  onSubmitRsvp,
}: ComponentRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textBoxRef = useRef<HTMLDivElement>(null);
  const textSpanRef = useRef<HTMLSpanElement>(null);
  const interactive = mode !== 'editor';
  const hasWaitingEntrance =
    mode !== 'editor' &&
    !pageInView &&
    component.animations.some(
      (a) => a.preset !== 'none' && (a.trigger === 'entrance' || a.trigger === 'scroll')
    );

  // Execute entrance, scroll & loop animations via WAAPI once the page scrolls into view.
  // In editor mode, keep all layers immediately visible until the user explicitly triggers Play.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || component.animations.length === 0) return;
    if (mode === 'editor' && animationPlayKey === 0) return;
    if (mode !== 'editor' && !pageInView) return;
    const running: Animation[] = [];
    for (const anim of component.animations) {
      if (anim.trigger === 'entrance' || anim.trigger === 'scroll' || anim.trigger === 'loop') {
        const a = playComponentAnimation(el, anim, parentRotation);
        if (a) running.push(a);
      }
    }
    return () => {
      running.forEach((a) => a.cancel());
    };
  }, [component.animations, animationPlayKey, mode, pageInView, parentRotation]);

  const handleTrigger = (trigger: 'hover' | 'click') => {
    const el = containerRef.current;
    if (!el) return;
    for (const anim of component.animations) {
      if (anim.trigger === trigger) {
        playComponentAnimation(el, anim, parentRotation);
      }
    }
  };

  const s = component.style;
  const typo = s.typography;
  const uniformScale = getUniformBreakpointScale(breakpoint, canvasDims, contentBounds);
  const rawDesktopSize = typo?.fontSize;
  const hasExplicitMobileFrame = Boolean(component.layout.mobile && component.layout.mobile.y !== undefined);
  const fontSize =
    breakpoint === 'mobile'
      ? typo?.mobileFontSize !== undefined && (hasExplicitMobileFrame || typo.mobileFontSize !== 28)
        ? typo.mobileFontSize
        : rawDesktopSize
          ? Math.max(8, Math.round(rawDesktopSize * uniformScale))
          : undefined
      : breakpoint === 'tablet'
        ? typo?.tabletFontSize ??
          (rawDesktopSize ? Math.max(8, Math.round(rawDesktopSize * uniformScale)) : undefined)
        : rawDesktopSize;

  const maskClass =
    s.imageMask === 'arch'
      ? 'mask-arch'
      : s.imageMask === 'circle'
        ? 'mask-circle'
        : s.imageMask === 'diamond'
          ? 'mask-diamond'
          : s.imageMask === 'pill'
            ? 'mask-pill'
            : '';

  const p = component.props;
  const isShape = component.type === 'shape';
  const isText = component.type === 'text';
  const blurVal = s.filterBlur ?? 0;
  const backdropBlurVal = s.backdropBlur ?? 0;
  const scaledPadding = isShape ? 0 : Math.round(s.padding * uniformScale);
  const scaledLetterSpacing = typo ? Number((typo.letterSpacing * uniformScale).toFixed(2)) : undefined;
  const textContent = isText ? interpolateGuestText(String(p.text ?? ''), guest) : '';

  // Cross-OS font-metric safety: iOS Safari / CoreText can render bold display numerals/words
  // slightly wider than Chrome. Never break mid-word; gently shrink font size only when a
  // single word/line actually exceeds its text box width.
  useLayoutEffect(() => {
    const box = textBoxRef.current;
    const span = textSpanRef.current;
    if (!isText || !box || !span) return;
    if (mode === 'editor' || !fontSize) {
      box.style.fontSize = '';
      return;
    }

    let cancelled = false;
    const measureAndFit = () => {
      if (cancelled || !textBoxRef.current || !textSpanRef.current) return;
      const curBox = textBoxRef.current;
      const curSpan = textSpanRef.current;
      curBox.style.fontSize = `${fontSize}px`;
      const avail = curBox.clientWidth;
      const needed = curSpan.scrollWidth;
      if (avail > 0 && needed > avail + 0.5) {
        const factor = Math.max(0.65, Math.min(1, (avail - 1) / needed));
        curBox.style.fontSize = `${Number((fontSize * factor).toFixed(2))}px`;
      }
    };

    measureAndFit();

    const fontsApi = typeof window !== 'undefined' ? window.document.fonts : undefined;
    if (fontsApi?.ready) {
      void fontsApi.ready.then(measureAndFit).catch(() => {});
    }
    const onFontsDone = () => measureAndFit();
    fontsApi?.addEventListener?.('loadingdone', onFontsDone);

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => measureAndFit())
        : null;
    ro?.observe(box);

    return () => {
      cancelled = true;
      fontsApi?.removeEventListener?.('loadingdone', onFontsDone);
      ro?.disconnect();
    };
  }, [
    isText,
    mode,
    fontSize,
    textContent,
    typo?.fontFamily,
    typo?.fontWeight,
    typo?.fontStyle,
    scaledLetterSpacing,
    breakpoint,
  ]);

  const wrapperStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    color: s.color ?? theme.textColor,
    backgroundColor: isShape ? 'transparent' : s.backgroundGradient ? undefined : s.backgroundColor,
    backgroundImage: isShape ? undefined : s.backgroundGradient || undefined,
    borderColor: isShape ? undefined : s.borderColor,
    borderWidth: isShape ? undefined : s.borderWidth ? `${s.borderWidth}px` : undefined,
    borderStyle: isShape ? undefined : s.borderWidth ? s.borderStyle : undefined,
    borderRadius: isShape ? undefined : `${s.borderRadius}px`,
    boxShadow: isShape ? undefined : s.boxShadow || undefined,
    textShadow: s.textShadow || undefined,
    opacity: hasWaitingEntrance ? 0 : s.opacity,
    filter: !isShape && blurVal > 0 ? `blur(${blurVal}px)` : undefined,
    backdropFilter: !isShape && backdropBlurVal > 0 ? `blur(${backdropBlurVal}px)` : undefined,
    mixBlendMode: s.blendMode && s.blendMode !== 'normal' ? s.blendMode : undefined,
    padding: `${scaledPadding}px`,
    fontFamily: typo?.fontFamily,
    fontSize: fontSize ? `${fontSize}px` : undefined,
    fontWeight: typo?.fontWeight,
    fontStyle: typo?.fontStyle,
    fontVariantNumeric: component.type === 'countdown' ? 'tabular-nums' : 'normal',
    lineHeight: typo?.lineHeight,
    letterSpacing: scaledLetterSpacing !== undefined ? `${scaledLetterSpacing}px` : undefined,
    textAlign: typo?.textAlign,
    textTransform: typo?.textTransform,
    textDecoration: typo?.textDecoration,
    overflow: isShape || isText ? 'visible' : 'hidden',
  };

  return (
    <div
      ref={containerRef}
      className="h-full w-full"
      onMouseEnter={() => handleTrigger('hover')}
      onClick={() => handleTrigger('click')}
    >
      <div
        style={{
          ...wrapperStyle,
          transform: rotation ? `rotate(${rotation}deg)` : undefined,
        }}
        className={`h-full w-full ${maskClass}`}
      >
      {component.type === 'text' && (
        <div
          ref={textBoxRef}
          className="flex h-full w-full items-center justify-center whitespace-pre-wrap [overflow-wrap:normal] [word-break:normal]"
        >
          <span
            ref={textSpanRef}
            className="w-full"
            style={{
              display: 'inline-block',
              transform: typo?.shearDeg ? `skewX(${-typo.shearDeg}deg)` : undefined,
            }}
          >
            {textContent}
          </span>
        </div>
      )}

      {component.type === 'image' && (() => {
        const imgZoom = typeof p.imageZoom === 'number' && p.imageZoom > 1 ? p.imageZoom : 1;
        return (
          <div className="h-full w-full overflow-hidden">
            <img
              src={String(p.src ?? '')}
              alt={String(p.alt ?? 'Invitation image')}
              loading={mode === 'public' ? 'eager' : 'lazy'}
              decoding="async"
              fetchPriority={mode === 'public' && pageIndex <= 1 ? 'high' : 'auto'}
              className="h-full w-full"
              style={{
                objectFit: s.objectFit,
                objectPosition: s.objectPosition,
                transformOrigin: s.objectPosition || 'center',
                transform: imgZoom > 1 ? `scale(${imgZoom})` : undefined,
              }}
            />
          </div>
        );
      })()}

      {component.type === 'video' && (() => {
        const yt = parseYouTubeUrl(String(p.youtubeUrl ?? ''));
        if (yt.valid && yt.embedUrl) {
          return (
            <iframe
              src={yt.embedUrl}
              title={component.name}
              className="h-full w-full border-0"
              allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          );
        }
        const src = String(p.src ?? '');
        return src ? (
          <video
            src={src}
            poster={String(p.posterUrl ?? '') || undefined}
            controls={Boolean(p.controls ?? true)}
            muted={Boolean(p.muted ?? true)}
            loop={Boolean(p.loop ?? false)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-stone-900/10 text-xs text-stone-500">
            Add MP4/WebM URL or YouTube link in inspector
          </div>
        );
      })()}

      {component.type === 'audio' && (
        <AudioInlineBlock props={p} theme={theme} interactive={interactive} />
      )}

      {component.type === 'shape' && (() => {
        const shapeKind = String(p.shapeKind ?? 'rectangle');

        // Theme-aware Vector Asset Library item (Borders, Wedding Ornaments, Floral, Watercolor)
        if (shapeKind === 'vector-asset') {
          const asset = VECTOR_ASSETS_BY_ID[String(p.assetId ?? '')];
          if (asset) {
            const primary = s.color || theme.primaryColor;
            const secondary =
              s.backgroundColor && s.backgroundColor !== 'transparent'
                ? s.backgroundColor
                : theme.secondaryColor;
            const accent = s.borderColor || theme.accentColor;
            const filters: string[] = [];
            if (s.boxShadow) {
              filters.push('drop-shadow(0 8px 16px rgba(0,0,0,0.14))');
            }
            if (blurVal > 0) filters.push(`blur(${blurVal}px)`);

            return (
              <svg
                viewBox={asset.viewBox}
                preserveAspectRatio={asset.category === 'borders' ? 'none' : 'xMidYMid meet'}
                className="h-full w-full overflow-visible"
                style={{ filter: filters.length > 0 ? filters.join(' ') : undefined }}
                dangerouslySetInnerHTML={{
                  __html: asset.renderInner({
                    primary,
                    secondary,
                    accent,
                    uid: `va-${component.id}`,
                  }),
                }}
              />
            );
          }
        }

        // Open-source Iconify SVG vector (Design Asset Hub — dynamically tinted to theme or custom color)
        if (shapeKind === 'iconify-svg' && typeof p.svgInner === 'string') {
          const tint = s.color || theme.primaryColor;
          const filters: string[] = [];
          if (s.boxShadow) {
            filters.push('drop-shadow(0 8px 16px rgba(0,0,0,0.14))');
          }
          if (blurVal > 0) filters.push(`blur(${blurVal}px)`);

          return (
            <svg
              viewBox={String(p.svgViewBox ?? '0 0 24 24')}
              preserveAspectRatio="xMidYMid meet"
              className="h-full w-full overflow-visible"
              style={{
                color: tint,
                filter: filters.length > 0 ? filters.join(' ') : undefined,
              }}
              dangerouslySetInnerHTML={{ __html: p.svgInner }}
            />
          );
        }

        // Rich Decorative Graphics (Wax Seals, Gold Foil Brushes, Watercolor Washes, Ribbons, Frames)
        if (shapeKind === 'decorative-graphic') {
          const gfx = DECORATIVE_GRAPHICS_BY_ID[String(p.graphicId ?? '')];
          if (gfx) {
            const primary = s.color || theme.primaryColor;
            const secondary =
              s.backgroundColor && s.backgroundColor !== 'transparent'
                ? s.backgroundColor
                : theme.secondaryColor;
            const accent = s.borderColor || theme.accentColor;
            const filters: string[] = [];
            if (s.boxShadow) {
              filters.push('drop-shadow(0 10px 18px rgba(0,0,0,0.16))');
            }
            if (blurVal > 0) filters.push(`blur(${blurVal}px)`);

            return (
              <svg
                viewBox={gfx.viewBox}
                preserveAspectRatio="xMidYMid meet"
                className="h-full w-full overflow-visible"
                style={{ filter: filters.length > 0 ? filters.join(' ') : undefined }}
                dangerouslySetInnerHTML={{
                  __html: gfx.renderInner({
                    primary,
                    secondary,
                    accent,
                    uid: `gfx-${component.id}`,
                  }),
                }}
              />
            );
          }
        }

        const hasStroke = s.borderWidth > 0 && s.borderStyle !== 'none';
        const stroke = hasStroke ? s.borderColor || theme.primaryColor : 'none';
        const strokeWidth = hasStroke ? Math.max(1, s.borderWidth) : 0;
        const strokeDasharray =
          !hasStroke || s.borderStyle === 'solid'
            ? undefined
            : s.borderStyle === 'dashed'
              ? `${Math.max(6, strokeWidth * 3)} ${Math.max(4, strokeWidth * 2)}`
              : `${Math.max(1.5, strokeWidth)} ${Math.max(3, strokeWidth * 2)}`;

        const svgPaths: Record<string, string> = {
          triangle: 'M 50 6 L 94 92 L 6 92 Z',
          diamond: 'M 50 4 L 96 50 L 50 96 L 4 50 Z',
          pentagon: 'M 50 5 L 95 38 L 78 92 L 22 92 L 5 38 Z',
          hexagon: 'M 26 8 L 74 8 L 96 50 L 74 92 L 26 92 L 4 50 Z',
          octagon: 'M 30 6 L 70 6 L 94 30 L 94 70 L 70 94 L 30 94 L 6 70 L 6 30 Z',
          star: 'M 50 5 L 62 36 L 95 38 L 69 59 L 78 92 L 50 73 L 22 92 L 31 59 L 5 38 L 38 36 Z',
          heart:
            'M 50 88 C 47 85 10 60 10 34 C 10 18 22 8 36 8 C 44 8 48 13 50 18 C 52 13 56 8 64 8 C 78 8 90 18 90 34 C 90 60 53 85 50 88 Z',
          blob: 'M 55 8 C 74 10 92 24 92 46 C 92 69 78 90 54 92 C 30 94 10 78 8 54 C 6 30 22 14 40 9 C 45 8 50 8 55 8 Z',
          ribbon: 'M 6 22 L 94 22 L 84 50 L 94 78 L 6 78 L 16 50 Z',
        };

        if (svgPaths[shapeKind]) {
          const gradId = `shape-grad-${component.id}`;
          const gradColors = s.backgroundGradient
            ? s.backgroundGradient.match(/#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)/g)
            : null;
          const fillVal =
            s.backgroundColor === 'transparent' && !s.backgroundGradient
              ? 'none'
              : gradColors && gradColors.length >= 2
                ? `url(#${gradId})`
                : s.backgroundColor || theme.secondaryColor;

          const filters: string[] = [];
          if (s.boxShadow) {
            if (s.boxShadow.includes('0 0 ')) {
              filters.push('drop-shadow(0 0 14px rgba(242,102,42,0.5))');
            } else if (s.boxShadow.includes('6px 6px')) {
              filters.push('drop-shadow(6px 6px 0px rgba(23,31,49,0.28))');
            } else if (s.boxShadow.includes('24px')) {
              filters.push('drop-shadow(0 16px 24px rgba(0,0,0,0.22))');
            } else {
              filters.push('drop-shadow(0 8px 16px rgba(0,0,0,0.14))');
            }
          }
          if (blurVal > 0) filters.push(`blur(${blurVal}px)`);

          return (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio={shapeKind === 'ribbon' ? 'none' : 'xMidYMid meet'}
              className="h-full w-full overflow-visible"
              style={{ filter: filters.length > 0 ? filters.join(' ') : undefined }}
            >
              {gradColors && gradColors.length >= 2 && (() => {
                const bg = s.backgroundGradient ?? '';
                const coords = bg.includes('to top')
                  ? { x1: '0%', y1: '100%', x2: '0%', y2: '0%' }
                  : bg.includes('to bottom')
                    ? { x1: '0%', y1: '0%', x2: '0%', y2: '100%' }
                    : bg.includes('to right')
                      ? { x1: '0%', y1: '0%', x2: '100%', y2: '0%' }
                      : bg.includes('to left')
                        ? { x1: '100%', y1: '0%', x2: '0%', y2: '0%' }
                        : { x1: '0%', y1: '0%', x2: '100%', y2: '100%' };
                return (
                  <defs>
                    <linearGradient id={gradId} {...coords}>
                      <stop offset="0%" stopColor={gradColors[0]} />
                      <stop offset="100%" stopColor={gradColors[gradColors.length - 1]} />
                    </linearGradient>
                  </defs>
                );
              })()}
              <path
                d={svgPaths[shapeKind]}
                fill={fillVal}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={strokeDasharray}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          );
        }

        const shapeRadius =
          shapeKind === 'circle' || shapeKind === 'oval' || shapeKind === 'pill'
            ? '9999px'
            : shapeKind === 'arch'
              ? '9999px 9999px 8px 8px'
              : `${s.borderRadius}px`;

        return (
          <div
            className="h-full w-full"
            style={{
              backgroundColor: s.backgroundGradient ? undefined : s.backgroundColor,
              backgroundImage: s.backgroundGradient || undefined,
              borderColor: hasStroke ? s.borderColor || theme.primaryColor : undefined,
              borderWidth: hasStroke ? `${s.borderWidth}px` : undefined,
              borderStyle: hasStroke ? s.borderStyle : undefined,
              borderRadius: shapeRadius,
              boxShadow: s.boxShadow || undefined,
              filter: blurVal > 0 ? `blur(${blurVal}px)` : undefined,
              backdropFilter: backdropBlurVal > 0 ? `blur(${backdropBlurVal}px)` : undefined,
            }}
          />
        );
      })()}

      {component.type === 'button' && (
        <button
          type="button"
          onClick={() => {
            if (!interactive) return;
            const href = String(p.href ?? '');
            const actionType = String(
              p.actionType ??
                (href === '#rsvp' ? 'rsvp' : isSafeHttpUrl(href) ? 'url' : 'next-page')
            );

            if (actionType === 'open-cover') {
              if (onOpenCover) {
                onOpenCover();
              } else {
                onNavigatePage?.(pageIndex + 1);
              }
            } else if (actionType === 'next-page') {
              if (pageIndex === 0 && onOpenCover) {
                onOpenCover();
              } else {
                onNavigatePage?.(pageIndex + 1);
              }
            } else if (actionType === 'prev-page') {
              onNavigatePage?.(Math.max(0, pageIndex - 1));
            } else if (actionType === 'goto-page') {
              onNavigatePage?.(Math.max(0, Number(p.targetPageIndex ?? 0)));
            } else if (actionType === 'rsvp') {
              window.document.getElementById('rsvp')?.scrollIntoView({ behavior: 'smooth' });
            } else if (actionType === 'url' && isSafeHttpUrl(href)) {
              if (p.openInNewTab === false) {
                window.location.href = href;
              } else {
                window.open(href, '_blank', 'noopener,noreferrer');
              }
            }
          }}
          className="flex h-full w-full cursor-pointer items-center justify-center font-medium transition-opacity hover:opacity-90"
        >
          {String(p.label ?? 'Button')}
        </button>
      )}

      {component.type === 'divider' && (() => {
        const variant = String(p.variant ?? 'line');
        const lineColor = s.color ?? theme.primaryColor;
        if (variant === 'dotted') {
          return (
            <div className="flex h-full w-full items-center">
              <span
                className="w-full"
                style={{ borderTop: `2px dotted ${lineColor}` }}
              />
            </div>
          );
        }
        if (variant === 'double') {
          return (
            <div className="flex h-full w-full items-center">
              <span
                className="w-full"
                style={{ borderTop: `3px double ${lineColor}` }}
              />
            </div>
          );
        }
        if (variant === 'thick') {
          return (
            <div className="flex h-full w-full items-center">
              <span
                className="h-1 w-full rounded-full"
                style={{ backgroundColor: lineColor }}
              />
            </div>
          );
        }
        return (
          <div className="flex h-full w-full items-center justify-center gap-3">
            <span className="h-px flex-1" style={{ backgroundColor: lineColor }} />
            {variant === 'ornament' && <Sparkles className="h-3.5 w-3.5 shrink-0" />}
            <span className="h-px flex-1" style={{ backgroundColor: lineColor }} />
          </div>
        );
      })()}

      {component.type === 'icon' && (() => {
        const key = String(p.iconName ?? 'sparkles') as keyof typeof ICON_MAP;
        const IconComp = ICON_MAP[key] ?? Sparkles;
        return (
          <div className="flex h-full w-full items-center justify-center">
            <IconComp className="h-full w-full" strokeWidth={Number(p.strokeWidth ?? 1.5)} />
          </div>
        );
      })()}

      {component.type === 'countdown' && <CountdownBlock props={p} theme={theme} />}

      {component.type === 'event-info' && (
        <div className="flex h-full w-full flex-col justify-center gap-2 text-left">
          <h3
            className="text-lg font-semibold"
            style={{ fontFamily: theme.headingFont }}
          >
            {String(p.title ?? 'Event Details')}
          </h3>
          <div className="flex items-center gap-2 text-xs">
            <Calendar className="h-3.5 w-3.5 shrink-0" style={{ color: theme.primaryColor }} />
            <span>{String(p.dateText ?? '')}</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Clock className="h-3.5 w-3.5 shrink-0" style={{ color: theme.primaryColor }} />
            <span>{String(p.timeText ?? '')}</span>
          </div>
          <div className="flex items-start gap-2 text-xs">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: theme.primaryColor }} />
            <div>
              <div className="font-medium">{String(p.venueName ?? '')}</div>
              <div className="opacity-70">{String(p.address ?? '')}</div>
            </div>
          </div>
          {Boolean(p.dressCode) && (
            <div className="mt-1 text-[11px] opacity-75">
              Dress code: <span className="font-medium">{String(p.dressCode)}</span>
            </div>
          )}
        </div>
      )}

      {component.type === 'map' && (() => {
        const lat = Number.isFinite(Number(p.latitude)) ? Number(p.latitude) : -8.5069;
        const lng = Number.isFinite(Number(p.longitude)) ? Number(p.longitude) : 115.2625;
        const zoom = Math.max(10, Math.min(19, Number.isFinite(Number(p.zoom)) ? Number(p.zoom) : 15));
        const mapsUrl = String(p.mapsUrl || `https://maps.google.com/?q=${lat},${lng}`);
        const mapProvider = p.mapProvider === 'osm' ? 'osm' : 'google';
        const showFooter = p.showFooter !== false;
        const buttonLabel = String(p.buttonLabel ?? 'Directions').trim() || 'Directions';
        const buttonColor = typeof p.buttonColor === 'string' && p.buttonColor ? p.buttonColor : theme.primaryColor;
        const delta = Math.max(0.002, 0.01 * Math.pow(2, 15 - zoom));
        const bbox = `${lng - delta},${lat - delta},${lng + delta},${lat + delta}`;
        const embedSrc =
          mapProvider === 'osm'
            ? `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`
            : `https://maps.google.com/maps?q=${lat},${lng}&z=${zoom}&hl=id&output=embed`;
        return (
          <div className="flex h-full w-full flex-col overflow-hidden">
            <div className="relative flex-1 bg-stone-100">
              <iframe
                title={`Map for ${String(p.venueName ?? 'Venue')}`}
                src={embedSrc}
                className={`h-full w-full border-0 ${interactive ? '' : 'pointer-events-none'}`}
                loading={mode === 'public' ? 'eager' : 'lazy'}
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
            {showFooter && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                <div className="min-w-0">
                  <div className="truncate font-semibold">{String(p.venueName ?? 'Venue')}</div>
                  <div className="truncate text-[11px] opacity-70">{String(p.address ?? '')}</div>
                </div>
                {isSafeHttpUrl(mapsUrl) && (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => !interactive && e.preventDefault()}
                    className="shrink-0 rounded-full px-3 py-1 text-[11px] font-medium text-white"
                    style={{ backgroundColor: buttonColor }}
                  >
                    {buttonLabel}
                  </a>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {component.type === 'calendar' && (
        <button
          type="button"
          onClick={() => interactive && downloadIcsFile(p)}
          className="flex h-full w-full items-center justify-center gap-2 text-xs font-semibold transition-opacity hover:opacity-85"
        >
          <Calendar className="h-4 w-4" />
          <span>{String(p.label ?? 'Add to Calendar')}</span>
        </button>
      )}

      {component.type === 'rsvp' && (
        <RsvpBlock
          props={p}
          theme={theme}
          textColor={s.color}
          bodyFont={s.typography?.fontFamily}
          guest={guest}
          mode={mode}
          wishes={rsvpWishes}
          onSubmitRsvp={onSubmitRsvp}
        />
      )}

      {component.type === 'couple-profile' && (
        <div className="grid h-full w-full grid-cols-1 items-center gap-4 sm:grid-cols-2">
          {[
            {
              name: String(p.personOneName ?? ''),
              sub: String(p.personOneSubtitle ?? ''),
              photo: String(p.personOnePhoto ?? ''),
            },
            {
              name: String(p.personTwoName ?? ''),
              sub: String(p.personTwoSubtitle ?? ''),
              photo: String(p.personTwoPhoto ?? ''),
            },
          ].map((person, i) => (
            <div key={i} className="flex flex-col items-center text-center">
              {person.photo && (
                <img
                  src={person.photo}
                  alt={person.name}
                  loading="lazy"
                  className="h-20 w-20 rounded-full object-cover ring-2"
                  style={{ borderColor: theme.secondaryColor }}
                />
              )}
              <div
                className="mt-2.5 text-lg font-semibold"
                style={{ fontFamily: theme.headingFont }}
              >
                {person.name}
              </div>
              <div className="mt-0.5 text-[11px] opacity-70">{person.sub}</div>
            </div>
          ))}
        </div>
      )}

      {component.type === 'gallery' && (
        <GalleryBlock props={p} theme={theme} interactive={interactive} />
      )}

      {component.type === 'slider' && (
        <GalleryBlock
          props={{
            ...p,
            layoutMode: 'carousel',
            images: Array.isArray(p.slides) ? p.slides : [],
          }}
          theme={theme}
          interactive={interactive}
        />
      )}

      {component.type === 'banner' && (
        <div className="relative flex h-full w-full flex-col items-center justify-center text-center">
          {Boolean(p.imageUrl) && (
            <img
              src={String(p.imageUrl)}
              alt={String(p.title ?? 'Banner')}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              backgroundColor: '#000000',
              opacity: Number(p.overlayOpacity ?? 0.4),
            }}
          />
          <div className="relative z-10 px-6 text-white">
            {Boolean(p.eyebrow) && (
              <div className="text-[11px] font-semibold uppercase tracking-[0.25em] opacity-90">
                {String(p.eyebrow)}
              </div>
            )}
            <h2
              className="mt-2 text-3xl font-semibold sm:text-5xl"
              style={{ fontFamily: theme.headingFont }}
            >
              {String(p.title ?? '')}
            </h2>
            {Boolean(p.subtitle) && <p className="mt-2 text-xs opacity-90 sm:text-sm">{String(p.subtitle)}</p>}
          </div>
        </div>
      )}

      {component.type === 'navigation' && (
        <nav
          aria-label="Invitation sections"
          className="flex h-full w-full items-center justify-center gap-4 px-4"
        >
          {(
            (Array.isArray(p.items) ? p.items : []) as Array<{
              label: string;
              pageIndex: number;
            }>
          ).map((item, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => interactive && onNavigatePage?.(item.pageIndex)}
              className="text-xs font-medium transition-opacity hover:opacity-70"
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}

      {component.type === 'custom-html' && (
        <iframe
          title={`Sandboxed custom HTML: ${component.name}`}
          sandbox=""
          srcDoc={sanitizeCustomHtmlForSandbox(String(p.html ?? ''))}
          className="h-full w-full border-0 bg-transparent"
        />
      )}

      {component.type === 'reusable-block' && (
        <div className="flex h-full w-full flex-col justify-center text-center">
          {Boolean(p.badge) && (
            <span
              className="text-[10px] font-semibold uppercase tracking-widest"
              style={{ color: theme.primaryColor }}
            >
              {String(p.badge)}
            </span>
          )}
          <h4 className="mt-1 text-base font-semibold" style={{ fontFamily: theme.headingFont }}>
            {String(p.title ?? '')}
          </h4>
          <p className="mt-1 text-xs opacity-75">{String(p.body ?? '')}</p>
        </div>
      )}
      </div>
    </div>
  );
}
