import { useState } from 'react';
import {
  Check,
  Cloud,
  Eye,
  EyeOff,
  LayoutGrid,
  Loader2,
  PanelBottom,
  PanelLeft,
  PanelRight,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { ModalDialog } from '../../components/ui/ModalDialog';
import {
  BUILTIN_STUDIO_PRESETS,
  DEFAULT_STUDIO_LAYOUT,
  type PreviewDockPosition,
  type SavedStudioLayout,
  type StudioLayoutConfig,
  type TimelineDockPosition,
} from './workspaceLayout';

interface WorkspaceLayoutModalProps {
  open: boolean;
  onClose: () => void;
  layout: StudioLayoutConfig;
  onChangeLayout: (next: StudioLayoutConfig) => void;
  savedLayouts: SavedStudioLayout[];
  onSaveLayout: (name: string) => Promise<void>;
  onDeleteSavedLayout: (id: string) => Promise<void>;
}

export function WorkspaceLayoutModal({
  open,
  onClose,
  layout,
  onChangeLayout,
  savedLayouts,
  onSaveLayout,
  onDeleteSavedLayout,
}: WorkspaceLayoutModalProps) {
  const [saveName, setSaveName] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = saveName.trim();
    if (!trimmed) return;
    setSaving(true);
    setNotice(null);
    try {
      await onSaveLayout(trimmed);
      setSaveName('');
      setNotice(`Layout "${trimmed}" tersimpan & disinkronkan ke database.`);
    } finally {
      setSaving(false);
    }
  };

  const toggleItems: Array<{
    key: keyof Pick<
      StudioLayoutConfig,
      'showTopTools' | 'showLeftPanels' | 'showTimeline' | 'showPreview'
    >;
    label: string;
    desc: string;
  }> = [
    { key: 'showTopTools', label: 'Top Tools Bar', desc: 'Barisan ikon alat di atas' },
    { key: 'showLeftPanels', label: 'Left Panels Rail', desc: 'Sidebar kiri (Inspector, Assets, Layers, dll.)' },
    { key: 'showTimeline', label: 'Animation Tracks', desc: 'Panel timeline & keyframe animasi' },
    { key: 'showPreview', label: 'Device Preview', desc: 'Mockup HP/Tablet/Desktop & quick controls' },
  ];

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Studio Workspace Layout"
      subtitle="Atur posisi panel, sembunyikan/tampilkan panel, atau simpan susunan layout favorit Anda ke database."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
            <Check className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* 1. Show / Hide Panels */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            Tampilkan / Sembunyikan Panel
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {toggleItems.map((item) => {
              const visible = layout[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onChangeLayout({ ...layout, [item.key]: !visible })}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                    visible
                      ? 'border-[var(--accent)]/50 bg-[var(--accent-soft)]/50 text-[var(--ink)]'
                      : 'border-[var(--line)] bg-[var(--card-2)]/40 text-[var(--muted)] hover:bg-[var(--card-2)]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">{item.label}</div>
                    <div className="truncate text-[10px] opacity-75">{item.desc}</div>
                  </div>
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                      visible
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--line)] text-[var(--muted)]'
                    }`}
                  >
                    {visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Panel Dock Positions */}
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card-2)]/45 p-3.5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[var(--ink)]">
              Posisi Animation Tracks
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'bottom', label: 'Bawah', Icon: PanelBottom },
                  { id: 'left', label: 'Kiri', Icon: PanelLeft },
                  { id: 'right', label: 'Kanan', Icon: PanelRight },
                ] as Array<{ id: TimelineDockPosition; label: string; Icon: typeof PanelBottom }>
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() =>
                    onChangeLayout({ ...layout, showTimeline: true, timelineDock: id })
                  }
                  className={`inline-flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                    layout.timelineDock === id
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                      : 'border-[var(--line-2)] bg-[var(--card)] text-[var(--ink-2)] hover:border-[var(--accent)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[var(--ink)]">
              Posisi Device Preview
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'right', label: 'Kanan', Icon: PanelRight },
                  { id: 'left', label: 'Kiri', Icon: PanelLeft },
                  { id: 'bottom', label: 'Bawah', Icon: PanelBottom },
                ] as Array<{ id: PreviewDockPosition; label: string; Icon: typeof PanelRight }>
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() =>
                    onChangeLayout({ ...layout, showPreview: true, previewDock: id })
                  }
                  className={`inline-flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                    layout.previewDock === id
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                      : 'border-[var(--line-2)] bg-[var(--card)] text-[var(--ink-2)] hover:border-[var(--accent)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3. Built-in Presets */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
            Preset Cepat
          </div>
          <div className="grid grid-cols-2 gap-2">
            {BUILTIN_STUDIO_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onChangeLayout(preset.config);
                  setNotice(`Preset "${preset.name}" diterapkan.`);
                }}
                className="flex flex-col items-start rounded-xl border border-[var(--line)] bg-[var(--card-2)]/50 px-3 py-2 text-left transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/40"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                  <LayoutGrid className="h-3.5 w-3.5 text-[var(--accent)]" />
                  {preset.name}
                </span>
                <span className="mt-0.5 text-[10px] leading-snug text-[var(--muted)]">
                  {preset.desc}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* 4. Save Custom Layout to Database & Saved List */}
        <div className="space-y-2.5 border-t border-[var(--line)] pt-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              <Cloud className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Simpan Layout Saya (Sinkron Database)</span>
            </span>
          </div>

          <form onSubmit={handleSave} className="flex gap-2">
            <input
              type="text"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="Contoh: Layout Mobile Portrait Ku"
              className="flex-1 rounded-xl border border-[var(--line-2)] bg-[var(--card)] px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              disabled={saving || !saveName.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:brightness-95 disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>Simpan Layout</span>
            </button>
          </form>

          {savedLayouts.length > 0 && (
            <div className="max-h-36 space-y-1.5 overflow-y-auto pt-1">
              {savedLayouts.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--card-2)]/50 px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-[var(--ink)]">
                      {item.name}
                    </div>
                    <div className="text-[10px] text-[var(--muted)]">
                      Timeline: {item.config.showTimeline ? item.config.timelineDock : 'hidden'} · Preview:{' '}
                      {item.config.showPreview ? item.config.previewDock : 'hidden'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onChangeLayout(item.config);
                        setNotice(`Layout "${item.name}" diterapkan.`);
                      }}
                      className="rounded-full bg-[var(--card)] px-3 py-1 text-[10.5px] font-semibold text-[var(--ink)] ring-1 ring-[var(--line-2)] hover:text-[var(--accent)]"
                    >
                      Pakai
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteSavedLayout(item.id)}
                      title="Hapus layout"
                      aria-label={`Delete ${item.name}`}
                      className="rounded-full p-1.5 text-[var(--muted)] hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer: Reset to Default & Done */}
        <div className="flex items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
          <button
            type="button"
            onClick={() => {
              onChangeLayout(DEFAULT_STUDIO_LAYOUT);
              setNotice('Layout dikembalikan ke susunan semula (Default Studio).');
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-2)] bg-[var(--card)] px-3.5 py-2 text-xs font-semibold text-[var(--ink)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset ke Semula</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[var(--panel)] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--panel-2)]"
          >
            Selesai
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
