import {
  CURRENT_SCHEMA_VERSION,
  TemplateCategorySchema,
  EventTypeSchema,
  type AnimationPreset,
  type ComponentAnimation,
  type CanvasComponent,
  type ComponentType,
  type CustomFontAsset,
  type EventType,
  type InvitationDocument,
  type InvitationPage,
  type MediaAssetRef,
  type TemplateCategory,
  type ThemeConfig,
} from '../document/schema';
import { createBlankPage, createComponent, SYSTEM_THEMES } from '../document/defaults';
import { migrateDocument } from '../document/migrations';
import { generateId } from '../utils/tokens';
import { scanFileNameSecurity, scanTextSecurity } from './securityScanner';
import {
  resolveLicenseMetadata,
  type DetectedTemplateFormat,
  type PipelineStageResult,
  type TemplateImportMetadata,
  type TemplateImportResult,
  type UnsupportedItem,
  type ValidationIssue,
} from './types';
import { validateImportedTemplate } from './validator';
import { isZipBuffer, readZipEntries, type ZipEntry } from './zipReader';

export interface TemplateImportInput {
  fileName: string;
  mimeType?: string;
  bytes?: Uint8Array | ArrayBuffer;
  text?: string;
  extraCssText?: string;
  sourceUrl?: string;
}

type UnknownRecord = Record<string, unknown>;

const IMAGE_MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
};

const FONT_MIME_BY_EXT: Record<string, { mime: string; format: CustomFontAsset['format'] }> = {
  woff2: { mime: 'font/woff2', format: 'woff2' },
  woff: { mime: 'font/woff', format: 'woff' },
  ttf: { mime: 'font/ttf', format: 'ttf' },
  otf: { mime: 'font/otf', format: 'otf' },
};

const AUDIO_MIME_BY_EXT: Record<string, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
};

const EXTERNAL_TYPE_MAP: Record<string, ComponentType> = {
  text: 'text',
  heading: 'text',
  title: 'text',
  subtitle: 'text',
  eyebrow: 'text',
  paragraph: 'text',
  quote: 'text',
  label: 'text',
  richtext: 'text',
  image: 'image',
  img: 'image',
  photo: 'image',
  picture: 'image',
  portrait: 'image',
  avatar: 'image',
  video: 'video',
  audio: 'audio',
  music: 'audio',
  soundtrack: 'audio',
  shape: 'shape',
  box: 'shape',
  rect: 'shape',
  rectangle: 'shape',
  circle: 'shape',
  ornament: 'shape',
  frame: 'shape',
  badge: 'shape',
  button: 'button',
  cta: 'button',
  link: 'button',
  action: 'button',
  divider: 'divider',
  separator: 'divider',
  line: 'divider',
  hr: 'divider',
  icon: 'icon',
  countdown: 'countdown',
  timer: 'countdown',
  'event-info': 'event-info',
  event: 'event-info',
  event_details: 'event-info',
  timeline: 'event-info',
  schedule: 'event-info',
  details: 'event-info',
  ceremony: 'event-info',
  map: 'map',
  location: 'map',
  venue: 'map',
  calendar: 'calendar',
  'add-to-calendar': 'calendar',
  rsvp: 'rsvp',
  form: 'rsvp',
  'rsvp-form': 'rsvp',
  'couple-profile': 'couple-profile',
  couple_profile: 'couple-profile',
  couple: 'couple-profile',
  bride_groom: 'couple-profile',
  hosts: 'couple-profile',
  gallery: 'gallery',
  'photo-gallery': 'gallery',
  photos: 'gallery',
  slider: 'slider',
  carousel: 'slider',
  banner: 'banner',
  hero: 'banner',
  cover: 'banner',
  navigation: 'navigation',
  nav: 'navigation',
  navbar: 'navigation',
  menu: 'navigation',
  'reusable-block': 'reusable-block',
  speaker_grid: 'reusable-block',
  card: 'reusable-block',
};

const ANIMATION_PRESET_MAP: Record<string, AnimationPreset> = {
  none: 'none',
  fade: 'fade',
  fadein: 'fade',
  'fade-in': 'fade',
  slideup: 'slide-up',
  slide_up: 'slide-up',
  'slide-up': 'slide-up',
  fadeup: 'slide-up',
  'fade-up': 'slide-up',
  slidedown: 'slide-down',
  slide_down: 'slide-down',
  'slide-down': 'slide-down',
  slideleft: 'slide-left',
  slide_left: 'slide-left',
  'slide-left': 'slide-left',
  slideright: 'slide-right',
  slide_right: 'slide-right',
  'slide-right': 'slide-right',
  zoom: 'zoom',
  zoomin: 'zoom',
  zoom_in: 'zoom',
  'zoom-in': 'zoom',
  scale: 'scale',
  scalein: 'scale',
  rotate: 'rotate',
  spin: 'rotate',
  bounce: 'bounce',
  reveal: 'reveal',
  soft_reveal: 'reveal',
  clip_reveal: 'reveal',
  blur: 'blur',
  'blur-in': 'blur',
  parallax: 'parallax',
  float: 'slide-up',
  pulse: 'scale',
};

function asRecord(value: unknown): UnknownRecord | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function normalizeCategory(raw: unknown): TemplateCategory {
  const s = asString(raw).trim().toLowerCase();
  const parsed = TemplateCategorySchema.safeParse(s);
  if (parsed.success) return parsed.data;
  if (s.includes('wed')) return 'wedding';
  if (s.includes('engag')) return 'engagement';
  if (s.includes('birth')) return 'birthday';
  if (s.includes('grad')) return 'graduation';
  if (s.includes('corp') || s.includes('summit') || s.includes('business')) return 'corporate';
  if (s.includes('trad')) return 'traditional';
  if (s.includes('min')) return 'minimalist';
  if (s.includes('lux') || s.includes('gold')) return 'luxury';
  if (s.includes('mod')) return 'modern';
  if (s.includes('eleg')) return 'elegant';
  return 'custom';
}

function normalizeEventType(raw: unknown, category: TemplateCategory): EventType {
  const s = asString(raw).trim().toLowerCase();
  const parsed = EventTypeSchema.safeParse(s);
  if (parsed.success) return parsed.data;
  if (
    category === 'wedding' ||
    category === 'engagement' ||
    category === 'birthday' ||
    category === 'graduation' ||
    category === 'corporate'
  ) {
    return category;
  }
  return 'wedding';
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

function getExtension(path: string): string {
  const clean = path.split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('.');
  return idx >= 0 ? clean.slice(idx + 1).toLowerCase() : '';
}

function resolveAssetUrl(rawUrl: string, assetLookup: Map<string, string>): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:')
  ) {
    return trimmed;
  }
  const normalized = trimmed.replace(/^\.\//, '').replace(/^\//, '');
  if (assetLookup.has(normalized)) return assetLookup.get(normalized)!;
  const baseName = normalized.split('/').pop() ?? normalized;
  if (assetLookup.has(baseName)) return assetLookup.get(baseName)!;
  return trimmed;
}

function mapAnimation(raw: unknown, idx: number): ComponentAnimation | null {
  if (typeof raw === 'string') {
    const preset = ANIMATION_PRESET_MAP[raw.trim().toLowerCase()];
    if (!preset || preset === 'none') return null;
    return {
      id: generateId(`anim_${idx}`),
      trigger: 'entrance',
      preset,
      durationMs: 700,
      delayMs: idx * 100,
      easing: 'ease-out',
      direction: 'normal',
      repeat: 1,
      playbackSpeed: 1,
    };
  }
  const rec = asRecord(raw);
  if (!rec) return null;
  const rawPreset = asString(rec.preset ?? rec.type ?? rec.name ?? rec.effect, 'fade')
    .trim()
    .toLowerCase();
  const preset = ANIMATION_PRESET_MAP[rawPreset] ?? 'fade';
  const rawTrigger = asString(rec.trigger, 'entrance').toLowerCase();
  const trigger: ComponentAnimation['trigger'] =
    rawTrigger === 'exit' ||
    rawTrigger === 'loop' ||
    rawTrigger === 'hover' ||
    rawTrigger === 'scroll' ||
    rawTrigger === 'click'
      ? rawTrigger
      : 'entrance';
  return {
    id: asString(rec.id, generateId(`anim_${idx}`)),
    trigger,
    preset,
    durationMs: Math.max(100, Math.min(10000, asNumber(rec.durationMs ?? rec.duration, 700))),
    delayMs: Math.max(0, Math.min(10000, asNumber(rec.delayMs ?? rec.delay, 0))),
    easing: asString(rec.easing, 'ease-out'),
    direction: 'normal',
    repeat: rec.repeat === 'infinite' || trigger === 'loop' ? 'infinite' : Math.max(1, asNumber(rec.repeat, 1)),
    playbackSpeed: 1,
  };
}

function extractThemeFromExternal(raw: UnknownRecord): ThemeConfig {
  const base = structuredClone(SYSTEM_THEMES[0]);
  const themeRec =
    asRecord(raw.theme) ??
    asRecord(raw.palette) ??
    asRecord(raw.colors) ??
    asRecord(raw.design) ??
    {};
  const fontsRec = asRecord(raw.fonts) ?? asRecord(themeRec.fonts) ?? {};

  return {
    ...base,
    id: generateId('theme_imp'),
    name: asString(themeRec.name, asString(raw.name ?? raw.title, 'Imported Theme')),
    primaryColor: asString(
      themeRec.primaryColor ?? themeRec.primary ?? themeRec.brand,
      base.primaryColor
    ),
    secondaryColor: asString(
      themeRec.secondaryColor ?? themeRec.secondary,
      base.secondaryColor
    ),
    accentColor: asString(
      themeRec.accentColor ?? themeRec.accent ?? themeRec.highlight,
      base.accentColor
    ),
    backgroundColor: asString(
      themeRec.backgroundColor ?? themeRec.background ?? themeRec.bg,
      base.backgroundColor
    ),
    surfaceColor: asString(
      themeRec.surfaceColor ?? themeRec.surface ?? themeRec.card,
      base.surfaceColor
    ),
    textColor: asString(themeRec.textColor ?? themeRec.text ?? themeRec.ink, base.textColor),
    mutedTextColor: asString(
      themeRec.mutedTextColor ?? themeRec.muted,
      base.mutedTextColor
    ),
    headingFont: asString(
      themeRec.headingFont ?? fontsRec.heading ?? fontsRec.display,
      base.headingFont
    ),
    bodyFont: asString(
      themeRec.bodyFont ?? fontsRec.body ?? fontsRec.sans,
      base.bodyFont
    ),
  };
}

