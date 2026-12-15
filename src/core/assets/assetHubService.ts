/**
 * Design Asset Hub Service — 100% Web-Standard APIs.
 * Connects to:
 * 1. Iconify public API (200,000+ open-source MIT/Apache/CC0 vector icons & ornaments)
 * 2. Stock Photos proxy (/api/assets/stock -> Unsplash/Pexels) with curated editorial fallback
 */

export interface IconifySearchResult {
  id: string; // e.g. "lucide:flower-2" or "mdi:ring"
  prefix: string;
  name: string;
  label: string;
  previewUrl: string;
}

export interface SanitizedSvgPayload {
  viewBox: string;
  innerSvg: string;
}

export interface StockPhotoItem {
  id: string;
  title: string;
  url: string;
  thumbUrl: string;
  author: string;
  authorUrl: string;
  license: string;
  category: 'floral' | 'venues' | 'textures' | 'couples' | 'decor';
  tags: string[];
  width: number;
  height: number;
}

export const ICONIFY_QUICK_QUERIES = [
  'flower',
  'heart',
  'ring',
  'leaf',
  'crown',
  'sparkles',
  'calendar',
  'map-pin',
  'cake',
  'gift',
  'music',
  'star',
];

export const STOCK_PHOTO_CATEGORIES: Array<{ id: 'all' | StockPhotoItem['category']; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'floral', label: 'Floral' },
  { id: 'textures', label: 'Textures' },
  { id: 'venues', label: 'Venues' },
  { id: 'couples', label: 'Couples' },
  { id: 'decor', label: 'Decor' },
];

/**
 * Curated Unsplash editorial wedding & stationery photos (free under Unsplash License).
 * Used immediately in Local Studio Mode or as instant fallback when Worker stock keys are not set.
 */
