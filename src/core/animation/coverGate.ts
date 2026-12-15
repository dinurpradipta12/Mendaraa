import type { CSSProperties } from 'react';
import type { CoverGateAnimation } from '../document/schema';

export const COVER_GATE_ANIMATIONS: Array<{
  value: CoverGateAnimation;
  label: string;
  desc: string;
}> = [
  { value: 'slide-up', label: 'Tirai Naik', desc: 'Sampul terangkat mulus ke atas' },
  { value: 'slide-down', label: 'Tirai Turun', desc: 'Sampul meluncur turun ke bawah' },
  { value: 'fade', label: 'Fade Halus', desc: 'Sampul memudar perlahan dan elegan' },
  { value: 'zoom-out', label: 'Cinema Zoom', desc: 'Sampul membesar dramatis sambil pudar' },
  { value: 'blur-dissolve', label: 'Blur Dissolve', desc: 'Sampul memudar lembut dengan efek kabut' },
  { value: 'curtain-split', label: 'Tirai Belah', desc: 'Terbuka membelah dari pinggir ke tengah' },
  { value: 'flip-open', label: 'Buka Sampul 3D', desc: 'Terbuka seperti halaman buku / amplop' },
  { value: 'circle-reveal', label: 'Iris Lingkaran', desc: 'Menutup ke titik tengah secara melingkar' },
];

export const COVER_GATE_ANIMATION_LABELS: Record<CoverGateAnimation, string> =
  Object.fromEntries(COVER_GATE_ANIMATIONS.map((a) => [a.value, a.label])) as Record<
    CoverGateAnimation,
    string
  >;

export function getCoverGateOverlayStyle(
  animation: CoverGateAnimation = 'slide-up',
  opened: boolean,
  durationMs = 750,
  easing = 'cubic-bezier(0.22, 1, 0.36, 1)'
): CSSProperties {
  const dur = `${Math.max(250, Math.min(2000, durationMs))}ms`;
  const transition = `transform ${dur} ${easing}, opacity ${dur} ${easing}, filter ${dur} ${easing}, clip-path ${dur} ${easing}`;

  const baseClosed: CSSProperties = {
    transition,
    opacity: 1,
    transform: 'none',
    filter: 'blur(0px)',
    pointerEvents: 'auto',
    willChange: 'transform, opacity, filter, clip-path',
  };

  if (!opened) {
    if (animation === 'curtain-split') {
      return { ...baseClosed, clipPath: 'inset(0% 0% 0% 0%)' };
    }
    if (animation === 'circle-reveal') {
      return { ...baseClosed, clipPath: 'circle(100% at 50% 50%)' };
    }
    if (animation === 'flip-open') {
      return {
        ...baseClosed,
        transformOrigin: 'left center',
        transform: 'perspective(1400px) rotateY(0deg)',
      };
    }
    return baseClosed;
  }

  const baseOpened: CSSProperties = {
    transition,
    pointerEvents: 'none',
    willChange: 'transform, opacity, filter, clip-path',
  };

  switch (animation) {
    case 'slide-down':
      return { ...baseOpened, transform: 'translateY(100%)', opacity: 0 };
    case 'fade':
      return { ...baseOpened, opacity: 0 };
    case 'zoom-out':
      return { ...baseOpened, transform: 'scale(1.18)', opacity: 0 };
    case 'blur-dissolve':
      return { ...baseOpened, transform: 'scale(1.05)', filter: 'blur(18px)', opacity: 0 };
    case 'curtain-split':
      return { ...baseOpened, clipPath: 'inset(0% 50% 0% 50%)', opacity: 0 };
    case 'flip-open':
      return {
        ...baseOpened,
        transformOrigin: 'left center',
        transform: 'perspective(1400px) rotateY(-95deg)',
        opacity: 0,
      };
    case 'circle-reveal':
      return { ...baseOpened, clipPath: 'circle(0% at 50% 50%)', opacity: 0 };
    case 'slide-up':
    default:
      return { ...baseOpened, transform: 'translateY(-100%)', opacity: 0 };
  }
}
