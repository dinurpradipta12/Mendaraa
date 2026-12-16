import {
  Calendar,
  CalendarCheck,
  Circle,
  Clock,
  Code2,
  Compass,
  GalleryHorizontal,
  Heart,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  LayoutPanelTop,
  MailCheck,
  MapPin,
  Minus,
  MousePointerClick,
  Music,
  Shapes,
  Sparkles,
  Square,
  Star,
  Triangle,
  Type,
  Video,
} from 'lucide-react';
import type { CanvasComponent } from '../../core/document/schema';

export interface WarmTrackColorOption {
  id: string;
  label: string;
  hex: string;
}

/**
 * Curated warm flat color palette for Animation Track bars.
 * All tones provide high contrast with crisp white labels.
 */
export const WARM_TRACK_COLORS: WarmTrackColorOption[] = [
  { id: 'terracotta', label: 'Terracotta', hex: '#D9653B' },
  { id: 'amber', label: 'Amber Gold', hex: '#D48A2B' },
  { id: 'coral', label: 'Warm Coral', hex: '#DE6E63' },
  { id: 'rose', label: 'Dusty Rose', hex: '#C26D78' },
  { id: 'caramel', label: 'Caramel', hex: '#B47644' },
  { id: 'ochre', label: 'Warm Ochre', hex: '#B89545' },
  { id: 'olive', label: 'Warm Olive', hex: '#7E8A4F' },
  { id: 'cocoa', label: 'Warm Cocoa', hex: '#8C6252' },
];

export const DEFAULT_TRACK_COLOR = '#B47644'; // Warm Caramel
export const DEFAULT_SELECTED_TRACK_COLOR = '#D9653B'; // Terracotta

/**
 * Computes a live, human-readable label for a component that stays in sync
 * with what the user types on the canvas (e.g., text content or button label).
 */
export function getComponentDisplayLabel(cmp: CanvasComponent): string {
  const props = (cmp.props ?? {}) as Record<string, unknown>;

  if (cmp.type === 'text') {
    const raw = typeof props.text === 'string' ? props.text : '';
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    if (cleaned.length > 0) return cleaned;
  }

  if (cmp.type === 'button') {
    const raw = typeof props.label === 'string' ? props.label : '';
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    if (cleaned.length > 0) return cleaned;
  }

  if (cmp.type === 'banner' || cmp.type === 'event-info') {
    const raw =
      typeof props.title === 'string'
        ? props.title
        : typeof props.heading === 'string'
          ? props.heading
          : '';
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    if (cleaned.length > 0) return cleaned;
  }

  return cmp.name;
}

/**
 * Renders a compact type-specific icon (or live image thumbnail for image layers)
 * to sit beside layer names in Animation Tracks and the Layers panel.
 */
export function ComponentTypeIconBadge({
  cmp,
  active = false,
}: {
  cmp: CanvasComponent;
  active?: boolean;
}) {
  const props = (cmp.props ?? {}) as Record<string, unknown>;

  if (cmp.type === 'image') {
    const src = typeof props.src === 'string' ? props.src.trim() : '';
    if (
      src &&
      (src.startsWith('http://') ||
        src.startsWith('https://') ||
        src.startsWith('data:image/') ||
        src.startsWith('blob:') ||
        src.startsWith('/'))
    ) {
      return (
        <span
          title="Image layer"
          className={`flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-md border ${
            active ? 'border-[var(--accent)]/50' : 'border-[var(--line-2)]'
          } bg-[var(--well)]`}
        >
          <img
            src={src}
            alt=""
            className="h-full w-full object-cover"
            loading="lazy"
          />
        </span>
      );
    }
  }

  const iconClass = 'h-3 w-3';
  let IconEl = <Shapes className={iconClass} />;
  let toneClass = active
    ? 'bg-[var(--accent)]/15 text-[var(--accent)] border-[var(--accent)]/30'
    : 'bg-[var(--well)] text-[var(--ink-2)] border-[var(--line)]';

  switch (cmp.type) {
    case 'text':
      IconEl = <Type className={iconClass} />;
      toneClass = active
        ? 'bg-orange-100 text-orange-700 border-orange-300'
        : 'bg-amber-50 text-amber-800 border-amber-200/80';
      break;
    case 'image':
      IconEl = <ImageIcon className={iconClass} />;
      toneClass = active
        ? 'bg-rose-100 text-rose-700 border-rose-300'
        : 'bg-rose-50 text-rose-700 border-rose-200/80';
      break;
    case 'shape': {
      const shapeKind = typeof props.shape === 'string' ? props.shape : '';
      if (shapeKind === 'circle' || shapeKind === 'ellipse') {
        IconEl = <Circle className={iconClass} />;
      } else if (shapeKind === 'heart') {
        IconEl = <Heart className={iconClass} />;
      } else if (shapeKind === 'star') {
        IconEl = <Star className={iconClass} />;
      } else if (shapeKind === 'triangle') {
        IconEl = <Triangle className={iconClass} />;
      } else {
        IconEl = <Square className={iconClass} />;
      }
      toneClass = active
        ? 'bg-amber-100 text-amber-800 border-amber-300'
        : 'bg-stone-100 text-stone-700 border-stone-200';
      break;
    }
    case 'button':
      IconEl = <MousePointerClick className={iconClass} />;
      toneClass = active
        ? 'bg-orange-100 text-orange-700 border-orange-300'
        : 'bg-orange-50 text-orange-700 border-orange-200/80';
      break;
    case 'divider':
      IconEl = <Minus className={iconClass} />;
      break;
    case 'icon':
      IconEl = <Sparkles className={iconClass} />;
      break;
    case 'countdown':
      IconEl = <Clock className={iconClass} />;
      break;
    case 'event-info':
      IconEl = <Calendar className={iconClass} />;
      break;
    case 'calendar':
      IconEl = <CalendarCheck className={iconClass} />;
      break;
    case 'map':
      IconEl = <MapPin className={iconClass} />;
      break;
    case 'rsvp':
      IconEl = <MailCheck className={iconClass} />;
      break;
    case 'couple-profile':
      IconEl = <Heart className={iconClass} />;
      break;
    case 'gallery':
      IconEl = <LayoutGrid className={iconClass} />;
      break;
    case 'slider':
      IconEl = <GalleryHorizontal className={iconClass} />;
      break;
    case 'video':
      IconEl = <Video className={iconClass} />;
      break;
    case 'audio':
      IconEl = <Music className={iconClass} />;
      break;
    case 'banner':
      IconEl = <LayoutPanelTop className={iconClass} />;
      break;
    case 'navigation':
      IconEl = <Compass className={iconClass} />;
      break;
    case 'custom-html':
      IconEl = <Code2 className={iconClass} />;
      break;
    case 'reusable-block':
      IconEl = <Layers className={iconClass} />;
      break;
    default:
      IconEl = <Shapes className={iconClass} />;
  }

  return (
    <span
      title={`${cmp.type} layer`}
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${toneClass}`}
    >
      {IconEl}
    </span>
  );
}