export const CURATED_STOCK_PHOTOS: StockPhotoItem[] = [
  {
    id: 'stk-floral-1',
    title: 'White Rose & Eucalyptus Bouquet',
    url: 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=1200&q=85',
    thumbUrl: 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=400&q=75',
    author: 'Unsplash Editorial',
    authorUrl: 'https://unsplash.com',
    license: 'Unsplash License (Free Commercial)',
    category: 'floral',
    tags: ['flower', 'bouquet', 'rose', 'white', 'wedding', 'botanical'],
    width: 1200,
    height: 800,
  },
  {
    id: 'stk-floral-2',
    title: 'Botanical Olive & Sage Foliage',
    url: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=1200&q=85',
    thumbUrl: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=400&q=75',
    author: 'Unsplash Editorial',
    authorUrl: 'https://unsplash.com',
    license: 'Unsplash License (Free Commercial)',
    category: 'floral',
    tags: ['botanical', 'floral', 'leaves', 'garden', 'pastel'],
    width: 1200,
    height: 800,
  },
  {
    id: 'stk-floral-3',
    title: 'Dried Pampas & Cream Roses',
    url: 'https://images.unsplash.com/photo-1526047932273-341f2a7631f9?auto=format&fit=crop&w=1200&q=85',
    thumbUrl: 'https://images.unsplash.com/photo-1526047932273-341f2a7631f9?auto=format&fit=crop&w=400&q=75',
    author: 'Unsplash Editorial',
    authorUrl: 'https://unsplash.com',
    license: 'Unsplash License (Free Commercial)',
    category: 'floral',
    tags: ['roses', 'cream', 'pink', 'floral', 'romantic'],
    width: 1200,
    height: 800,
  },
  {
    id: 'stk-floral-4',
    title: 'Soft Blush Peonies Flatlay',
    url: 'https://images.unsplash.com/photo-1457089328109-e5d9bd499191?auto=format&fit=crop&w=1200&q=85',
    thumbUrl: 'https://images.unsplash.com/photo-1457089328109-e5d9bd499191?auto=format&fit=crop&w=400&q=75',
    author: 'Unsplash Editorial',
    authorUrl: 'https://unsplash.com',
    license: 'Unsplash License (Free Commercial)',
    category: 'floral',
    tags: ['peony', 'blush', 'flower', 'flatlay', 'spring'],
    width: 1200,
    height: 800,
  },
  {
    id: 'stk-tex-1',
    title: 'Warm Ivory Cotton Paper Texture',
    url: 'https://images.unsplash.com/photo-1517816743773-6e0fd518b4a6?auto=format&fit=crop&w=1200&q=85',
    thumbUrl: 'https://images.unsplash.com/photo-1517816743773-6e0fd518b4a6?auto=format&fit=crop&w=400&q=75',
    author: 'Unsplash Editorial',
    authorUrl: 'https://unsplash.com',
    license: 'Unsplash License (Free Commercial)',
    category: 'textures',
    tags: ['paper', 'ivory', 'cream', 'texture', 'minimal', 'background'],
    width: 1200,
    height: 900,
  },
  {
    id: 'stk-tex-2',
    title: 'Soft Linen & Sand Silk Drape',
    url: 'https://images.unsplash.com/photo-1528459801416-a9e53bbf4e17?auto=format&fit=crop&w=1200&q=85',
    thumbUrl: 'https://images.unsplash.com/photo-1528459801416-a9e53bbf4e17?auto=format&fit=crop&w=400&q=75',
    author: 'Unsplash Editorial',
    authorUrl: 'https://unsplash.com',
    license: 'Unsplash License (Free Commercial)',
    category: 'textures',
    tags: ['linen', 'silk', 'sand', 'beige', 'texture', 'background'],
    width: 1200,
    height: 900,
  },
  {
    id: 'stk-tex-3',
    title: 'Minimalist White Marble Surface',
    url: 'https://images.unsplash.com/photo-1533035353720-f1c6a75cd8ab?auto=format&fit=crop&w=1200&q=85',
    thumbUrl: 'https://images.unsplash.com/photo-1533035353720-f1c6a75cd8ab?auto=format&fit=crop&w=400&q=75',
    author: 'Unsplash Editorial',
    authorUrl: 'https://unsplash.com',
    license: 'Unsplash License (Free Commercial)',
    category: 'textures',
    tags: ['marble', 'white', 'stone', 'luxury', 'background'],
    width: 1200,
    height: 900,
  },
  {
    id: 'stk-tex-4',
    title: 'Muted Sage Plaster Wall',
    url: 'https://images.unsplash.com/photo-1557682250-33bd709cbe85?auto=format&fit=crop&w=1200&q=85',
    thumbUrl: 'https://images.unsplash.com/photo-1557682250-33bd709cbe85?auto=format&fit=crop&w=400&q=75',
    author: 'Unsplash Editorial',
    authorUrl: 'https://unsplash.com',
    license: 'Unsplash License (Free Commercial)',
    category: 'textures',
    tags: ['gradient', 'pastel', 'soft', 'wall', 'background'],
    width: 1200,
    height: 900,
  },
  {
    id: 'stk-venue-1',
    title: 'Garden Glasshouse Pavilion',
    url: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=85',
    thumbUrl: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=400&q=75',
    author: 'Unsplash Editorial',
    authorUrl: 'https://unsplash.com',
    license: 'Unsplash License (Free Commercial)',
    category: 'venues',
    tags: ['venue', 'ballroom', 'reception', 'chandelier', 'luxury'],
    width: 1200,
    height: 800,
  },
  {
    id: 'stk-venue-2',
    title: 'Outdoor Candlelight Dinner',
    url: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1200&q=85',
    thumbUrl: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=400&q=75',
    author: 'Unsplash Editorial',
    authorUrl: 'https://unsplash.com',
    license: 'Unsplash License (Free Commercial)',
    category: 'venues',
    tags: ['dinner', 'table', 'candlelight', 'garden', 'venue'],
    width: 1200,
    height: 800,
  },
  {
    id: 'stk-venue-3',
    title: 'Tropical Cliffside Villa',
    url: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1200&q=85',
    thumbUrl: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=400&q=75',
    author: 'Unsplash Editorial',
    authorUrl: 'https://unsplash.com',
    license: 'Unsplash License (Free Commercial)',
    category: 'venues',
    tags: ['villa', 'bali', 'ceremony', 'arch', 'outdoor'],
    width: 1200,
    height: 800,
  },
  {
    id: 'stk-couple-1',
    title: 'Golden Hour Couple Portrait',
    url: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=85',
    thumbUrl: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=400&q=75',
    author: 'Unsplash Editorial',
    authorUrl: 'https://unsplash.com',
    license: 'Unsplash License (Free Commercial)',
    category: 'couples',
    tags: ['couple', 'wedding', 'bride', 'groom', 'portrait'],
    width: 1200,
    height: 800,
  },
  {
    id: 'stk-couple-2',
    title: 'Editorial Engagement Walk',
    url: 'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=1200&q=85',
    thumbUrl: 'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=400&q=75',
    author: 'Unsplash Editorial',
    authorUrl: 'https://unsplash.com',
    license: 'Unsplash License (Free Commercial)',
    category: 'couples',
    tags: ['engagement', 'couple', 'romantic', 'portrait'],
    width: 1200,
    height: 800,
  },
  {
    id: 'stk-decor-1',
    title: 'Gold Wedding Rings on Linen',
    url: 'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=1200&q=85',
    thumbUrl: 'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=400&q=75',
    author: 'Unsplash Editorial',
    authorUrl: 'https://unsplash.com',
    license: 'Unsplash License (Free Commercial)',
    category: 'decor',
    tags: ['rings', 'gold', 'jewelry', 'decor', 'wedding'],
    width: 1200,
    height: 800,
  },
  {
    id: 'stk-decor-2',
    title: 'Champagne Glasses Celebration',
    url: 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=1200&q=85',
    thumbUrl: 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=400&q=75',
    author: 'Unsplash Editorial',
    authorUrl: 'https://unsplash.com',
    license: 'Unsplash License (Free Commercial)',
    category: 'decor',
    tags: ['champagne', 'party', 'birthday', 'celebration', 'sparkle'],
    width: 1200,
    height: 800,
  },
  {
    id: 'stk-decor-3',
    title: 'Minimalist Stationery Envelope',
    url: 'https://images.unsplash.com/photo-1607190074257-dd4b7af0309f?auto=format&fit=crop&w=1200&q=85',
    thumbUrl: 'https://images.unsplash.com/photo-1607190074257-dd4b7af0309f?auto=format&fit=crop&w=400&q=75',
    author: 'Unsplash Editorial',
    authorUrl: 'https://unsplash.com',
    license: 'Unsplash License (Free Commercial)',
    category: 'decor',
    tags: ['stationery', 'envelope', 'wax', 'invitation', 'minimalist'],
    width: 1200,
    height: 800,
  },
];

