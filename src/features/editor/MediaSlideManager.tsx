import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Crosshair,
  ImagePlus,
  Loader2,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { generateId } from '../../core/utils/tokens';
import { repository } from '../../services/repository';
import { useAuthStore } from '../../services/authStore';
import { useEditorStore } from './editorStore';

export interface SlidePhotoItem {
  id: string;
  url: string;
  caption?: string;
  posX?: number;
  posY?: number;
  zoom?: number;
  fit?: 'cover' | 'contain';
}

interface MediaSlideManagerProps {
  items: SlidePhotoItem[];
  onChange: (next: SlidePhotoItem[]) => void;
  onSelectPreviewIndex?: (idx: number) => void;
  label?: string;
}

export function MediaSlideManager({
  items,
  onChange,
  onSelectPreviewIndex,
  label = 'Foto Slide',
}: MediaSlideManagerProps) {
  const { user } = useAuthStore();
  const addMediaAsset = useEditorStore((s) => s.addMediaAsset);
  const addInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [editingFrameId, setEditingFrameId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [uploadNotice, setUploadNotice] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null);

  /**
   * Auto-optimizes large camera/prewedding photos (> 3.5 MB) to max 2200px JPEG/WebP
   * so uploading 10–30+ photos into Masonry Gallery never hits the 10 MB storage limit.
   */
  const prepareImageForUpload = async (file: File): Promise<File> => {
    if (file.size <= 3.5 * 1024 * 1024) return file;
    if (file.type === 'image/svg+xml' || file.type === 'image/gif') return file;
    try {
      const bitmapUrl = URL.createObjectURL(file);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('decode failed'));
          el.src = bitmapUrl;
        });
        const maxDim = 2200;
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const targetW = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
        const targetH = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return file;
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const keepAlpha = file.type === 'image/png' || file.type === 'image/webp';
        const outMime = keepAlpha ? 'image/webp' : 'image/jpeg';
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, outMime, 0.86)
        );
        if (!blob || blob.size >= file.size) return file;
        const baseName = file.name.replace(/\.[^.]+$/, '');
        const ext = outMime === 'image/webp' ? 'webp' : 'jpg';
        return new File([blob], `${baseName}.${ext}`, { type: outMime });
      } finally {
        URL.revokeObjectURL(bitmapUrl);
      }
    } catch {
      return file;
    }
  };

  const handleUploadFiles = async (files: FileList | null, replaceTargetId?: string | null) => {
    if (!user || !files || files.length === 0) return;
    const candidates = Array.from(files).filter(
      (f) =>
        f.type.startsWith('image/') ||
        /\.(jpe?g|png|webp|gif|avif|svg)$/i.test(f.name)
    );
    if (candidates.length === 0) {
      setUploadNotice({ text: 'Format file tidak didukung. Gunakan JPG, PNG, atau WebP.', tone: 'warn' });
      return;
    }

    setUploading(true);
    setUploadNotice(null);
    setUploadProgress({ done: 0, total: candidates.length });
    const uploadedItems: SlidePhotoItem[] = [];
    const failedNames: string[] = [];

    try {
      // Upload in small concurrent batches of 3 so 14+ photos finish fast without rate-limiting
      const CONCURRENCY = 3;
      let completed = 0;
      for (let i = 0; i < candidates.length; i += CONCURRENCY) {
        const batch = candidates.slice(i, i + CONCURRENCY);
        const results = await Promise.all(
          batch.map(async (rawFile) => {
            try {
              const readyFile = await prepareImageForUpload(rawFile);
              const asset = await repository.uploadAsset(user, readyFile, 'image');
              addMediaAsset(asset);
              return {
                ok: true as const,
                item: {
                  id: generateId('slide'),
                  url: asset.url,
                  caption: '',
                  posX: 50,
                  posY: 50,
                  zoom: 1,
                  fit: 'cover' as const,
                },
              };
            } catch {
              return { ok: false as const, name: rawFile.name };
            } finally {
              completed += 1;
              setUploadProgress({ done: completed, total: candidates.length });
            }
          })
        );
        for (const r of results) {
          if (r.ok) uploadedItems.push(r.item);
          else failedNames.push(r.name);
        }
      }

      if (uploadedItems.length > 0) {
        if (replaceTargetId) {
          const replacement = uploadedItems[0];
          onChange(
            items.map((item) =>
              item.id === replaceTargetId ? { ...item, url: replacement.url } : item
            )
          );
        } else {
          onChange([...items, ...uploadedItems]);
        }
      }

      if (failedNames.length > 0) {
        setUploadNotice({
          text: `${uploadedItems.length} foto masuk, ${failedNames.length} gagal (${failedNames.slice(0, 2).join(', ')}).`,
          tone: 'warn',
        });
      } else if (uploadedItems.length > 1) {
        setUploadNotice({
          text: `Semua ${uploadedItems.length} foto berhasil ditambahkan!`,
          tone: 'ok',
        });
      }
    } finally {
      setUploading(false);
      setUploadProgress(null);
      setReplacingId(null);
      if (addInputRef.current) addInputRef.current.value = '';
      if (replaceInputRef.current) replaceInputRef.current.value = '';
    }
  };

  const updateSlide = (idx: number, patch: Partial<SlidePhotoItem>) => {
    onChange(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
    onSelectPreviewIndex?.(idx);
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    onChange(next);
    onSelectPreviewIndex?.(target);
  };

  const handleFocalPointer = (
    e: React.PointerEvent<HTMLDivElement>,
    idx: number
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.round(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.round(Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)));
    updateSlide(idx, { posX: x, posY: y });
  };

  return (
    <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50/70 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-stone-600">
          {label} ({items.length})
        </span>
        <button
          type="button"
          disabled={uploading}
          onClick={() => addInputRef.current?.click()}
          className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[10.5px] font-semibold text-white shadow-xs transition hover:bg-[var(--accent-hi)] disabled:opacity-60"
        >
          {uploading ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <ImagePlus className="h-3 w-3" />
          )}
          <span>
            {uploading && uploadProgress
              ? `Mengunggah ${uploadProgress.done}/${uploadProgress.total}...`
              : uploading
                ? 'Mengunggah...'
                : 'Upload Foto'}
          </span>
        </button>
      </div>

      {uploadNotice && (
        <div
          className={`rounded-lg px-2.5 py-1.5 text-[10.5px] font-medium ${
            uploadNotice.tone === 'ok'
              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
              : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
          }`}
        >
          {uploadNotice.text}
        </div>
      )}

      <input
        ref={addInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => void handleUploadFiles(e.target.files, null)}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleUploadFiles(e.target.files, replacingId)}
      />

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-stone-300 bg-white py-4 text-center text-[11px] text-stone-500">
          Belum ada foto. Klik <strong>Upload Foto</strong> untuk menambahkan.
        </div>
      ) : (
        <div className="max-h-96 space-y-2 overflow-y-auto pr-0.5">
          {items.map((item, idx) => {
            const key = item.id || String(idx);
            const isFrameOpen = editingFrameId === key;
            const posX = item.posX ?? 50;
            const posY = item.posY ?? 50;
            const zoom = item.zoom ?? 1;
            const fit = item.fit ?? 'cover';

            return (
              <div
                key={key}
                className="space-y-2 rounded-lg border border-stone-200 bg-white p-1.5"
              >
                <div className="flex items-start gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectPreviewIndex?.(idx)}
                    title="Tampilkan slide ini di kanvas"
                    className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md border border-stone-200 bg-stone-100"
                  >
                    <img
                      src={item.url}
                      alt={item.caption || `Slide ${idx + 1}`}
                      className="h-full w-full"
                      style={{
                        objectFit: fit,
                        objectPosition: `${posX}% ${posY}%`,
                      }}
                    />
                    <span className="absolute bottom-0.5 left-0.5 rounded bg-black/60 px-1 text-[9px] font-bold text-white">
                      {idx + 1}
                    </span>
                  </button>

                  <div className="min-w-0 flex-1 space-y-1">
                    <input
                      type="text"
                      value={item.caption ?? ''}
                      onChange={(e) => updateSlide(idx, { caption: e.target.value })}
                      placeholder="Caption foto (opsional)"
                      className="w-full rounded border border-stone-200 px-1.5 py-0.5 text-[10.5px] text-stone-800 outline-none focus:border-[var(--accent)]"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={uploading}
                          onClick={() => {
                            setReplacingId(item.id);
                            replaceInputRef.current?.click();
                          }}
                          className="inline-flex items-center gap-1 rounded border border-stone-200 bg-stone-50 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700 hover:bg-stone-100"
                        >
                          <RefreshCw className="h-2.5 w-2.5" />
                          <span>Ganti</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const nextOpen = isFrameOpen ? null : key;
                            setEditingFrameId(nextOpen);
                            if (nextOpen) onSelectPreviewIndex?.(idx);
                          }}
                          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition ${
                            isFrameOpen
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                              : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                          }`}
                        >
                          <Crosshair className="h-2.5 w-2.5" />
                          <span>Posisi</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveItem(idx, -1)}
                          title="Pindah ke atas"
                          className="rounded p-1 text-stone-500 hover:bg-stone-100 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === items.length - 1}
                          onClick={() => moveItem(idx, 1)}
                          title="Pindah ke bawah"
                          className="rounded p-1 text-stone-500 hover:bg-stone-100 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onChange(items.filter((_, i) => i !== idx))}
                          title="Hapus foto"
                          className="rounded p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Interactive Photo Framing / Position & Zoom Drawer */}
                {isFrameOpen && (
                  <div className="space-y-2 border-t border-stone-100 pt-2">
                    <div className="flex items-center justify-between text-[10px] text-stone-500">
                      <span className="font-semibold text-stone-700">
                        Geser titik fokus foto (drag di gambar):
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateSlide(idx, { posX: 50, posY: 50, zoom: 1, fit: 'cover' })
                        }
                        className="inline-flex items-center gap-0.5 text-[9.5px] font-semibold text-stone-500 hover:text-[var(--accent-text)]"
                      >
                        <RotateCcw className="h-2.5 w-2.5" />
                        <span>Reset</span>
                      </button>
                    </div>

                    {/* Visual Focal-Point Pad */}
                    <div
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        handleFocalPointer(e, idx);
                      }}
                      onPointerMove={(e) => {
                        if (e.buttons !== 1) return;
                        handleFocalPointer(e, idx);
                      }}
                      className="relative h-24 w-full cursor-crosshair select-none overflow-hidden rounded-lg border border-stone-200 bg-stone-100"
                      style={{ touchAction: 'none' }}
                    >
                      <img
                        src={item.url}
                        alt=""
                        draggable={false}
                        className="pointer-events-none h-full w-full object-contain opacity-90"
                      />
                      <div
                        className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[var(--accent)] shadow-md"
                        style={{ left: `${posX}%`, top: `${posY}%` }}
                      />
                    </div>

                    {/* Quick Vertical Presets & Fit Mode */}
                    <div className="grid grid-cols-5 gap-1 text-[9.5px] font-semibold">
                      {[
                        { label: 'Atas', patch: { posY: 12, fit: 'cover' as const } },
                        { label: 'Tengah', patch: { posY: 50, fit: 'cover' as const } },
                        { label: 'Bawah', patch: { posY: 88, fit: 'cover' as const } },
                        { label: 'Penuh', patch: { fit: 'cover' as const } },
                        { label: 'Utuh', patch: { fit: 'contain' as const, zoom: 1 } },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => updateSlide(idx, preset.patch)}
                          className="rounded border border-stone-200 bg-stone-50 py-1 text-stone-700 hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    {/* Fine X, Y, Zoom Sliders */}
                    <div className="space-y-1 text-[10px] text-stone-600">
                      <label className="flex items-center gap-2">
                        <span className="w-12 shrink-0">Kiri-Kanan</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={posX}
                          onChange={(e) => updateSlide(idx, { posX: Number(e.target.value) })}
                          className="flex-1 accent-[var(--accent)]"
                        />
                        <span className="w-8 text-right font-mono">{posX}%</span>
                      </label>
                      <label className="flex items-center gap-2">
                        <span className="w-12 shrink-0">Atas-Bawah</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={posY}
                          onChange={(e) => updateSlide(idx, { posY: Number(e.target.value) })}
                          className="flex-1 accent-[var(--accent)]"
                        />
                        <span className="w-8 text-right font-mono">{posY}%</span>
                      </label>
                      <label className="flex items-center gap-2">
                        <span className="w-12 shrink-0">Zoom</span>
                        <input
                          type="range"
                          min={1}
                          max={2.5}
                          step={0.05}
                          value={zoom}
                          onChange={(e) => updateSlide(idx, { zoom: Number(e.target.value) })}
                          className="flex-1 accent-[var(--accent)]"
                        />
                        <span className="w-8 text-right font-mono">{Math.round(zoom * 100)}%</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