function buildResponsiveLayout(
  x: number,
  y: number,
  width: number,
  height: number,
  rotation = 0
): CanvasComponent['layout'] {
  const clampedW = Math.max(40, Math.min(980, Math.round(width)));
  const clampedH = Math.max(20, Math.round(height));
  const clampedX = Math.max(0, Math.min(1024 - clampedW, Math.round(x)));
  const clampedY = Math.max(0, Math.round(y));

  // Compute proportional tablet (768px) and mobile (390px) frames
  const tabScale = 768 / 1024;
  const mobW = Math.min(350, Math.max(120, Math.round(clampedW * (390 / 1024) * 1.35)));
  const mobX = Math.max(16, Math.round((390 - mobW) / 2));
  const mobY = Math.round(clampedY * 0.85);

  return {
    desktop: {
      x: clampedX,
      y: clampedY,
      width: clampedW,
      height: clampedH,
      rotation,
      visible: true,
    },
    tablet: {
      x: Math.round(clampedX * tabScale),
      y: Math.round(clampedY * 0.92),
      width: Math.max(48, Math.round(clampedW * tabScale)),
      height: clampedH,
      rotation,
      visible: true,
    },
    mobile: {
      x: mobX,
      y: mobY,
      width: mobW,
      height: Math.max(24, Math.round(clampedH * 0.9)),
      rotation,
      visible: true,
    },
  };
}

function mapExternalComponent(
  rawEl: UnknownRecord,
  index: number,
  cursorY: number,
  theme: ThemeConfig,
  assetLookup: Map<string, string>,
  pageLabel: string,
  unsupportedItems: UnsupportedItem[]
): { node: CanvasComponent | null; nextY: number } {
  const rawType = asString(rawEl.type ?? rawEl.kind ?? rawEl.widget ?? rawEl.component, '').trim();
  const normalizedType = rawType.toLowerCase();
  const mappedType = EXTERNAL_TYPE_MAP[normalizedType];

  if (!mappedType) {
    unsupportedItems.push({
      sourceType: rawType || 'unknown-element',
      location: `${pageLabel}.elements[${index}]`,
      reason: `External component type "${rawType || 'unknown'}" has no direct Mendaraa equivalent.`,
      fallbackApplied: 'Skipped safely and logged in compatibility report.',
    });
    return { node: null, nextY: cursorY };
  }

  const styleRec = asRecord(rawEl.style ?? rawEl.styles) ?? {};
  const frameRec = asRecord(rawEl.frame ?? rawEl.position ?? rawEl.bounds) ?? {};
  const propsRec = asRecord(rawEl.props ?? rawEl.data ?? rawEl.content) ?? {};

  const defaultW =
    mappedType === 'text'
      ? 680
      : mappedType === 'button'
        ? 240
        : mappedType === 'divider'
          ? 320
          : mappedType === 'image'
            ? 420
            : 560;
  const defaultH =
    mappedType === 'text'
      ? normalizedType === 'heading' || normalizedType === 'title'
        ? 76
        : 52
      : mappedType === 'button'
        ? 48
        : mappedType === 'divider'
          ? 20
          : mappedType === 'image'
            ? 280
            : mappedType === 'rsvp'
              ? 360
              : mappedType === 'countdown'
                ? 110
                : 180;

  const width = asNumber(frameRec.width ?? frameRec.w ?? rawEl.width, defaultW);
  const height = asNumber(frameRec.height ?? frameRec.h ?? rawEl.height, defaultH);
  const x = asNumber(frameRec.x ?? frameRec.left ?? rawEl.x, Math.round((1024 - width) / 2));
  const y = asNumber(frameRec.y ?? frameRec.top ?? rawEl.y, cursorY);
  const rotation = asNumber(frameRec.rotation ?? rawEl.rotation, 0);

  const comp = createComponent(mappedType, theme, {
    name: asString(rawEl.name ?? rawEl.label, `${rawType || mappedType} ${index + 1}`),
    zIndex: index + 1,
    layout: buildResponsiveLayout(x, y, width, height, rotation),
  });

  // Style mapping
  const color = asString(styleRec.color ?? rawEl.color);
  if (color) comp.style.color = color;
  const bg = asString(styleRec.backgroundColor ?? styleRec.background ?? rawEl.backgroundColor);
  if (bg) comp.style.backgroundColor = bg;
  if (styleRec.borderRadius !== undefined) {
    comp.style.borderRadius = asNumber(styleRec.borderRadius, comp.style.borderRadius);
  }
  if (styleRec.opacity !== undefined) {
    comp.style.opacity = Math.max(0, Math.min(1, asNumber(styleRec.opacity, 1)));
  }
  if (styleRec.borderColor) comp.style.borderColor = asString(styleRec.borderColor);
  if (styleRec.borderWidth !== undefined) {
    comp.style.borderWidth = asNumber(styleRec.borderWidth, 0);
  }

  // Typography mapping
  if (comp.style.typography) {
    const isHeading = normalizedType === 'heading' || normalizedType === 'title';
    const isSubtitle = normalizedType === 'subtitle' || normalizedType === 'eyebrow';
    comp.style.typography = {
      ...comp.style.typography,
      fontFamily: asString(
        styleRec.fontFamily ?? rawEl.fontFamily,
        isHeading ? theme.headingFont : theme.bodyFont
      ),
      fontSize: asNumber(
        styleRec.fontSize ?? rawEl.fontSize,
        isHeading ? 48 : isSubtitle ? 14 : comp.style.typography.fontSize
      ),
      fontWeight: asNumber(styleRec.fontWeight ?? rawEl.fontWeight, isHeading ? 600 : 400),
      letterSpacing: asNumber(
        styleRec.letterSpacing,
        isSubtitle ? 3 : comp.style.typography.letterSpacing
      ),
      textAlign:
        styleRec.textAlign === 'left' ||
        styleRec.textAlign === 'right' ||
        styleRec.textAlign === 'justify'
          ? styleRec.textAlign
          : 'center',
      textTransform:
        styleRec.textTransform === 'uppercase' ||
        styleRec.textTransform === 'lowercase' ||
        styleRec.textTransform === 'capitalize'
          ? styleRec.textTransform
          : isSubtitle
            ? 'uppercase'
            : 'none',
    };
  }

  // Props mapping per component type
  if (mappedType === 'text') {
    comp.props = {
      ...comp.props,
      text: asString(
        rawEl.text ?? rawEl.value ?? propsRec.text ?? (typeof rawEl.content === 'string' ? rawEl.content : ''),
        'Invitation Text'
      ),
    };
  } else if (mappedType === 'image') {
    const rawSrc = asString(rawEl.src ?? rawEl.url ?? propsRec.src ?? propsRec.url, '');
    comp.props = {
      ...comp.props,
      src: resolveAssetUrl(rawSrc, assetLookup),
      alt: asString(rawEl.alt ?? propsRec.alt, comp.name),
    };
  } else if (mappedType === 'button') {
    const href = asString(rawEl.href ?? rawEl.url ?? propsRec.href ?? propsRec.url, '');
    comp.props = {
      ...comp.props,
      label: asString(rawEl.label ?? rawEl.text ?? propsRec.label ?? propsRec.text, 'Open Invitation'),
      href,
      action: href ? 'url' : asString(rawEl.action ?? propsRec.action, 'next-page'),
    };
  } else if (mappedType === 'countdown') {
    comp.props = {
      ...comp.props,
      targetDate: asString(
        rawEl.targetDate ?? rawEl.date ?? propsRec.targetDate ?? propsRec.date,
        new Date(Date.now() + 30 * 86400000).toISOString()
      ),
      label: asString(rawEl.label ?? propsRec.label, 'Counting Down'),
    };
  } else if (mappedType === 'event-info') {
    comp.props = {
      ...comp.props,
      title: asString(rawEl.title ?? propsRec.title, 'Ceremony & Reception'),
      date: asString(rawEl.date ?? propsRec.date, 'Saturday, 24 October 2026'),
      time: asString(rawEl.time ?? propsRec.time, '16:00 — 21:00 WIB'),
      venue: asString(rawEl.venue ?? propsRec.venue, 'Grand Ballroom'),
      address: asString(rawEl.address ?? propsRec.address, 'Jakarta, Indonesia'),
    };
  } else if (mappedType === 'map') {
    comp.props = {
      ...comp.props,
      venueName: asString(rawEl.venue ?? rawEl.venueName ?? propsRec.venueName, 'Event Venue'),
      address: asString(rawEl.address ?? propsRec.address, 'Venue Address'),
      mapUrl: asString(rawEl.mapUrl ?? rawEl.url ?? propsRec.mapUrl, 'https://maps.google.com'),
    };
  } else if (mappedType === 'couple-profile') {
    comp.props = {
      ...comp.props,
      partnerOneName: asString(rawEl.partnerOne ?? propsRec.partnerOneName, 'Partner One'),
      partnerOneBio: asString(rawEl.partnerOneBio ?? propsRec.partnerOneBio, ''),
      partnerTwoName: asString(rawEl.partnerTwo ?? propsRec.partnerTwoName, 'Partner Two'),
      partnerTwoBio: asString(rawEl.partnerTwoBio ?? propsRec.partnerTwoBio, ''),
    };
  } else if (mappedType === 'gallery' || mappedType === 'slider') {
    const rawImages = Array.isArray(rawEl.images ?? propsRec.images)
      ? ((rawEl.images ?? propsRec.images) as unknown[])
      : [];
    const images = rawImages
      .map((item, i) => {
        if (typeof item === 'string') {
          return { id: generateId(`img_${i}`), url: resolveAssetUrl(item, assetLookup), caption: '' };
        }
        const rec = asRecord(item);
        return rec
          ? {
              id: generateId(`img_${i}`),
              url: resolveAssetUrl(asString(rec.url ?? rec.src), assetLookup),
              caption: asString(rec.caption ?? rec.alt),
            }
          : null;
      })
      .filter((x): x is { id: string; url: string; caption: string } => Boolean(x && x.url));
    if (images.length > 0) {
      comp.props = { ...comp.props, images };
    }
  } else if (mappedType === 'audio') {
    comp.props = {
      ...comp.props,
      title: asString(rawEl.title ?? propsRec.title, 'Background Music'),
      src: resolveAssetUrl(asString(rawEl.src ?? rawEl.url ?? propsRec.src), assetLookup),
    };
  } else if (mappedType === 'rsvp') {
    comp.props = {
      ...comp.props,
      heading: asString(rawEl.heading ?? rawEl.title ?? propsRec.heading, 'RSVP'),
      subtitle: asString(rawEl.subtitle ?? propsRec.subtitle, 'Kindly confirm your attendance.'),
    };
  } else if (mappedType === 'banner') {
    comp.props = {
      ...comp.props,
      title: asString(rawEl.title ?? propsRec.title, 'Celebration'),
      subtitle: asString(rawEl.subtitle ?? propsRec.subtitle, 'Join us on our special day'),
      backgroundImage: resolveAssetUrl(
        asString(rawEl.image ?? rawEl.backgroundImage ?? propsRec.backgroundImage),
        assetLookup
      ),
    };
  }

  // Animation mapping
  const rawAnims = Array.isArray(rawEl.animations)
    ? rawEl.animations
    : rawEl.animation
      ? [rawEl.animation]
      : [];
  const mappedAnims = rawAnims
    .map((a, i) => mapAnimation(a, i))
    .filter((a): a is ComponentAnimation => a !== null);
  if (mappedAnims.length > 0) {
    comp.animations = mappedAnims;
  }

  return { node: comp, nextY: Math.max(cursorY + height + 24, y + height + 24) };
}

