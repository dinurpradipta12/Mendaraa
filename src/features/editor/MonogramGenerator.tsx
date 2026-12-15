import { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useEditorStore } from './editorStore';
import {
  getMonogramPalettes,
  MONOGRAM_PRESETS,
  resolveMonogramTokens,
  type MonogramInput,
  type MonogramPalette,
  type MonogramPreset,
} from './monogramLayouts';

const CONNECTORS = ['&', '+', '×', '♡', 'and'] as const;

function MonogramMiniPreview({
  presetId,
  input,
  palette,
}: {
  presetId: string;
  input: MonogramInput;
  palette: MonogramPalette;
}) {
  const t = resolveMonogramTokens(input);

  switch (presetId) {
    case 'interlocking-classic':
      return (
        <div className="relative flex h-24 w-full flex-col items-center justify-center overflow-hidden">
          {t.subtitle && (
            <div
              className="mb-0.5 truncate text-[7px] font-semibold uppercase tracking-[0.26em]"
              style={{ color: palette.accent, fontFamily: 'Plus Jakarta Sans, sans-serif' }}
            >
              {t.subtitle}
            </div>
          )}
          <div className="relative h-12 w-20">
            <span
              className="absolute left-2 top-0 text-[38px] leading-none"
              style={{ color: palette.primary, fontFamily: 'Cormorant Garamond, serif' }}
            >
              {t.i1}
            </span>
            <span
              className="absolute left-1/2 top-2 -translate-x-1/2 text-[22px] italic leading-none opacity-80"
              style={{ color: palette.muted, fontFamily: 'Cormorant Garamond, serif' }}
            >
              {t.connector}
            </span>
            <span
              className="absolute bottom-0 right-2 text-[38px] leading-none"
              style={{ color: palette.primary, fontFamily: 'Cormorant Garamond, serif' }}
            >
              {t.i2}
            </span>
          </div>
          {!t.isInitialsOnly && (
            <div
              className="mt-0.5 truncate text-[12px] font-medium"
              style={{ color: palette.primary, fontFamily: 'Cormorant Garamond, serif' }}
            >
              {t.first} {t.connector} {t.second}
            </div>
          )}
        </div>
      );

    case 'royal-crest':
      return (
        <div className="flex h-24 w-full flex-col items-center justify-center">
          <div
            className="flex h-12 w-12 items-center justify-center gap-1.5 rounded-full border"
            style={{ borderColor: palette.accent }}
          >
            <span
              className="text-[16px] leading-none"
              style={{ color: palette.primary, fontFamily: 'Cinzel, serif' }}
            >
              {t.i1}
            </span>
            <span className="h-5 w-px opacity-75" style={{ backgroundColor: palette.accent }} />
            <span
              className="text-[16px] leading-none"
              style={{ color: palette.primary, fontFamily: 'Cinzel, serif' }}
            >
              {t.i2}
            </span>
          </div>
          {!t.isInitialsOnly && (
            <div
              className="mt-1 truncate text-[16px] leading-none"
              style={{ color: palette.primary, fontFamily: 'Great Vibes, cursive' }}
            >
              {t.first} {t.connector} {t.second}
            </div>
          )}
        </div>
      );

    case 'calligraphy-overlay':
      return (
        <div className="relative flex h-24 w-full flex-col items-center justify-center overflow-hidden">
          <div
            className="select-none text-[42px] leading-none tracking-[0.18em] opacity-20"
            style={{ color: palette.accent, fontFamily: 'Cinzel, serif' }}
          >
            {t.i1} {t.i2}
          </div>
          <div
            className="absolute truncate text-[22px] leading-none"
            style={{ color: palette.primary, fontFamily: 'Great Vibes, cursive' }}
          >
            {t.isInitialsOnly ? `${t.i1} ${t.connector} ${t.i2}` : `${t.first} ${t.connector} ${t.second}`}
          </div>
        </div>
      );

    case 'stacked-editorial':
      return (
        <div className="flex h-24 w-full flex-col items-center justify-center leading-none">
          <div
            className="truncate text-[15px] font-medium uppercase tracking-[0.12em]"
            style={{ color: palette.primary, fontFamily: 'Playfair Display, serif' }}
          >
            {t.first}
          </div>
          <div
            className="my-0.5 text-[14px] italic"
            style={{ color: palette.accent, fontFamily: 'Cormorant Garamond, serif' }}
          >
            {t.connector}
          </div>
          <div
            className="truncate text-[15px] font-medium uppercase tracking-[0.12em]"
            style={{ color: palette.primary, fontFamily: 'Playfair Display, serif' }}
          >
            {t.second}
          </div>
        </div>
      );

    case 'minimalist-split-bar':
      return (
        <div className="flex h-24 w-full flex-col items-center justify-center gap-1.5 px-2">
          <div className="flex items-center gap-2">
            <span
              className="text-[20px] leading-none"
              style={{ color: palette.primary, fontFamily: 'Cinzel, serif' }}
            >
              {t.i1}
            </span>
            <span className="h-px w-5 opacity-75" style={{ backgroundColor: palette.accent }} />
            <span
              className="text-[12px] italic leading-none"
              style={{ color: palette.accent, fontFamily: 'Cormorant Garamond, serif' }}
            >
              {t.connector}
            </span>
            <span className="h-px w-5 opacity-75" style={{ backgroundColor: palette.accent }} />
            <span
              className="text-[20px] leading-none"
              style={{ color: palette.primary, fontFamily: 'Cinzel, serif' }}
            >
              {t.i2}
            </span>
          </div>
          {!t.isInitialsOnly && (
            <div
              className="truncate text-[8px] font-semibold uppercase tracking-[0.3em]"
              style={{ color: palette.primary, fontFamily: 'Manrope, sans-serif' }}
            >
              {t.first} {t.connector} {t.second}
            </div>
          )}
        </div>
      );

    case 'arched-monogram-seal':
      return (
        <div className="flex h-24 w-full items-center justify-center">
          <div
            className="flex h-20 w-16 flex-col items-center justify-center rounded-t-full border px-1.5"
            style={{ borderColor: palette.accent }}
          >
            <div
              className="text-[14px] leading-none tracking-[0.08em]"
              style={{ color: palette.primary, fontFamily: 'Cinzel, serif' }}
            >
              {t.i1}
              {t.connector}
              {t.i2}
            </div>
            <span className="my-1 h-px w-6 opacity-70" style={{ backgroundColor: palette.accent }} />
            {!t.isInitialsOnly && (
              <div
                className="max-w-full truncate text-[11px] leading-none"
                style={{ color: palette.primary, fontFamily: 'Great Vibes, cursive' }}
              >
                {t.first} & {t.second}
              </div>
            )}
          </div>
        </div>
      );

    case 'modern-magazine':
      return (
        <div className="relative flex h-24 w-full flex-col justify-center px-3">
          <div
            className="truncate text-left text-[15px] font-semibold uppercase tracking-[0.14em] leading-tight"
            style={{ color: palette.primary, fontFamily: 'Bodoni Moda, Playfair Display, serif' }}
          >
            {t.first}
          </div>
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[28px] leading-none opacity-90"
            style={{ color: palette.accent, fontFamily: 'Great Vibes, cursive' }}
          >
            {t.connector}
          </div>
          <div
            className="truncate text-right text-[15px] font-semibold uppercase tracking-[0.14em] leading-tight"
            style={{ color: palette.primary, fontFamily: 'Bodoni Moda, Playfair Display, serif' }}
          >
            {t.second}
          </div>
        </div>
      );

    case 'diamond-emblem':
      return (
        <div className="flex h-24 w-full flex-col items-center justify-center">
          <div className="relative flex h-12 w-12 items-center justify-center">
            <div
              className="h-9 w-9 rotate-45 border"
              style={{ borderColor: palette.accent }}
            />
            <span
              className="absolute text-[11px] font-medium tracking-[0.12em]"
              style={{ color: palette.primary, fontFamily: 'Cinzel, serif' }}
            >
              {t.i1}·{t.i2}
            </span>
          </div>
          {!t.isInitialsOnly && (
            <div
              className="mt-1 truncate text-[11px] font-medium"
              style={{ color: palette.primary, fontFamily: 'Cormorant Garamond, serif' }}
            >
              {t.first} {t.connector} {t.second}
            </div>
          )}
        </div>
      );

    case 'romantic-script-duo':
      return (
        <div className="flex h-24 w-full flex-col items-center justify-center gap-1 px-2">
          <div
            className="truncate text-[7px] font-semibold uppercase tracking-[0.26em]"
            style={{ color: palette.accent, fontFamily: 'Cinzel, serif' }}
          >
            {t.subtitle || 'THE WEDDING CELEBRATION'}
          </div>
          <div
            className="truncate text-[22px] leading-none"
            style={{ color: palette.primary, fontFamily: 'Great Vibes, cursive' }}
          >
            {t.first} {t.connector} {t.second}
          </div>
          <span className="h-px w-10 opacity-70" style={{ backgroundColor: palette.accent }} />
        </div>
      );

    case 'luxury-vertical-spine':
    default:
      return (
        <div className="flex h-24 w-full flex-col items-center justify-center leading-none">
          <span
            className="text-[20px]"
            style={{ color: palette.primary, fontFamily: 'Cormorant Garamond, serif' }}
          >
            {t.i1}
          </span>
          <span className="my-0.5 h-px w-4 opacity-70" style={{ backgroundColor: palette.accent }} />
          <span
            className="text-[11px] italic"
            style={{ color: palette.accent, fontFamily: 'Cormorant Garamond, serif' }}
          >
            {t.connector}
          </span>
          <span className="my-0.5 h-px w-4 opacity-70" style={{ backgroundColor: palette.accent }} />
          <span
            className="text-[20px]"
            style={{ color: palette.primary, fontFamily: 'Cormorant Garamond, serif' }}
          >
            {t.i2}
          </span>
        </div>
      );
  }
}

