export const MENDARAA_ASSET_DRAG_MIME = 'application/x-mendaraa-asset';
export const MENDARAA_CLIPBOARD_MARKER = '__MENDARAA_EDITOR_CLIPBOARD__';

export interface MendaraaDragAssetPayload {
  kind: 'image' | 'video' | 'audio' | 'iconify-svg' | 'text';
  name: string;
  url?: string;
  alt?: string;
  svgMarkup?: string;
  color?: string;
  text?: string;
  width?: number;
  height?: number;
  isTransparent?: boolean;
}

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|svg|avif|bmp)$/i;
const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|ogv)$/i;
const AUDIO_EXT_RE = /\.(mp3|wav|ogg|m4a|aac|flac)$/i;

export function classifyMediaFile(file: File): 'image' | 'video' | 'audio' | null {
  const mime = (file.type || '').toLowerCase();
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (IMAGE_EXT_RE.test(file.name)) return 'image';
  if (VIDEO_EXT_RE.test(file.name)) return 'video';
  if (AUDIO_EXT_RE.test(file.name)) return 'audio';
  return null;
}

export function isDirectImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml|avif);base64,/i.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (IMAGE_EXT_RE.test(parsed.pathname)) return true;
    const host = parsed.hostname.toLowerCase();
    if (
      host.includes('images.unsplash.com') ||
      host.includes('images.pexels.com') ||
      host.includes('lh3.googleusercontent.com')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function extractImageUrlFromHtml(html: string): string | null {
  if (!html) return null;
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (!match?.[1]) return null;
  const candidate = match[1].replace(/&amp;/g, '&').trim();
  if (
    candidate.startsWith('https://') ||
    candidate.startsWith('http://') ||
    candidate.startsWith('data:image/')
  ) {
    return candidate;
  }
  return null;
}

export function computeFittedMediaBox(
  naturalWidth: number,
  naturalHeight: number,
  canvasWidth: number,
  canvasHeight: number,
  dropX?: number,
  dropY?: number,
  offsetIndex = 0
): { x: number; y: number; width: number; height: number } {
  const safeNatW = Math.max(1, naturalWidth || 360);
  const safeNatH = Math.max(1, naturalHeight || 280);
  const maxW = Math.max(120, Math.min(460, Math.round(canvasWidth * 0.58)));
  const maxH = Math.max(120, Math.min(460, Math.round(canvasHeight * 0.58)));

  const scale = Math.min(maxW / safeNatW, maxH / safeNatH, 1);
  const width = Math.max(64, Math.round(safeNatW * scale));
  const height = Math.max(64, Math.round(safeNatH * scale));

  const cascade = offsetIndex * 24;
  const centerX = dropX !== undefined ? dropX + cascade : canvasWidth / 2 + cascade;
  const centerY = dropY !== undefined ? dropY + cascade : canvasHeight / 2 + cascade;

  const x = Math.round(Math.max(0, Math.min(canvasWidth - width, centerX - width / 2)));
  const y = Math.round(Math.max(0, Math.min(canvasHeight - height, centerY - height / 2)));

  return { x, y, width, height };
}

export function measureImageDimensions(
  url: string
): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve({ width: 360, height: 280 });
      return;
    }
    const img = new Image();
    const timer = window.setTimeout(() => resolve({ width: 360, height: 280 }), 3500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve({
        width: img.naturalWidth || 360,
        height: img.naturalHeight || 280,
      });
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve({ width: 360, height: 280 });
    };
    img.src = url;
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error(`Gagal membaca file ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export function serializeDragAsset(
  dataTransfer: DataTransfer,
  payload: MendaraaDragAssetPayload
): void {
  dataTransfer.setData(MENDARAA_ASSET_DRAG_MIME, JSON.stringify(payload));
  if (payload.url) {
    dataTransfer.setData('text/uri-list', payload.url);
  }
  dataTransfer.effectAllowed = 'copy';
}

export function parseDragAsset(dataTransfer: DataTransfer): MendaraaDragAssetPayload | null {
  const raw = dataTransfer.getData(MENDARAA_ASSET_DRAG_MIME);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as MendaraaDragAssetPayload;
    if (!parsed || typeof parsed.kind !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}
