import { useEffect, useMemo, useState } from 'react';
import {
  AlignCenter,
  AlignHorizontalDistributeCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalDistributeCenter,
  Laptop,
  Loader2,
  Monitor,
  Paintbrush,
  Play,
  RotateCcw,
  Smartphone,
  Sparkles,
  Tablet,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type { BlendMode } from '../../core/document/schema';
import { getPageContentBounds, GOOGLE_FONT_CATALOG, resolveFrame } from '../../core/document/defaults';
import { ANIMATION_PRESET_LABELS } from '../../core/animation/engine';
import { BLEND_MODE_OPTIONS } from '../../services/aiBackgroundRemover';
import { buildCustomTextGlow, TEXT_EFFECT_PRESETS } from './textEffects';
import { repository } from '../../services/repository';
import { useAuthStore } from '../../services/authStore';
import { useEditorStore } from './editorStore';
import { FontPickerModal, type SyncedFontItem } from './FontPickerModal';
import { MediaSlideManager, type SlidePhotoItem } from './MediaSlideManager';
import { MapSettingsPanel } from './MapSettingsPanel';

type FadeMaskDirection = 'to top' | 'to bottom' | 'to right' | 'to left' | 'edges' | 'vignette';

function hexToRgbTriplet(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbTripletToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function buildFadeMaskGradient(opts: {
  hex: string;
  opacity: number;
  spread: number;
  direction: FadeMaskDirection;
}): string {
  const [r, g, b] = hexToRgbTriplet(opts.hex);
  const a = Number(Math.max(0.05, Math.min(1, opts.opacity)).toFixed(2));
  const sp = Math.max(20, Math.min(100, Math.round(opts.spread)));
  const solid = `rgba(${r}, ${g}, ${b}, ${a})`;
  const clear = `rgba(${r}, ${g}, ${b}, 0)`;

  if (opts.direction === 'vignette') {
    const innerStop = Math.max(5, 100 - sp);
    return `radial-gradient(circle, ${clear} ${innerStop}%, ${solid} 100%)`;
  }
  if (opts.direction === 'edges') {
    const edgeStop = Math.max(10, Math.min(48, Math.round(sp / 2)));
    return `linear-gradient(to bottom, ${solid} 0%, ${clear} ${edgeStop}%, ${clear} ${100 - edgeStop}%, ${solid} 100%)`;
  }
  return `linear-gradient(${opts.direction}, ${solid} 0%, ${clear} ${sp}%)`;
}

function isFadeMaskGradient(grad?: string): boolean {
  if (!grad) return false;
  return /rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*0(?:\.0+)?\s*\)/.test(grad);
}

function parseFadeMaskGradient(grad?: string): {
  hex: string;
  opacity: number;
  spread: number;
  direction: FadeMaskDirection;
} {
  const fallback = {
    hex: '#000000',
    opacity: 0.85,
    spread: 85,
    direction: 'to top' as FadeMaskDirection,
  };
  if (!grad) return fallback;

  const rgbaMatches = [
    ...grad.matchAll(/rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)/g),
  ];
  const nonZero = rgbaMatches.find((m) => Number(m[4]) > 0) ?? rgbaMatches[0];
  const hex = nonZero
    ? rgbTripletToHex(Number(nonZero[1]), Number(nonZero[2]), Number(nonZero[3]))
    : fallback.hex;
  const opacity = nonZero && Number(nonZero[4]) > 0 ? Number(nonZero[4]) : fallback.opacity;

  let direction: FadeMaskDirection = 'to top';
  let spread = 85;
  if (grad.startsWith('radial-gradient')) {
    direction = 'vignette';
    const pct = grad.match(/(\d+)%/);
    if (pct) spread = Math.max(20, Math.min(100, 100 - Number(pct[1])));
  } else if (rgbaMatches.length >= 4) {
    direction = 'edges';
    const pcts = [...grad.matchAll(/(\d+)%/g)].map((m) => Number(m[1]));
    if (pcts[1]) spread = Math.max(20, Math.min(100, pcts[1] * 2));
  } else {
    if (grad.includes('to bottom')) direction = 'to bottom';
    else if (grad.includes('to right')) direction = 'to right';
    else if (grad.includes('to left')) direction = 'to left';
    else direction = 'to top';
    const pcts = [...grad.matchAll(/(\d+)%/g)].map((m) => Number(m[1]));
    if (pcts.length >= 2) spread = Math.max(20, Math.min(100, pcts[pcts.length - 1]));
  }

  return { hex, opacity, spread, direction };
}

