import type { ComponentStyle } from '../../core/document/schema';

export interface TextEffectPreset {
  id: string;
  label: string;
  description: string;
  /** Builds a partial ComponentStyle patch adapted to the component's current text color. */
  buildPatch: (textColor: string) => Partial<ComponentStyle>;
  /** Preview CSS textShadow for the miniature "Aa" tile */
  previewShadow: string;
  previewBlur?: number;
  previewColor: string;
  previewBg: string;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(clean)) {
    return `rgba(255, 26, 10, ${alpha})`;
  }
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const n = Number.parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function buildCustomTextGlow(colorHex: string, radiusPx: number): string {
  if (radiusPx <= 0) return '';
  const r1 = Math.max(2, Math.round(radiusPx * 0.45));
  const r2 = Math.max(4, Math.round(radiusPx));
  const r3 = Math.max(8, Math.round(radiusPx * 1.8));
  return `0 0 ${r1}px ${hexToRgba(colorHex, 0.92)}, 0 0 ${r2}px ${hexToRgba(colorHex, 0.72)}, 0 0 ${r3}px ${hexToRgba(colorHex, 0.42)}`;
}

export const TEXT_EFFECT_PRESETS: TextEffectPreset[] = [
  {
    id: 'none',
    label: 'None',
    description: 'Teks tajam standar tanpa glow atau blur',
    buildPatch: () => ({
      textShadow: undefined,
      filterBlur: 0,
      blendMode: 'normal',
    }),
    previewShadow: 'none',
    previewColor: '#1c1917',
    previewBg: '#f5f5f4',
  },
  {
    id: 'retro-halation',
    label: 'Retro Halation',
    description: 'Efek pendaran film & blur lembut ala poster retro',
    buildPatch: (c) => ({
      textShadow: `0 0 6px ${hexToRgba(c, 0.95)}, 0 0 18px ${hexToRgba(c, 0.78)}, 0 0 34px ${hexToRgba(c, 0.45)}`,
      filterBlur: 1.2,
      blendMode: 'screen',
    }),
    previewShadow: '0 0 5px rgba(255,30,10,0.95), 0 0 14px rgba(255,30,10,0.8)',
    previewBlur: 0.7,
    previewColor: '#ff1e0a',
    previewBg: '#18181b',
  },
  {
    id: 'neon-glow',
    label: 'Neon Glow',
    description: 'Cahaya neon kuat mengikuti warna huruf',
    buildPatch: (c) => ({
      textShadow: `0 0 4px #ffffff, 0 0 12px ${hexToRgba(c, 0.95)}, 0 0 28px ${hexToRgba(c, 0.75)}`,
      filterBlur: 0.3,
      blendMode: 'screen',
    }),
    previewShadow: '0 0 3px #fff, 0 0 10px rgba(249,115,22,0.95), 0 0 20px rgba(249,115,22,0.7)',
    previewColor: '#fb923c',
    previewBg: '#18181b',
  },
  {
    id: 'soft-glow',
    label: 'Soft Halo',
    description: 'Pendaran lembut romantis untuk teks putih/emas',
    buildPatch: (c) => ({
      textShadow: `0 0 10px ${hexToRgba(c, 0.65)}, 0 0 24px ${hexToRgba(c, 0.35)}`,
      filterBlur: 0,
      blendMode: 'normal',
    }),
    previewShadow: '0 0 8px rgba(255,255,255,0.85), 0 0 16px rgba(251,191,36,0.55)',
    previewColor: '#ffffff',
    previewBg: '#292524',
  },
  {
    id: 'editorial-drop',
    label: 'Editorial Drop',
    description: 'Bayangan tegas agar teks jelas di atas foto',
    buildPatch: () => ({
      textShadow: '0 3px 12px rgba(0, 0, 0, 0.52), 0 1px 3px rgba(0, 0, 0, 0.38)',
      filterBlur: 0,
      blendMode: 'normal',
    }),
    previewShadow: '0 3px 8px rgba(0,0,0,0.55)',
    previewColor: '#ffffff',
    previewBg: '#78716c',
  },
  {
    id: 'film-blur',
    label: 'Film Blur',
    description: 'Tipografi lembut berkabut ala editorial majalah',
    buildPatch: (c) => ({
      textShadow: `0 0 8px ${hexToRgba(c, 0.45)}`,
      filterBlur: 2,
      blendMode: 'normal',
    }),
    previewShadow: '0 0 6px rgba(220,38,38,0.45)',
    previewBlur: 1.2,
    previewColor: '#dc2626',
    previewBg: '#fafaf9',
  },
];