/**
 * Sanitizes an external SVG string from Iconify into a safe `{ viewBox, innerSvg }` payload
 * with zero script/event-handler risk and theme-compatible `currentColor`.
 */
export function sanitizeIconifySvg(rawSvg: string): SanitizedSvgPayload | null {
  if (!rawSvg || !rawSvg.includes('<svg')) return null;

  // Reject any unsafe script/event handler payloads
  if (/<\s*script\b|javascript:|on[a-z]+\s*=/i.test(rawSvg)) {
    return null;
  }

  const viewBoxMatch = /viewBox=["']([^"']+)["']/i.exec(rawSvg);
  const viewBox = viewBoxMatch?.[1]?.trim() || '0 0 24 24';

  const openEnd = rawSvg.indexOf('>');
  const closeStart = rawSvg.lastIndexOf('</svg>');
  if (openEnd === -1 || closeStart === -1 || closeStart <= openEnd) {
    return null;
  }

  const innerSvg = rawSvg
    .slice(openEnd + 1, closeStart)
    .replace(/<\s*(script|foreignObject|iframe|object|embed)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .trim();

  if (!innerSvg) return null;
  return { viewBox, innerSvg };
}

export const COLOR_GRAPHICS_QUICK_QUERIES = [
  'bouquet',
  'rose',
  'ring',
  'cake',
  'ribbon',
  'sparkles',
  'love-letter',
  'champagne',
  'heart',
  'balloon',
];

export async function searchColorGraphics(
  query: string,
  limit = 24
): Promise<IconifySearchResult[]> {
  const clean = query.trim() || 'bouquet';
  const prefixes = 'fluent-emoji-flat,noto,twemoji,flat-color-icons,openmoji';
  const url = `https://api.iconify.design/search?query=${encodeURIComponent(clean)}&prefixes=${prefixes}&limit=${Math.min(48, Math.max(8, limit))}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Color graphics search failed (${res.status})`);
  }
  const data = (await res.json()) as { icons?: string[] };
  const icons = Array.isArray(data.icons) ? data.icons : [];
  return icons.map((id) => {
    const [prefix, ...rest] = id.split(':');
    const name = rest.join(':') || id;
    const label = name.replace(/[-_]+/g, ' ');
    return {
      id,
      prefix: prefix || 'noto',
      name,
      label,
      previewUrl: `https://api.iconify.design/${encodeURIComponent(prefix || 'noto')}/${encodeURIComponent(name)}.svg`,
    };
  });
}