function parseInlineCss(styleAttr: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const decl of styleAttr.split(';')) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx === -1) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (prop && val) map[prop] = val;
  }
  return map;
}

function extractCssVariables(cssText: string): Record<string, string> {
  const vars: Record<string, string> = {};
  const regex = /(--[a-zA-Z0-9_-]+)\s*:\s*([^;}{]+);/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(cssText)) !== null) {
    vars[match[1].trim().toLowerCase()] = match[2].trim();
  }
  return vars;
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function convertHtmlCssToDocument(
  htmlText: string,
  cssText: string,
  fileName: string,
  assetLookup: Map<string, string>,
  mediaAssets: MediaAssetRef[],
  customFonts: CustomFontAsset[],
  unsupportedItems: UnsupportedItem[]
): { doc: InvitationDocument; metadata: TemplateImportMetadata } {
  // Combine embedded <style> blocks with external CSS
  const styleBlocks: string[] = [cssText];
  const styleRegex = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  let styleMatch: RegExpExecArray | null;
  while ((styleMatch = styleRegex.exec(htmlText)) !== null) {
    styleBlocks.push(styleMatch[1]);
  }
  const combinedCss = styleBlocks.join('\n');
  const cssVars = extractCssVariables(combinedCss);

  // Extract title & meta tags
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(htmlText);
  const metaAuthor = /<meta[^>]+name=["']author["'][^>]+content=["']([^"']+)["']/i.exec(htmlText);
  const metaLicense = /<meta[^>]+name=["']license["'][^>]+content=["']([^"']+)["']/i.exec(htmlText);
  const metaDesc = /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i.exec(htmlText);

  const templateName =
    stripTags(titleMatch?.[1] ?? '') || fileName.replace(/\.(html?|zip)$/i, '') || 'Imported HTML Template';

  const baseTheme = structuredClone(SYSTEM_THEMES[0]);
  const theme: ThemeConfig = {
    ...baseTheme,
    id: generateId('theme_html'),
    name: `${templateName} Theme`,
    primaryColor: cssVars['--primary'] || cssVars['--primary-color'] || baseTheme.primaryColor,
    secondaryColor: cssVars['--secondary'] || cssVars['--secondary-color'] || baseTheme.secondaryColor,
    accentColor: cssVars['--accent'] || cssVars['--accent-color'] || baseTheme.accentColor,
    backgroundColor: cssVars['--bg'] || cssVars['--background'] || baseTheme.backgroundColor,
    textColor: cssVars['--text'] || cssVars['--ink'] || baseTheme.textColor,
  };

  // Detect unsupported HTML elements and report them explicitly
  const unsupportedTags = ['canvas', 'table', 'iframe', 'svg'];
  for (const tag of unsupportedTags) {
    const tagRegex = new RegExp(`<${tag}\\b`, 'gi');
    const matches = htmlText.match(tagRegex);
    if (matches && matches.length > 0) {
      unsupportedItems.push({
        sourceType: `<${tag}>`,
        location: `${fileName}`,
        reason: `HTML <${tag}> elements (${matches.length}) cannot be directly edited as native canvas layers.`,
        fallbackApplied: 'Excluded from native layer tree; recreate using Mendaraa Shape/Image/Vector tools.',
      });
    }
  }

  // Split into sections or treat body as one section
  const sectionMatches = Array.from(htmlText.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section>/gi));
  const rawSections =
    sectionMatches.length > 0
      ? sectionMatches.map((m, idx) => ({
          attrs: m[1] || '',
          html: m[2] || '',
          name: `Section ${idx + 1}`,
        }))
      : [{ attrs: '', html: htmlText, name: 'Cover' }];

  const pages: InvitationPage[] = rawSections.map((sec, pIdx) => {
    const page = createBlankPage(pIdx === 0 ? 'Cover' : sec.name, pIdx, theme);
    const secStyleMatch = /style=["']([^"']+)["']/i.exec(sec.attrs);
    if (secStyleMatch) {
      const secCss = parseInlineCss(secStyleMatch[1]);
      if (secCss['background-color'] || secCss['background']) {
        page.background.color = secCss['background-color'] || secCss['background'];
      }
    }

    let cursorY = 64;
    let zIndex = 1;

    // Extract headings, paragraphs, images, buttons, links, hr, forms in document order
    const tokenRegex =
      /<(h1|h2|h3|h4|p|img|button|a|hr|form)\b([^>]*)>(?:([\s\S]*?)<\/\1>)?/gi;
    let m: RegExpExecArray | null;
    while ((m = tokenRegex.exec(sec.html)) !== null) {
      const tag = m[1].toLowerCase();
      const attrs = m[2] || '';
      const inner = m[3] || '';
      const inlineStyleMatch = /style=["']([^"']+)["']/i.exec(attrs);
      const css = inlineStyleMatch ? parseInlineCss(inlineStyleMatch[1]) : {};

      if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'p') {
        const text = stripTags(inner);
        if (!text) continue;
        const fontSize =
          tag === 'h1' ? 52 : tag === 'h2' ? 34 : tag === 'h3' ? 24 : tag === 'h4' ? 18 : 16;
        const height = Math.max(44, Math.ceil(text.length / 42) * (fontSize * 1.35) + 16);
        const comp = createComponent('text', theme, {
          name: tag === 'p' ? `Paragraph ${zIndex}` : `Heading ${zIndex}`,
          zIndex,
          layout: buildResponsiveLayout(172, cursorY, 680, height),
          props: { text },
        });
        if (css.color) comp.style.color = css.color;
        if (comp.style.typography) {
          comp.style.typography.fontFamily =
            tag.startsWith('h') ? theme.headingFont : theme.bodyFont;
          comp.style.typography.fontSize = css['font-size']
            ? asNumber(css['font-size'], fontSize)
            : fontSize;
          comp.style.typography.fontWeight = tag.startsWith('h') ? 600 : 400;
          comp.style.typography.textAlign =
            css['text-align'] === 'left' || css['text-align'] === 'right'
              ? css['text-align']
              : 'center';
        }
        page.components.push(comp);
        cursorY += height + 20;
        zIndex += 1;
      } else if (tag === 'img') {
        const srcMatch = /src=["']([^"']+)["']/i.exec(attrs);
        const altMatch = /alt=["']([^"']+)["']/i.exec(attrs);
        const src = resolveAssetUrl(srcMatch?.[1] ?? '', assetLookup);
        if (!src) continue;
        const comp = createComponent('image', theme, {
          name: altMatch?.[1] || `Image ${zIndex}`,
          zIndex,
          layout: buildResponsiveLayout(302, cursorY, 420, 280),
          props: { src, alt: altMatch?.[1] || 'Imported image' },
        });
        page.components.push(comp);
        cursorY += 304;
        zIndex += 1;
      } else if (tag === 'button' || tag === 'a') {
        const label = stripTags(inner);
        if (!label) continue;
        const hrefMatch = /href=["']([^"']+)["']/i.exec(attrs);
        const href = hrefMatch?.[1] ?? '';
        const comp = createComponent('button', theme, {
          name: `Button: ${label.slice(0, 24)}`,
          zIndex,
          layout: buildResponsiveLayout(392, cursorY, 240, 48),
          props: {
            label,
            href,
            action: href && href !== '#' ? 'url' : 'next-page',
          },
        });
        if (css['background-color']) comp.style.backgroundColor = css['background-color'];
        if (css.color) comp.style.color = css.color;
        page.components.push(comp);
        cursorY += 72;
        zIndex += 1;
      } else if (tag === 'hr') {
        const comp = createComponent('divider', theme, {
          name: `Divider ${zIndex}`,
          zIndex,
          layout: buildResponsiveLayout(352, cursorY, 320, 16),
        });
        page.components.push(comp);
        cursorY += 36;
        zIndex += 1;
      } else if (tag === 'form') {
        const comp = createComponent('rsvp', theme, {
          name: `RSVP Form ${zIndex}`,
          zIndex,
          layout: buildResponsiveLayout(242, cursorY, 540, 340),
        });
        page.components.push(comp);
        cursorY += 364;
        zIndex += 1;
      }
    }

    const totalH = Math.max(760, cursorY + 64);
    page.canvas.desktop.height = totalH;
    page.canvas.tablet.height = Math.max(760, Math.round(totalH * 0.95));
    page.canvas.mobile.height = Math.max(720, Math.round(totalH * 0.9));
    return page;
  });

  const now = new Date().toISOString();
  const doc: InvitationDocument = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    projectId: generateId('tpl_doc'),
    name: templateName,
    eventType: 'wedding',
    theme,
    pages,
    mediaAssets,
    customFonts,
    audio: {
      enabled: false,
      sourceType: 'upload',
      audioUrl: '',
      youtubeUrl: '',
      title: 'Background Music',
      autoplayAfterCover: true,
      loop: true,
      volume: 0.6,
      playerDesign: 'floating-pill',
    },
    publish: {
      slug: '',
      seoTitle: templateName,
      seoDescription: metaDesc?.[1] || 'Imported HTML/CSS invitation template.',
      ogImageUrl: '',
      coverGateEnabled: true,
      coverButtonLabel: 'Open Invitation',
      coverGreetingPrefix: 'Dear',
      allowRsvpUpdate: true,
    },
    updatedAt: now,
  };

  const license = resolveLicenseMetadata({
    licenseName: metaLicense?.[1],
    originalAuthor: metaAuthor?.[1] || 'External Author',
  });

  return {
    doc,
    metadata: {
      name: templateName,
      description: metaDesc?.[1] || 'Converted from external HTML/CSS invitation package.',
      category: 'wedding',
      eventType: 'wedding',
      tags: ['imported', 'html-css'],
      version: '1.0.0',
      author: license.originalAuthor,
      sourceUrl: '',
      sourceRepository: '',
      license,
    },
  };
}

function convertExternalJsonToDocument(
  raw: UnknownRecord,
  fileName: string,
  assetLookup: Map<string, string>,
  mediaAssets: MediaAssetRef[],
  customFonts: CustomFontAsset[],
  unsupportedItems: UnsupportedItem[]
): { doc: InvitationDocument; metadata: TemplateImportMetadata } {
  const metaRec = asRecord(raw.metadata ?? raw.meta) ?? {};
  const licenseRec = asRecord(raw.license ?? metaRec.license) ?? {};
  const theme = extractThemeFromExternal(raw);

  const templateName = asString(
    metaRec.name ?? metaRec.title ?? raw.name ?? raw.title,
    fileName.replace(/\.(json|zip)$/i, '') || 'Imported Invitation'
  );
  const category = normalizeCategory(metaRec.category ?? raw.category ?? raw.style);
  const eventType = normalizeEventType(metaRec.eventType ?? raw.eventType ?? raw.occasion, category);

  const rawPages = Array.isArray(raw.pages)
    ? raw.pages
    : Array.isArray(raw.sections)
      ? raw.sections
      : Array.isArray(raw.slides)
        ? raw.slides
        : Array.isArray(raw.screens)
          ? raw.screens
          : [{ name: 'Cover', elements: Array.isArray(raw.elements) ? raw.elements : [] }];

  const pages: InvitationPage[] = rawPages.map((rawPage, pIdx) => {
    const pRec = asRecord(rawPage) ?? {};
    const pageName = asString(pRec.name ?? pRec.title, pIdx === 0 ? 'Cover' : `Page ${pIdx + 1}`);
    const page = createBlankPage(pageName, pIdx, theme);

    // Page background mapping
    const bgRec = asRecord(pRec.background);
    if (typeof pRec.background === 'string') {
      page.background.color = pRec.background;
    } else if (bgRec) {
      page.background.color = asString(bgRec.color, theme.backgroundColor);
      if (bgRec.image || bgRec.imageUrl) {
        page.background.type = 'image';
        page.background.imageUrl = resolveAssetUrl(
          asString(bgRec.imageUrl ?? bgRec.image),
          assetLookup
        );
      } else if (bgRec.gradient) {
        page.background.type = 'gradient';
        page.background.gradient = asString(bgRec.gradient);
      }
    }

    // Page transition mapping
    if (typeof pRec.transition === 'string') {
      const t = pRec.transition.toLowerCase();
      if (
        t === 'fade' ||
        t === 'slide-up' ||
        t === 'slide-down' ||
        t === 'slide-left' ||
        t === 'slide-right' ||
        t === 'zoom' ||
        t === 'blur' ||
        t === 'flip'
      ) {
        page.transition = t;
      }
    }

    const rawElements = Array.isArray(pRec.elements)
      ? pRec.elements
      : Array.isArray(pRec.components)
        ? pRec.components
        : Array.isArray(pRec.blocks)
          ? pRec.blocks
          : Array.isArray(pRec.widgets)
            ? pRec.widgets
            : Array.isArray(pRec.layers)
              ? pRec.layers
              : Array.isArray(pRec.items)
                ? pRec.items
                : [];

    let cursorY = 64;
    for (let eIdx = 0; eIdx < rawElements.length; eIdx += 1) {
      const elRec = asRecord(rawElements[eIdx]);
      if (!elRec) continue;
      const { node, nextY } = mapExternalComponent(
        elRec,
        eIdx,
        cursorY,
        theme,
        assetLookup,
        `sections[${pIdx}]`,
        unsupportedItems
      );
      if (node) {
        page.components.push(node);
        cursorY = nextY;
      }
    }

    const pageH = Math.max(760, asNumber(pRec.height, cursorY + 64));
    page.canvas.desktop.height = pageH;
    page.canvas.tablet.height = Math.max(760, Math.round(pageH * 0.94));
    page.canvas.mobile.height = Math.max(720, Math.round(pageH * 0.9));
    return page;
  });

  // Optional music block
  const musicRec = asRecord(raw.music ?? raw.audio);
  const resolvedAudioUrl =
    musicRec?.url || musicRec?.src
      ? resolveAssetUrl(asString(musicRec.url ?? musicRec.src), assetLookup)
      : '';
  const now = new Date().toISOString();
  const doc: InvitationDocument = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    projectId: generateId('tpl_doc'),
    name: templateName,
    eventType,
    theme,
    pages,
    mediaAssets,
    customFonts,
    audio: {
      enabled: Boolean(resolvedAudioUrl),
      sourceType: 'upload',
      audioUrl: resolvedAudioUrl,
      youtubeUrl: '',
      title: asString(musicRec?.title, 'Background Music'),
      autoplayAfterCover: true,
      loop: true,
      volume: 0.6,
      playerDesign: 'floating-pill',
    },
    publish: {
      slug: '',
      seoTitle: templateName,
      seoDescription: asString(
        metaRec.description ?? raw.description,
        'Imported external invitation template.'
      ),
      ogImageUrl: '',
      coverGateEnabled: true,
      coverButtonLabel: 'Open Invitation',
      coverGreetingPrefix: 'Dear',
      allowRsvpUpdate: true,
    },
    updatedAt: now,
  };

  const licenseName =
    typeof raw.license === 'string'
      ? raw.license
      : typeof metaRec.license === 'string'
        ? metaRec.license
        : asString(licenseRec.name ?? licenseRec.spdx ?? licenseRec.spdxId);

  const license = resolveLicenseMetadata({
    licenseName,
    spdxId: asString(licenseRec.spdx ?? licenseRec.spdxId) || undefined,
    licenseUrl: asString(licenseRec.url ?? licenseRec.licenseUrl) || undefined,
    sourceRepository: asString(
      licenseRec.repository ?? licenseRec.sourceRepository ?? metaRec.repository ?? raw.repository
    ),
    originalAuthor: asString(
      licenseRec.author ?? licenseRec.originalAuthor ?? metaRec.author ?? raw.author,
      'External Author'
    ),
    attributionRequired:
      typeof licenseRec.attributionRequired === 'boolean' ? licenseRec.attributionRequired : undefined,
    commercialUseAllowed:
      typeof licenseRec.commercialUseAllowed === 'boolean'
        ? licenseRec.commercialUseAllowed
        : undefined,
    modificationAllowed:
      typeof licenseRec.modificationAllowed === 'boolean' ? licenseRec.modificationAllowed : undefined,
    redistributionAllowed:
      typeof licenseRec.redistributionAllowed === 'boolean'
        ? licenseRec.redistributionAllowed
        : undefined,
  });

  const rawTags = Array.isArray(metaRec.tags ?? raw.tags)
    ? ((metaRec.tags ?? raw.tags) as unknown[]).filter((t): t is string => typeof t === 'string')
    : [category, 'imported'];

  return {
    doc,
    metadata: {
      name: templateName,
      description: asString(
        metaRec.description ?? raw.description,
        'Converted from external JSON invitation schema.'
      ),
      category,
      eventType,
      tags: Array.from(new Set(rawTags.map((t) => t.trim().toLowerCase()).filter(Boolean))),
      version: asString(metaRec.version ?? raw.version, '1.0.0'),
      author: license.originalAuthor,
      sourceUrl: asString(metaRec.sourceUrl ?? raw.sourceUrl ?? licenseRec.sourceUrl),
      sourceRepository: license.sourceRepository,
      thumbnailUrl: asString(metaRec.thumbnail ?? raw.thumbnail)
        ? resolveAssetUrl(asString(metaRec.thumbnail ?? raw.thumbnail), assetLookup)
        : undefined,
      license,
    },
  };
}

