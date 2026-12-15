import { useEffect, useState } from 'react';
import { Check, CopyCheck, Lock, LockOpen, Play, Sparkles } from 'lucide-react';
import type { CoverGateAnimation, InvitationPage } from '../../core/document/schema';
import {
  COVER_GATE_ANIMATIONS,
  getCoverGateOverlayStyle,
} from '../../core/animation/coverGate';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { useEditorStore } from './editorStore';

const TRANSITION_OPTIONS: Array<{
  value: InvitationPage['transition'];
  label: string;
  desc: string;
}> = [
  { value: 'none', label: 'None', desc: 'Langsung tanpa transisi' },
  { value: 'fade', label: 'Fade', desc: 'Muncul perlahan halus' },
  { value: 'slide-up', label: 'Slide Up', desc: 'Geser naik dari bawah' },
  { value: 'slide-down', label: 'Slide Down', desc: 'Geser turun dari atas' },
  { value: 'slide-left', label: 'Slide Left', desc: 'Geser masuk dari kanan' },
  { value: 'slide-right', label: 'Slide Right', desc: 'Geser masuk dari kiri' },
  { value: 'zoom', label: 'Zoom', desc: 'Membesar lembut ke tengah' },
  { value: 'blur', label: 'Blur Reveal', desc: 'Fokus lembut dari buram' },
  { value: 'flip', label: '3D Flip', desc: 'Putaran kartu elegan' },
];

