import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Laptop,
  Loader2,
  Search,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type { CustomFontAsset } from '../../core/document/schema';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { repository } from '../../services/repository';
import { useAuthStore } from '../../services/authStore';
import { useEditorStore } from './editorStore';

interface LocalFontEntry {
  family: string;
  fullName: string;
  postscriptName: string;
  style: string;
  blob: () => Promise<Blob>;
}

declare global {
  interface Window {
    queryLocalFonts?: () => Promise<LocalFontEntry[]>;
  }
}

export interface SyncedFontItem extends CustomFontAsset {
  source: 'upload' | 'local-sync';
}

async function detectFontFormatFromBlob(blob: Blob, fallbackName?: string): Promise<'woff2' | 'woff' | 'ttf' | 'otf'> {
  const ext = fallbackName?.split('.').pop()?.toLowerCase();
  if (ext === 'woff2' || ext === 'woff' || ext === 'ttf' || ext === 'otf') {
    return ext;
  }
  try {
    const header = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
    const sig = String.fromCharCode(...header);
    if (sig === 'wOF2') return 'woff2';
    if (sig === 'wOFF') return 'woff';
    if (sig === 'OTTO') return 'otf';
  } catch {
    // fallback
  }
  return 'ttf';
}

interface FontPickerModalProps {
  open: boolean;
  initialTab?: 'upload' | 'local';
  onClose: () => void;
  onSelectFont: (font: CustomFontAsset) => void;
  syncedFonts: SyncedFontItem[];
  onSyncedFontsChange: (fonts: SyncedFontItem[]) => void;
}