export function InspectorContent() {
  const { user } = useAuthStore();
  const {
    document,
    activePageId,
    selectedIds,
    breakpoint,
    setSelectedIds,
    updateComponent,
    updateComponentFrame,
    setComponentBreakpointVisibility,
    pushSnapshot,
    alignSelected,
    distributeSelected,
    groupSelected,
    ungroupSelected,
    triggerReplay,
    openAnimationsPanel,
    addCustomFont,
    aiProcessing,
    runAiBackgroundRemoval,
    restoreOriginalImage,
    openCutoutRefiner,
  } = useEditorStore();

  const [syncedFonts, setSyncedFonts] = useState<SyncedFontItem[]>([]);
  const [fontModal, setFontModal] = useState<{
    open: boolean;
    tab: 'upload' | 'local';
    target: 'single' | 'group' | 'rsvp-heading' | 'rsvp-body';
  }>({ open: false, tab: 'upload', target: 'single' });

  useEffect(() => {
    if (!user) return;
    let active = true;
    repository
      .listCustomFonts(user)
      .then((list) => {
        if (active) setSyncedFonts(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  // Inject @font-face for account-level synced fonts so they preview in editor immediately
  useEffect(() => {
    const styleId = 'mendaraa-synced-account-fonts';
    let el = window.document.getElementById(styleId) as HTMLStyleElement | null;
    if (syncedFonts.length === 0) {
      el?.remove();
      return;
    }
    if (!el) {
      el = window.document.createElement('style');
      el.id = styleId;
      window.document.head.appendChild(el);
    }
    const fmt: Record<SyncedFontItem['format'], string> = {
      woff2: 'woff2',
      woff: 'woff',
      ttf: 'truetype',
      otf: 'opentype',
    };
    el.textContent = syncedFonts
      .map(
        (f) =>
          `@font-face { font-family: "${f.familyName.replace(/"/g, '')}"; src: url("${f.url}") format("${fmt[f.format]}"); font-weight: ${f.weight}; font-style: ${f.style}; font-display: swap; }`
      )
      .join('\n');
  }, [syncedFonts]);

  const customFontFamilies = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const f of [...(document?.customFonts ?? []), ...syncedFonts]) {
      const key = f.familyName.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(f.familyName);
      }
    }
    return list;
  }, [document?.customFonts, syncedFonts]);

  const ensureFontAttachedToDocument = (familyName: string) => {
    if (!document) return;
    const existsInDoc = document.customFonts.some(
      (f) => f.familyName.toLowerCase() === familyName.toLowerCase()
    );
    if (existsInDoc) return;
    const synced = syncedFonts.find(
      (f) => f.familyName.toLowerCase() === familyName.toLowerCase()
    );
    if (synced) {
      addCustomFont({
        id: synced.id,
        familyName: synced.familyName,
        format: synced.format,
        url: synced.url,
        weight: synced.weight,
        style: synced.style,
      });
    }
  };

  if (!document || selectedIds.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center text-[var(--muted)]">
        <p className="font-semibold text-[var(--ink-2)]">No object selected</p>
        <p className="mt-1 text-[11px]">
          Click any element on the canvas to edit its layout, typography, styles, and animations.
        </p>
      </div>
    );
  }
  const page = document.pages.find((p) => p.id === activePageId);
  if (!page) return null;

  const selected =
    selectedIds.length === 1
      ? page.components.find((c) => c.id === selectedIds[0]) ?? null
      : null;

  return (
    <div>
      {selectedIds.length > 1 && (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[var(--ink)]">
              {selectedIds.length} Layers Selected
            </h3>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              aria-label="Close inspector"
              className="rounded-full p-1 text-[var(--muted)] hover:bg-[var(--card-2)] hover:text-[var(--ink)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
              Align & Distribute
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => alignSelected('left')}
                className="rounded-lg border border-stone-200 py-1.5 hover:bg-stone-50"
              >
                Left
              </button>
              <button
                type="button"
                onClick={() => alignSelected('center-h')}
                className="rounded-lg border border-stone-200 py-1.5 hover:bg-stone-50"
              >
                Center H
              </button>
              <button
                type="button"
                onClick={() => alignSelected('right')}
                className="rounded-lg border border-stone-200 py-1.5 hover:bg-stone-50"
              >
                Right
              </button>
              <button
                type="button"
                onClick={() => alignSelected('top')}
                className="rounded-lg border border-stone-200 py-1.5 hover:bg-stone-50"
              >
                Top
              </button>
              <button
                type="button"
                onClick={() => alignSelected('center-v')}
                className="rounded-lg border border-stone-200 py-1.5 hover:bg-stone-50"
              >
                Middle V
              </button>
              <button
                type="button"
                onClick={() => alignSelected('bottom')}
                className="rounded-lg border border-stone-200 py-1.5 hover:bg-stone-50"
              >
                Bottom
              </button>
            </div>

            {selectedIds.length >= 3 && (
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => distributeSelected('horizontal')}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-200 py-1.5 hover:bg-stone-50"
                >
                  <AlignHorizontalDistributeCenter className="h-3.5 w-3.5" />
                  <span>Distribute H</span>
                </button>
                <button
                  type="button"
                  onClick={() => distributeSelected('vertical')}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-200 py-1.5 hover:bg-stone-50"
                >
                  <AlignVerticalDistributeCenter className="h-3.5 w-3.5" />
                  <span>Distribute V</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex gap-2 border-t border-stone-100 pt-3">
            <button
              type="button"
              onClick={groupSelected}
              className="flex-1 rounded-lg bg-stone-900 py-2 font-medium text-white hover:bg-stone-800"
            >
              Group Layers
            </button>
            <button
              type="button"
              onClick={ungroupSelected}
              className="flex-1 rounded-lg border border-stone-200 py-2 font-medium text-stone-700 hover:bg-stone-50"
            >
              Ungroup
            </button>
          </div>

          <div className="space-y-2 border-t border-stone-100 pt-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
              Group Animation
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={openAnimationsPanel}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] py-2 text-[11px] font-semibold text-[var(--accent-ink)] transition-all hover:bg-[var(--accent-hi)] active:scale-95"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>Animate Group</span>
              </button>
              <button
                type="button"
                onClick={triggerReplay}
                title="Play group animation"
                className="inline-flex items-center justify-center rounded-lg border border-stone-200 px-3 py-2 text-stone-700 hover:bg-stone-50 active:scale-95"
              >
                <Play className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Group Typography & Color Controls */}
          {(() => {
            const selectedComps = page.components.filter((c) => selectedIds.includes(c.id));
            const textLikeComps = selectedComps.filter(
              (c) => c.type === 'text' || c.type === 'button' || Boolean(c.style.typography)
            );
            const firstColored =
              textLikeComps[0] ??
              selectedComps.find((c) => c.style.color) ??
              selectedComps[0];
            const currentColor = firstColored?.style.color ?? document.theme.textColor;
            const currentFont = textLikeComps[0]?.style.typography?.fontFamily ?? '';
            const currentOpacity = selectedComps[0]?.style.opacity ?? 1;

            const applyGroupTextColor = (hex: string) => {
              pushSnapshot();
              for (const cmp of selectedComps) {
                const usesForeground =
                  cmp.type === 'text' ||
                  cmp.type === 'button' ||
                  cmp.type === 'icon' ||
                  cmp.type === 'divider' ||
                  Boolean(cmp.style.typography) ||
                  (cmp.type === 'shape' &&
                    (cmp.props.shapeKind === 'vector-asset' ||
                      cmp.props.shapeKind === 'iconify-svg' ||
                      cmp.props.shapeKind === 'decorative-graphic'));
                if (usesForeground) {
                  updateComponent(
                    cmp.id,
                    (c) => ({ ...c, style: { ...c.style, color: hex } }),
                    false
                  );
                }
              }
            };

            const applyGroupFont = (fontFamily: string) => {
              if (!fontFamily || textLikeComps.length === 0) return;
              ensureFontAttachedToDocument(fontFamily);
              pushSnapshot();
              for (const cmp of textLikeComps) {
                updateComponent(
                  cmp.id,
                  (c) => ({
                    ...c,
                    style: {
                      ...c.style,
                      typography: {
                        fontSize: c.style.typography?.fontSize ?? 16,
                        fontWeight: c.style.typography?.fontWeight ?? 400,
                        lineHeight: c.style.typography?.lineHeight ?? 1.4,
                        letterSpacing: c.style.typography?.letterSpacing ?? 0,
                        textAlign: c.style.typography?.textAlign ?? 'center',
                        textTransform: c.style.typography?.textTransform ?? 'none',
                        textDecoration: c.style.typography?.textDecoration ?? 'none',
                        ...(c.style.typography ?? {}),
                        fontFamily,
                      },
                    },
                  }),
                  false
                );
              }
            };

            const applyGroupOpacity = (opacity: number) => {
              for (const cmp of selectedComps) {
                updateComponent(
                  cmp.id,
                  (c) => ({ ...c, style: { ...c.style, opacity } }),
                  false
                );
              }
            };

            return (
              <div className="space-y-3 border-t border-stone-100 pt-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                  Warna & Gaya Group
                </div>

                {/* Color Picker + Quick Swatches */}
                <div className="space-y-2">
                  <label className="flex items-center justify-between rounded-lg border border-stone-200 px-2.5 py-1.5">
                    <span className="text-[11px] font-medium text-stone-700">
                      Warna Tulisan ({textLikeComps.length > 0 ? textLikeComps.length : selectedComps.length})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] text-stone-500">{currentColor}</span>
                      <input
                        type="color"
                        value={currentColor.startsWith('#') ? currentColor : '#171f31'}
                        onChange={(e) => applyGroupTextColor(e.target.value)}
                        className="h-5 w-6 cursor-pointer border-0"
                      />
                    </div>
                  </label>

                  <div className="flex items-center gap-1.5">
                    {[
                      '#ffffff',
                      '#000000',
                      document.theme.textColor,
                      document.theme.primaryColor,
                      document.theme.accentColor,
                      '#c6a56b',
                    ].map((swatch, idx) => (
                      <button
                        key={`${swatch}-${idx}`}
                        type="button"
                        onClick={() => applyGroupTextColor(swatch)}
                        title={`Ganti warna tulisan ke ${swatch}`}
                        className={`h-5 w-5 rounded-full border transition-transform hover:scale-110 ${
                          currentColor.toLowerCase() === swatch.toLowerCase()
                            ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                            : 'border-stone-300'
                        }`}
                        style={{ backgroundColor: swatch }}
                      />
                    ))}
                  </div>
                </div>

                {/* Group Font Family */}
                {textLikeComps.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="block space-y-1 text-[10.5px]">
                      <span className="font-medium text-stone-500">Font Semua Teks di Group</span>
                      <select
                        value={currentFont}
                        onChange={(e) => applyGroupFont(e.target.value)}
                        className="w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-stone-900"
                      >
                        <option value="" disabled>
                          Pilih Font...
                        </option>
                        {customFontFamilies.length > 0 && (
                          <optgroup label="My Fonts (Synced)">
                            {customFontFamilies.map((font) => (
                              <option key={`my-${font}`} value={font}>
                                {font}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        <optgroup label="Google Fonts">
                          {GOOGLE_FONT_CATALOG.map((font) => (
                            <option key={`g-${font}`} value={font}>
                              {font}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setFontModal({ open: true, tab: 'upload', target: 'group' })}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-200 bg-stone-50 py-1 text-[10px] font-semibold text-stone-700 hover:border-[var(--accent)] hover:text-[var(--accent)]"
                      >
                        <Upload className="h-3 w-3" />
                        <span>Upload Font</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFontModal({ open: true, tab: 'local', target: 'group' })}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-200 bg-stone-50 py-1 text-[10px] font-semibold text-stone-700 hover:border-[var(--accent)] hover:text-[var(--accent)]"
                      >
                        <Laptop className="h-3 w-3" />
                        <span>Font Lokal</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Group Opacity */}
                <label className="block text-[10.5px]">
                  <span className="flex justify-between text-stone-600">
                    <span>Opacity Group</span>
                    <span className="font-mono font-semibold">
                      {Math.round(currentOpacity * 100)}%
                    </span>
                  </span>
                  <input
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={currentOpacity}
                    onChange={(e) => applyGroupOpacity(Number(e.target.value))}
                    className="mt-1 w-full accent-[var(--accent)]"
                  />
                </label>
              </div>
            );
          })()}
        </div>
      )}

      {selected && (() => {
        const contentBounds = getPageContentBounds(page);
        const frame = resolveFrame(selected.layout, breakpoint, page.canvas, contentBounds);
        const hasBreakpointOverride =
          breakpoint !== 'desktop' && Boolean(selected.layout[breakpoint]);
        const s = selected.style;
        const p = selected.props;

        const updateProp = (key: string, value: unknown) => {
          updateComponent(selected.id, (c) => ({
            ...c,
            props: { ...c.props, [key]: value },
          }));
        };

        const updateStyle = (patch: Partial<typeof s>) => {
          updateComponent(selected.id, (c) => ({
            ...c,
            style: { ...c.style, ...patch },
          }));
        };

        const updateTypo = (patch: Partial<NonNullable<typeof s.typography>>) => {
          updateComponent(selected.id, (c) => ({
            ...c,
            style: {
              ...c.style,
              typography: {
                fontFamily: document.theme.bodyFont,
                fontSize: 16,
                fontWeight: 400,
                lineHeight: 1.4,
                letterSpacing: 0,
                textAlign: 'center',
                textTransform: 'none',
                textDecoration: 'none',
                ...(c.style.typography ?? {}),
                ...patch,
              },
            },
          }));
        };

        return (
          <div className="space-y-5">
            {/* Header & Layer Name */}
            <div className="space-y-2 border-b border-[var(--line)] pb-3">
              <div className="flex items-center justify-between">
                <span className="rounded bg-[var(--card-2)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-2)]">
                  {selected.type}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[9.5px] font-semibold uppercase text-[var(--accent-text)]">
                    {breakpoint === 'desktop'
                      ? 'Desktop'
                      : hasBreakpointOverride
                        ? `${breakpoint} · Custom`
                        : `${breakpoint} · Auto`}
                  </span>
                  {hasBreakpointOverride && (
                    <button
                      type="button"
                      onClick={() =>
                        updateComponent(selected.id, (c) => ({
                          ...c,
                          layout: {
                            ...c.layout,
                            [breakpoint]: undefined,
                          },
                          style: c.style.typography
                            ? {
                                ...c.style,
                                typography: {
                                  ...c.style.typography,
                                  ...(breakpoint === 'mobile'
                                    ? { mobileFontSize: undefined }
                                    : { tabletFontSize: undefined }),
                                },
                              }
                            : c.style,
                        }))
                      }
                      title={`Kembalikan posisi & ukuran objek ini di ${breakpoint} agar mengikuti Desktop`}
                      className="rounded px-1.5 py-0.5 text-[9.5px] font-semibold text-[var(--muted)] hover:bg-[var(--card-2)] hover:text-[var(--ink)]"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    aria-label="Close inspector"
                    className="rounded-full p-0.5 text-[var(--muted)] hover:bg-[var(--card-2)] hover:text-[var(--ink)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <input
                type="text"
                value={selected.name}
                onChange={(e) =>
                  updateComponent(selected.id, (c) => ({ ...c, name: e.target.value }), false)
                }
                className="w-full rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-900"
              />
            </div>

            {/* Position, Dimensions & Responsive Visibility */}
            <div className="space-y-2.5 border-b border-stone-100 pb-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                  Transform ({breakpoint})
                </span>
                <label className="flex items-center gap-1.5 text-[11px]">
                  <input
                    type="checkbox"
                    checked={frame.visible}
                    onChange={(e) =>
                      updateComponentFrame(selected.id, { visible: e.target.checked }, true)
                    }
                  />
                  <span>Visible</span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['X', 'x', frame.x],
                    ['Y', 'y', frame.y],
                    ['W', 'width', frame.width],
                    ['H', 'height', frame.height],
                    ['Rot °', 'rotation', frame.rotation],
                  ] as const
                ).map(([label, field, value]) => (
                  <label key={field} className="flex items-center gap-1.5 rounded-lg border border-stone-200 px-2 py-1">
                    <span className="w-8 text-[10px] font-medium text-stone-400">{label}</span>
                    <input
                      type="number"
                      value={Math.round(value)}
                      onChange={(e) =>
                        updateComponentFrame(selected.id, { [field]: Number(e.target.value) }, true)
                      }
                      className="w-full text-right text-xs outline-none"
                    />
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-1 pt-1">
                <button
                  type="button"
                  onClick={() => alignSelected('left')}
                  className="rounded border border-stone-200 py-1 text-[10px] hover:bg-stone-50"
                >
                  Align L
                </button>
                <button
                  type="button"
                  onClick={() => alignSelected('center-h')}
                  className="rounded border border-stone-200 py-1 text-[10px] hover:bg-stone-50"
                >
                  Center X
                </button>
                <button
                  type="button"
                  onClick={() => alignSelected('right')}
                  className="rounded border border-stone-200 py-1 text-[10px] hover:bg-stone-50"
                >
                  Align R
                </button>
              </div>

              {/* Per-Breakpoint Visibility (Isolasi Desktop / Tablet / Mobile) */}
              <div className="space-y-1.5 rounded-xl border border-stone-200 bg-stone-50/80 p-2">
                <div className="flex items-center justify-between text-[10px] font-semibold text-stone-600">
                  <span>Tampil di View</span>
                  <span className="text-[9.5px] font-normal text-stone-400">Independen</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      ['desktop', 'Desktop', Monitor],
                      ['tablet', 'Tablet', Tablet],
                      ['mobile', 'Mobile', Smartphone],
                    ] as const
                  ).map(([bpKey, bpLabel, Icon]) => {
                    const isVis = resolveFrame(selected.layout, bpKey, page.canvas, contentBounds).visible;
                    return (
                      <button
                        key={bpKey}
                        type="button"
                        onClick={() => setComponentBreakpointVisibility(selected.id, bpKey, !isVis)}
                        title={
                          isVis
                            ? `Sembunyikan "${selected.name}" di ${bpLabel}`
                            : `Tampilkan "${selected.name}" di ${bpLabel}`
                        }
                        className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1 text-[10px] font-semibold transition ${
                          isVis
                            ? 'bg-[var(--accent)] text-white shadow-xs'
                            : 'bg-white text-stone-400 ring-1 ring-stone-200 hover:text-stone-700'
                        }`}
                      >
                        <Icon className="h-3 w-3 shrink-0" />
                        <span>{bpLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Component Content Controls */}
            <div className="space-y-2.5 border-b border-stone-100 pb-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                Content
              </div>

              {selected.type === 'shape' && p.shapeKind === 'vector-asset' ? (
                <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50/70 p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] font-semibold text-stone-700">
                      Vector Theme Colors
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateStyle({
                          color: undefined,
                          backgroundColor: 'transparent',
                          borderColor: undefined,
                        })
                      }
                      className="text-[10px] font-semibold text-[var(--accent-text)] hover:underline"
                    >
                      Follow Theme
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <label className="flex flex-col items-center gap-1 rounded-lg border border-stone-200 bg-white p-1.5 text-[9.5px] text-stone-500">
                      <input
                        type="color"
                        value={s.color ?? document.theme.primaryColor}
                        onChange={(e) => updateStyle({ color: e.target.value })}
                        className="h-5 w-7 cursor-pointer border-0"
                      />
                      <span>Primary</span>
                    </label>
                    <label className="flex flex-col items-center gap-1 rounded-lg border border-stone-200 bg-white p-1.5 text-[9.5px] text-stone-500">
                      <input
                        type="color"
                        value={
                          s.backgroundColor && s.backgroundColor !== 'transparent'
                            ? s.backgroundColor
                            : document.theme.secondaryColor
                        }
                        onChange={(e) => updateStyle({ backgroundColor: e.target.value })}
                        className="h-5 w-7 cursor-pointer border-0"
                      />
                      <span>Secondary</span>
                    </label>
                    <label className="flex flex-col items-center gap-1 rounded-lg border border-stone-200 bg-white p-1.5 text-[9.5px] text-stone-500">
                      <input
                        type="color"
                        value={s.borderColor ?? document.theme.accentColor}
                        onChange={(e) => updateStyle({ borderColor: e.target.value })}
                        className="h-5 w-7 cursor-pointer border-0"
                      />
                      <span>Accent</span>
                    </label>
                  </div>
                </div>
              ) : selected.type === 'shape' && (
                <div className="space-y-2">
                  <label className="block text-[10px] font-medium text-[var(--muted)]">
                    Shape Geometry
                    <select
                      value={String(p.shapeKind ?? 'rectangle')}
                      onChange={(e) => updateProp('shapeKind', e.target.value)}
                      className="mt-0.5 w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-stone-900"
                    >
                      <option value="rectangle">Rectangle</option>
                      <option value="rounded">Rounded Rectangle</option>
                      <option value="pill">Pill / Capsule</option>
                      <option value="circle">Circle</option>
                      <option value="oval">Oval</option>
                      <option value="arch">Wedding Arch</option>
                      <option value="triangle">Triangle</option>
                      <option value="diamond">Diamond</option>
                      <option value="pentagon">Pentagon</option>
                      <option value="hexagon">Hexagon</option>
                      <option value="octagon">Octagon</option>
                      <option value="star">5-Point Star</option>
                      <option value="heart">Heart</option>
                      <option value="blob">Organic Blob</option>
                      <option value="ribbon">Ribbon Banner</option>
                    </select>
                  </label>
                </div>
              )}

              {selected.type === 'text' && (
                <div className="space-y-2">
                  <textarea
                    rows={3}
                    value={String(p.text ?? '')}
                    onChange={(e) => updateProp('text', e.target.value)}
                    className="w-full rounded-lg border border-stone-200 p-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateProp('text', `${String(p.text ?? '')} {{guest.name}}`.trim())
                    }
                    className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
                  >
                    + Insert {'{{guest.name}}'} token
                  </button>
                </div>
              )}

              {selected.type === 'image' && (() => {
                const aiJob = aiProcessing[selected.id];
                const hasSrc = Boolean(typeof p.src === 'string' && p.src.trim());
                const hasOrig = Boolean(
                  typeof p.originalSrc === 'string' && p.originalSrc && p.bgRemoved
                );
                return (
                  <div className="space-y-2">
                    <input
                      type="url"
                      value={String(p.src ?? '')}
                      onChange={(e) => updateProp('src', e.target.value)}
                      placeholder="Image URL"
                      className="w-full rounded-lg border border-stone-200 px-2 py-1.5 text-xs"
                    />

                    {/* AI Background Remover Card */}
                    <div className="rounded-xl border border-amber-200/80 bg-gradient-to-br from-orange-50/80 to-amber-50/50 p-2.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-amber-900">
                          <Sparkles className="h-3.5 w-3.5 text-[#D9653B]" />
                          AI Cutout / Hapus Background
                        </span>
                        {hasSrc && !aiJob && (
                          <button
                            type="button"
                            onClick={() => openCutoutRefiner(selected.id)}
                            title="Rapikan potongan dengan kuas Restore / Erase"
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-300/80 bg-emerald-50 px-2 py-1.5 text-[10.5px] font-semibold text-emerald-800 hover:bg-emerald-100"
                          >
                            <Paintbrush className="h-3 w-3" />
                            <span>Rapikan</span>
                          </button>
                        )}
                        {hasOrig && !aiJob && (
                          <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700">
                            PNG Transparan
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!hasSrc || Boolean(aiJob)}
                          onClick={() => void runAiBackgroundRemoval(selected.id)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#D9653B] to-[#E28743] px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-xs transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {aiJob ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>
                                {aiJob.error ? 'Gagal' : `${aiJob.stage} (${aiJob.progress}%)`}
                              </span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-3.5 w-3.5" />
                              <span>{hasOrig ? 'Potong Ulang (AI)' : 'Hapus Background (AI)'}</span>
                            </>
                          )}
                        </button>
                        {hasSrc && !aiJob && (
                          <button
                            type="button"
                            onClick={() => openCutoutRefiner(selected.id)}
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
                            onClick={() => restoreOriginalImage(selected.id)}
                            title="Kembalikan gambar asli"
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300/80 bg-white px-2 py-1.5 text-[10.5px] font-semibold text-amber-900 hover:bg-amber-50"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Asli</span>
                          </button>
                        )}
                      </div>

                      {aiJob && !aiJob.error && (
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-200/70">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#D9653B] to-amber-400 transition-all duration-300"
                            style={{ width: `${Math.max(8, aiJob.progress)}%` }}
                          />
                        </div>
                      )}
                      {aiJob?.error && (
                        <p className="text-[10px] font-medium text-rose-600">{aiJob.error}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={s.objectFit}
                        onChange={(e) =>
                          updateStyle({ objectFit: e.target.value as 'cover' | 'contain' | 'fill' | 'none' })
                        }
                        className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs"
                      >
                        <option value="cover">Cover</option>
                        <option value="contain">Contain</option>
                        <option value="fill">Fill</option>
                      </select>
                      <select
                        value={s.imageMask}
                        onChange={(e) =>
                          updateStyle({
                            imageMask: e.target.value as 'none' | 'circle' | 'arch' | 'rounded' | 'diamond' | 'pill',
                          })
                        }
                        className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs"
                      >
                        <option value="none">No Mask</option>
                        <option value="arch">Arch Mask</option>
                        <option value="circle">Circle</option>
                        <option value="pill">Pill</option>
                        <option value="diamond">Diamond</option>
                      </select>
                    </div>

                    {/* Photo Position & Zoom Framing for single Image layer */}
                    {(() => {
                      const posStr = (s.objectPosition || '50% 50%').trim();
                      const parts = posStr.split(/\s+/);
                      const parseAxis = (tok: string | undefined, fallback: number) => {
                        if (!tok) return fallback;
                        if (tok === 'left' || tok === 'top') return 0;
                        if (tok === 'center') return 50;
                        if (tok === 'right' || tok === 'bottom') return 100;
                        const n = Number.parseFloat(tok);
                        return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : fallback;
                      };
                      const posX = parseAxis(parts[0], 50);
                      const posY = parseAxis(parts[1] ?? parts[0], 50);
                      const imgZoom = typeof p.imageZoom === 'number' ? p.imageZoom : 1;
                      return (
                        <div className="space-y-1.5 rounded-xl border border-stone-200 bg-stone-50/70 p-2 text-[10px] text-stone-600">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-stone-700">Posisi &amp; Zoom Isi Foto</span>
                            <button
                              type="button"
                              onClick={() => {
                                updateStyle({ objectPosition: '50% 50%' });
                                updateProp('imageZoom', 1);
                              }}
                              className="text-[9.5px] font-semibold text-stone-500 hover:text-[var(--accent-text)]"
                            >
                              Reset
                            </button>
                          </div>
                          <label className="flex items-center gap-2">
                            <span className="w-14 shrink-0">Kiri-Kanan</span>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={posX}
                              onChange={(e) =>
                                updateStyle({ objectPosition: `${e.target.value}% ${posY}%` })
                              }
                              className="flex-1 accent-[var(--accent)]"
                            />
                            <span className="w-8 text-right font-mono">{posX}%</span>
                          </label>
                          <label className="flex items-center gap-2">
                            <span className="w-14 shrink-0">Atas-Bawah</span>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={posY}
                              onChange={(e) =>
                                updateStyle({ objectPosition: `${posX}% ${e.target.value}%` })
                              }
                              className="flex-1 accent-[var(--accent)]"
                            />
                            <span className="w-8 text-right font-mono">{posY}%</span>
                          </label>
                          <label className="flex items-center gap-2">
                            <span className="w-14 shrink-0">Zoom</span>
                            <input
                              type="range"
                              min={1}
                              max={2.5}
                              step={0.05}
                              value={imgZoom}
                              onChange={(e) => updateProp('imageZoom', Number(e.target.value))}
                              className="flex-1 accent-[var(--accent)]"
                            />
                            <span className="w-8 text-right font-mono">{Math.round(imgZoom * 100)}%</span>
                          </label>
                        </div>
                      );
                    })()}
                  </div>
                );
              })()}

              {selected.type === 'button' && (() => {
                const rawHref = String(p.href ?? '');
                const actionType = String(
                  p.actionType ??
                    (rawHref === '#rsvp'
                      ? 'rsvp'
                      : rawHref.startsWith('http')
                        ? 'url'
                        : 'next-page')
                );
                return (
                  <div className="space-y-2.5">
                    <label className="block text-[10px] font-medium text-stone-500">
                      Teks Tombol
                      <input
                        type="text"
                        value={String(p.label ?? '')}
                        onChange={(e) => updateProp('label', e.target.value)}
                        placeholder="Contoh: Buka Undangan"
                        className="mt-0.5 w-full rounded-lg border border-stone-200 px-2 py-1.5 text-xs text-stone-900"
                      />
                    </label>

                    <label className="block text-[10px] font-medium text-stone-500">
                      Aksi Saat Diklik
                      <select
                        value={actionType}
                        onChange={(e) => updateProp('actionType', e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-stone-900"
                      >
                        <option value="open-cover">Buka Undangan (Open Cover Gate)</option>
                        <option value="next-page">Halaman Selanjutnya (Next Page)</option>
                        <option value="prev-page">Halaman Sebelumnya (Prev Page)</option>
                        <option value="goto-page">Ke Halaman Tertentu...</option>
                        <option value="url">Buka Link Eksternal (URL)</option>
                        <option value="rsvp">Scroll ke Bagian RSVP</option>
                        <option value="none">Tidak Ada Aksi</option>
                      </select>
                    </label>

                    {actionType === 'open-cover' && (
                      <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[10px] leading-relaxed text-amber-800">
                        Membuka sampul depan (Cover Gate), menyalakan musik latar, dan masuk ke halaman berikutnya.
                      </p>
                    )}

                    {actionType === 'goto-page' && (
                      <label className="block text-[10px] font-medium text-stone-500">
                        Pilih Halaman Tujuan
                        <select
                          value={String(p.targetPageIndex ?? 0)}
                          onChange={(e) => updateProp('targetPageIndex', Number(e.target.value))}
                          className="mt-0.5 w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-stone-900"
                        >
                          {document.pages.map((pg, idx) => (
                            <option key={pg.id} value={idx}>
                              Page {idx + 1} · {pg.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    {actionType === 'url' && (
                      <div className="space-y-1.5">
                        <label className="block text-[10px] font-medium text-stone-500">
                          URL Tujuan
                          <input
                            type="url"
                            value={rawHref}
                            onChange={(e) => updateProp('href', e.target.value)}
                            placeholder="https://maps.google.com/..."
                            className="mt-0.5 w-full rounded-lg border border-stone-200 px-2 py-1.5 text-xs text-stone-900"
                          />
                        </label>
                        <label className="flex items-center gap-1.5 text-[11px] text-stone-600">
                          <input
                            type="checkbox"
                            checked={p.openInNewTab !== false}
                            onChange={(e) => updateProp('openInNewTab', e.target.checked)}
                          />
                          <span>Buka di tab baru</span>
                        </label>
                      </div>
                    )}
                  </div>
                );
              })()}

              {selected.type === 'countdown' && (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={String(p.label ?? '')}
                    onChange={(e) => updateProp('label', e.target.value)}
                    placeholder="Countdown heading"
                    className="w-full rounded-lg border border-stone-200 px-2 py-1.5 text-xs"
                  />
                  <input
                    type="datetime-local"
                    value={String(p.targetDate ?? '').slice(0, 16)}
                    onChange={(e) => updateProp('targetDate', e.target.value)}
                    className="w-full rounded-lg border border-stone-200 px-2 py-1.5 text-xs"
                  />
                </div>
              )}

              {selected.type === 'event-info' && (
                <div className="space-y-1.5">
                  {(['title', 'dateText', 'timeText', 'venueName', 'address', 'dressCode'] as const).map(
                    (field) => (
                      <input
                        key={field}
                        type="text"
                        value={String(p[field] ?? '')}
                        onChange={(e) => updateProp(field, e.target.value)}
                        placeholder={field}
                        className="w-full rounded-lg border border-stone-200 px-2 py-1 text-xs"
                      />
                    )
                  )}
                </div>
              )}

              {selected.type === 'gallery' && (
                <div className="space-y-2">
                  <select
                    value={String(p.layoutMode ?? 'grid')}
                    onChange={(e) => updateProp('layoutMode', e.target.value)}
                    className="w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="grid">Grid Gallery</option>
                    <option value="masonry">Masonry Gallery</option>
                    <option value="carousel">Carousel</option>
                    <option value="fullscreen-slider">Fullscreen Slider</option>
                    <option value="horizontal-slider">Horizontal Slider</option>
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11px]">
                      Columns
                      <input
                        type="number"
                        min={1}
                        max={4}
                        value={Number(p.columns ?? 3)}
                        onChange={(e) => updateProp('columns', Number(e.target.value))}
                        className="mt-0.5 w-full rounded border border-stone-200 px-2 py-1"
                      />
                    </label>
                    <label className="text-[11px]">
                      Gap (px)
                      <input
                        type="number"
                        min={0}
                        max={32}
                        value={Number(p.gap ?? 10)}
                        onChange={(e) => updateProp('gap', Number(e.target.value))}
                        className="mt-0.5 w-full rounded border border-stone-200 px-2 py-1"
                      />
                    </label>
                  </div>
                  <label className="flex items-center justify-between text-[11px]">
                    <span>Autoplay</span>
                    <input
                      type="checkbox"
                      checked={Boolean(p.autoplay)}
                      onChange={(e) => updateProp('autoplay', e.target.checked)}
                    />
                  </label>
                  <label className="flex items-center justify-between text-[11px]">
                    <span>Lightbox on click</span>
                    <input
                      type="checkbox"
                      checked={Boolean(p.lightbox ?? true)}
                      onChange={(e) => updateProp('lightbox', e.target.checked)}
                    />
                  </label>
                  <MediaSlideManager
                    label="Foto Gallery"
                    items={Array.isArray(p.images) ? (p.images as SlidePhotoItem[]) : []}
                    onChange={(next) => updateProp('images', next)}
                  />
                </div>
              )}

              {selected.type === 'slider' && (
                <div className="space-y-2.5">
                  <MediaSlideManager
                    label="Foto Slider"
                    items={Array.isArray(p.slides) ? (p.slides as SlidePhotoItem[]) : []}
                    onChange={(next) => updateProp('slides', next)}
                    onSelectPreviewIndex={(idx) => updateProp('editorPreviewIndex', idx)}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11px] text-stone-600">
                      Animasi Slide
                      <select
                        value={String(p.transition ?? 'slide')}
                        onChange={(e) => updateProp('transition', e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs text-stone-900"
                      >
                        <option value="slide">Slide Geser</option>
                        <option value="fade">Crossfade Halus</option>
                        <option value="ken-burns">Ken Burns Zoom</option>
                        <option value="zoom">Zoom Reveal</option>
                        <option value="blur">Soft Blur Fade</option>
                        <option value="flip">3D Flip</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-stone-600">
                      Durasi / Slide
                      <select
                        value={Number(p.intervalMs ?? 4000)}
                        onChange={(e) => updateProp('intervalMs', Number(e.target.value))}
                        className="mt-0.5 w-full rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs text-stone-900"
                      >
                        <option value={2500}>2.5 detik</option>
                        <option value={4000}>4 detik</option>
                        <option value={5500}>5.5 detik</option>
                        <option value={7500}>7.5 detik</option>
                      </select>
                    </label>
                  </div>
                  <label className="flex items-center justify-between text-[11px]">
                    <span>Autoplay</span>
                    <input
                      type="checkbox"
                      checked={Boolean(p.autoplay ?? true)}
                      onChange={(e) => updateProp('autoplay', e.target.checked)}
                    />
                  </label>
                  <label className="flex items-center justify-between text-[11px]">
                    <span>Tampilkan Panah</span>
                    <input
                      type="checkbox"
                      checked={Boolean(p.showArrows ?? true)}
                      onChange={(e) => updateProp('showArrows', e.target.checked)}
                    />
                  </label>
                  <label className="flex items-center justify-between text-[11px]">
                    <span>Tampilkan Indikator Dots</span>
                    <input
                      type="checkbox"
                      checked={Boolean(p.showPagination ?? true)}
                      onChange={(e) => updateProp('showPagination', e.target.checked)}
                    />
                  </label>
                </div>
              )}

              {selected.type === 'map' && (
                <MapSettingsPanel
                  props={p}
                  onUpdateProps={(patch) =>
                    updateComponent(
                      selected.id,
                      (c) => ({ ...c, props: { ...c.props, ...patch } }),
                      true
                    )
                  }
                />
              )}

              {selected.type === 'rsvp' && (
                <div className="space-y-2.5">
                  {/* Quick Language Preset */}
                  <div className="flex items-center justify-between gap-1.5 rounded-lg bg-stone-50 p-1.5 ring-1 ring-stone-200/80">
                    <span className="pl-1 text-[10px] font-semibold text-stone-500">Preset Bahasa</span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateComponent(
                            selected.id,
                            (c) => ({
                              ...c,
                              props: {
                                ...c.props,
                                heading: 'Konfirmasi Kehadiran (RSVP)',
                                subheading: 'Mohon konfirmasi kehadiran Anda.',
                                namePlaceholder: 'Nama lengkap Anda',
                                attendingLabel: 'Hadir',
                                maybeLabel: 'Mungkin',
                                unableLabel: 'Berhalangan',
                                guestCountLabel: 'Jumlah tamu',
                                customQuestion: '',
                                messagePlaceholder: 'Tulis ucapan & doa terbaik...',
                                submitLabel: 'Kirim Konfirmasi',
                                wishesHeading: 'Ucapan & Doa',
                              },
                            }),
                            true
                          )
                        }
                        className="rounded-md bg-white px-2 py-1 text-[10px] font-semibold text-stone-700 ring-1 ring-stone-200 hover:bg-orange-50 hover:text-[#f05a1f]"
                      >
                        Indonesia
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateComponent(
                            selected.id,
                            (c) => ({
                              ...c,
                              props: {
                                ...c.props,
                                heading: 'Kindly Reply (RSVP)',
                                subheading: 'Please confirm your attendance.',
                                namePlaceholder: 'Your full name',
                                attendingLabel: 'Attending',
                                maybeLabel: 'Maybe',
                                unableLabel: 'Unable',
                                guestCountLabel: 'Number of guests',
                                messagePlaceholder: 'Write a warm wish or note...',
                                submitLabel: 'Send RSVP',
                                wishesHeading: 'Wishes & Prayers',
                              },
                            }),
                            true
                          )
                        }
                        className="rounded-md bg-white px-2 py-1 text-[10px] font-semibold text-stone-700 ring-1 ring-stone-200 hover:bg-orange-50 hover:text-[#f05a1f]"
                      >
                        English
                      </button>
                    </div>
                  </div>

                  {/* Button & Accent Colors */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <label className="text-[10px] font-medium text-stone-600">
                      Warna Tombol
                      <input
                        type="color"
                        value={String(p.buttonColor ?? document.theme.primaryColor ?? '#8b6f47')}
                        onChange={(e) => updateProp('buttonColor', e.target.value)}
                        className="mt-0.5 block h-7 w-full cursor-pointer rounded border border-stone-200 bg-white p-0.5"
                      />
                    </label>
                    <label className="text-[10px] font-medium text-stone-600">
                      Teks Tombol
                      <input
                        type="color"
                        value={String(p.buttonTextColor ?? '#ffffff')}
                        onChange={(e) => updateProp('buttonTextColor', e.target.value)}
                        className="mt-0.5 block h-7 w-full cursor-pointer rounded border border-stone-200 bg-white p-0.5"
                      />
                    </label>
                    <label className="text-[10px] font-medium text-stone-600">
                      Warna Judul
                      <input
                        type="color"
                        value={String(p.headingColor ?? s.color ?? document.theme.textColor ?? '#292524')}
                        onChange={(e) => updateProp('headingColor', e.target.value)}
                        className="mt-0.5 block h-7 w-full cursor-pointer rounded border border-stone-200 bg-white p-0.5"
                      />
                    </label>
                  </div>

                  {/* Jenis Font (Heading & Body/Form) */}
                  <div className="space-y-2 rounded-lg bg-stone-50 p-2 ring-1 ring-stone-200/80">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                      Jenis Font
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[10px] font-medium text-stone-600">
                        Font Judul
                        <select
                          value={typeof p.headingFont === 'string' ? p.headingFont : ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val) ensureFontAttachedToDocument(val);
                            updateProp('headingFont', val);
                          }}
                          className="mt-0.5 w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-stone-900"
                        >
                          <option value="">Ikuti Tema ({document.theme.headingFont})</option>
                          {customFontFamilies.length > 0 && (
                            <optgroup label="My Fonts (Synced)">
                              {customFontFamilies.map((f) => (
                                <option key={`rsvp-h-my-${f}`} value={f}>
                                  {f}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <optgroup label="Google Fonts">
                            {GOOGLE_FONT_CATALOG.map((f) => (
                              <option key={`rsvp-h-g-${f}`} value={f}>
                                {f}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setFontModal({ open: true, tab: 'upload', target: 'rsvp-heading' })
                          }
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-200 bg-white py-1 text-[10px] font-semibold text-stone-700 hover:border-[var(--accent)] hover:text-[var(--accent)]"
                        >
                          <Upload className="h-3 w-3" />
                          <span>Upload Font</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setFontModal({ open: true, tab: 'local', target: 'rsvp-heading' })
                          }
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-200 bg-white py-1 text-[10px] font-semibold text-stone-700 hover:border-[var(--accent)] hover:text-[var(--accent)]"
                        >
                          <Laptop className="h-3 w-3" />
                          <span>Font Lokal</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1 border-t border-stone-200/70 pt-2">
                      <label className="block text-[10px] font-medium text-stone-600">
                        Font Isi &amp; Form
                        <select
                          value={typeof p.bodyFont === 'string' ? p.bodyFont : ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val) ensureFontAttachedToDocument(val);
                            updateProp('bodyFont', val);
                          }}
                          className="mt-0.5 w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-stone-900"
                        >
                          <option value="">Ikuti Tema ({document.theme.bodyFont})</option>
                          {customFontFamilies.length > 0 && (
                            <optgroup label="My Fonts (Synced)">
                              {customFontFamilies.map((f) => (
                                <option key={`rsvp-b-my-${f}`} value={f}>
                                  {f}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <optgroup label="Google Fonts">
                            {GOOGLE_FONT_CATALOG.map((f) => (
                              <option key={`rsvp-b-g-${f}`} value={f}>
                                {f}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setFontModal({ open: true, tab: 'upload', target: 'rsvp-body' })
                          }
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-200 bg-white py-1 text-[10px] font-semibold text-stone-700 hover:border-[var(--accent)] hover:text-[var(--accent)]"
                        >
                          <Upload className="h-3 w-3" />
                          <span>Upload Font</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setFontModal({ open: true, tab: 'local', target: 'rsvp-body' })
                          }
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-200 bg-white py-1 text-[10px] font-semibold text-stone-700 hover:border-[var(--accent)] hover:text-[var(--accent)]"
                        >
                          <Laptop className="h-3 w-3" />
                          <span>Font Lokal</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Heading & Subheading */}
                  <label className="block text-[10px] font-medium text-stone-500">
                    Judul Form
                    <input
                      type="text"
                      value={String(p.heading ?? '')}
                      onChange={(e) => updateProp('heading', e.target.value)}
                      placeholder="Konfirmasi Kehadiran (RSVP)"
                      className="mt-0.5 w-full rounded-lg border border-stone-200 px-2 py-1.5 text-xs text-stone-900"
                    />
                  </label>
                  <label className="block text-[10px] font-medium text-stone-500">
                    Subjudul
                    <input
                      type="text"
                      value={String(p.subheading ?? '')}
                      onChange={(e) => updateProp('subheading', e.target.value)}
                      placeholder="Mohon konfirmasi kehadiran sebelum..."
                      className="mt-0.5 w-full rounded-lg border border-stone-200 px-2 py-1.5 text-xs text-stone-900"
                    />
                  </label>

                  {/* Attendance button labels */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <label className="text-[10px] font-medium text-stone-500">
                      Opsi 1
                      <input
                        type="text"
                        value={String(p.attendingLabel ?? 'Attending')}
                        onChange={(e) => updateProp('attendingLabel', e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-stone-200 px-1.5 py-1 text-[11px] text-stone-900"
                      />
                    </label>
                    <label className="text-[10px] font-medium text-stone-500">
                      Opsi 2
                      <input
                        type="text"
                        value={String(p.maybeLabel ?? 'Maybe')}
                        onChange={(e) => updateProp('maybeLabel', e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-stone-200 px-1.5 py-1 text-[11px] text-stone-900"
                      />
                    </label>
                    <label className="text-[10px] font-medium text-stone-500">
                      Opsi 3
                      <input
                        type="text"
                        value={String(p.unableLabel ?? 'Unable')}
                        onChange={(e) => updateProp('unableLabel', e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-stone-200 px-1.5 py-1 text-[11px] text-stone-900"
                      />
                    </label>
                  </div>

                  {/* Field labels & placeholders */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="text-[10px] font-medium text-stone-500">
                      Placeholder Nama
                      <input
                        type="text"
                        value={String(p.namePlaceholder ?? 'Your full name')}
                        onChange={(e) => updateProp('namePlaceholder', e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-stone-200 px-2 py-1 text-[11px] text-stone-900"
                      />
                    </label>
                    <label className="text-[10px] font-medium text-stone-500">
                      Label Jumlah Tamu
                      <input
                        type="text"
                        value={String(p.guestCountLabel ?? 'Number of guests')}
                        onChange={(e) => updateProp('guestCountLabel', e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-stone-200 px-2 py-1 text-[11px] text-stone-900"
                      />
                    </label>
                  </div>

                  <label className="block text-[10px] font-medium text-stone-500">
                    Pertanyaan Tambahan (kosongkan untuk sembunyikan)
                    <input
                      type="text"
                      value={String(p.customQuestion ?? '')}
                      onChange={(e) => updateProp('customQuestion', e.target.value)}
                      placeholder="Kosongkan jika tidak perlu"
                      className="mt-0.5 w-full rounded-lg border border-stone-200 px-2 py-1.5 text-xs text-stone-900"
                    />
                  </label>

                  <label className="block text-[10px] font-medium text-stone-500">
                    Placeholder Ucapan
                    <input
                      type="text"
                      value={String(p.messagePlaceholder ?? 'Write a warm wish or note...')}
                      onChange={(e) => updateProp('messagePlaceholder', e.target.value)}
                      className="mt-0.5 w-full rounded-lg border border-stone-200 px-2 py-1.5 text-xs text-stone-900"
                    />
                  </label>

                  <label className="block text-[10px] font-medium text-stone-500">
                    Teks Tombol Kirim
                    <input
                      type="text"
                      value={String(p.submitLabel ?? 'Send RSVP')}
                      onChange={(e) => updateProp('submitLabel', e.target.value)}
                      className="mt-0.5 w-full rounded-lg border border-stone-200 px-2 py-1.5 text-xs text-stone-900"
                    />
                  </label>

                  <label className="flex items-center justify-between pt-1 text-[11px] text-stone-700">
                    <span>Tampilkan Ucapan / Komentar Tamu</span>
                    <input
                      type="checkbox"
                      checked={p.showWishes !== false}
                      onChange={(e) => updateProp('showWishes', e.target.checked)}
                    />
                  </label>
                  {p.showWishes !== false && (
                    <input
                      type="text"
                      value={String(p.wishesHeading ?? 'Ucapan & Doa')}
                      onChange={(e) => updateProp('wishesHeading', e.target.value)}
                      placeholder="Judul daftar ucapan (misal: Ucapan & Doa)"
                      className="w-full rounded-lg border border-stone-200 px-2 py-1.5 text-xs"
                    />
                  )}
                </div>
              )}

              {selected.type === 'custom-html' && (
                <div className="space-y-1.5">
                  <textarea
                    rows={5}
                    value={String(p.html ?? '')}
                    onChange={(e) => updateProp('html', e.target.value)}
                    className="w-full rounded-lg border border-stone-200 p-2 font-mono text-[11px]"
                  />
                  <p className="text-[10px] text-stone-400">
                    Rendered inside an isolated sandbox iframe. Scripts are stripped.
                  </p>
                </div>
              )}

              {selected.type === 'video' && (
                <div className="space-y-2">
                  <input
                    type="url"
                    value={String(p.youtubeUrl ?? '')}
                    onChange={(e) => updateProp('youtubeUrl', e.target.value)}
                    placeholder="YouTube URL (optional)"
                    className="w-full rounded-lg border border-stone-200 px-2 py-1.5 text-xs"
                  />
                  <input
                    type="url"
                    value={String(p.src ?? '')}
                    onChange={(e) => updateProp('src', e.target.value)}
                    placeholder="Or direct MP4/WebM URL"
                    className="w-full rounded-lg border border-stone-200 px-2 py-1.5 text-xs"
                  />
                </div>
              )}
            </div>

            {/* Typography */}
            {(selected.type === 'text' || selected.type === 'button' || selected.type === 'countdown') && (
              <div className="space-y-2.5 border-b border-stone-100 pb-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                  Typography
                </div>
                <select
                  value={s.typography?.fontFamily ?? document.theme.headingFont}
                  onChange={(e) => {
                    ensureFontAttachedToDocument(e.target.value);
                    updateTypo({ fontFamily: e.target.value });
                  }}
                  className="w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs"
                >
                  {customFontFamilies.length > 0 && (
                    <optgroup label="My Fonts (Synced)">
                      {customFontFamilies.map((f) => (
                        <option key={`my-${f}`} value={f}>
                          {f}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Google Fonts">
                    {GOOGLE_FONT_CATALOG.map((f) => (
                      <option key={`g-${f}`} value={f}>
                        {f}
                      </option>
                    ))}
                  </optgroup>
                </select>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFontModal({ open: true, tab: 'upload', target: 'single' })}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-200 bg-stone-50 py-1 text-[10px] font-semibold text-stone-700 hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    <Upload className="h-3 w-3" />
                    <span>Upload Font</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFontModal({ open: true, tab: 'local', target: 'single' })}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-200 bg-stone-50 py-1 text-[10px] font-semibold text-stone-700 hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    <Laptop className="h-3 w-3" />
                    <span>Font Lokal</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[10px] text-stone-500">
                    Size ({breakpoint})
                    <input
                      type="number"
                      min={8}
                      max={180}
                      value={
                        breakpoint === 'mobile'
                          ? s.typography?.mobileFontSize ?? s.typography?.fontSize ?? 16
                          : breakpoint === 'tablet'
                            ? s.typography?.tabletFontSize ?? s.typography?.fontSize ?? 16
                            : s.typography?.fontSize ?? 16
                      }
                      onChange={(e) =>
                        updateTypo(
                          breakpoint === 'mobile'
                            ? { mobileFontSize: Number(e.target.value) }
                            : breakpoint === 'tablet'
                              ? { tabletFontSize: Number(e.target.value) }
                              : { fontSize: Number(e.target.value) }
                        )
                      }
                      className="mt-0.5 w-full rounded border border-stone-200 px-2 py-1 text-xs text-stone-900"
                    />
                  </label>
                  <label className="text-[10px] text-stone-500">
                    Weight
                    <select
                      value={String(s.typography?.fontWeight ?? 400)}
                      onChange={(e) => updateTypo({ fontWeight: Number(e.target.value) })}
                      className="mt-0.5 w-full rounded border border-stone-200 bg-white px-2 py-1 text-xs text-stone-900"
                    >
                      <option value="300">Light (300)</option>
                      <option value="400">Regular (400)</option>
                      <option value="500">Medium (500)</option>
                      <option value="600">Semibold (600)</option>
                      <option value="700">Bold (700)</option>
                    </select>
                  </label>
                </div>

                <div className="flex gap-1">
                  {(
                    [
                      ['left', AlignLeft],
                      ['center', AlignCenter],
                      ['right', AlignRight],
                    ] as const
                  ).map(([align, Icon]) => (
                    <button
                      key={align}
                      type="button"
                      onClick={() => updateTypo({ textAlign: align })}
                      className={`flex flex-1 items-center justify-center rounded-lg border py-1.5 ${
                        s.typography?.textAlign === align
                          ? 'border-stone-900 bg-stone-900 text-white'
                          : 'border-stone-200 text-stone-600'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  ))}
                </div>

                {/* Text Shear (Skew) */}
                <label className="block text-[10.5px]">
                  <span className="flex items-center justify-between text-stone-600">
                    <span>Shear / Kemiringan Teks</span>
                    <span className="flex items-center gap-1.5">
                      <span className="font-mono font-semibold text-stone-900">
                        {Math.round(s.typography?.shearDeg ?? 0)}°
                      </span>
                      {(s.typography?.shearDeg ?? 0) !== 0 && (
                        <button
                          type="button"
                          onClick={() => updateTypo({ shearDeg: 0 })}
                          className="text-[9.5px] font-semibold text-[var(--accent)] hover:underline"
                        >
                          Reset
                        </button>
                      )}
                    </span>
                  </span>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    step={1}
                    value={Math.round(s.typography?.shearDeg ?? 0)}
                    onChange={(e) => updateTypo({ shearDeg: Number(e.target.value) })}
                    className="mt-1 w-full accent-[var(--accent)]"
                  />
                </label>
              </div>
            )}

            {/* Fill, Stroke & Effects */}
            <div className="space-y-3 border-b border-stone-100 pb-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                Fill & Color
              </div>

              {/* Fill Mode: Solid / Gradient / Fade Mask / No Fill */}
              {(() => {
                const isMask = isFadeMaskGradient(s.backgroundGradient);
                const isGrad = Boolean(s.backgroundGradient) && !isMask;
                const isNone = !s.backgroundGradient && s.backgroundColor === 'transparent';
                const isSolid = !s.backgroundGradient && !isNone;
                const maskState = parseFadeMaskGradient(s.backgroundGradient);

                return (
                  <>
                    <div className="grid grid-cols-4 gap-1 rounded-lg bg-stone-100 p-0.5 text-[10px] font-semibold">
                      {(
                        [
                          {
                            id: 'solid',
                            label: 'Solid',
                            active: isSolid,
                            onClick: () =>
                              updateStyle({
                                backgroundGradient: undefined,
                                backgroundColor:
                                  s.backgroundColor && s.backgroundColor !== 'transparent'
                                    ? s.backgroundColor
                                    : document.theme.secondaryColor,
                              }),
                          },
                          {
                            id: 'gradient',
                            label: 'Gradient',
                            active: isGrad,
                            onClick: () =>
                              updateStyle({
                                backgroundGradient: isGrad
                                  ? s.backgroundGradient
                                  : 'linear-gradient(135deg, #f2662a 0%, #f5b895 100%)',
                              }),
                          },
                          {
                            id: 'mask',
                            label: 'Fade Mask',
                            active: isMask,
                            onClick: () =>
                              updateStyle({
                                backgroundColor: 'transparent',
                                backgroundGradient: isMask
                                  ? s.backgroundGradient
                                  : buildFadeMaskGradient({
                                      hex: '#000000',
                                      opacity: 0.85,
                                      spread: 85,
                                      direction: 'to top',
                                    }),
                              }),
                          },
                          {
                            id: 'none',
                            label: 'No Fill',
                            active: isNone,
                            onClick: () =>
                              updateStyle({
                                backgroundGradient: undefined,
                                backgroundColor: 'transparent',
                              }),
                          },
                        ] as const
                      ).map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={mode.onClick}
                          className={`rounded-md py-1 transition-colors ${
                            mode.active
                              ? 'bg-white text-stone-900 shadow-xs'
                              : 'text-stone-500 hover:text-stone-800'
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>

                    {isMask ? (
                      <div className="space-y-2.5 rounded-xl border border-stone-200 bg-stone-50/70 p-2.5">
                        {/* Live Checkerboard Preview */}
                        <div
                          className="relative h-10 w-full overflow-hidden rounded-lg border border-stone-200"
                          style={{
                            backgroundImage:
                              'linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)',
                            backgroundSize: '10px 10px',
                            backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0px',
                          }}
                        >
                          <div
                            className="h-full w-full"
                            style={{ backgroundImage: s.backgroundGradient }}
                          />
                        </div>

                        {/* Mask Color + Quick Swatches */}
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-1.5 text-[10.5px] font-medium text-stone-600">
                            <input
                              type="color"
                              value={maskState.hex}
                              onChange={(e) =>
                                updateStyle({
                                  backgroundColor: 'transparent',
                                  backgroundGradient: buildFadeMaskGradient({
                                    ...maskState,
                                    hex: e.target.value,
                                  }),
                                })
                              }
                              className="h-5 w-6 cursor-pointer rounded border-0"
                            />
                            <span>Warna Mask</span>
                          </label>
                          <div className="flex items-center gap-1">
                            {[
                              '#000000',
                              '#ffffff',
                              document.theme.backgroundColor,
                              document.theme.primaryColor,
                              '#171f31',
                            ].map((swatch, idx) => (
                              <button
                                key={`${swatch}-${idx}`}
                                type="button"
                                onClick={() =>
                                  updateStyle({
                                    backgroundColor: 'transparent',
                                    backgroundGradient: buildFadeMaskGradient({
                                      ...maskState,
                                      hex: swatch,
                                    }),
                                  })
                                }
                                title={`Warna ${swatch}`}
                                className={`h-4 w-4 rounded-full border transition-transform hover:scale-110 ${
                                  maskState.hex.toLowerCase() === swatch.toLowerCase()
                                    ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                                    : 'border-stone-300'
                                }`}
                                style={{ backgroundColor: swatch }}
                              />
                            ))}
                          </div>
                        </div>

                        {/* Direction Buttons */}
                        <div className="space-y-1">
                          <div className="text-[10px] font-medium text-stone-500">Arah Transparan</div>
                          <div className="grid grid-cols-3 gap-1">
                            {(
                              [
                                { id: 'to top', label: 'Bawah ↑' },
                                { id: 'to bottom', label: 'Atas ↓' },
                                { id: 'to right', label: 'Kiri →' },
                                { id: 'to left', label: 'Kanan ←' },
                                { id: 'edges', label: 'Atas & Bawah' },
                                { id: 'vignette', label: 'Vignette' },
                              ] as Array<{ id: FadeMaskDirection; label: string }>
                            ).map((dir) => (
                              <button
                                key={dir.id}
                                type="button"
                                onClick={() =>
                                  updateStyle({
                                    backgroundColor: 'transparent',
                                    backgroundGradient: buildFadeMaskGradient({
                                      ...maskState,
                                      direction: dir.id,
                                    }),
                                  })
                                }
                                className={`rounded-lg border py-1 text-[10px] font-semibold transition ${
                                  maskState.direction === dir.id
                                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                                    : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                                }`}
                              >
                                {dir.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Opacity & Spread Sliders */}
                        <label className="block text-[10.5px]">
                          <span className="flex justify-between text-stone-600">
                            <span>Kepekatan Warna</span>
                            <span className="font-mono font-semibold">
                              {Math.round(maskState.opacity * 100)}%
                            </span>
                          </span>
                          <input
                            type="range"
                            min={0.15}
                            max={1}
                            step={0.05}
                            value={maskState.opacity}
                            onChange={(e) =>
                              updateStyle({
                                backgroundColor: 'transparent',
                                backgroundGradient: buildFadeMaskGradient({
                                  ...maskState,
                                  opacity: Number(e.target.value),
                                }),
                              })
                            }
                            className="mt-0.5 w-full accent-[var(--accent)]"
                          />
                        </label>

                        <label className="block text-[10.5px]">
                          <span className="flex justify-between text-stone-600">
                            <span>Jangkauan Pudar</span>
                            <span className="font-mono font-semibold">{maskState.spread}%</span>
                          </span>
                          <input
                            type="range"
                            min={25}
                            max={100}
                            step={5}
                            value={maskState.spread}
                            onChange={(e) =>
                              updateStyle({
                                backgroundColor: 'transparent',
                                backgroundGradient: buildFadeMaskGradient({
                                  ...maskState,
                                  spread: Number(e.target.value),
                                }),
                              })
                            }
                            className="mt-0.5 w-full accent-[var(--accent)]"
                          />
                        </label>
                      </div>
                    ) : isGrad ? (
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          'linear-gradient(135deg, #f2662a 0%, #f5b895 100%)',
                          'linear-gradient(135deg, #faf7f2 0%, #d8c8b0 100%)',
                          'linear-gradient(135deg, #171f31 0%, #3a4f7a 100%)',
                          'linear-gradient(135deg, #dce5dc 0%, #9ab59e 100%)',
                          'linear-gradient(135deg, #f3d7cc 0%, #c98878 100%)',
                          'linear-gradient(135deg, #e5d4b3 0%, #b08b4f 100%)',
                        ].map((grad) => (
                          <button
                            key={grad}
                            type="button"
                            onClick={() => updateStyle({ backgroundGradient: grad })}
                            className={`h-7 rounded-lg border transition-transform hover:scale-105 ${
                              s.backgroundGradient === grad
                                ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/30'
                                : 'border-stone-200'
                            }`}
                            style={{ backgroundImage: grad }}
                            title="Apply gradient fill"
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {selected.type !== 'shape' && (
                          <label className="flex items-center justify-between rounded-lg border border-stone-200 px-2 py-1">
                            <span className="text-[11px]">Text</span>
                            <input
                              type="color"
                              value={s.color ?? document.theme.textColor}
                              onChange={(e) => updateStyle({ color: e.target.value })}
                              className="h-5 w-6 cursor-pointer border-0"
                            />
                          </label>
                        )}
                        <label
                          className={`flex items-center justify-between rounded-lg border border-stone-200 px-2 py-1 ${
                            selected.type === 'shape' ? 'col-span-2' : ''
                          }`}
                        >
                          <span className="text-[11px]">Fill Color</span>
                          <input
                            type="color"
                            value={
                              s.backgroundColor && s.backgroundColor !== 'transparent'
                                ? s.backgroundColor
                                : '#ffffff'
                            }
                            onChange={(e) =>
                              updateStyle({
                                backgroundColor: e.target.value,
                                backgroundGradient: undefined,
                              })
                            }
                            className="h-5 w-6 cursor-pointer border-0"
                          />
                        </label>
                      </div>
                    )}
                  </>
                );
              })()}

              {/* Stroke Controls */}
              <div className="space-y-2 border-t border-stone-100 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                    Stroke
                  </span>
                  {s.borderWidth > 0 && (
                    <button
                      type="button"
                      onClick={() => updateStyle({ borderWidth: 0 })}
                      className="text-[10px] font-semibold text-stone-400 hover:text-stone-700"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center justify-between rounded-lg border border-stone-200 px-2 py-1">
                    <span className="text-[11px]">Color</span>
                    <input
                      type="color"
                      value={s.borderColor ?? document.theme.primaryColor}
                      onChange={(e) =>
                        updateStyle({
                          borderColor: e.target.value,
                          borderWidth: s.borderWidth > 0 ? s.borderWidth : 2,
                          borderStyle: s.borderStyle === 'none' ? 'solid' : s.borderStyle,
                        })
                      }
                      className="h-5 w-6 cursor-pointer border-0"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1 rounded-lg border border-stone-200 px-2 py-1">
                    <span className="text-[10px] text-stone-500">Width</span>
                    <input
                      type="number"
                      min={0}
                      max={24}
                      value={s.borderWidth}
                      onChange={(e) =>
                        updateStyle({
                          borderWidth: Number(e.target.value),
                          borderColor: s.borderColor ?? document.theme.primaryColor,
                          borderStyle: s.borderStyle === 'none' ? 'solid' : s.borderStyle,
                        })
                      }
                      className="w-11 text-right text-xs text-stone-900 outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-1">
                  {(['solid', 'dashed', 'dotted'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        updateStyle({
                          borderStyle: st,
                          borderWidth: s.borderWidth > 0 ? s.borderWidth : 2,
                          borderColor: s.borderColor ?? document.theme.primaryColor,
                        })
                      }
                      className={`rounded-lg border py-1 text-[10.5px] font-medium capitalize transition-colors ${
                        s.borderWidth > 0 && s.borderStyle === st
                          ? 'border-stone-900 bg-stone-900 text-white'
                          : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <label className="block text-[11px]">
                  <span className="flex justify-between text-stone-600">
                    <span>Corner Radius</span>
                    <span>{s.borderRadius}px</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    value={Math.min(200, s.borderRadius)}
                    onChange={(e) => updateStyle({ borderRadius: Number(e.target.value) })}
                    className="mt-1 w-full"
                  />
                </label>
              </div>

              {/* Effects Controls */}
              <div className="space-y-2.5 border-t border-stone-100 pt-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                  Effects
                </div>

                {/* Shadow & Glow Presets */}
                <div className="space-y-1">
                  <div className="text-[10px] font-medium text-stone-500">Shadow & Glow</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { label: 'None', value: '' },
                        { label: 'Soft', value: '0 8px 20px rgba(0, 0, 0, 0.12)' },
                        { label: 'Elevated', value: '0 16px 32px rgba(0, 0, 0, 0.22)' },
                        { label: 'Hard', value: '6px 6px 0px rgba(23, 31, 49, 0.25)' },
                        { label: 'Glow', value: '0 0 22px rgba(242, 102, 42, 0.45)' },
                        { label: 'Inner Ring', value: 'inset 0 0 0 2px rgba(255, 255, 255, 0.45)' },
                      ] as const
                    ).map((preset) => {
                      const active = (s.boxShadow ?? '') === preset.value;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => updateStyle({ boxShadow: preset.value || undefined })}
                          className={`rounded-lg border py-1 text-[10px] font-medium transition-colors ${
                            active
                              ? 'border-stone-900 bg-stone-900 text-white'
                              : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block text-[11px]">
                  <span className="flex justify-between text-stone-600">
                    <span>Opacity</span>
                    <span>{Math.round(s.opacity * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={s.opacity}
                    onChange={(e) => updateStyle({ opacity: Number(e.target.value) })}
                    className="mt-1 w-full"
                  />
                </label>

                {/* Text Glow & Retro Halation Presets (for text/button/countdown layers) */}
                {(selected.type === 'text' || Boolean(s.typography)) && (() => {
                  const baseColor = s.color ?? document.theme.textColor ?? '#ff1a0a';
                  return (
                    <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50/70 p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-600">
                          Text Glow &amp; Halation Presets
                        </span>
                        {s.textShadow && (
                          <button
                            type="button"
                            onClick={() => updateStyle({ textShadow: undefined, filterBlur: 0 })}
                            className="text-[9.5px] font-semibold text-rose-600 hover:underline"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {TEXT_EFFECT_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            title={preset.description}
                            onClick={() => updateStyle(preset.buildPatch(baseColor))}
                            className="group flex flex-col items-center gap-1 rounded-lg border border-stone-200 bg-white p-1.5 text-center transition hover:border-[var(--accent)]"
                          >
                            <span
                              className="flex h-8 w-full items-center justify-center rounded-md text-sm font-extrabold tracking-tight"
                              style={{
                                backgroundColor: preset.previewBg,
                                color: preset.previewColor,
                                textShadow: preset.previewShadow,
                                filter: preset.previewBlur ? `blur(${preset.previewBlur}px)` : undefined,
                              }}
                            >
                              Aa
                            </span>
                            <span className="line-clamp-1 text-[9.5px] font-semibold text-stone-700">
                              {preset.label}
                            </span>
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 pt-0.5">
                        <label className="flex items-center gap-1 text-[10px] font-medium text-stone-600">
                          <span>Glow</span>
                          <input
                            type="color"
                            defaultValue={baseColor.startsWith('#') ? baseColor : '#ff1a0a'}
                            onChange={(e) =>
                              updateStyle({
                                textShadow: buildCustomTextGlow(e.target.value, 16),
                              })
                            }
                            className="h-5 w-6 cursor-pointer rounded border border-stone-200 bg-white p-0"
                          />
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={36}
                          step={2}
                          defaultValue={s.textShadow ? 16 : 0}
                          title="Radius Text Glow (px)"
                          onChange={(e) => {
                            const r = Number(e.target.value);
                            updateStyle({
                              textShadow: r > 0 ? buildCustomTextGlow(baseColor, r) : undefined,
                            });
                          }}
                          className="flex-1 accent-[var(--accent)]"
                        />
                      </div>
                    </div>
                  );
                })()}

                <label className="block text-[11px]">
                  <span className="flex justify-between text-stone-600">
                    <span>Layer Blur</span>
                    <span>{s.filterBlur ?? 0}px</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    step={0.5}
                    value={s.filterBlur ?? 0}
                    onChange={(e) => updateStyle({ filterBlur: Number(e.target.value) })}
                    className="mt-1 w-full"
                  />
                </label>

                <label className="block text-[11px]">
                  <span className="flex justify-between text-stone-600">
                    <span>Glass Backdrop Blur</span>
                    <span>{s.backdropBlur ?? 0}px</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    step={1}
                    value={s.backdropBlur ?? 0}
                    onChange={(e) => updateStyle({ backdropBlur: Number(e.target.value) })}
                    className="mt-1 w-full"
                  />
                </label>

                <label className="block text-[10px] text-stone-500">
                  Blend Mode (Photoshop Style)
                  <select
                    value={s.blendMode ?? 'normal'}
                    onChange={(e) =>
                      updateStyle({
                        blendMode: e.target.value as BlendMode,
                      })
                    }
                    className="mt-0.5 w-full rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs text-stone-900"
                  >
                    {BLEND_MODE_OPTIONS.map((bm) => (
                      <option key={bm.value} value={bm.value}>
                        {bm.label}
                      </option>
                    ))}
                  </select>
                  <span className="mt-0.5 block text-[9.5px] text-stone-400">
                    {BLEND_MODE_OPTIONS.find((bm) => bm.value === (s.blendMode ?? 'normal'))?.hint}
                  </span>
                </label>
              </div>
            </div>

            {/* Quick Link to Dedicated Animations Panel */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Animations ({selected.animations.length})
                </span>
                {selected.animations.length > 0 && (
                  <button
                    type="button"
                    onClick={triggerReplay}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--panel)] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-[var(--panel-2)]"
                  >
                    <Play className="h-2.5 w-2.5" />
                    <span>Play</span>
                  </button>
                )}
              </div>

              {selected.animations.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {selected.animations.map((a) => (
                    <span
                      key={a.id}
                      className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]"
                    >
                      {ANIMATION_PRESET_LABELS[a.preset]}
                    </span>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={openAnimationsPanel}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--line-2)] bg-[var(--card-2)] py-2 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
              >
                <Wand2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Open Animations Panel</span>
              </button>
            </div>
          </div>
        );
      })()}

      <FontPickerModal
        open={fontModal.open}
        initialTab={fontModal.tab}
        onClose={() => setFontModal((m) => ({ ...m, open: false }))}
        syncedFonts={syncedFonts}
        onSyncedFontsChange={setSyncedFonts}
        onSelectFont={(font) => {
          if (fontModal.target === 'group' && selectedIds.length > 1) {
            const targets = page.components.filter(
              (c) =>
                selectedIds.includes(c.id) &&
                (c.type === 'text' || c.type === 'button' || Boolean(c.style.typography))
            );
            if (targets.length > 0) {
              pushSnapshot();
              for (const cmp of targets) {
                updateComponent(
                  cmp.id,
                  (c) => ({
                    ...c,
                    style: {
                      ...c.style,
                      typography: {
                        fontSize: c.style.typography?.fontSize ?? 16,
                        fontWeight: c.style.typography?.fontWeight ?? 400,
                        lineHeight: c.style.typography?.lineHeight ?? 1.4,
                        letterSpacing: c.style.typography?.letterSpacing ?? 0,
                        textAlign: c.style.typography?.textAlign ?? 'center',
                        textTransform: c.style.typography?.textTransform ?? 'none',
                        textDecoration: c.style.typography?.textDecoration ?? 'none',
                        ...(c.style.typography ?? {}),
                        fontFamily: font.familyName,
                      },
                    },
                  }),
                  false
                );
              }
            }
          } else if (selected && fontModal.target === 'rsvp-heading') {
            updateComponent(selected.id, (c) => ({
              ...c,
              props: {
                ...c.props,
                headingFont: font.familyName,
              },
            }));
          } else if (selected && fontModal.target === 'rsvp-body') {
            updateComponent(selected.id, (c) => ({
              ...c,
              props: {
                ...c.props,
                bodyFont: font.familyName,
              },
            }));
          } else if (selected) {
            updateComponent(selected.id, (c) => ({
              ...c,
              style: {
                ...c.style,
                typography: {
                  fontSize: c.style.typography?.fontSize ?? 16,
                  fontWeight: c.style.typography?.fontWeight ?? 400,
                  lineHeight: c.style.typography?.lineHeight ?? 1.4,
                  letterSpacing: c.style.typography?.letterSpacing ?? 0,
                  textAlign: c.style.typography?.textAlign ?? 'center',
                  textTransform: c.style.typography?.textTransform ?? 'none',
                  textDecoration: c.style.typography?.textDecoration ?? 'none',
                  ...(c.style.typography ?? {}),
                  fontFamily: font.familyName,
                },
              },
            }));
          }
        }}
      />
    </div>
  );
}