function isMendaraaNativeJson(raw: UnknownRecord): boolean {
  return (
    typeof raw.schemaVersion === 'number' &&
    Array.isArray(raw.pages) &&
    Boolean(asRecord(raw.theme)) &&
    raw.pages.every((p) => {
      const pr = asRecord(p);
      return Boolean(pr && asRecord(pr.canvas) && Array.isArray(pr.components));
    })
  );
}

export function isMendaraaStarterV2Json(raw: UnknownRecord): boolean {
  const docRec = asRecord(raw.document);
  const tplRec = asRecord(raw.template);
  return Boolean(
    typeof raw.schemaVersion === 'string' &&
      tplRec &&
      docRec &&
      Array.isArray(docRec.pages)
  );
}

function buildThemedPlaceholderSvg(
  label: string,
  primary: string,
  surface: string,
  accent: string
): string {
  const safeLabel = label.replace(/[<>&"']/g, '').slice(0, 36) || 'Replace With Your Photo';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${surface}"/><stop offset="100%" stop-color="${primary}" stop-opacity="0.22"/></linearGradient></defs><rect width="800" height="500" fill="url(#g)"/><rect x="24" y="24" width="752" height="452" rx="16" fill="none" stroke="${accent}" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="8 6"/><circle cx="400" cy="215" r="44" fill="${primary}" fill-opacity="0.14"/><path d="M376 232l16-20 12 14 10-12 18 18z" fill="${primary}" fill-opacity="0.65"/><circle cx="388" cy="202" r="6" fill="${accent}"/><text x="400" y="294" text-anchor="middle" font-family="Georgia,serif" font-size="22" fill="${primary}">${safeLabel}</text><text x="400" y="324" text-anchor="middle" font-family="sans-serif" font-size="13" fill="${primary}" fill-opacity="0.65">Starter Placeholder — Click to replace image</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function interpolateStarterVars(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, key: string) => {
    return vars[key] ?? key.replace(/_/g, ' ');
  });
}

function mapStarterCategory(categoryRaw: unknown, styleRaw: unknown, categoryLabelRaw: unknown): TemplateCategory {
  const combined = `${asString(styleRaw)} ${asString(categoryLabelRaw)} ${asString(categoryRaw)}`.toLowerCase();
  if (combined.includes('luxury') || combined.includes('royal')) return 'luxury';
  if (combined.includes('minimal')) return 'minimalist';
  if (combined.includes('traditional') || combined.includes('islamic') || combined.includes('rustic')) {
    return 'traditional';
  }
  if (combined.includes('modern') || combined.includes('editorial') || combined.includes('korean')) {
    return 'modern';
  }
  if (combined.includes('birthday') || combined.includes('celebration')) return 'birthday';
  if (combined.includes('corporate')) return 'corporate';
  if (combined.includes('engagement')) return 'engagement';
  if (combined.includes('graduation')) return 'graduation';
  if (combined.includes('floral') || combined.includes('botanical') || combined.includes('wedding')) {
    return 'wedding';
  }
  return normalizeCategory(categoryRaw);
}

export function convertMendaraaStarterV2ToDocument(
  raw: UnknownRecord,
  fileName: string,
  assetLookup: Map<string, string> = new Map(),
  mediaAssets: MediaAssetRef[] = [],
  customFonts: CustomFontAsset[] = [],
  unsupportedItems: UnsupportedItem[] = []
): { doc: InvitationDocument; metadata: TemplateImportMetadata } {
  const tplRec = asRecord(raw.template) ?? {};
  const themeRec = asRecord(raw.theme) ?? {};
  const colorsRec = asRecord(themeRec.colors) ?? {};
  const fontsRec = asRecord(themeRec.fonts) ?? {};
  const docRec = asRecord(raw.document) ?? {};
  const metaRec = asRecord(raw.metadata) ?? {};
  const persRec = asRecord(raw.personalization) ?? {};
  const rawVars = asRecord(persRec.variables) ?? {};

  const templateName = asString(
    tplRec.name,
    fileName.replace(/\.json$/i, '') || 'Mendaraa Starter'
  );
  const category = mapStarterCategory(tplRec.category, tplRec.style, tplRec.categoryLabel);
  const eventType: EventType =
    asString(tplRec.category).toLowerCase() === 'corporate'
      ? 'corporate'
      : asString(tplRec.category).toLowerCase() === 'celebration' ||
          asString(tplRec.style).toLowerCase().includes('birthday')
        ? 'birthday'
        : 'wedding';

  // Extract personalization variable defaults
  const vars: Record<string, string> = {
    event_title: templateName,
    person_one: 'Alya',
    person_two: 'Rafi',
    couple_names: 'Alya & Rafi',
    event_date: 'Saturday, 20 June 2027',
    event_time: '10:00 WIB',
    venue_name: 'Grand Botanical Pavilion',
    venue_address: 'Jl. Kemang Raya No. 88, Jakarta',
    event_datetime: '2027-06-20T10:00:00.000Z',
    guest_name: 'Honored Guest',
    event_schedule: '10:00 Ceremony • 12:00 Reception • 18:00 Evening Dinner',
    speakers: 'Keynote & Panel Speakers',
  };
  for (const [k, v] of Object.entries(rawVars)) {
    const vRec = asRecord(v);
    if (vRec && typeof vRec.default === 'string' && vRec.default.trim()) {
      vars[k] = vRec.default.trim();
    }
  }
  if (vars.event_title === 'A Special Celebration') {
    vars.event_title = templateName;
  }

  const baseTheme = structuredClone(SYSTEM_THEMES[0]);
  const theme: ThemeConfig = {
    ...baseTheme,
    id: generateId('theme_v2'),
    name: `${templateName} Theme`,
    primaryColor: asString(colorsRec.primary, baseTheme.primaryColor),
    secondaryColor: asString(colorsRec.secondary, baseTheme.secondaryColor),
    accentColor: asString(colorsRec.accent, baseTheme.accentColor),
    backgroundColor: asString(colorsRec.background, baseTheme.backgroundColor),
    surfaceColor: asString(colorsRec.surface, baseTheme.surfaceColor),
    textColor: asString(colorsRec.text, baseTheme.textColor),
    mutedTextColor: asString(colorsRec.primary, baseTheme.mutedTextColor),
    headingFont: asString(fontsRec.heading, baseTheme.headingFont),
    bodyFont: asString(fontsRec.body, baseTheme.bodyFont),
  };

  const rawPages = Array.isArray(docRec.pages) ? docRec.pages : [];
  const pages: InvitationPage[] = rawPages.map((rawPage, pIdx) => {
    const pRec = asRecord(rawPage) ?? {};
    const pageName = asString(pRec.name, pIdx === 0 ? 'Cover' : `Page ${pIdx + 1}`);
    const page = createBlankPage(pageName, pIdx, theme);

    const bgRec = asRecord(pRec.background);
    const canvasRec = asRecord(pRec.canvas);
    const pageBgColor = asString(
      bgRec?.value ?? canvasRec?.background,
      theme.backgroundColor
    );
    page.background.color = pageBgColor;

    const ptRec = asRecord(pRec.pageTransition);
    if (ptRec) {
      const rawPt = asString(ptRec.preset, 'fade').toLowerCase();
      page.transition =
        rawPt === 'slide_up'
          ? 'slide-up'
          : rawPt === 'soft_reveal' || rawPt === 'clip_reveal'
            ? 'fade'
            : 'fade';
      page.transitionDurationMs = Math.max(150, Math.min(2000, asNumber(ptRec.durationMs, 650)));
    }

    const rawComps = Array.isArray(pRec.components) ? pRec.components : [];
    const desktopW = 1024;
    const tabletW = 768;
    const mobileW = 390;

    // Pack components vertically with clean, non-overlapping spacing while honoring x/width percentages
    let desktopCursorY = 56;
    let tabletCursorY = 52;
    let mobileCursorY = 44;

    for (let cIdx = 0; cIdx < rawComps.length; cIdx += 1) {
      const cRec = asRecord(rawComps[cIdx]);
      if (!cRec) continue;

      const rawType = asString(cRec.type, '').toLowerCase();
      const mappedType = EXTERNAL_TYPE_MAP[rawType];
      if (!mappedType) {
        unsupportedItems.push({
          sourceType: rawType || 'unknown',
          location: `document.pages[${pIdx}].components[${cIdx}]`,
          reason: `Component type "${rawType}" is not supported.`,
          fallbackApplied: 'Skipped safely and logged.',
        });
        continue;
      }

      const contentRec = asRecord(cRec.content) ?? {};
      const posRec = asRecord(cRec.position) ?? {};
      const sizeRec = asRecord(cRec.size) ?? {};
      const styleRec = asRecord(cRec.style) ?? {};
      const respRec = asRecord(cRec.responsive) ?? {};
      const respDesk = asRecord(respRec.desktop) ?? {};
      const respTab = asRecord(respRec.tablet) ?? {};
      const respMob = asRecord(respRec.mobile) ?? {};

      const isPercent = asString(sizeRec.unit, 'percent') === 'percent';
      const deskPctW = asNumber(respDesk.width ?? sizeRec.width, 76);
      const deskPctX = asNumber(respDesk.x ?? posRec.x, Math.round((100 - deskPctW) / 2));
      const tabPctW = asNumber(respTab.width, Math.min(90, deskPctW + 4));
      const tabPctX = asNumber(respTab.x, Math.round((100 - tabPctW) / 2));
      const mobPctW = asNumber(respMob.width, 92);
      const mobPctX = asNumber(respMob.x, Math.round((100 - mobPctW) / 2));

      const wDesk = isPercent
        ? Math.max(180, Math.min(920, Math.round((deskPctW / 100) * desktopW)))
        : Math.max(180, Math.min(920, deskPctW));
      const xDesk = isPercent
        ? Math.max(24, Math.min(desktopW - wDesk - 24, Math.round((deskPctX / 100) * desktopW)))
        : Math.round((desktopW - wDesk) / 2);

      const wTab = Math.max(160, Math.min(720, Math.round((tabPctW / 100) * tabletW)));
      const xTab = Math.max(20, Math.min(tabletW - wTab - 20, Math.round((tabPctX / 100) * tabletW)));

      const wMob = Math.max(140, Math.min(358, Math.round((mobPctW / 100) * mobileW)));
      const xMob = Math.max(16, Math.min(mobileW - wMob - 16, Math.round((mobPctX / 100) * mobileW)));

      const compH =
        mappedType === 'image'
          ? 290
          : mappedType === 'gallery'
            ? 280
            : mappedType === 'rsvp'
              ? 350
              : mappedType === 'event-info'
                ? 190
                : mappedType === 'couple-profile'
                  ? 210
                  : mappedType === 'map'
                    ? 190
                    : mappedType === 'countdown'
                      ? 112
                      : mappedType === 'button'
                        ? 50
                        : mappedType === 'divider'
                          ? 20
                          : mappedType === 'reusable-block'
                            ? 180
                            : cIdx === 0 || (pIdx === 0 && cIdx === 1)
                              ? 78
                              : 56;

      const btnWDesk = mappedType === 'button' ? Math.min(260, wDesk) : wDesk;
      const btnXDesk = mappedType === 'button' ? Math.round((desktopW - btnWDesk) / 2) : xDesk;
      const btnWTab = mappedType === 'button' ? Math.min(240, wTab) : wTab;
      const btnXTab = mappedType === 'button' ? Math.round((tabletW - btnWTab) / 2) : xTab;
      const btnWMob = mappedType === 'button' ? Math.min(220, wMob) : wMob;
      const btnXMob = mappedType === 'button' ? Math.round((mobileW - btnWMob) / 2) : xMob;

      const comp = createComponent(mappedType, theme, {
        name: asString(cRec.name, `${pageName} ${mappedType}`),
        zIndex: cIdx + 1,
        layout: {
          desktop: {
            x: btnXDesk,
            y: desktopCursorY,
            width: btnWDesk,
            height: compH,
            rotation: 0,
            visible: true,
          },
          tablet: {
            x: btnXTab,
            y: tabletCursorY,
            width: btnWTab,
            height: compH,
            rotation: 0,
            visible: true,
          },
          mobile: {
            x: btnXMob,
            y: mobileCursorY,
            width: btnWMob,
            height: Math.max(24, Math.round(compH * 0.92)),
            rotation: 0,
            visible: true,
          },
        },
      });

      // Style mapping
      const color = asString(styleRec.color, theme.textColor);
      const bg = asString(styleRec.backgroundColor);
      if (color) comp.style.color = color;
      if (bg && bg !== 'transparent') comp.style.backgroundColor = bg;

      const isHeroTitle = mappedType === 'text' && (cIdx === 0 || (pIdx === 0 && cIdx === 1));
      if (comp.style.typography) {
        comp.style.typography = {
          ...comp.style.typography,
          fontFamily: isHeroTitle
            ? theme.headingFont
            : asString(styleRec.fontFamily, theme.bodyFont),
          fontSize: isHeroTitle ? (pIdx === 0 ? 54 : 38) : 16,
          mobileFontSize: isHeroTitle ? (pIdx === 0 ? 34 : 26) : 14,
          fontWeight: isHeroTitle ? 600 : 400,
          textAlign:
            styleRec.textAlign === 'left' ||
            styleRec.textAlign === 'right' ||
            styleRec.textAlign === 'justify'
              ? styleRec.textAlign
              : 'center',
        };
      }

      // Type-specific content mapping
      if (mappedType === 'text') {
        const rawText = asString(contentRec.text, templateName);
        comp.props = {
          ...comp.props,
          text: interpolateStarterVars(rawText, vars),
        };
      } else if (mappedType === 'image') {
        const rawSrc = asString(contentRec.assetRef ?? contentRec.src);
        const placeholderKey = asString(contentRec.placeholderKey, `${pageName} Visual`);
        const resolved = rawSrc
          ? resolveAssetUrl(rawSrc, assetLookup)
          : buildThemedPlaceholderSvg(
              placeholderKey.replace(/[_/]/g, ' · '),
              theme.primaryColor,
              theme.surfaceColor,
              theme.accentColor
            );
        comp.style.borderRadius = placeholderKey.includes('arch') ? 160 : 16;
        comp.style.imageMask = placeholderKey.includes('arch') ? 'arch' : 'rounded';
        comp.props = {
          ...comp.props,
          src: resolved,
          alt: asString(contentRec.alt, placeholderKey),
        };
      } else if (mappedType === 'button') {
        comp.style.backgroundColor = theme.primaryColor;
        comp.style.color = '#ffffff';
        comp.style.borderRadius = 999;
        comp.props = {
          ...comp.props,
          label: asString(contentRec.label, 'Open Invitation'),
          action: pIdx < rawPages.length - 1 ? 'next-page' : 'rsvp',
          href: '',
        };
      } else if (mappedType === 'couple-profile') {
        const people = Array.isArray(contentRec.people) ? contentRec.people : [];
        const p1 = asRecord(people[0]) ?? {};
        const p2 = asRecord(people[1]) ?? {};
        comp.props = {
          ...comp.props,
          partnerOneName: interpolateStarterVars(asString(p1.name, '{{person_one}}'), vars),
          partnerOneBio: asString(p1.role, 'Bride / Host'),
          partnerTwoName: interpolateStarterVars(asString(p2.name, '{{person_two}}'), vars),
          partnerTwoBio: asString(p2.role, 'Groom / Host'),
        };
      } else if (mappedType === 'event-info') {
        if (rawType === 'timeline') {
          comp.props = {
            ...comp.props,
            title: `${pageName} Schedule`,
            date: vars.event_date,
            time: vars.event_time,
            venue: interpolateStarterVars(asString(contentRec.items, '{{event_schedule}}'), vars),
            address: vars.venue_address,
          };
        } else {
          comp.props = {
            ...comp.props,
            title: `${pageName} Details`,
            date: interpolateStarterVars(asString(contentRec.date, '{{event_date}}'), vars),
            time: interpolateStarterVars(asString(contentRec.time, '{{event_time}}'), vars),
            venue: interpolateStarterVars(asString(contentRec.venue, '{{venue_name}}'), vars),
            address: vars.venue_address,
          };
        }
      } else if (mappedType === 'countdown') {
        comp.props = {
          ...comp.props,
          label: asString(contentRec.label, 'Counting Down'),
          targetDate: interpolateStarterVars(
            asString(contentRec.targetDate ?? contentRec.datetime, '{{event_datetime}}'),
            vars
          ),
        };
      } else if (mappedType === 'map') {
        comp.props = {
          ...comp.props,
          venueName: interpolateStarterVars(asString(contentRec.venue, '{{venue_name}}'), vars),
          address: interpolateStarterVars(asString(contentRec.address, '{{venue_address}}'), vars),
          mapUrl: asString(contentRec.mapUrl, 'https://maps.google.com'),
        };
      } else if (mappedType === 'gallery') {
        const placeholderImg1 = buildThemedPlaceholderSvg(
          `${templateName} · Photo 1`,
          theme.primaryColor,
          theme.surfaceColor,
          theme.accentColor
        );
        const placeholderImg2 = buildThemedPlaceholderSvg(
          `${templateName} · Photo 2`,
          theme.accentColor,
          theme.surfaceColor,
          theme.primaryColor
        );
        const placeholderImg3 = buildThemedPlaceholderSvg(
          `${templateName} · Photo 3`,
          theme.primaryColor,
          theme.secondaryColor,
          theme.accentColor
        );
        comp.props = {
          ...comp.props,
          layout: 'grid',
          columns: 3,
          images: [
            { id: generateId('g1'), url: placeholderImg1, caption: 'Moment 1' },
            { id: generateId('g2'), url: placeholderImg2, caption: 'Moment 2' },
            { id: generateId('g3'), url: placeholderImg3, caption: 'Moment 3' },
          ],
        };
      } else if (mappedType === 'rsvp') {
        comp.props = {
          ...comp.props,
          heading: 'RSVP',
          subtitle: 'Kindly confirm your attendance.',
          submitLabel: asString(contentRec.submitLabel, 'Send Response'),
        };
      } else if (mappedType === 'reusable-block') {
        comp.props = {
          ...comp.props,
          title: `${pageName} Highlights`,
          body: interpolateStarterVars(asString(contentRec.items, '{{speakers}}'), vars),
        };
      }

      // Animation mapping
      const anim = mapAnimation(cRec.animation, cIdx);
      if (anim) comp.animations = [anim];

      page.components.push(comp);
      desktopCursorY += compH + 26;
      tabletCursorY += compH + 24;
      mobileCursorY += Math.max(24, Math.round(compH * 0.92)) + 20;
    }

    page.canvas.desktop.height = Math.max(760, desktopCursorY + 48);
    page.canvas.tablet.height = Math.max(760, tabletCursorY + 48);
    page.canvas.mobile.height = Math.max(720, mobileCursorY + 48);
    return page;
  });

  const now = new Date().toISOString();
  const doc: InvitationDocument = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    projectId: generateId('tpl_v2'),
    name: templateName,
    eventType,
    theme,
    pages: pages.length > 0 ? pages : [createBlankPage('Cover', 0, theme)],
    mediaAssets,
    customFonts,
    audio: {
      enabled: false,
      sourceType: 'upload',
      audioUrl: '',
      youtubeUrl: '',
      title: 'Background Music',
      autoplayAfterCover: true,
      loop: true,
      volume: 0.6,
      playerDesign: 'floating-pill',
    },
    publish: {
      slug: '',
      seoTitle: templateName,
      seoDescription: asString(tplRec.description, 'Mendaraa starter invitation template.'),
      ogImageUrl: '',
      coverGateEnabled: true,
      coverButtonLabel: 'Open Invitation',
      coverGreetingPrefix: 'Dear',
      allowRsvpUpdate: true,
    },
    updatedAt: now,
  };

  const rawTags = Array.isArray(tplRec.tags)
    ? (tplRec.tags as unknown[]).filter((t): t is string => typeof t === 'string')
    : [];
  const tags = Array.from(
    new Set(
      [category, asString(tplRec.categoryLabel).toLowerCase(), ...rawTags]
        .map((t) => t.replace(/_/g, ' ').trim().toLowerCase())
        .filter(Boolean)
    )
  );

  // Starter collection license: structure is MIT-compatible starter; user verifies added third-party media
  const rawLicenseStr = asString(metaRec.license);
  const isOriginalStarter = asString(metaRec.source) === 'original_structural_starter';
  const license = isOriginalStarter
    ? resolveLicenseMetadata({
        licenseName: 'MIT',
        spdxId: 'MIT',
        originalAuthor: asString(metaRec.author, 'Mendaraa Starter Collection'),
        sourceRepository: 'Mendaraa 80 Starter Collection v2',
        attributionRequired: false,
        commercialUseAllowed: true,
        modificationAllowed: true,
        redistributionAllowed: true,
      })
    : resolveLicenseMetadata({
        licenseName: rawLicenseStr,
        originalAuthor: asString(metaRec.author, 'External Author'),
      });

  return {
    doc,
    metadata: {
      name: templateName,
      description: asString(tplRec.description, 'Mendaraa Starter v2 invitation template.'),
      category,
      eventType,
      tags,
      version: asString(tplRec.version, '1.0.0'),
      author: asString(metaRec.author, 'Mendaraa Starter Collection'),
      sourceUrl: '',
      sourceRepository: 'Mendaraa 80 Starter Collection v2',
      license,
    },
  };
}