export function FontPickerModal({
  open,
  initialTab = 'upload',
  onClose,
  onSelectFont,
  syncedFonts,
  onSyncedFontsChange,
}: FontPickerModalProps) {
  const { user } = useAuthStore();
  const { addCustomFont, addMediaAsset } = useEditorStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<'upload' | 'local'>(initialTab);
  const [busy, setBusy] = useState(false);
  const [syncingFamily, setSyncingFamily] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Local Font Access API state
  const [localFonts, setLocalFonts] = useState<LocalFontEntry[]>([]);
  const [localScanned, setLocalScanned] = useState(false);
  const [localQuery, setLocalQuery] = useState('');

  const supportsLocalFonts =
    typeof window !== 'undefined' && typeof window.queryLocalFonts === 'function';

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setError(null);
      setNotice(null);
    }
  }, [open, initialTab]);

  // Deduplicate local fonts by family name (prefer Regular style)
  const uniqueLocalFamilies = useMemo(() => {
    const map = new Map<string, LocalFontEntry>();
    for (const entry of localFonts) {
      const existing = map.get(entry.family);
      if (!existing || /regular/i.test(entry.style)) {
        map.set(entry.family, entry);
      }
    }
    const list = Array.from(map.values()).sort((a, b) => a.family.localeCompare(b.family));
    if (!localQuery.trim()) return list;
    const q = localQuery.toLowerCase();
    return list.filter(
      (f) => f.family.toLowerCase().includes(q) || f.fullName.toLowerCase().includes(q)
    );
  }, [localFonts, localQuery]);

  const handleScanLocalFonts = async () => {
    if (!window.queryLocalFonts) {
      setError(
        'Browser ini tidak mendukung Local Font Access API (gunakan Chrome/Edge/Arc, atau upload file font .ttf/.otf/.woff2 di tab Upload Font).'
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const list = await window.queryLocalFonts();
      setLocalFonts(list);
      setLocalScanned(true);
      if (list.length === 0) {
        setError('Tidak ada font lokal ditemukan atau izin ditolak browser.');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Izin membaca font lokal ditolak browser. Coba izinkan atau gunakan Upload Font.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || !user) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      let lastFont: SyncedFontItem | null = null;
      const nextList = [...syncedFonts];
      for (const file of Array.from(files)) {
        const format = await detectFontFormatFromBlob(file, file.name);
        const asset = await repository.uploadAsset(user, file, 'font', 'Fonts');
        addMediaAsset(asset);
        const familyName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        const saved = await repository.saveCustomFont(user, {
          familyName,
          format,
          url: asset.url,
          weight: '400',
          style: 'normal',
          sizeBytes: file.size,
          source: 'upload',
        });
        addCustomFont(saved);
        lastFont = saved;
        const idx = nextList.findIndex(
          (f) => f.familyName.toLowerCase() === saved.familyName.toLowerCase()
        );
        if (idx >= 0) nextList[idx] = saved;
        else nextList.unshift(saved);
      }
      onSyncedFontsChange(nextList);
      if (lastFont) {
        onSelectFont(lastFont);
        setNotice(`Font "${lastFont.familyName}" berhasil di-upload & disinkronkan ke database!`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah file font.');
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSyncAndUseLocalFont = async (entry: LocalFontEntry) => {
    if (!user) return;
    setSyncingFamily(entry.family);
    setError(null);
    setNotice(null);
    try {
      const existing = syncedFonts.find(
        (f) => f.familyName.toLowerCase() === entry.family.toLowerCase()
      );
      if (existing) {
        addCustomFont(existing);
        onSelectFont(existing);
        setNotice(`Font "${existing.familyName}" diterapkan (sudah tersinkron di database).`);
        setSyncingFamily(null);
        return;
      }

      const blob = await entry.blob();
      const format = await detectFontFormatFromBlob(blob);
      const mimeMap: Record<typeof format, string> = {
        woff2: 'font/woff2',
        woff: 'font/woff',
        ttf: 'font/ttf',
        otf: 'font/otf',
      };
      const safeFileName = `${entry.family.replace(/[^a-zA-Z0-9_-]/g, '_')}.${format}`;
      const file = new File([blob], safeFileName, { type: mimeMap[format] });

      const asset = await repository.uploadAsset(user, file, 'font', 'Local Fonts');
      addMediaAsset(asset);
      const saved = await repository.saveCustomFont(user, {
        familyName: entry.family,
        format,
        url: asset.url,
        weight: /bold/i.test(entry.style) ? '700' : '400',
        style: /italic|oblique/i.test(entry.style) ? 'italic' : 'normal',
        sizeBytes: file.size,
        source: 'local-sync',
      });

      addCustomFont(saved);
      const nextList = [
        saved,
        ...syncedFonts.filter(
          (f) => f.familyName.toLowerCase() !== saved.familyName.toLowerCase()
        ),
      ];
      onSyncedFontsChange(nextList);
      onSelectFont(saved);
      setNotice(
        `Font lokal "${saved.familyName}" berhasil disinkronkan ke Supabase agar tampil di semua device!`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Gagal menyinkronkan font lokal "${entry.family}".`
      );
    } finally {
      setSyncingFamily(null);
    }
  };

  const handleDeleteSynced = async (fontId: string) => {
    if (!user) return;
    await repository.deleteCustomFont(user, fontId);
    onSyncedFontsChange(syncedFonts.filter((f) => f.id !== fontId));
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Custom & Local Fonts"
      subtitle="Upload font sendiri atau baca font dari komputer Anda — otomatis tersinkron ke Supabase agar tampil di semua HP & device."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--card-2)] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab('upload')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
              tab === 'upload'
                ? 'bg-[var(--card)] text-[var(--ink)] shadow-xs'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Upload className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Upload Font Sendiri</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('local')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
              tab === 'local'
                ? 'bg-[var(--card)] text-[var(--ink)] shadow-xs'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Laptop className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Font Lokal Komputer</span>
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
            <Check className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* TAB 1: UPLOAD CUSTOM FONT */}
        {tab === 'upload' && (
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".woff2,.woff,.ttf,.otf,font/woff2,font/woff,font/ttf,font/otf"
              onChange={(e) => void handleUploadFiles(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--line-2)] bg-[var(--card-2)]/50 px-4 py-7 text-center transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/40 disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
              ) : (
                <Upload className="h-6 w-6 text-[var(--accent)]" />
              )}
              <div className="text-xs font-semibold text-[var(--ink)]">
                {busy ? 'Mengunggah & menyinkronkan font...' : 'Klik untuk Upload File Font (.TTF, .OTF, .WOFF, .WOFF2)'}
              </div>
              <p className="text-[11px] text-[var(--muted)]">
                Maksimal 15 MB per file · Langsung tersimpan ke Supabase Storage & Database
              </p>
            </button>
          </div>
        )}

        {/* TAB 2: LOCAL SYSTEM FONTS */}
        {tab === 'local' && (
          <div className="space-y-3">
            {!supportsLocalFonts ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
                <div className="font-semibold">Browser ini belum mendukung pembacaan font lokal otomatis</div>
                <p className="mt-1 opacity-85">
                  Fitur <strong>Local Font Access</strong> bekerja di <strong>Google Chrome, Microsoft Edge, Brave, dan Arc</strong>. Di browser ini, Anda tetap bisa mengunggah file font dari folder <code>/Library/Fonts</code> (macOS) atau <code>C:\Windows\Fonts</code> (Windows) melalui tab <strong>Upload Font Sendiri</strong>.
                </p>
              </div>
            ) : !localScanned ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card-2)]/50 px-4 py-6 text-center">
                <Laptop className="h-7 w-7 text-[var(--accent)]" />
                <div>
                  <div className="text-xs font-semibold text-[var(--ink)]">
                    Baca Font yang Terpasang di Komputer Anda
                  </div>
                  <p className="mt-1 max-w-md text-[11px] text-[var(--muted)]">
                    Saat Anda memilih font lokal, file font akan otomatis diunggah ke database Supabase agar tetap tampil persis sama di HP tamu dan device lain.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleScanLocalFonts()}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:brightness-95 disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                  <span>{busy ? 'Memindai font lokal...' : 'Scan Font Lokal'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
                    <input
                      type="search"
                      value={localQuery}
                      onChange={(e) => setLocalQuery(e.target.value)}
                      placeholder={`Cari dari ${uniqueLocalFamilies.length} font lokal...`}
                      className="w-full rounded-xl border border-[var(--line-2)] bg-[var(--card)] py-2 pl-8 pr-3 text-xs outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleScanLocalFonts()}
                    className="rounded-xl border border-[var(--line-2)] px-3 py-2 text-[11px] font-semibold text-[var(--muted)] hover:text-[var(--ink)]"
                  >
                    Rescan
                  </button>
                </div>

                <div className="max-h-56 space-y-1 overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--card-2)]/40 p-2">
                  {uniqueLocalFamilies.slice(0, 120).map((entry) => {
                    const alreadySynced = syncedFonts.some(
                      (f) => f.familyName.toLowerCase() === entry.family.toLowerCase()
                    );
                    const isSyncing = syncingFamily === entry.family;
                    return (
                      <div
                        key={entry.postscriptName}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[var(--card)] px-3 py-2 ring-1 ring-[var(--line)]"
                      >
                        <div className="min-w-0 flex-1">
                          <div
                            className="truncate text-sm font-medium text-[var(--ink)]"
                            style={{ fontFamily: `"${entry.family}", sans-serif` }}
                          >
                            {entry.family}
                          </div>
                          <div className="text-[10px] text-[var(--muted)]">
                            Alya & Rafi · 12.12.2026
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isSyncing}
                          onClick={() => void handleSyncAndUseLocalFont(entry)}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[10.5px] font-semibold transition ${
                            alreadySynced
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100'
                              : 'bg-[var(--accent)] text-white hover:brightness-95'
                          }`}
                        >
                          {isSyncing ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : alreadySynced ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Cloud className="h-3 w-3" />
                          )}
                          <span>{isSyncing ? 'Syncing...' : alreadySynced ? 'Pakai' : 'Gunakan & Sync'}</span>
                        </button>
                      </div>
                    );
                  })}
                  {uniqueLocalFamilies.length === 0 && (
                    <div className="py-6 text-center text-xs text-[var(--muted)]">
                      Tidak ada font yang cocok dengan "{localQuery}".
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Synced Database Fonts Library */}
        <div className="space-y-2 border-t border-[var(--line)] pt-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              <Cloud className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Font Tersinkron di Database ({syncedFonts.length})</span>
            </span>
          </div>

          {syncedFonts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--line-2)] py-4 text-center text-[11px] text-[var(--muted)]">
              Belum ada custom font tersimpan. Upload font atau pilih dari Font Lokal di atas.
            </p>
          ) : (
            <div className="max-h-40 space-y-1.5 overflow-y-auto pr-0.5">
              {syncedFonts.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--card-2)]/50 px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div
                      className="truncate text-xs font-semibold text-[var(--ink)]"
                      style={{ fontFamily: `"${f.familyName}", sans-serif` }}
                    >
                      <Type className="mr-1.5 inline h-3 w-3 text-[var(--accent)]" />
                      {f.familyName}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[9.5px] text-[var(--muted)]">
                      <span className="uppercase">{f.format}</span>
                      <span>·</span>
                      <span>{f.source === 'local-sync' ? 'Local Sync' : 'Uploaded'}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        addCustomFont(f);
                        onSelectFont(f);
                        onClose();
                      }}
                      className="rounded-full bg-[var(--card)] px-3 py-1 text-[10.5px] font-semibold text-[var(--ink)] ring-1 ring-[var(--line-2)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      Pakai
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSynced(f.id)}
                      title="Hapus font dari database"
                      aria-label={`Delete ${f.familyName}`}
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
      </div>
    </ModalDialog>
  );
}
