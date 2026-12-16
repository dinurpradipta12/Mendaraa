import type { BlendMode } from '../core/document/schema';

export interface BlendModeOption {
  value: BlendMode;
  label: string;
  hint: string;
}

export const BLEND_MODE_OPTIONS: BlendModeOption[] = [
  { value: 'normal', label: 'Normal', hint: 'Standar tanpa blending' },
  { value: 'multiply', label: 'Multiply', hint: 'Hilangkan background putih (watercolor/sketsa)' },
  { value: 'screen', label: 'Screen', hint: 'Hilangkan background hitam (bokeh/cahaya)' },
  { value: 'overlay', label: 'Overlay', hint: 'Kontras & menyatu dengan tekstur' },
  { value: 'darken', label: 'Darken', hint: 'Pertahankan area lebih gelap' },
  { value: 'lighten', label: 'Lighten', hint: 'Pertahankan area lebih terang' },
  { value: 'soft-light', label: 'Soft Light', hint: 'Pencahayaan lembut & natural' },
  { value: 'hard-light', label: 'Hard Light', hint: 'Pencahayaan tegas & dramatis' },
  { value: 'color-dodge', label: 'Color Dodge', hint: 'Efek glow & highlight cerah' },
  { value: 'color-burn', label: 'Color Burn', hint: 'Bayangan pekat & artistik' },
  { value: 'difference', label: 'Difference', hint: 'Efek inversi kontras' },
  { value: 'exclusion', label: 'Exclusion', hint: 'Inversi lembut' },
  { value: 'hue', label: 'Hue', hint: 'Ambil rona warna saja' },
  { value: 'saturation', label: 'Saturation', hint: 'Ambil saturasi warna saja' },
  { value: 'color', label: 'Color', hint: 'Pewarnaan tanpa ubah terang-gelap' },
  { value: 'luminosity', label: 'Luminosity', hint: 'Ambil pencahayaan saja' },
];

export interface BgRemovalProgress {
  progress: number; // 0..100
  stage: string;
}

async function blobToOptimizedPngDataUrl(blob: Blob, maxSide = 1600): Promise<string> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('AI Background Removal hanya tersedia di browser.');
  }
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca hasil gambar AI.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const targetW = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const targetH = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D tidak tersedia.');
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Lazily loads `@imgly/background-removal` (ONNX WebAssembly/WebGPU) in the browser
 * and returns a transparent PNG data URL with Canva-style progress reporting.
 * Zero server cost and zero impact on initial bundle or Public Invitation routes.
 */
export async function removeImageBackgroundAI(
  imageSrc: string,
  onProgress?: (update: BgRemovalProgress) => void
): Promise<string> {
  if (!imageSrc || !imageSrc.trim()) {
    throw new Error('Gambar kosong — pilih gambar terlebih dahulu.');
  }

  onProgress?.({ progress: 8, stage: 'Menyiapkan AI...' });

  const { removeBackground } = await import('@imgly/background-removal');

  onProgress?.({ progress: 16, stage: 'Memuat model AI...' });

  let lastProgress = 16;
  const resultBlob = await removeBackground(imageSrc, {
    output: {
      format: 'image/png',
      quality: 0.92,
    },
    progress: (key: string, current: number, total: number) => {
      const ratio = total > 0 ? Math.min(1, Math.max(0, current / total)) : 0.5;
      let stage = 'Memproses gambar...';
      let pct = lastProgress;

      if (key.includes('fetch')) {
        stage = 'Mengunduh model AI...';
        pct = Math.round(16 + ratio * 46);
      } else if (key.includes('compute') || key.includes('inference')) {
        stage = 'Memotong background...';
        pct = Math.round(64 + ratio * 28);
      } else {
        stage = 'Menyempurnakan tepi...';
        pct = Math.round(88 + ratio * 8);
      }

      if (pct >= lastProgress) {
        lastProgress = pct;
        onProgress?.({ progress: Math.min(96, pct), stage });
      }
    },
  });

  onProgress?.({ progress: 98, stage: 'Menyimpan PNG transparan...' });
  const dataUrl = await blobToOptimizedPngDataUrl(resultBlob);
  onProgress?.({ progress: 100, stage: 'Selesai!' });
  return dataUrl;
}