const EASING_OPTIONS: Array<{ label: string; value: string }> = [
  { label: 'Smooth Out (Default)', value: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  { label: 'Ease In Out', value: 'cubic-bezier(0.4, 0, 0.2, 1)' },
  { label: 'Gentle Spring', value: 'cubic-bezier(0.34, 1.4, 0.64, 1)' },
  { label: 'Cinematic Slow', value: 'cubic-bezier(0.16, 1, 0.3, 1)' },
  { label: 'Linear', value: 'linear' },
];

interface PageTransitionModalProps {
  pageId: string | null;
  initialTab?: 'transition' | 'cover-gate';
  onClose: () => void;
}

export function PageTransitionModal({
  pageId,
  initialTab = 'transition',
  onClose,
}: PageTransitionModalProps) {
  const {
    document,
    setActivePage,
    updatePageTransitionConfig,
    updateCoverGateConfig,
    applyPageTransitionToAll,
    triggerPageTransitionPreview,
  } = useEditorStore();
  const [activeTab, setActiveTab] = useState<'cover-gate' | 'transition'>(initialTab);
  const [previewKey, setPreviewKey] = useState(0);
  const [coverDemoOpened, setCoverDemoOpened] = useState(false);
  const [appliedAllNotice, setAppliedAllNotice] = useState(false);

  const page =
    document && pageId
      ? document.pages.find((p) => p.id === pageId) ?? null
      : null;
  const pageIndex =
    document && page ? Math.max(0, document.pages.findIndex((p) => p.id === page.id)) : 0;
  const isCoverPage = pageIndex === 0;

  useEffect(() => {
    if (pageId) {
      setActiveTab(isCoverPage ? initialTab : 'transition');
      setCoverDemoOpened(false);
    }
  }, [pageId, initialTab, isCoverPage]);

  if (!document || !page) {
    return (
      <ModalDialog open={false} onClose={onClose} title="Page Transition Editor">
        <div />
      </ModalDialog>
    );
  }

  const durationMs = page.transitionDurationMs ?? 520;
  const delayMs = page.transitionDelayMs ?? 0;
  const easing = page.transitionEasing ?? 'cubic-bezier(0.22, 1, 0.36, 1)';

  const coverEnabled = Boolean(document.publish.coverGateEnabled);
  const coverAnim: CoverGateAnimation = document.publish.coverGateAnimation ?? 'slide-up';
  const coverDurationMs = document.publish.coverGateDurationMs ?? 750;
  const coverEasing = document.publish.coverGateEasing ?? 'cubic-bezier(0.22, 1, 0.36, 1)';

  const replayCoverDemo = () => {
    setCoverDemoOpened(false);
    window.setTimeout(() => {
      setCoverDemoOpened(true);
    }, 60);
    window.setTimeout(() => {
      setCoverDemoOpened(false);
    }, coverDurationMs + 950);
  };

  const updateTransition = (
    patch: Partial<
      Pick<
        InvitationPage,
        'transition' | 'transitionDurationMs' | 'transitionDelayMs' | 'transitionEasing'
      >
    >
  ) => {
    setActivePage(page.id);
    updatePageTransitionConfig(patch);
    setPreviewKey((k) => k + 1);
    triggerPageTransitionPreview();
  };

  const handleApplyAll = () => {
    setActivePage(page.id);
    applyPageTransitionToAll();
    triggerPageTransitionPreview();
    setAppliedAllNotice(true);
    window.setTimeout(() => setAppliedAllNotice(false), 1800);
  };

  const transitionClass =
    page.transition !== 'none' ? `page-transition-${page.transition}` : '';
  const previewStyle = {
    '--page-tr-dur': `${durationMs}ms`,
    '--page-tr-delay': `${delayMs}ms`,
    '--page-tr-ease': easing,
  } as React.CSSProperties;

  return (
    <ModalDialog
      open={Boolean(pageId)}
      onClose={onClose}
      title={activeTab === 'cover-gate' && isCoverPage ? 'Cover Gate & Animasi Buka Sampul' : 'Page Transition Editor'}
      subtitle={`Page ${pageIndex + 1} · ${page.name}`}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        {/* Switcher tabs on Page 1: Cover Gate Animation vs Page Transition */}
        {isCoverPage && (
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--card-2)] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('cover-gate')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
                activeTab === 'cover-gate'
                  ? 'bg-[var(--card)] text-[var(--ink)] shadow-xs'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              {coverEnabled ? <Lock className="h-3.5 w-3.5 text-[var(--accent)]" /> : <LockOpen className="h-3.5 w-3.5" />}
              <span>Animasi Cover Gate</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('transition')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
                activeTab === 'transition'
                  ? 'bg-[var(--card)] text-[var(--ink)] shadow-xs'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Transisi Halaman</span>
            </button>
          </div>
        )}

        {/* TAB A: COVER GATE ANIMATION (Page 1 only) */}
        {isCoverPage && activeTab === 'cover-gate' ? (
          <div className="space-y-4">
            {/* Enable/Disable Cover Gate Toggle */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card-2)]/60 px-4 py-3">
              <div>
                <div className="text-xs font-semibold text-[var(--ink)]">
                  Aktifkan Cover Gate (Kunci Scroll di Page 1)
                </div>
                <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                  Tamu melihat sampul depan dulu sampai menekan tombol Buka Undangan.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={coverEnabled}
                onClick={() => updateCoverGateConfig({ coverGateEnabled: !coverEnabled })}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  coverEnabled ? 'bg-[var(--accent)]' : 'bg-[var(--line-2)]'
                }`}
              >
                <span
                  className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform ${
                    coverEnabled ? 'translate-x-5.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Live Cover Gate Open Preview Stage */}
            <div className="relative flex h-40 items-center justify-center overflow-hidden rounded-[18px] border border-[var(--line)] bg-[var(--bg)] px-6">
              <div className="relative h-28 w-48 overflow-hidden rounded-[14px] border border-[var(--line-2)] shadow-md">
                {/* Underlying Page 2 */}
                <div
                  className="flex h-full w-full flex-col items-center justify-center gap-1"
                  style={{
                    backgroundColor: document.theme.surfaceColor,
                    color: document.theme.textColor,
                  }}
                >
                  <span className="text-[10px] font-semibold uppercase tracking-widest opacity-60">
                    Isi Undangan
                  </span>
                  <span className="text-xs font-bold">
                    {document.pages[1]?.name ?? 'Page 2'}
                  </span>
                </div>

                {/* Animated Cover Gate Overlay */}
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center gap-1.5"
                  style={{
                    backgroundColor:
                      page.background.type === 'color'
                        ? page.background.color
                        : document.theme.primaryColor,
                    color: document.theme.textColor,
                    ...getCoverGateOverlayStyle(
                      coverAnim,
                      coverDemoOpened,
                      coverDurationMs,
                      coverEasing
                    ),
                  }}
                >
                  <Lock className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span className="text-xs font-semibold">{page.name}</span>
                  <span className="rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[9.5px] font-semibold text-white">
                    Buka Undangan
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={replayCoverDemo}
                className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--line-2)] bg-[var(--card)] px-3 py-1 text-[11px] font-semibold text-[var(--ink)] shadow-xs transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <Play className="h-3 w-3" />
                <span>Tes Buka</span>
              </button>
            </div>

            {/* 8 Cover Gate Animation Presets */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                Pilih Animasi Buka Sampul
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {COVER_GATE_ANIMATIONS.map((opt) => {
                  const active = coverAnim === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        updateCoverGateConfig({
                          coverGateEnabled: true,
                          coverGateAnimation: opt.value,
                        });
                        replayCoverDemo();
                      }}
                      className={`flex flex-col items-start rounded-xl border px-2.5 py-2 text-left transition ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] shadow-xs'
                          : 'border-[var(--line)] bg-[var(--card-2)]/60 text-[var(--ink)] hover:border-[var(--accent)]/50 hover:bg-[var(--card-2)]'
                      }`}
                    >
                      <span className="text-[11.5px] font-semibold">{opt.label}</span>
                      <span className="mt-0.5 text-[9.5px] leading-snug text-[var(--muted)]">
                        {opt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Duration & Easing */}
            <div className="grid grid-cols-1 gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--card-2)]/50 p-3.5 sm:grid-cols-2">
              <label className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--ink-2)]">Durasi Buka</span>
                  <span className="font-mono text-[11px] font-semibold text-[var(--ink)]">
                    {coverDurationMs} ms
                  </span>
                </div>
                <input
                  type="range"
                  min={300}
                  max={1800}
                  step={50}
                  value={coverDurationMs}
                  onChange={(e) =>
                    updateCoverGateConfig({ coverGateDurationMs: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--accent)]"
                />
              </label>

              <label className="space-y-1 text-[11px]">
                <span className="font-semibold text-[var(--ink-2)]">Easing Curve</span>
                <select
                  value={coverEasing}
                  onChange={(e) => updateCoverGateConfig({ coverGateEasing: e.target.value })}
                  className="mt-0.5 w-full rounded-xl border border-[var(--line-2)] bg-[var(--card)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink)] outline-none focus:border-[var(--accent)]"
                >
                  {EASING_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:brightness-95"
              >
                Selesai
              </button>
            </div>
          </div>
        ) : (
          /* TAB B: PAGE TRANSITION EDITOR */
          <div className="space-y-5">
            {/* Live Transition Preview Stage */}
            <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-[18px] border border-[var(--line)] bg-[var(--bg)] px-6">
              <div
                key={`${page.transition}-${durationMs}-${delayMs}-${easing}-${previewKey}`}
                className={`flex h-24 w-44 flex-col items-center justify-center gap-1 rounded-[14px] border border-[var(--line-2)] shadow-md ${transitionClass}`}
                style={{
                  ...previewStyle,
                  backgroundColor:
                    page.background.type === 'color'
                      ? page.background.color
                      : document.theme.backgroundColor,
                  color: document.theme.textColor,
                }}
              >
                <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                <span className="text-xs font-semibold">{page.name}</span>
                <span className="text-[10px] opacity-65">
                  {TRANSITION_OPTIONS.find((t) => t.value === page.transition)?.label ??
                    page.transition}{' '}
                  · {durationMs}ms
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPreviewKey((k) => k + 1);
                  triggerPageTransitionPreview();
                }}
                className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--line-2)] bg-[var(--card)] px-3 py-1 text-[11px] font-semibold text-[var(--ink)] shadow-xs transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <Play className="h-3 w-3" />
                <span>Replay</span>
              </button>
            </div>

            {/* Transition Presets Grid */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                Efek Transisi Halaman
              </div>
              <div className="grid grid-cols-3 gap-2">
                {TRANSITION_OPTIONS.map((opt) => {
                  const active = page.transition === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => updateTransition({ transition: opt.value })}
                      className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] shadow-xs'
                          : 'border-[var(--line)] bg-[var(--card-2)]/60 text-[var(--ink)] hover:border-[var(--accent)]/50 hover:bg-[var(--card-2)]'
                      }`}
                    >
                      <span className="text-xs font-semibold">{opt.label}</span>
                      <span className="mt-0.5 text-[10px] text-[var(--muted)]">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Timing & Easing Controls */}
            <div className="grid grid-cols-1 gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--card-2)]/50 p-3.5 sm:grid-cols-2">
              <label className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--ink-2)]">Durasi</span>
                  <span className="font-mono text-[11px] font-semibold text-[var(--ink)]">
                    {durationMs} ms
                  </span>
                </div>
                <input
                  type="range"
                  min={150}
                  max={2000}
                  step={50}
                  value={durationMs}
                  onChange={(e) =>
                    updateTransition({ transitionDurationMs: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--accent)]"
                />
              </label>

              <label className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--ink-2)]">Delay</span>
                  <span className="font-mono text-[11px] font-semibold text-[var(--ink)]">
                    {delayMs} ms
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1500}
                  step={50}
                  value={delayMs}
                  onChange={(e) =>
                    updateTransition({ transitionDelayMs: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--accent)]"
                />
              </label>

              <label className="space-y-1 text-[11px] sm:col-span-2">
                <span className="font-semibold text-[var(--ink-2)]">Easing Curve</span>
                <select
                  value={easing}
                  onChange={(e) => updateTransition({ transitionEasing: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[var(--line-2)] bg-[var(--card)] px-3 py-2 text-xs font-medium text-[var(--ink)] outline-none focus:border-[var(--accent)]"
                >
                  {EASING_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleApplyAll}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-2)] bg-[var(--card)] px-3.5 py-2 text-xs font-semibold text-[var(--ink)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                {appliedAllNotice ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Diterapkan ke Semua Halaman</span>
                  </>
                ) : (
                  <>
                    <CopyCheck className="h-3.5 w-3.5" />
                    <span>Terapkan ke Semua Halaman</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:brightness-95"
              >
                Selesai
              </button>
            </div>
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