export async function searchIconifyIcons(
  query: string,
  limit = 36
): Promise<IconifySearchResult[]> {
  const clean = query.trim() || 'flower';
  const url = `https://api.iconify.design/search?query=${encodeURIComponent(clean)}&limit=${Math.min(64, Math.max(8, limit))}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Iconify search failed (${res.status})`);
  }
  const data = (await res.json()) as { icons?: string[] };
  const icons = Array.isArray(data.icons) ? data.icons : [];
  return icons.map((id) => {
    const [prefix, ...rest] = id.split(':');
    const name = rest.join(':') || id;
    const label = name.replace(/[-_]+/g, ' ');
    return {
      id,
      prefix: prefix || 'mdi',
      name,
      label,
      previewUrl: `https://api.iconify.design/${encodeURIComponent(prefix || 'mdi')}/${encodeURIComponent(name)}.svg`,
    };
  });
}

export async function fetchIconifySvgPayload(iconId: string): Promise<SanitizedSvgPayload> {
  const [prefix, ...rest] = iconId.split(':');
  const name = rest.join(':');
  if (!prefix || !name) {
    throw new Error('Invalid Iconify icon identifier.');
  }
  const url = `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch SVG (${res.status})`);
  }
  const rawSvg = await res.text();
  const sanitized = sanitizeIconifySvg(rawSvg);
  if (!sanitized) {
    throw new Error('SVG failed security sanitization.');
  }
  return sanitized;
}

export async function searchStockPhotos(
  query: string,
  category: 'all' | StockPhotoItem['category'] = 'all'
): Promise<{ source: 'unsplash' | 'pexels' | 'curated'; items: StockPhotoItem[] }> {
  const q = query.trim();

  // Try Cloudflare Worker stock proxy first (uses server-side UNSPLASH_ACCESS_KEY or PEXELS_API_KEY)
  if (q && typeof fetch === 'function') {
    try {
      const res = await fetch(`/api/assets/stock?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data = (await res.json()) as {
          source?: 'unsplash' | 'pexels' | 'curated';
          items?: StockPhotoItem[];
        };
        if (Array.isArray(data.items) && data.items.length > 0 && data.source !== 'curated') {
          return { source: data.source ?? 'unsplash', items: data.items };
        }
      }
    } catch {
      // Fallback smoothly to curated editorial library in local Vite dev mode
    }
  }

  const lowerQ = q.toLowerCase();
  const filtered = CURATED_STOCK_PHOTOS.filter((photo) => {
    const catMatch = category === 'all' || photo.category === category;
    const qMatch =
      !lowerQ ||
      photo.title.toLowerCase().includes(lowerQ) ||
      photo.category.includes(lowerQ) ||
      photo.tags.some((t) => t.includes(lowerQ));
    return catMatch && qMatch;
  });

  return {
    source: 'curated',
    items: filtered.length > 0 ? filtered : CURATED_STOCK_PHOTOS.slice(0, 8),
  };
}
