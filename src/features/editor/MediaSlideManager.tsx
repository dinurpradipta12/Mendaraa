import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Loader2,
  RefreshCw,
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
}

interface MediaSlideManagerProps {
  items: SlidePhotoItem[];
  onChange: (next: SlidePhotoItem[]) => void;
  label?: string;
}

export function MediaSlideManager({
  items,
  onChange,
  label = 'Foto Slide',
}: MediaSlideManagerProps) {
  const { user } = useAuthStore();
  const addMediaAsset = useEditorStore((s) => s.addMediaAsset);
  const addInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleUploadFiles = async (files: FileList | null, replaceTargetId?: string | null) => {
    if (!user || !files || files.length === 0) return;
    setUploading(true);
    try {
      const uploadedItems: SlidePhotoItem[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const asset = await repository.uploadAsset(user, file, 'image');
        addMediaAsset(asset);
        uploadedItems.push({
          id: generateId('slide'),
          url: asset.url,
          caption: '',
        });
      }
      if (uploadedItems.length === 0) return;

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
    } finally {
      setUploading(false);
      setReplacingId(null);
      if (addInputRef.current) addInputRef.current.value = '';
      if (replaceInputRef.current) replaceInputRef.current.value = '';
    }
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    onChange(next);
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
          <span>{uploading ? 'Mengunggah...' : 'Upload Foto'}</span>
        </button>
      </div>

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
        <div className="max-h-64 space-y-1.5 overflow-y-auto pr-0.5">
          {items.map((item, idx) => (
            <div
              key={item.id || idx}
              className="flex items-start gap-2 rounded-lg border border-stone-200 bg-white p-1.5"
            >
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md border border-stone-200 bg-stone-100">
                <img
                  src={item.url}
                  alt={item.caption || `Slide ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                <span className="absolute bottom-0.5 left-0.5 rounded bg-black/60 px-1 text-[9px] font-bold text-white">
                  {idx + 1}
                </span>
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <input
                  type="text"
                  value={item.caption ?? ''}
                  onChange={(e) =>
                    onChange(
                      items.map((it, i) => (i === idx ? { ...it, caption: e.target.value } : it))
                    )
                  }
                  placeholder="Caption foto (opsional)"
                  className="w-full rounded border border-stone-200 px-1.5 py-0.5 text-[10.5px] text-stone-800 outline-none focus:border-[var(--accent)]"
                />
                <div className="flex items-center justify-between gap-1">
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
                    <span>Ganti Foto</span>
                  </button>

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
          ))}
        </div>
      )}
    </div>
  );
}