/**
 * Main conversion pipeline:
 * External Template -> File Inspection -> Schema Detection -> Asset Extraction
 * -> Component Mapping -> Style Mapping -> Animation Mapping -> Responsive Mapping
 * -> Validation -> Mendaraa Native JSON
 */
export async function runTemplateImportPipeline(
  input: TemplateImportInput
): Promise<TemplateImportResult> {
  const stages: PipelineStageResult[] = [];
  const priorIssues: ValidationIssue[] = [];
  const unsupportedItems: UnsupportedItem[] = [];
  const extractedFiles: string[] = [];
  const mediaAssets: MediaAssetRef[] = [];
  const customFonts: CustomFontAsset[] = [];
  const assetLookup = new Map<string, string>();

  const decoder = new TextDecoder('utf-8');
  const rawBytes =
    input.bytes instanceof Uint8Array
      ? input.bytes
      : input.bytes instanceof ArrayBuffer
        ? new Uint8Array(input.bytes)
        : input.text
          ? new TextEncoder().encode(input.text)
          : new Uint8Array(0);

  const fileSizeBytes = rawBytes.byteLength;
  const inspectedAt = new Date().toISOString();

  // --- STAGE 1: File Inspection ---
  const t1 = performance.now();
  const fileNameSec = scanFileNameSecurity(input.fileName);
  if (fileNameSec) priorIssues.push(fileNameSec);

  const isZip =
    input.fileName.toLowerCase().endsWith('.zip') ||
    input.mimeType === 'application/zip' ||
    isZipBuffer(rawBytes);

  let zipEntries: ZipEntry[] = [];
  if (isZip) {
    try {
      const unpacked = await readZipEntries(rawBytes);
      zipEntries = unpacked.entries;
      for (const badPath of unpacked.rejectedPaths) {
        priorIssues.push({
          id: `sec_zip_path_${badPath}`,
          severity: 'error',
          category: 'security',
          message: `Blocked unsafe path traversal entry "${badPath}" inside ZIP archive.`,
          path: badPath,
        });
      }
      for (const entry of zipEntries) {
        extractedFiles.push(entry.path);
        const entrySec = scanFileNameSecurity(entry.path);
        if (entrySec) priorIssues.push(entrySec);
      }
    } catch (err) {
      priorIssues.push({
        id: 'zip_parse_error',
        severity: 'error',
        category: 'schema',
        message: err instanceof Error ? err.message : 'Failed to unpack ZIP archive.',
        path: input.fileName,
      });
    }
  } else {
    extractedFiles.push(input.fileName);
  }

  stages.push({
    key: 'file-inspection',
    label: 'File Inspection',
    status: priorIssues.some((i) => i.severity === 'error') ? 'failed' : 'completed',
    summary: isZip
      ? `Inspected ZIP archive (${zipEntries.length} files, ${Math.round(fileSizeBytes / 1024)} KB)`
      : `Inspected ${input.fileName} (${Math.max(1, Math.round(fileSizeBytes / 1024))} KB)`,
    durationMs: Math.round(performance.now() - t1),
  });

  // --- STAGE 2: Schema Detection & Stage 3: Asset Extraction ---
  const t2 = performance.now();
  let detectedFormat: DetectedTemplateFormat = 'unknown';
  let sourceSchemaName = 'Unknown Schema';
  let primaryJsonRaw: UnknownRecord | null = null;
  let primaryHtmlText = '';
  let primaryCssText = input.extraCssText ?? '';
  let sidecarMetaRaw: UnknownRecord | null = null;

  if (isZip) {
    detectedFormat = 'zip-package';
    for (const entry of zipEntries) {
      const ext = getExtension(entry.path);
      const lowerPath = entry.path.toLowerCase();

      if (IMAGE_MIME_BY_EXT[ext]) {
        const mime = IMAGE_MIME_BY_EXT[ext];
        if (ext === 'svg') {
          priorIssues.push(...scanTextSecurity(decoder.decode(entry.bytes), entry.path));
        }
        const dataUrl = `data:${mime};base64,${bytesToBase64(entry.bytes)}`;
        const normalizedPath = entry.path.replace(/^\.\//, '');
        assetLookup.set(normalizedPath, dataUrl);
        assetLookup.set(normalizedPath.split('/').pop() ?? normalizedPath, dataUrl);
        mediaAssets.push({
          id: generateId('ast_imp'),
          kind: 'image',
          name: normalizedPath.split('/').pop() ?? normalizedPath,
          folder: 'Imported Package',
          url: dataUrl,
          mimeType: mime,
          sizeBytes: entry.size,
          createdAt: inspectedAt,
        });
      } else if (FONT_MIME_BY_EXT[ext]) {
        const { mime, format } = FONT_MIME_BY_EXT[ext];
        const dataUrl = `data:${mime};base64,${bytesToBase64(entry.bytes)}`;
        const baseName = (entry.path.split('/').pop() ?? 'CustomFont').replace(/\.[^.]+$/, '');
        customFonts.push({
          id: generateId('fnt_imp'),
          familyName: baseName,
          url: dataUrl,
          format,
          weight: '400',
          style: 'normal',
        });
      } else if (AUDIO_MIME_BY_EXT[ext]) {
        const mime = AUDIO_MIME_BY_EXT[ext];
        const dataUrl = `data:${mime};base64,${bytesToBase64(entry.bytes)}`;
        const normalizedPath = entry.path.replace(/^\.\//, '');
        assetLookup.set(normalizedPath, dataUrl);
        assetLookup.set(normalizedPath.split('/').pop() ?? normalizedPath, dataUrl);
        mediaAssets.push({
          id: generateId('ast_aud'),
          kind: 'audio',
          name: normalizedPath.split('/').pop() ?? normalizedPath,
          folder: 'Imported Package',
          url: dataUrl,
          mimeType: mime,
          sizeBytes: entry.size,
          createdAt: inspectedAt,
        });
      } else if (ext === 'json') {
        const txt = decoder.decode(entry.bytes);
        priorIssues.push(...scanTextSecurity(txt, entry.path));
        try {
          const parsed = asRecord(JSON.parse(txt));
          if (parsed) {
            if (lowerPath.endsWith('metadata.json') || lowerPath.endsWith('license.json')) {
              sidecarMetaRaw = { ...(sidecarMetaRaw ?? {}), ...parsed };
            } else if (!primaryJsonRaw || lowerPath.includes('template') || lowerPath.includes('manifest')) {
              primaryJsonRaw = parsed;
            }
          }
        } catch {
          priorIssues.push({
            id: `json_parse_${entry.path}`,
            severity: 'error',
            category: 'schema',
            message: `Invalid JSON syntax in "${entry.path}".`,
            path: entry.path,
          });
        }
      } else if (ext === 'html' || ext === 'htm') {
        const txt = decoder.decode(entry.bytes);
        priorIssues.push(...scanTextSecurity(txt, entry.path));
        if (!primaryHtmlText || lowerPath.endsWith('index.html')) {
          primaryHtmlText = txt;
        }
      } else if (ext === 'css') {
        const txt = decoder.decode(entry.bytes);
        priorIssues.push(...scanTextSecurity(txt, entry.path));
        primaryCssText += `\n${txt}`;
      }
    }

    if (primaryJsonRaw) {
      sourceSchemaName = isMendaraaNativeJson(primaryJsonRaw)
        ? 'ZIP Package (Mendaraa Native JSON)'
        : 'ZIP Package (External JSON Schema)';
    } else if (primaryHtmlText) {
      sourceSchemaName = 'ZIP Package (HTML/CSS Template)';
    } else {
      sourceSchemaName = 'ZIP Package (No template entry found)';
      priorIssues.push({
        id: 'zip_no_entry',
        severity: 'error',
        category: 'schema',
        message: 'ZIP archive does not contain a template JSON or index.html file.',
        path: input.fileName,
      });
    }
  } else {
    const textContent = input.text ?? decoder.decode(rawBytes);
    priorIssues.push(...scanTextSecurity(textContent, input.fileName));
    const trimmed = textContent.trim();

    if (trimmed.startsWith('{') || input.fileName.toLowerCase().endsWith('.json')) {
      try {
        const parsed = asRecord(JSON.parse(trimmed));
        if (parsed) {
          primaryJsonRaw = parsed;
          if (isMendaraaNativeJson(parsed)) {
            detectedFormat = 'mendaraa-native-json';
            sourceSchemaName = `Mendaraa Native JSON v${parsed.schemaVersion}`;
          } else if (isMendaraaStarterV2Json(parsed)) {
            detectedFormat = 'compatible-json';
            sourceSchemaName = `Mendaraa Starter Collection v${asString(parsed.schemaVersion, '1.0.0')}`;
          } else {
            detectedFormat = 'compatible-json';
            sourceSchemaName = asString(
              asRecord(parsed.metadata)?.schema ?? parsed.schema ?? parsed.format,
              'Compatible External JSON Invitation Schema'
            );
          }
        }
      } catch {
        priorIssues.push({
          id: 'json_syntax_error',
          severity: 'error',
          category: 'schema',
          message: 'Failed to parse JSON file: invalid JSON syntax.',
          path: input.fileName,
        });
      }
    } else if (
      trimmed.includes('<html') ||
      trimmed.includes('<section') ||
      trimmed.includes('<div') ||
      trimmed.includes('<h1') ||
      input.fileName.toLowerCase().endsWith('.html') ||
      input.fileName.toLowerCase().endsWith('.htm')
    ) {
      detectedFormat = 'html-css-package';
      sourceSchemaName = 'HTML/CSS Template Package';
      primaryHtmlText = textContent;
    } else {
      priorIssues.push({
        id: 'format_unknown',
        severity: 'error',
        category: 'schema',
        message:
          'Unsupported template format. Upload a Mendaraa JSON, compatible external JSON, HTML/CSS file, or ZIP package.',
        path: input.fileName,
      });
    }
  }

  stages.push({
    key: 'schema-detection',
    label: 'Schema Detection',
    status: detectedFormat === 'unknown' ? 'failed' : 'completed',
    summary: sourceSchemaName,
    durationMs: Math.round(performance.now() - t2),
  });

  stages.push({
    key: 'asset-extraction',
    label: 'Asset Extraction',
    status: 'completed',
    summary: `Extracted ${mediaAssets.length} media asset(s) and ${customFonts.length} font(s)`,
    durationMs: 1,
  });

  // --- STAGES 4-7: Component, Style, Animation, Responsive Mapping ---
  const tMap = performance.now();
  let doc: InvitationDocument | null = null;
  let metadata: TemplateImportMetadata = {
    name: input.fileName.replace(/\.[^.]+$/, '') || 'Imported Template',
    description: '',
    category: 'custom',
    eventType: 'wedding',
    tags: ['imported'],
    version: '1.0.0',
    author: 'Unknown Author',
    sourceUrl: input.sourceUrl ?? '',
    sourceRepository: '',
    license: resolveLicenseMetadata(),
  };

  const isNative = Boolean(primaryJsonRaw && isMendaraaNativeJson(primaryJsonRaw));

  if (primaryJsonRaw) {
    const mergedRaw = sidecarMetaRaw
      ? { ...primaryJsonRaw, metadata: { ...(asRecord(primaryJsonRaw.metadata) ?? {}), ...sidecarMetaRaw } }
      : primaryJsonRaw;

    if (isNative) {
      try {
        const migrated = migrateDocument(primaryJsonRaw);
        doc = {
          ...migrated,
          mediaAssets: [...migrated.mediaAssets, ...mediaAssets],
          customFonts: [...migrated.customFonts, ...customFonts],
          updatedAt: inspectedAt,
        };
        const metaRec = asRecord(mergedRaw.metadata) ?? {};
        const licRec = asRecord(mergedRaw.license ?? metaRec.license) ?? {};
        const category = normalizeCategory(metaRec.category ?? doc.eventType);
        metadata = {
          name: asString(metaRec.name, doc.name),
          description: asString(
            metaRec.description,
            doc.publish?.seoDescription || 'Mendaraa Native JSON template.'
          ),
          category,
          eventType: doc.eventType,
          tags: Array.isArray(metaRec.tags)
            ? (metaRec.tags as unknown[]).filter((t): t is string => typeof t === 'string')
            : [category, 'native'],
          version: asString(metaRec.version, '1.0.0'),
          author: asString(metaRec.author ?? licRec.author, 'Mendaraa Creator'),
          sourceUrl: asString(metaRec.sourceUrl, input.sourceUrl ?? ''),
          sourceRepository: asString(metaRec.repository ?? licRec.repository),
          license: resolveLicenseMetadata({
            licenseName:
              typeof mergedRaw.license === 'string'
                ? mergedRaw.license
                : asString(licRec.name ?? licRec.spdx ?? metaRec.license),
            originalAuthor: asString(metaRec.author ?? licRec.author, 'Mendaraa Creator'),
            sourceRepository: asString(metaRec.repository ?? licRec.repository),
          }),
        };
      } catch (err) {
        priorIssues.push({
          id: 'native_migrate_error',
          severity: 'error',
          category: 'schema',
          message: err instanceof Error ? err.message : 'Failed to parse Mendaraa Native JSON.',
          path: 'document',
        });
      }
    } else if (isMendaraaStarterV2Json(mergedRaw)) {
      const converted = convertMendaraaStarterV2ToDocument(
        mergedRaw,
        input.fileName,
        assetLookup,
        mediaAssets,
        customFonts,
        unsupportedItems
      );
      doc = converted.doc;
      metadata = {
        ...converted.metadata,
        sourceUrl: converted.metadata.sourceUrl || input.sourceUrl || '',
      };
    } else {
      const converted = convertExternalJsonToDocument(
        mergedRaw,
        input.fileName,
        assetLookup,
        mediaAssets,
        customFonts,
        unsupportedItems
      );
      doc = converted.doc;
      metadata = {
        ...converted.metadata,
        sourceUrl: converted.metadata.sourceUrl || input.sourceUrl || '',
      };
    }
  } else if (primaryHtmlText) {
    const converted = convertHtmlCssToDocument(
      primaryHtmlText,
      primaryCssText,
      input.fileName,
      assetLookup,
      mediaAssets,
      customFonts,
      unsupportedItems
    );
    doc = converted.doc;
    metadata = {
      ...converted.metadata,
      sourceUrl: converted.metadata.sourceUrl || input.sourceUrl || '',
    };
  }

  const mappedPageCount = doc?.pages.length ?? 0;
  const mappedComponentCount =
    doc?.pages.reduce((sum, p) => sum + p.components.length, 0) ?? 0;
  const mappedAnimationCount =
    doc?.pages.reduce(
      (sum, p) => sum + p.components.reduce((s, c) => s + c.animations.length, 0),
      0
    ) ?? 0;
  const mapMs = Math.max(1, Math.round(performance.now() - tMap));

  stages.push(
    {
      key: 'component-mapping',
      label: 'Component Mapping',
      status: !doc ? 'failed' : unsupportedItems.length > 0 ? 'warning' : 'completed',
      summary: doc
        ? `Mapped ${mappedComponentCount} component(s) across ${mappedPageCount} page(s)${
            unsupportedItems.length > 0 ? ` (${unsupportedItems.length} unsupported reported)` : ''
          }`
        : 'Skipped due to schema error',
      durationMs: mapMs,
    },
    {
      key: 'style-mapping',
      label: 'Style Mapping',
      status: doc ? 'completed' : 'skipped',
      summary: doc
        ? `Mapped theme palette (${doc.theme.primaryColor}) & typography (${doc.theme.headingFont})`
        : 'Skipped',
      durationMs: 1,
    },
    {
      key: 'animation-mapping',
      label: 'Animation Mapping',
      status: doc ? 'completed' : 'skipped',
      summary: doc ? `Mapped ${mappedAnimationCount} animation track(s)` : 'Skipped',
      durationMs: 1,
    },
    {
      key: 'responsive-mapping',
      label: 'Responsive Mapping',
      status: doc ? 'completed' : 'skipped',
      summary: doc ? 'Generated Desktop (1024px), Tablet (768px), and Mobile (390px) frames' : 'Skipped',
      durationMs: 1,
    }
  );

  // --- STAGE 8: Validation ---
  const tVal = performance.now();
  const validation = validateImportedTemplate(
    doc,
    metadata,
    unsupportedItems,
    priorIssues,
    isNative
  );

  stages.push({
    key: 'validation',
    label: 'Validation',
    status: validation.hasSecurityBlockingIssues || !validation.isValid
      ? 'failed'
      : validation.issues.some((i) => i.severity === 'warning')
        ? 'warning'
        : 'completed',
    summary: validation.hasSecurityBlockingIssues
      ? 'Blocked by security scanner (unsafe executable content detected)'
      : validation.isValid
        ? `Passed validation (${validation.issues.filter((i) => i.severity === 'warning').length} warnings)`
        : `Failed with ${validation.issues.filter((i) => i.severity === 'error').length} error(s)`,
    durationMs: Math.max(1, Math.round(performance.now() - tVal)),
  });

  // --- STAGE 9: Mendaraa Native JSON ---
  const finalDoc = validation.hasSecurityBlockingIssues ? null : doc;
  stages.push({
    key: 'native-json',
    label: 'Mendaraa Native JSON',
    status: finalDoc && validation.isValid ? 'completed' : 'failed',
    summary:
      finalDoc && validation.isValid
        ? `Ready (Schema v${finalDoc.schemaVersion}, ${mappedPageCount} pages, ${mappedComponentCount} editable layers)`
        : 'Blocked until errors are resolved',
    durationMs: 1,
  });

  return {
    document: finalDoc,
    metadata,
    report: {
      detectedFormat,
      sourceSchemaName,
      fileName: input.fileName,
      fileSizeBytes,
      extractedFiles,
      extractedAssetCount: mediaAssets.length,
      extractedFontCount: customFonts.length,
      mappedComponentCount,
      mappedPageCount,
      unsupportedItems,
      validationIssues: validation.issues,
      stages,
      compatibilityStatus: validation.compatibilityStatus,
      isValid: validation.isValid,
      hasSecurityBlockingIssues: validation.hasSecurityBlockingIssues,
      inspectedAt,
    },
  };
}
