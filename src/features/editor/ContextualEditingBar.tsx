import { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowUp,
  Bold,
  Copy,
  Group,
  ImagePlus,
  Italic,
  Loader2,
  Lock,
  Minus,
  Paintbrush,
  Plus,
  RotateCcw,
  Sparkles,
  Strikethrough,
  Trash2,
  Underline,
  Ungroup,
  Unlock,
} from 'lucide-react';
import type { BlendMode, ComponentStyle, TypographyStyle } from '../../core/document/schema';
import { GOOGLE_FONT_CATALOG } from '../../core/document/defaults';
import { generateId } from '../../core/utils/tokens';
import { BLEND_MODE_OPTIONS } from '../../services/aiBackgroundRemover';
import { repository } from '../../services/repository';
import { useAuthStore } from '../../services/authStore';
import { useEditorStore } from './editorStore';

const WEIGHT_OPTIONS: Array<{ label: string; value: number }> = [
  { label: 'Thin', value: 200 },
  { label: 'Light', value: 300 },
  { label: 'Regular', value: 400 },
  { label: 'Medium', value: 500 },
  { label: 'SemiBold', value: 600 },
  { label: 'Bold', value: 700 },
  { label: 'ExtraBold', value: 800 },
];

/**
 * Separate Contextual Editing Tools Bar rendered directly beneath the TopToolsBar
 * whenever one or more canvas objects are active/selected.
 */
