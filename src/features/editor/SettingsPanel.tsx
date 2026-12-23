import { useEditorStore, type RulerUnit } from './editorStore';
import { SHORTCUT_GROUPS } from './CanvasWorkspace';

const RULER_UNITS: Array<{ value: RulerUnit; label: string }> = [
  { value: 'px', label: 'px' },
  { value: 'cm', label: 'cm' },
  { value: 'mm', label: 'mm' },
  { value: 'in', label: 'in' },
];

const GRID_SIZES = [5, 10, 20, 40];
const NUDGE_STEPS = [1, 2, 5, 10];

export function SettingsPanel() {
  const {
    document,
    showRulers,
    rulerUnit,
    showGrid,
    gridSize,
    snapToGrid,
    snapToElements,
    nudgeStep,
    autoFit,
    zoom,
    toggleRulers,
    setRulerUnit,
    toggleGrid,
    setGridSize,
    toggleSnapToGrid,
    toggleSnapToElements,
    setNudgeStep,
    setAutoFit,
    setZoom,
    setViewEnabled,
    setMobileOnlyMode,
  } = useEditorStore();

  const desktopEnabled = document?.publish.desktopViewEnabled !== false;
  const tabletEnabled = document?.publish.tabletViewEnabled !== false;
  const isMobileOnly = !desktopEnabled && !tabletEnabled;

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink)]">
          Editor Settings
        </h3>
        <p className="mt-0.5 text-[10px] text-[var(--muted)]">
          Atur satuan ruler, grid, snapping, dan lihat semua keyboard shortcut.
        </p>
      </div>

      {/* Responsive View Availability */}
      <section className="space-y-2.5 border-b border-[var(--line)] pb-3.5">
        <div className="flex items-center justify-between">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted)]">
            Tampilan Aktif (View)
          </div>
          <button
            type="button"
            onClick={() => setMobileOnlyMode(!isMobileOnly)}
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
              isMobileOnly
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[var(--card-2)] text-[var(--ink-2)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)]'
            }`}
          >
            {isMobileOnly ? 'Mobile Only ✓' : 'Khusus Mobile'}
          </button>
        </div>
        <p className="text-[10px] leading-relaxed text-[var(--muted)]">
          Nonaktifkan Desktop atau Tablet jika ingin pengunjung PC/Tablet otomatis melihat tampilan Mobile rapi di tengah layar.
        </p>
        <label className="flex cursor-pointer items-center justify-between text-[11px]">
          <span className="font-medium text-[var(--ink-2)]">Aktifkan View Desktop</span>
          <input
            type="checkbox"
            checked={desktopEnabled}
            onChange={(e) => setViewEnabled('desktop', e.target.checked)}
            className="h-3.5 w-3.5 accent-[var(--accent)]"
          />
        </label>
        <label className="flex cursor-pointer items-center justify-between text-[11px]">
          <span className="font-medium text-[var(--ink-2)]">Aktifkan View Tablet</span>
          <input
            type="checkbox"
            checked={tabletEnabled}
            onChange={(e) => setViewEnabled('tablet', e.target.checked)}
            className="h-3.5 w-3.5 accent-[var(--accent)]"
          />
        </label>
        <div className="flex items-center justify-between text-[11px] opacity-75">
          <span className="font-medium text-[var(--ink-2)]">View Mobile</span>
          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-emerald-700">
            Selalu Aktif
          </span>
        </div>
      </section>

      {/* Ruler & Units */}
      <section className="space-y-2.5 border-b border-[var(--line)] pb-3.5">
        <div className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted)]">
          Ruler & Measurement
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-[10.5px] text-[var(--ink-2)]">
            <span className="font-medium">Ruler Unit</span>
            <span className="text-[9.5px] text-[var(--muted)]">96 DPI</span>
          </div>
          <div className="grid grid-cols-4 gap-1 rounded-lg bg-[var(--card-2)] p-0.5">
            {RULER_UNITS.map((u) => (
              <button
                key={u.value}
                type="button"
                onClick={() => setRulerUnit(u.value)}
                className={`rounded-md py-1 text-[11px] font-semibold uppercase transition-colors ${
                  rulerUnit === u.value
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] shadow-xs'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {u.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between text-[11px]">
          <span className="font-medium text-[var(--ink-2)]">Show Rulers</span>
          <input
            type="checkbox"
            checked={showRulers}
            onChange={toggleRulers}
            className="accent-[var(--accent)]"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between text-[11px]">
          <span className="font-medium text-[var(--ink-2)]">Show Canvas Grid</span>
          <input
            type="checkbox"
            checked={showGrid}
            onChange={toggleGrid}
            className="accent-[var(--accent)]"
          />
        </label>

        <div>
          <div className="mb-1 text-[10.5px] font-medium text-[var(--ink-2)]">Grid Spacing</div>
          <div className="grid grid-cols-4 gap-1">
            {GRID_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setGridSize(sz)}
                className={`rounded-lg border py-1 text-[10.5px] font-semibold transition-colors ${
                  gridSize === sz
                    ? 'border-[var(--panel)] bg-[var(--panel)] text-white'
                    : 'border-[var(--line)] bg-[var(--card)] text-[var(--ink-2)] hover:bg-[var(--card-2)]'
                }`}
              >
                {sz}px
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Snapping & Precision */}
      <section className="space-y-2.5 border-b border-[var(--line)] pb-3.5">
        <div className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted)]">
          Snapping & Precision
        </div>

        <label className="flex cursor-pointer items-center justify-between text-[11px]">
          <span className="font-medium text-[var(--ink-2)]">Snap to Grid</span>
          <input
            type="checkbox"
            checked={snapToGrid}
            onChange={toggleSnapToGrid}
            className="accent-[var(--accent)]"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between text-[11px]">
          <span className="font-medium text-[var(--ink-2)]">Snap to Objects & Guides</span>
          <input
            type="checkbox"
            checked={snapToElements}
            onChange={toggleSnapToElements}
            className="accent-[var(--accent)]"
          />
        </label>

        <div>
          <div className="mb-1 flex items-center justify-between text-[10.5px] text-[var(--ink-2)]">
            <span className="font-medium">Arrow Nudge</span>
            <span className="text-[9.5px] text-[var(--muted)]">Shift = {nudgeStep * 10}px</span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {NUDGE_STEPS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setNudgeStep(st)}
                className={`rounded-lg border py-1 text-[10.5px] font-semibold transition-colors ${
                  nudgeStep === st
                    ? 'border-[var(--panel)] bg-[var(--panel)] text-white'
                    : 'border-[var(--line)] bg-[var(--card)] text-[var(--ink-2)] hover:bg-[var(--card-2)]'
                }`}
              >
                {st}px
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Canvas Zoom & Auto-Fit */}
      <section className="space-y-2 border-b border-[var(--line)] pb-3.5">
        <div className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted)]">
          Canvas View ({Math.round(zoom * 100)}%)
        </div>

        <label className="flex cursor-pointer items-center justify-between text-[11px]">
          <span className="font-medium text-[var(--ink-2)]">Auto-Fit to Viewport</span>
          <input
            type="checkbox"
            checked={autoFit}
            onChange={(e) => setAutoFit(e.target.checked)}
            className="accent-[var(--accent)]"
          />
        </label>

        <div className="grid grid-cols-4 gap-1">
          <button
            type="button"
            onClick={() => setAutoFit(true)}
            className={`rounded-lg border py-1 text-[10.5px] font-semibold ${
              autoFit
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'border-[var(--line)] bg-[var(--card)] text-[var(--ink-2)] hover:bg-[var(--card-2)]'
            }`}
          >
            Fit
          </button>
          {[0.5, 1, 1.5].map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZoom(z)}
              className={`rounded-lg border py-1 text-[10.5px] font-semibold ${
                !autoFit && Math.abs(zoom - z) < 0.02
                  ? 'border-[var(--panel)] bg-[var(--panel)] text-white'
                  : 'border-[var(--line)] bg-[var(--card)] text-[var(--ink-2)] hover:bg-[var(--card-2)]'
              }`}
            >
              {Math.round(z * 100)}%
            </button>
          ))}
        </div>
      </section>

      {/* Keyboard Shortcuts Reference */}
      <section className="space-y-2.5">
        <div>
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted)]">
            Keyboard Shortcuts
          </div>
          <p className="text-[9.5px] text-[var(--muted)]">
            Cmd di macOS · Ctrl di Windows/Linux
          </p>
        </div>

        <div className="space-y-2.5">
          {SHORTCUT_GROUPS.map((group) => (
            <div
              key={group.title}
              className="rounded-xl border border-[var(--line)] bg-[var(--card-2)]/50 p-2.5"
            >
              <div className="mb-1.5 text-[9.5px] font-bold uppercase tracking-wider text-[var(--muted)]">
                {group.title}
              </div>
              <div className="space-y-1">
                {group.items.map(([label, keys]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-1.5 text-[10.5px]"
                  >
                    <span className="truncate text-[var(--ink-2)]">{label}</span>
                    <kbd className="shrink-0 rounded bg-[var(--card)] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[var(--ink)] ring-1 ring-[var(--line-2)]">
                      {keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
