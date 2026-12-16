import type { AnimationPreset, ComponentAnimation, KeyframeStep } from '../document/schema';

export interface ResolvedKeyframes {
  frames: Keyframe[];
  options: KeyframeAnimationOptions;
}

export const ANIMATION_PRESET_LABELS: Record<AnimationPreset, string> = {
  none: 'None',
  fade: 'Fade In',
  'slide-up': 'Slide Up',
  'slide-down': 'Slide Down',
  'slide-left': 'Slide Left',
  'slide-right': 'Slide Right',
  zoom: 'Zoom In',
  scale: 'Pop Scale',
  rotate: 'Gentle Rotate',
  bounce: 'Soft Bounce',
  reveal: 'Clip Reveal',
  blur: 'Focus Blur',
  parallax: 'Parallax Float',
  custom: 'Custom Keyframes',
};

export const EASING_PRESETS = [
  { label: 'Smooth Out', value: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  { label: 'Ease Out', value: 'ease-out' },
  { label: 'Ease In Out', value: 'ease-in-out' },
  { label: 'Springy', value: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
  { label: 'Linear', value: 'linear' },
] as const;

function customStepsToKeyframes(steps: KeyframeStep[]): Keyframe[] {
  const sorted = [...steps].sort((a, b) => a.offset - b.offset);
  return sorted.map((step) => {
    const transforms: string[] = [];
    if (step.translateX !== undefined || step.translateY !== undefined) {
      transforms.push(`translate3d(${step.translateX ?? 0}px, ${step.translateY ?? 0}px, 0)`);
    }
    if (step.scale !== undefined) {
      transforms.push(`scale(${step.scale})`);
    }
    if (step.rotate !== undefined) {
      transforms.push(`rotate(${step.rotate}deg)`);
    }
    const frame: Keyframe = { offset: step.offset };
    if (step.opacity !== undefined) frame.opacity = step.opacity;
    if (transforms.length > 0) frame.transform = transforms.join(' ');
    if (step.blur !== undefined) frame.filter = `blur(${step.blur}px)`;
    return frame;
  });
}

export function getPresetKeyframes(preset: AnimationPreset, customSteps?: KeyframeStep[]): Keyframe[] {
  if (preset === 'custom' && customSteps && customSteps.length >= 2) {
    return customStepsToKeyframes(customSteps);
  }

  switch (preset) {
    case 'fade':
      return [{ opacity: 0 }, { opacity: 1 }];
    case 'slide-up':
      return [
        { opacity: 0, transform: 'translate3d(0, 28px, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ];
    case 'slide-down':
      return [
        { opacity: 0, transform: 'translate3d(0, -28px, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ];
    case 'slide-left':
      return [
        { opacity: 0, transform: 'translate3d(32px, 0, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ];
    case 'slide-right':
      return [
        { opacity: 0, transform: 'translate3d(-32px, 0, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ];
    case 'zoom':
      return [
        { opacity: 0, transform: 'scale(0.88)' },
        { opacity: 1, transform: 'scale(1)' },
      ];
    case 'scale':
      return [
        { opacity: 0, transform: 'scale(0.72)' },
        { opacity: 1, transform: 'scale(1.03)', offset: 0.72 },
        { opacity: 1, transform: 'scale(1)' },
      ];
    case 'rotate':
      return [
        { opacity: 0, transform: 'rotate(-6deg) scale(0.95)' },
        { opacity: 1, transform: 'rotate(0deg) scale(1)' },
      ];
    case 'bounce':
      return [
        { transform: 'translate3d(0, 0, 0)' },
        { transform: 'translate3d(0, -10px, 0)', offset: 0.5 },
        { transform: 'translate3d(0, 0, 0)' },
      ];
    case 'reveal':
      return [
        { opacity: 0, clipPath: 'inset(0 0 100% 0)' },
        { opacity: 1, clipPath: 'inset(0 0 0% 0)' },
      ];
    case 'blur':
      return [
        { opacity: 0, filter: 'blur(10px)' },
        { opacity: 1, filter: 'blur(0px)' },
      ];
    case 'parallax':
      return [
        { transform: 'translate3d(0, 12px, 0)' },
        { transform: 'translate3d(0, -12px, 0)', offset: 0.5 },
        { transform: 'translate3d(0, 12px, 0)' },
      ];
    case 'none':
    default:
      return [{ opacity: 1 }, { opacity: 1 }];
  }
}

export function resolveAnimation(anim: ComponentAnimation): ResolvedKeyframes {
  const frames = getPresetKeyframes(anim.preset, anim.keyframes);
  const effectiveDuration = Math.max(50, Math.round(anim.durationMs / (anim.playbackSpeed || 1)));
  const iterations = anim.repeat === 'infinite' || anim.trigger === 'loop' ? Infinity : anim.repeat;

  return {
    frames,
    options: {
      duration: effectiveDuration,
      delay: anim.delayMs,
      easing: anim.easing,
      direction: anim.direction,
      iterations,
      fill: 'both',
    },
  };
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function compensateTranslateForRotation(frames: Keyframe[], parentRotationDeg: number): Keyframe[] {
  if (!parentRotationDeg || Math.abs(parentRotationDeg) < 0.01) return frames;
  const rad = (-parentRotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return frames.map((frame) => {
    if (typeof frame.transform !== 'string' || !frame.transform.includes('translate3d(')) {
      return frame;
    }
    const nextTransform = frame.transform.replace(
      /translate3d\(\s*([-\d.]+)px\s*,\s*([-\d.]+)px\s*,\s*([-\d.]+)(?:px)?\s*\)/g,
      (_match, xStr, yStr, zStr) => {
        const tx = Number(xStr) || 0;
        const ty = Number(yStr) || 0;
        const rx = Number((tx * cos - ty * sin).toFixed(2));
        const ry = Number((tx * sin + ty * cos).toFixed(2));
        return `translate3d(${rx}px, ${ry}px, ${zStr})`;
      }
    );
    return { ...frame, transform: nextTransform };
  });
}

/**
 * Plays a WAAPI animation on an element while respecting prefers-reduced-motion.
 * When reduced motion is active, ensures the element remains in its visible final state.
 * Pass `parentRotationDeg` if an ancestor applies CSS `rotate(...)` so linear slides stay axis-aligned in screen space.
 */
export function playComponentAnimation(
  el: HTMLElement,
  anim: ComponentAnimation,
  parentRotationDeg = 0
): Animation | null {
  if (anim.preset === 'none' || typeof el.animate !== 'function') {
    return null;
  }

  if (prefersReducedMotion()) {
    // Respect reduced motion: skip spatial transforms/loops and keep final state visible.
    if (anim.trigger === 'loop' || anim.repeat === 'infinite') {
      return null;
    }
    return el.animate([{ opacity: 0.85 }, { opacity: 1 }], {
      duration: 180,
      fill: 'forwards',
    });
  }

  const { frames, options } = resolveAnimation(anim);
  const alignedFrames = compensateTranslateForRotation(frames, parentRotationDeg);
  return el.animate(alignedFrames, options);
}