export function ContextualEditingBar() {
  const { user } = useAuthStore();
  const slideUploadInputRef = useRef<HTMLInputElement>(null);
  const [uploadingSlides, setUploadingSlides] = useState(false);
  const {
    document,
    activePageId,
    selectedIds,
    breakpoint,
    updateComponent,
    addMediaAsset,
    pushSnapshot,
    alignSelected,
    groupSelected,
    ungroupSelected,
    duplicateSelected,
    deleteSelected,
    toggleLock,
    reorderLayer,
    aiProcessing,
    runAiBackgroundRemoval,
    restoreOriginalImage,
    openCutoutRefiner,
  } = useEditorStore();

  if (!document || selectedIds.length === 0) return null;
  const page = document.pages.find((p) => p.id === activePageId);
  if (!page) return null;

  const selectedComps = page.components.filter((c) => selectedIds.includes(c.id));
  if (selectedComps.length === 0) return null;

  const isMulti = selectedComps.length > 1;
  const selected = !isMulti ? selectedComps[0] : null;

  const customFonts = document.customFonts.map((f) => f.familyName);
  const customFontSet = new Set(customFonts.map((f) => f.toLowerCase()));
  const googleFonts = GOOGLE_FONT_CATALOG.filter((f) => !customFontSet.has(f.toLowerCase()));

  const updateSelectedStyle = (patch: Partial<ComponentStyle>) => {
    if (!selected) return;
    updateComponent(selected.id, (c) => ({
      ...c,
      style: { ...c.style, ...patch },
    }));
  };

  const updateSelectedTypo = (patch: Partial<TypographyStyle>) => {
    if (!selected) return;
    updateComponent(selected.id, (c) => ({
      ...c,
      style: {
        ...c.style,
        typography: {
          fontFamily: document.theme.bodyFont,
          fontSize: 16,
          fontWeight: 400,
          fontStyle: 'normal',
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

  const textGroupComps = isMulti
    ? selectedComps.filter(
        (c) => c.type === 'text' || c.type === 'button' || Boolean(c.style.typography)
      )
    : [];

  const updateGroupTypo = (patch: Partial<TypographyStyle>) => {
    if (textGroupComps.length === 0) return;
    pushSnapshot();
    for (const cmp of textGroupComps) {
      updateComponent(
        cmp.id,
        (c) => ({
          ...c,
          style: {
            ...c.style,
            typography: {
              fontFamily: document.theme.bodyFont,
              fontSize: 16,
              fontWeight: 400,
              fontStyle: 'normal',
              lineHeight: 1.4,
              letterSpacing: 0,
              textAlign: 'center',
              textTransform: 'none',
              textDecoration: 'none',
              ...(c.style.typography ?? {}),
              ...patch,
            },
          },
        }),
        false
      );
    }
  };

  const updateGroupColor = (hex: string) => {
    pushSnapshot();
    for (const cmp of selectedComps) {
      const usesFg =
        cmp.type === 'text' ||
        cmp.type === 'button' ||
        cmp.type === 'icon' ||
        cmp.type === 'divider' ||
        Boolean(cmp.style.typography) ||
        (cmp.type === 'shape' &&
          (cmp.props.shapeKind === 'vector-asset' ||
            cmp.props.shapeKind === 'iconify-svg' ||
            cmp.props.shapeKind === 'decorative-graphic'));
      updateComponent(
        cmp.id,
        (c) => ({
          ...c,
          style: usesFg
            ? { ...c.style, color: hex }
            : { ...c.style, backgroundColor: hex, backgroundGradient: undefined },
        }),
        false
      );
    }
  };

  const isTextLike =
    selected &&
    (selected.type === 'text' || selected.type === 'button' || selected.type === 'countdown');
  const isImage = selected?.type === 'image';
  const isShapeLike =
    selected &&
    (selected.type === 'shape' || selected.type === 'divider' || selected.type === 'icon');

  const btnCls = (active?: boolean) =>
    `flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-[11px] font-semibold transition-colors ${
      active
        ? 'bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]/40'
        : 'text-[var(--ink-2)] hover:bg-[var(--card-2)] hover:text-[var(--ink)]'
    }`;

  const sep = <span className="h-4 w-px shrink-0 bg-[var(--line-2)]" aria-hidden="true" />;

  const renderTypographyControls = (
    typo: TypographyStyle | undefined,
    color: string,
    onTypo: (patch: Partial<TypographyStyle>) => void,
    onColor: (hex: string) => void,
    showSizeAndFont: boolean
  ) => {
    const numWeight = Number(typo?.fontWeight ?? 400);
    const isBold = numWeight >= 600;
    const isItalic = typo?.fontStyle === 'italic';
    const isUnderline = typo?.textDecoration === 'underline';
    const isStrike = typo?.textDecoration === 'line-through';
    const currentTransform = typo?.textTransform ?? 'none';
    const currentAlign = typo?.textAlign ?? 'center';
    const liveFontSize =
      breakpoint === 'mobile'
        ? typo?.mobileFontSize ?? typo?.fontSize ?? 16
        : breakpoint === 'tablet'
          ? typo?.tabletFontSize ?? typo?.fontSize ?? 16
          : typo?.fontSize ?? 16;

    const setSize = (next: number) => {
      const clamped = Math.max(8, Math.min(240, Math.round(next)));
      if (breakpoint === 'mobile') onTypo({ mobileFontSize: clamped });
      else if (breakpoint === 'tablet') onTypo({ tabletFontSize: clamped });
      else onTypo({ fontSize: clamped });
    };

    return (
      <>
        {showSizeAndFont && (
          <>
            {/* Font Family */}
            <select
              aria-label="Font family"
              title="Font family"
              value={typo?.fontFamily ?? document.theme.headingFont}
              onChange={(e) => onTypo({ fontFamily: e.target.value })}
              className="h-7 max-w-[148px] rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-2 text-[11px] font-medium text-[var(--ink)] outline-none focus:border-[var(--accent)]"
            >
              {customFonts.length > 0 && (
                <optgroup label="My Fonts">
                  {customFonts.map((f) => (
                    <option key={`c-${f}`} value={f}>
                      {f}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Google Fonts">
                {googleFonts.map((f) => (
                  <option key={`g-${f}`} value={f}>
                    {f}
                  </option>
                ))}
              </optgroup>
            </select>

            {/* Font Weight (Thin -> ExtraBold) */}
            <select
              aria-label="Ketebalan font"
              title="Ketebalan font (Tipis - Tebal)"
              value={WEIGHT_OPTIONS.reduce((prev, curr) =>
                Math.abs(curr.value - numWeight) < Math.abs(prev.value - numWeight) ? curr : prev
              ).value}
              onChange={(e) => onTypo({ fontWeight: Number(e.target.value) })}
              className="h-7 rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-1.5 text-[11px] font-medium text-[var(--ink)] outline-none focus:border-[var(--accent)]"
            >
              {WEIGHT_OPTIONS.map((w) => (
                <option key={w.value} value={w.value}>
                  {w.label}
                </option>
              ))}
            </select>

            {/* Font Size Stepper */}
            <div className="flex h-7 items-center rounded-md border border-[var(--line-2)] bg-[var(--card-2)]">
              <button
                type="button"
                onClick={() => setSize(liveFontSize - 1)}
                title="Perkecil font"
                aria-label="Decrease font size"
                className="flex h-full w-6 items-center justify-center text-[var(--muted)] hover:text-[var(--ink)]"
              >
                <Minus className="h-3 w-3" />
              </button>
              <input
                type="number"
                aria-label="Font size"
                min={8}
                max={240}
                value={Math.round(liveFontSize)}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n)) setSize(n);
                }}
                className="w-9 bg-transparent text-center font-mono text-[11px] font-semibold text-[var(--ink)] outline-none"
              />
              <button
                type="button"
                onClick={() => setSize(liveFontSize + 1)}
                title="Perbesar font"
                aria-label="Increase font size"
                className="flex h-full w-6 items-center justify-center text-[var(--muted)] hover:text-[var(--ink)]"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>

            {sep}
          </>
        )}

        {/* Text Color */}
        <label
          title="Warna tulisan"
          className="flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-1.5"
        >
          <span className="text-[11px] font-bold text-[var(--ink)]">A</span>
          <input
            type="color"
            aria-label="Text color"
            value={color.startsWith('#') ? color : '#171f31'}
            onChange={(e) => onColor(e.target.value)}
            className="h-4 w-5 cursor-pointer border-0 bg-transparent"
          />
        </label>

        {sep}

        {/* Bold, Italic, Underline, Strikethrough */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onTypo({ fontWeight: isBold ? 400 : 700 })}
            title="Bold / Tebal"
            aria-label="Toggle bold"
            className={btnCls(isBold)}
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onTypo({ fontStyle: isItalic ? 'normal' : 'italic' })}
            title="Italic / Miring"
            aria-label="Toggle italic"
            className={btnCls(isItalic)}
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onTypo({ textDecoration: isUnderline ? 'none' : 'underline' })}
            title="Underline / Garis Bawah"
            aria-label="Toggle underline"
            className={btnCls(isUnderline)}
          >
            <Underline className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onTypo({ textDecoration: isStrike ? 'none' : 'line-through' })}
            title="Strikethrough / Coret"
            aria-label="Toggle strikethrough"
            className={btnCls(isStrike)}
          >
            <Strikethrough className="h-3.5 w-3.5" />
          </button>
        </div>

        {sep}

        {/* Case: Uppercase / Lowercase / Capitalize */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() =>
              onTypo({ textTransform: currentTransform === 'uppercase' ? 'none' : 'uppercase' })
            }
            title="UPPERCASE (Huruf Besar Semua)"
            aria-label="Uppercase"
            className={btnCls(currentTransform === 'uppercase')}
          >
            AA
          </button>
          <button
            type="button"
            onClick={() =>
              onTypo({ textTransform: currentTransform === 'lowercase' ? 'none' : 'lowercase' })
            }
            title="lowercase (Huruf Kecil Semua)"
            aria-label="Lowercase"
            className={btnCls(currentTransform === 'lowercase')}
          >
            aa
          </button>
          <button
            type="button"
            onClick={() =>
              onTypo({ textTransform: currentTransform === 'capitalize' ? 'none' : 'capitalize' })
            }
            title="Capitalize (Huruf Besar Tiap Kata)"
            aria-label="Capitalize"
            className={btnCls(currentTransform === 'capitalize')}
          >
            Aa
          </button>
        </div>

        {sep}

        {/* Text Alignment: Left, Center, Right, Justify */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onTypo({ textAlign: 'left' })}
            title="Rata Kiri"
            aria-label="Align left"
            className={btnCls(currentAlign === 'left')}
          >
            <AlignLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onTypo({ textAlign: 'center' })}
            title="Rata Tengah"
            aria-label="Align center"
            className={btnCls(currentAlign === 'center')}
          >
            <AlignCenter className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onTypo({ textAlign: 'right' })}
            title="Rata Kanan"
            aria-label="Align right"
            className={btnCls(currentAlign === 'right')}
          >
            <AlignRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onTypo({ textAlign: 'justify' })}
            title="Rata Kanan-Kiri (Justify)"
            aria-label="Align justify"
            className={btnCls(currentAlign === 'justify')}
          >
            <AlignJustify className="h-3.5 w-3.5" />
          </button>
        </div>

        {showSizeAndFont && (
          <>
            {sep}
            {/* Line Height & Letter Spacing */}
            <label
              title="Jarak Baris (Line Height)"
              className="flex h-7 items-center gap-1 rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-1.5 text-[10px] font-semibold text-[var(--muted)]"
            >
              <span>LH</span>
              <input
                type="number"
                step={0.1}
                min={0.6}
                max={4}
                value={Number((typo?.lineHeight ?? 1.4).toFixed(1))}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n)) onTypo({ lineHeight: Math.max(0.6, Math.min(4, n)) });
                }}
                className="w-9 bg-transparent font-mono text-[11px] font-semibold text-[var(--ink)] outline-none"
              />
            </label>
            <label
              title="Jarak Huruf (Letter Spacing)"
              className="flex h-7 items-center gap-1 rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-1.5 text-[10px] font-semibold text-[var(--muted)]"
            >
              <span>LS</span>
              <input
                type="number"
                step={0.5}
                min={-10}
                max={40}
                value={Number((typo?.letterSpacing ?? 0).toFixed(1))}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n)) onTypo({ letterSpacing: Math.max(-10, Math.min(40, n)) });
                }}
                className="w-9 bg-transparent font-mono text-[11px] font-semibold text-[var(--ink)] outline-none"
              />
            </label>
            <label
              title="Shear / Kemiringan Teks (-45° s/d 45°)"
              className="flex h-7 items-center gap-1 rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-1.5 text-[10px] font-semibold text-[var(--muted)]"
            >
              <span>Shear</span>
              <input
                type="number"
                step={1}
                min={-45}
                max={45}
                value={Math.round(typo?.shearDeg ?? 0)}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n)) onTypo({ shearDeg: Math.max(-45, Math.min(45, Math.round(n))) });
                }}
                className="w-9 bg-transparent font-mono text-[11px] font-semibold text-[var(--ink)] outline-none"
              />
              <span>°</span>
            </label>
          </>
        )}
      </>
    );
  };

  return (
    <div
      role="toolbar"
      aria-label="Editing tools"
      onPointerDown={(e) => e.stopPropagation()}
      className="pointer-events-auto absolute left-1/2 top-8 z-30 flex max-w-[calc(100%-2.5rem)] -translate-x-1/2 items-center rounded-2xl border border-[var(--line-2)] bg-[var(--card)]/95 px-2.5 py-1.5 shadow-[0_14px_38px_-10px_rgba(15,24,42,0.24)] backdrop-blur-md"
    >
      <div
        className="flex max-w-full items-center gap-1.5 overflow-x-auto"
        style={{ scrollbarWidth: 'none' }}
      >
        {/* Context Badge */}
        <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[var(--accent-text)]">
          {isMulti ? `Group (${selectedComps.length})` : selected?.type}
        </span>

        {sep}

        {/* 1. TEXT / BUTTON / COUNTDOWN */}
        {isTextLike &&
          selected &&
          renderTypographyControls(
            selected.style.typography,
            selected.style.color ?? document.theme.textColor,
            updateSelectedTypo,
            (hex) => updateSelectedStyle({ color: hex }),
            true
          )}

        {/* 1b. RSVP FORM FONTS */}
        {!isMulti && selected?.type === 'rsvp' && (
          <>
            <select
              aria-label="Font judul RSVP"
              title="Font judul RSVP"
              value={
                typeof selected.props.headingFont === 'string' ? selected.props.headingFont : ''
              }
              onChange={(e) =>
                updateComponent(selected.id, (c) => ({
                  ...c,
                  props: { ...c.props, headingFont: e.target.value },
                }))
              }
              className="h-7 max-w-[144px] rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-2 text-[11px] font-medium text-[var(--ink)] outline-none focus:border-[var(--accent)]"
            >
              <option value="">Judul: Tema</option>
              {customFonts.length > 0 && (
                <optgroup label="My Fonts">
                  {customFonts.map((f) => (
                    <option key={`rsvp-ch-${f}`} value={f}>
                      {f}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Google Fonts">
                {googleFonts.map((f) => (
                  <option key={`rsvp-gh-${f}`} value={f}>
                    {f}
                  </option>
                ))}
              </optgroup>
            </select>

            <select
              aria-label="Font isi RSVP"
              title="Font isi & form RSVP"
              value={typeof selected.props.bodyFont === 'string' ? selected.props.bodyFont : ''}
              onChange={(e) =>
                updateComponent(selected.id, (c) => ({
                  ...c,
                  props: { ...c.props, bodyFont: e.target.value },
                }))
              }
              className="h-7 max-w-[144px] rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-2 text-[11px] font-medium text-[var(--ink)] outline-none focus:border-[var(--accent)]"
            >
              <option value="">Isi: Tema</option>
              {customFonts.length > 0 && (
                <optgroup label="My Fonts">
                  {customFonts.map((f) => (
                    <option key={`rsvp-cb-${f}`} value={f}>
                      {f}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Google Fonts">
                {googleFonts.map((f) => (
                  <option key={`rsvp-gb-${f}`} value={f}>
                    {f}
                  </option>
                ))}
              </optgroup>
            </select>
          </>
        )}

        {/* 2. IMAGE */}
        {isImage && selected && (() => {
          const aiJob = aiProcessing[selected.id];
          const hasOriginal = Boolean(
            typeof selected.props.originalSrc === 'string' &&
              selected.props.originalSrc &&
              selected.props.bgRemoved
          );
          const hasSrc = Boolean(
            typeof selected.props.src === 'string' && selected.props.src.trim()
          );
          return (
            <>
              <button
                type="button"
                disabled={!hasSrc || Boolean(aiJob)}
                onClick={() => void runAiBackgroundRemoval(selected.id)}
                title="Hapus background foto otomatis dengan AI (gratis di browser)"
                className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-gradient-to-r from-[#D9653B] to-[#E28743] px-2.5 text-[11px] font-semibold text-white shadow-xs transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {aiJob ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{aiJob.error ? 'Gagal' : `AI ${aiJob.progress}%`}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Hapus BG</span>
                  </>
                )}
              </button>
              {hasSrc && !aiJob && (
                <button
                  type="button"
                  onClick={() => openCutoutRefiner(selected.id)}
                  title="Rapikan potongan dengan kuas Restore / Erase"
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-emerald-300/80 bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <Paintbrush className="h-3 w-3" />
                  <span>Rapikan</span>
                </button>
              )}
              {hasOriginal && !aiJob && (
                <button
                  type="button"
                  onClick={() => restoreOriginalImage(selected.id)}
                  title="Kembalikan gambar asli sebelum potong background"
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-2 text-[11px] font-medium text-[var(--ink-2)] hover:bg-[var(--well)]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Asli</span>
                </button>
              )}
              {sep}
              <select
                aria-label="Image fit"
                title="Object Fit"
                value={selected.style.objectFit}
                onChange={(e) =>
                  updateSelectedStyle({
                    objectFit: e.target.value as 'cover' | 'contain' | 'fill' | 'none',
                  })
                }
                className="h-7 rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-2 text-[11px] font-medium text-[var(--ink)] outline-none"
              >
                <option value="cover">Fit: Cover</option>
                <option value="contain">Fit: Contain</option>
                <option value="fill">Fit: Fill</option>
              </select>
              <select
                aria-label="Image mask"
                title="Image Mask"
                value={selected.style.imageMask}
                onChange={(e) =>
                  updateSelectedStyle({
                    imageMask: e.target.value as
                      | 'none'
                      | 'arch'
                      | 'circle'
                      | 'rounded'
                      | 'diamond'
                      | 'pill',
                  })
                }
                className="h-7 rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-2 text-[11px] font-medium text-[var(--ink)] outline-none"
              >
                <option value="none">Mask: None</option>
                <option value="arch">Mask: Arch</option>
                <option value="circle">Mask: Circle</option>
                <option value="pill">Mask: Pill</option>
                <option value="diamond">Mask: Diamond</option>
              </select>
              <label
                title="Border Radius"
                className="flex h-7 items-center gap-1 rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-1.5 text-[10px] font-semibold text-[var(--muted)]"
              >
                <span>R</span>
                <input
                  type="number"
                  min={0}
                  max={400}
                  value={selected.style.borderRadius}
                  onChange={(e) =>
                    updateSelectedStyle({ borderRadius: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-10 bg-transparent font-mono text-[11px] font-semibold text-[var(--ink)] outline-none"
                />
              </label>
            </>
          );
        })()}

        {/* 2B. SLIDER / GALLERY QUICK UPLOAD */}
        {selected && (selected.type === 'slider' || selected.type === 'gallery') && (() => {
          const propKey = selected.type === 'slider' ? 'slides' : 'images';
          const currentItems = Array.isArray(selected.props[propKey])
            ? (selected.props[propKey] as Array<{ id: string; url: string; caption?: string }>)
            : [];
          const handleQuickUpload = async (files: FileList | null) => {
            if (!user || !files || files.length === 0) return;
            setUploadingSlides(true);
            try {
              const added: Array<{ id: string; url: string; caption?: string }> = [];
              for (const file of Array.from(files)) {
                if (!file.type.startsWith('image/')) continue;
                const asset = await repository.uploadAsset(user, file, 'image');
                addMediaAsset(asset);
                added.push({ id: generateId('slide'), url: asset.url, caption: '' });
              }
              if (added.length > 0) {
                updateComponent(
                  selected.id,
                  (c) => ({
                    ...c,
                    props: { ...c.props, [propKey]: [...currentItems, ...added] },
                  }),
                  true
                );
              }
            } finally {
              setUploadingSlides(false);
              if (slideUploadInputRef.current) slideUploadInputRef.current.value = '';
            }
          };

          return (
            <>
              <input
                ref={slideUploadInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => void handleQuickUpload(e.target.files)}
              />
              <button
                type="button"
                disabled={uploadingSlides}
                onClick={() => slideUploadInputRef.current?.click()}
                title="Upload foto baru ke slider / galeri"
                className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-[var(--accent)] px-2.5 text-[11px] font-semibold text-white shadow-xs transition hover:bg-[var(--accent-hi)] disabled:opacity-60"
              >
                {uploadingSlides ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="h-3.5 w-3.5" />
                )}
                <span>{uploadingSlides ? 'Mengunggah...' : 'Upload Foto'}</span>
              </button>
              <span className="shrink-0 rounded-md bg-[var(--card-2)] px-2 py-1 text-[10.5px] font-semibold text-[var(--muted)]">
                {currentItems.length} foto
              </span>
              {selected.type === 'slider' && (
                <>
                  <select
                    aria-label="Animasi transisi slider"
                    title="Animasi Transisi Slider"
                    value={String(selected.props.transition ?? 'slide')}
                    onChange={(e) =>
                      updateComponent(
                        selected.id,
                        (c) => ({
                          ...c,
                          props: { ...c.props, transition: e.target.value },
                        }),
                        true
                      )
                    }
                    className="h-7 rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-2 text-[11px] font-medium text-[var(--ink)] outline-none"
                  >
                    <option value="slide">Anim: Slide</option>
                    <option value="fade">Anim: Fade</option>
                    <option value="ken-burns">Anim: Ken Burns</option>
                    <option value="zoom">Anim: Zoom</option>
                    <option value="blur">Anim: Blur</option>
                    <option value="flip">Anim: 3D Flip</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      updateComponent(
                        selected.id,
                        (c) => ({
                          ...c,
                          props: { ...c.props, autoplay: !(c.props.autoplay ?? true) },
                        }),
                        true
                      )
                    }
                    className={btnCls(Boolean(selected.props.autoplay ?? true))}
                    title="Toggle Autoplay Slider"
                  >
                    <span className="px-1 text-[10.5px] font-semibold">Autoplay</span>
                  </button>
                </>
              )}
            </>
          );
        })()}

        {/* 3. SHAPE / DIVIDER / ICON */}
        {isShapeLike && selected && (
          <>
            <label
              title="Warna Fill / Objek"
              className="flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-1.5 text-[10px] font-semibold text-[var(--muted)]"
            >
              <span>Fill</span>
              <input
                type="color"
                value={
                  selected.type === 'shape' &&
                  selected.props.shapeKind !== 'vector-asset' &&
                  selected.props.shapeKind !== 'iconify-svg' &&
                  selected.props.shapeKind !== 'decorative-graphic'
                    ? selected.style.backgroundColor &&
                      selected.style.backgroundColor !== 'transparent'
                      ? selected.style.backgroundColor
                      : '#d8c8b0'
                    : selected.style.color ?? document.theme.primaryColor
                }
                onChange={(e) => {
                  if (
                    selected.type === 'shape' &&
                    selected.props.shapeKind !== 'vector-asset' &&
                    selected.props.shapeKind !== 'iconify-svg' &&
                    selected.props.shapeKind !== 'decorative-graphic'
                  ) {
                    updateSelectedStyle({
                      backgroundColor: e.target.value,
                      backgroundGradient: undefined,
                    });
                  } else {
                    updateSelectedStyle({ color: e.target.value });
                  }
                }}
                className="h-4 w-5 cursor-pointer border-0 bg-transparent"
              />
            </label>

            {selected.type === 'shape' && (
              <>
                <label
                  title="Ketebalan Stroke"
                  className="flex h-7 items-center gap-1 rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-1.5 text-[10px] font-semibold text-[var(--muted)]"
                >
                  <span>Stroke</span>
                  <input
                    type="number"
                    min={0}
                    max={24}
                    value={selected.style.borderWidth}
                    onChange={(e) =>
                      updateSelectedStyle({ borderWidth: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-8 bg-transparent font-mono text-[11px] font-semibold text-[var(--ink)] outline-none"
                  />
                  <input
                    type="color"
                    title="Warna Stroke"
                    value={selected.style.borderColor ?? document.theme.primaryColor}
                    onChange={(e) => updateSelectedStyle({ borderColor: e.target.value })}
                    className="h-4 w-4 cursor-pointer border-0 bg-transparent"
                  />
                </label>

                <label
                  title="Sudut Lengkung (Radius)"
                  className="flex h-7 items-center gap-1 rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-1.5 text-[10px] font-semibold text-[var(--muted)]"
                >
                  <span>R</span>
                  <input
                    type="number"
                    min={0}
                    max={400}
                    value={selected.style.borderRadius}
                    onChange={(e) =>
                      updateSelectedStyle({ borderRadius: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-9 bg-transparent font-mono text-[11px] font-semibold text-[var(--ink)] outline-none"
                  />
                </label>
              </>
            )}
          </>
        )}

        {/* 4. GROUP / MULTI-SELECTION */}
        {isMulti && (
          <>
            <div className="flex items-center gap-0.5">
              <button type="button" onClick={() => alignSelected('left')} title="Align Left" className={btnCls()}>
                <AlignStartVertical className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => alignSelected('center-h')} title="Align Center H" className={btnCls()}>
                <AlignCenterVertical className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => alignSelected('right')} title="Align Right" className={btnCls()}>
                <AlignEndVertical className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => alignSelected('top')} title="Align Top" className={btnCls()}>
                <AlignStartHorizontal className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => alignSelected('center-v')} title="Align Middle V" className={btnCls()}>
                <AlignCenterHorizontal className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => alignSelected('bottom')} title="Align Bottom" className={btnCls()}>
                <AlignEndHorizontal className="h-3.5 w-3.5" />
              </button>
            </div>

            {sep}

            <div className="flex items-center gap-0.5">
              <button type="button" onClick={groupSelected} title="Group (Cmd+G)" className={btnCls()}>
                <Group className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={ungroupSelected} title="Ungroup (Cmd+Shift+G)" className={btnCls()}>
                <Ungroup className="h-3.5 w-3.5" />
              </button>
            </div>

            {textGroupComps.length > 0 && (
              <>
                {sep}
                {renderTypographyControls(
                  textGroupComps[0]?.style.typography,
                  textGroupComps[0]?.style.color ?? document.theme.textColor,
                  updateGroupTypo,
                  updateGroupColor,
                  false
                )}
              </>
            )}
          </>
        )}

        {/* 5. UNIVERSAL QUICK ACTIONS (Opacity, Layer Order, Lock, Duplicate, Delete) */}
        {sep}

        {selected && (
          <>
            <select
              aria-label="Blend mode"
              title="Blend Mode (Multiply untuk hapus putih, Screen untuk hapus hitam)"
              value={selected.style.blendMode ?? 'normal'}
              onChange={(e) =>
                updateSelectedStyle({ blendMode: e.target.value as BlendMode })
              }
              className="h-7 rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-1.5 text-[11px] font-medium text-[var(--ink)] outline-none"
            >
              {BLEND_MODE_OPTIONS.map((bm) => (
                <option key={bm.value} value={bm.value}>
                  {bm.value === 'normal' ? 'Blend: Normal' : bm.label}
                </option>
              ))}
            </select>

            <label
              title="Opacity"
              className="flex h-7 items-center gap-1 rounded-md border border-[var(--line-2)] bg-[var(--card-2)] px-1.5 text-[10px] font-semibold text-[var(--muted)]"
            >
              <span>Op</span>
              <input
                type="number"
                min={5}
                max={100}
                step={5}
                value={Math.round(selected.style.opacity * 100)}
                onChange={(e) => {
                  const pct = Math.max(5, Math.min(100, Number(e.target.value) || 100));
                  updateSelectedStyle({ opacity: pct / 100 });
                }}
                className="w-9 bg-transparent font-mono text-[11px] font-semibold text-[var(--ink)] outline-none"
              />
              <span>%</span>
            </label>

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => reorderLayer(selected.id, 'up')}
                title="Bring Forward"
                aria-label="Bring forward"
                className={btnCls()}
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => reorderLayer(selected.id, 'down')}
                title="Send Backward"
                aria-label="Send backward"
                className={btnCls()}
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => toggleLock(selected.id)}
                title={selected.locked ? 'Unlock' : 'Lock'}
                aria-label={selected.locked ? 'Unlock layer' : 'Lock layer'}
                className={btnCls(selected.locked)}
              >
                {selected.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
              </button>
            </div>
          </>
        )}

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={duplicateSelected}
            title="Duplicate (Cmd+D)"
            aria-label="Duplicate selection"
            className={btnCls()}
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={deleteSelected}
            title="Delete (Backspace)"
            aria-label="Delete selection"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--muted)] transition-colors hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