export function MonogramGenerator() {
  const document = useEditorStore((s) => s.document);
  const activePageId = useEditorStore((s) => s.activePageId);
  const addComponentGroup = useEditorStore((s) => s.addComponentGroup);

  const [first, setFirst] = useState('Dinur');
  const [second, setSecond] = useState('Amalia');
  const [subtitle, setSubtitle] = useState('THE WEDDING OF');
  const [connector, setConnector] = useState<string>('&');
  const [paletteId, setPaletteId] = useState<string>('theme');

  const palettes = useMemo(
    () => (document ? getMonogramPalettes(document.theme) : []),
    [document]
  );

  if (!document) return null;
  const activePage = document.pages.find((p) => p.id === activePageId);
  if (!activePage) return null;

  const activePalette = palettes.find((p) => p.id === paletteId) ?? palettes[0];
  const input: MonogramInput = { first, second, subtitle, connector };
  const tokens = resolveMonogramTokens(input);

  const handleInsert = (preset: MonogramPreset) => {
    const cw = activePage.canvas.desktop.width;
    const ch = activePage.canvas.desktop.height;
    const items = preset.build(input, activePalette, cw, ch);
    addComponentGroup(items, `${preset.name} (${tokens.i1}${tokens.connector}${tokens.i2})`);
  };

  return (
    <div className="space-y-3">
      {/* Input Controls */}
      <div className="space-y-2 rounded-[12px] border border-[var(--line)] bg-[var(--card-2)]/70 p-2.5">
        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <label
              htmlFor="mono-first"
              className="mb-0.5 block text-[9.5px] font-semibold uppercase tracking-wider text-[var(--muted)]"
            >
              Nama / Inisial 1
            </label>
            <input
              id="mono-first"
              type="text"
              value={first}
              onChange={(e) => setFirst(e.target.value)}
              placeholder="Dinur / D"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1.5 text-[11px] font-medium text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="mono-second"
              className="mb-0.5 block text-[9.5px] font-semibold uppercase tracking-wider text-[var(--muted)]"
            >
              Nama / Inisial 2
            </label>
            <input
              id="mono-second"
              type="text"
              value={second}
              onChange={(e) => setSecond(e.target.value)}
              placeholder="Amalia / A"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1.5 text-[11px] font-medium text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="mono-subtitle"
            className="mb-0.5 block text-[9.5px] font-semibold uppercase tracking-wider text-[var(--muted)]"
          >
            Subjudul / Tanggal (Opsional)
          </label>
          <input
            id="mono-subtitle"
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="THE WEDDING OF / 12.12.2026"
            className="w-full rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1.5 text-[11px] text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        {/* Connector & Palette Row */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-1">
            {CONNECTORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setConnector(c)}
                className={`h-6 min-w-[24px] rounded-md px-1.5 text-[10px] font-semibold transition-colors ${
                  connector === c
                    ? 'bg-[var(--panel)] text-white'
                    : 'bg-[var(--card)] text-[var(--ink-2)] hover:bg-[var(--accent-soft)]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1" role="group" aria-label="Warna monogram">
            {palettes.map((pal) => (
              <button
                key={pal.id}
                type="button"
                title={pal.label}
                aria-label={pal.label}
                onClick={() => setPaletteId(pal.id)}
                className={`flex h-5 w-5 items-center justify-center rounded-full border transition-transform ${
                  paletteId === pal.id
                    ? 'scale-110 border-[var(--accent)] ring-1 ring-[var(--accent)]'
                    : 'border-[var(--line)] hover:scale-105'
                }`}
                style={{
                  background: `linear-gradient(135deg, ${pal.primary} 50%, ${pal.accent} 50%)`,
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Generated Preview Cards */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[10px] font-semibold text-[var(--muted)]">
          <span className="inline-flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-[var(--accent-text)]" />
            {MONOGRAM_PRESETS.length} Layout Otomatis
          </span>
          <span className="text-[9.5px]">Klik untuk masukkan grup</span>
        </div>

        {MONOGRAM_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => handleInsert(preset)}
            className="group flex w-full flex-col overflow-hidden rounded-[12px] border border-[var(--line)] bg-[var(--card)] text-left transition-all hover:border-[var(--accent)] hover:shadow-sm"
          >
            <div className="w-full border-b border-[var(--line)]/70 bg-[#faf7f2] px-2 py-1 transition-colors group-hover:bg-[#fdfbf7]">
              <MonogramMiniPreview presetId={preset.id} input={input} palette={activePalette} />
            </div>
            <div className="px-2.5 py-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold text-[var(--ink)]">{preset.name}</span>
                <span className="rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[8.5px] font-semibold text-[var(--accent-text)]">
                  Grup
                </span>
              </div>
              <div className="mt-0.5 truncate text-[9.5px] font-medium text-[var(--accent-text)]">
                {preset.fontsLabel}
              </div>
              <div className="mt-0.5 text-[9.5px] leading-snug text-[var(--muted)]">
                {preset.description}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
