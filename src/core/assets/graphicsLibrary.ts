/**
 * Curated Rich Decorative Graphics Library for Mendaraa Design Asset Hub.
 * Includes Wax Seals, Gold Foil Brush Strokes, Watercolor Washes, Ribbon Banners,
 * and Editorial Frames — all crisp, transparent, and dynamically themed.
 */

export type GraphicCategory =
  | 'wax-seals'
  | 'foil-brush'
  | 'watercolor'
  | 'ribbons'
  | 'frames';

export interface DecorativeGraphicDef {
  id: string;
  name: string;
  category: GraphicCategory;
  viewBox: string;
  defaultWidth: number;
  defaultHeight: number;
  renderInner: (colors: {
    primary: string;
    secondary: string;
    accent: string;
    uid: string;
  }) => string;
}

export const GRAPHIC_CATEGORIES: Array<{ id: GraphicCategory; label: string }> = [
  { id: 'wax-seals', label: 'Wax Seals' },
  { id: 'foil-brush', label: 'Foil & Brush' },
  { id: 'watercolor', label: 'Watercolor' },
  { id: 'ribbons', label: 'Ribbons' },
  { id: 'frames', label: 'Frames' },
];

export const DECORATIVE_GRAPHICS: DecorativeGraphicDef[] = [
  // --- WAX SEALS ---
  {
    id: 'gfx-wax-heart',
    name: 'Antique Wax Seal — Heart',
    category: 'wax-seals',
    viewBox: '0 0 200 200',
    defaultWidth: 130,
    defaultHeight: 130,
    renderInner: ({ primary, accent, uid }) => `
      <defs>
        <radialGradient id="${uid}-w" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="${accent}" />
          <stop offset="65%" stop-color="${primary}" />
          <stop offset="100%" stop-color="#1f1813" stop-opacity="0.88" />
        </radialGradient>
      </defs>
      <path d="M100 14c18-5 36 4 50 14 14 10 30 22 33 41 3 18-6 36-4 54 2 18-6 38-21 48-15 11-36 10-55 13-19 2-39 7-55-3-16-10-24-29-29-47-5-18-11-37-3-55 8-18 22-32 37-43 15-10 29-17 47-22z" fill="url(#${uid}-w)"/>
      <circle cx="100" cy="100" r="58" fill="none" stroke="#ffffff" stroke-opacity="0.32" stroke-width="4"/>
      <circle cx="100" cy="100" r="52" fill="none" stroke="#000000" stroke-opacity="0.18" stroke-width="2"/>
      <path d="M100 126c-2-2-26-17-26-34 0-10 8-17 17-17 6 0 11 3 9 9 2-6 7-9 13-9 9 0 17 7 17 17 0 17-24 32-30 34z" fill="#ffffff" fill-opacity="0.85"/>
    `,
  },
  {
    id: 'gfx-wax-olive',
    name: 'Wax Seal — Olive Sprig',
    category: 'wax-seals',
    viewBox: '0 0 200 200',
    defaultWidth: 130,
    defaultHeight: 130,
    renderInner: ({ primary, secondary, accent, uid }) => `
      <defs>
        <radialGradient id="${uid}-o" cx="32%" cy="28%" r="72%">
          <stop offset="0%" stop-color="${secondary}" />
          <stop offset="55%" stop-color="${primary}" />
          <stop offset="100%" stop-color="#221c17" stop-opacity="0.9" />
        </radialGradient>
      </defs>
      <path d="M98 16c21-3 44 6 59 22 15 15 26 37 24 58-2 21-10 43-26 58-16 15-38 25-60 23-22-1-44-10-58-27-14-16-22-39-19-60 3-22 13-43 30-56 16-13 30-16 50-18z" fill="url(#${uid}-o)"/>
      <circle cx="100" cy="100" r="56" fill="none" stroke="${accent}" stroke-opacity="0.6" stroke-width="3"/>
      <path d="M100 136V66M100 118c-14-4-22-14-20-26 12 2 20 10 20 26zm0-18c14-4 22-14 20-26-12 2-20 10-20 26zm0-16c-11-3-18-11-16-21 10 2 16 9 16 21z" fill="none" stroke="#ffffff" stroke-opacity="0.88" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
    `,
  },
  {
    id: 'gfx-wax-monogram',
    name: 'Gold Crest Wax Seal',
    category: 'wax-seals',
    viewBox: '0 0 200 200',
    defaultWidth: 130,
    defaultHeight: 130,
    renderInner: ({ accent, primary, uid }) => `
      <defs>
        <radialGradient id="${uid}-g" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#f7e7c0" />
          <stop offset="55%" stop-color="${accent}" />
          <stop offset="100%" stop-color="${primary}" />
        </radialGradient>
      </defs>
      <path d="M102 12c22 2 43 11 58 27 14 16 25 36 22 57-2 22-13 42-28 57-16 15-36 25-58 24-21-1-43-8-59-23-15-16-25-37-23-59 2-22 13-42 29-57 16-15 37-27 59-26z" fill="url(#${uid}-g)"/>
      <circle cx="100" cy="100" r="60" fill="none" stroke="#ffffff" stroke-opacity="0.45" stroke-width="2.5" stroke-dasharray="5 4"/>
      <polygon points="100,58 110,85 138,85 115,102 124,130 100,113 76,130 85,102 62,85 90,85" fill="#ffffff" fill-opacity="0.82"/>
    `,
  },

  // --- FOIL & BRUSH STROKES ---
  {
    id: 'gfx-gold-brush',
    name: 'Metallic Gold Brush Stroke',
    category: 'foil-brush',
    viewBox: '0 0 360 120',
    defaultWidth: 320,
    defaultHeight: 96,
    renderInner: ({ accent, primary, uid }) => `
      <defs>
        <linearGradient id="${uid}-gb" x1="0%" y1="0%" x2="100%" y2="10%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.2" />
          <stop offset="25%" stop-color="#f3deb0" stop-opacity="0.92" />
          <stop offset="60%" stop-color="${accent}" stop-opacity="0.95" />
          <stop offset="88%" stop-color="${primary}" stop-opacity="0.82" />
          <stop offset="100%" stop-color="${accent}" stop-opacity="0.1" />
        </linearGradient>
      </defs>
      <path d="M18 68c48-24 128-36 218-28 42 4 86 12 108 18-16 18-56 32-120 36-78 5-156-2-206-14-6-2-6-9 0-12z" fill="url(#${uid}-gb)"/>
      <path d="M46 52c62-12 152-18 248-6" stroke="#ffffff" stroke-opacity="0.5" stroke-width="3" fill="none" stroke-linecap="round"/>
    `,
  },
  {
    id: 'gfx-gold-dust',
    name: 'Gold Foil Sparkle Dust',
    category: 'foil-brush',
    viewBox: '0 0 300 180',
    defaultWidth: 260,
    defaultHeight: 150,
    renderInner: ({ accent, primary }) => `
      <g fill="${accent}">
        <path d="M60 40l4 12 12 4-12 4-4 12-4-12-12-4 12-4z" opacity="0.9"/>
        <path d="M230 34l3 10 10 3-10 3-3 10-3-10-10-3 10-3z" opacity="0.85"/>
        <path d="M155 110l5 14 14 5-14 5-5 14-5-14-14-5 14-5z" opacity="0.95"/>
        <circle cx="110" cy="48" r="3.5" opacity="0.7"/>
        <circle cx="188" cy="64" r="4.5" opacity="0.8"/>
        <circle cx="88" cy="120" r="3" opacity="0.65"/>
        <circle cx="242" cy="124" r="5" opacity="0.75"/>
        <circle cx="42" cy="96" r="2.5" opacity="0.6"/>
        <circle cx="132" cy="84" r="2.5" fill="${primary}" opacity="0.55"/>
        <circle cx="206" cy="102" r="3" fill="${primary}" opacity="0.6"/>
        <circle cx="268" cy="72" r="2.5" opacity="0.7"/>
      </g>
    `,
  },
  {
    id: 'gfx-foil-arch-halo',
    name: 'Golden Crescent Halo',
    category: 'foil-brush',
    viewBox: '0 0 240 240',
    defaultWidth: 210,
    defaultHeight: 210,
    renderInner: ({ accent, primary, uid }) => `
      <defs>
        <linearGradient id="${uid}-hl" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f7e8c3" />
          <stop offset="50%" stop-color="${accent}" />
          <stop offset="100%" stop-color="${primary}" />
        </linearGradient>
      </defs>
      <circle cx="120" cy="120" r="96" fill="none" stroke="url(#${uid}-hl)" stroke-width="3.5"/>
      <circle cx="120" cy="120" r="88" fill="none" stroke="url(#${uid}-hl)" stroke-width="1.2" stroke-dasharray="6 6" opacity="0.75"/>
      <path d="M120 18l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="${accent}"/>
      <path d="M120 198l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="${accent}"/>
    `,
  },

  // --- WATERCOLOR WASHES ---
  {
    id: 'gfx-wc-blush-wash',
    name: 'Soft Watercolor Wash',
    category: 'watercolor',
    viewBox: '0 0 320 220',
    defaultWidth: 290,
    defaultHeight: 200,
    renderInner: ({ primary, secondary, accent, uid }) => `
      <defs>
        <radialGradient id="${uid}-wc1" cx="40%" cy="45%" r="55%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.48" />
          <stop offset="65%" stop-color="${secondary}" stop-opacity="0.34" />
          <stop offset="100%" stop-color="${secondary}" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="${uid}-wc2" cx="65%" cy="55%" r="50%">
          <stop offset="0%" stop-color="${primary}" stop-opacity="0.32" />
          <stop offset="100%" stop-color="${primary}" stop-opacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="140" cy="108" rx="126" ry="78" fill="url(#${uid}-wc1)" transform="rotate(-8 140 108)"/>
      <ellipse cx="192" cy="118" rx="110" ry="68" fill="url(#${uid}-wc2)" transform="rotate(11 192 118)"/>
    `,
  },
  {
    id: 'gfx-wc-botanical-splash',
    name: 'Botanical Watercolor Splash',
    category: 'watercolor',
    viewBox: '0 0 280 240',
    defaultWidth: 240,
    defaultHeight: 210,
    renderInner: ({ primary, secondary, accent, uid }) => `
      <defs>
        <radialGradient id="${uid}-bs" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="${secondary}" stop-opacity="0.72" />
          <stop offset="70%" stop-color="${accent}" stop-opacity="0.22" />
          <stop offset="100%" stop-color="${accent}" stop-opacity="0" />
        </radialGradient>
      </defs>
      <circle cx="140" cy="120" r="102" fill="url(#${uid}-bs)"/>
      <path d="M90 185c18-48 56-92 108-126" stroke="${primary}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <ellipse cx="116" cy="144" rx="16" ry="8" fill="${primary}" fill-opacity="0.42" transform="rotate(-38 116 144)"/>
      <ellipse cx="146" cy="116" rx="18" ry="8" fill="${accent}" fill-opacity="0.48" transform="rotate(24 146 116)"/>
      <ellipse cx="164" cy="94" rx="15" ry="7" fill="${primary}" fill-opacity="0.38" transform="rotate(-34 164 94)"/>
      <ellipse cx="184" cy="76" rx="12" ry="6" fill="${accent}" fill-opacity="0.42" transform="rotate(18 184 76)"/>
    `,
  },

  // --- RIBBON BANNERS ---
  {
    id: 'gfx-ribbon-classic',
    name: 'Classic Swash Ribbon',
    category: 'ribbons',
    viewBox: '0 0 360 100',
    defaultWidth: 320,
    defaultHeight: 88,
    renderInner: ({ primary, secondary, accent }) => `
      <path d="M18 36l34 14-34 24h56V36z" fill="${primary}" fill-opacity="0.78"/>
      <path d="M342 36l-34 14 34 24h-56V36z" fill="${primary}" fill-opacity="0.78"/>
      <rect x="56" y="22" width="248" height="44" rx="4" fill="${primary}"/>
      <rect x="64" y="28" width="232" height="32" rx="2" fill="none" stroke="${secondary}" stroke-opacity="0.65" stroke-width="1.4"/>
      <polygon points="56,66 74,74 74,66" fill="${accent}"/>
      <polygon points="304,66 286,74 286,66" fill="${accent}"/>
    `,
  },
  {
    id: 'gfx-ribbon-minimal',
    name: 'Minimalist Silk Ribbon Tag',
    category: 'ribbons',
    viewBox: '0 0 320 84',
    defaultWidth: 280,
    defaultHeight: 72,
    renderInner: ({ secondary, primary, accent }) => `
      <path d="M16 18h288l-18 24 18 24H16l18-24z" fill="${secondary}" stroke="${primary}" stroke-width="1.8"/>
      <line x1="48" y1="26" x2="272" y2="26" stroke="${accent}" stroke-opacity="0.6" stroke-width="1"/>
      <line x1="48" y1="58" x2="272" y2="58" stroke="${accent}" stroke-opacity="0.6" stroke-width="1"/>
    `,
  },

  // --- EDITORIAL FRAMES ---
  {
    id: 'gfx-frame-arch-double',
    name: 'Double Gold Arch Frame',
    category: 'frames',
    viewBox: '0 0 260 340',
    defaultWidth: 240,
    defaultHeight: 310,
    renderInner: ({ primary, accent }) => `
      <path d="M20 324V130C20 69 69 20 130 20s110 49 110 110v194H20z" fill="none" stroke="${primary}" stroke-width="2.4"/>
      <path d="M32 312V132C32 78 76 34 130 34s98 44 98 98v180H32z" fill="none" stroke="${accent}" stroke-width="1.2"/>
      <circle cx="130" cy="20" r="4" fill="${accent}"/>
    `,
  },
  {
    id: 'gfx-frame-polaroid',
    name: 'Editorial Polaroid Card',
    category: 'frames',
    viewBox: '0 0 260 310',
    defaultWidth: 240,
    defaultHeight: 286,
    renderInner: ({ secondary, primary }) => `
      <rect x="10" y="10" width="240" height="290" rx="6" fill="#ffffff" stroke="${primary}" stroke-opacity="0.22" stroke-width="1.5"/>
      <rect x="26" y="26" width="208" height="206" rx="2" fill="${secondary}" fill-opacity="0.45" stroke="${primary}" stroke-opacity="0.18" stroke-width="1"/>
      <rect x="96" y="256" width="68" height="4" rx="2" fill="${primary}" fill-opacity="0.25"/>
    `,
  },
  {
    id: 'gfx-frame-notched-card',
    name: 'Notched Stationery Frame',
    category: 'frames',
    viewBox: '0 0 280 340',
    defaultWidth: 250,
    defaultHeight: 300,
    renderInner: ({ primary, accent, secondary }) => `
      <path d="M34 16h212a18 18 0 0 0 18 18v272a18 18 0 0 0-18 18H34a18 18 0 0 0-18-18V34a18 18 0 0 0 18-18z" fill="${secondary}" fill-opacity="0.2" stroke="${primary}" stroke-width="2"/>
      <path d="M44 28h192a14 14 0 0 0 14 14v256a14 14 0 0 0-14 14H44a14 14 0 0 0-14-14V42a14 14 0 0 0 14-14z" fill="none" stroke="${accent}" stroke-width="1.1"/>
    `,
  },
];

export const DECORATIVE_GRAPHICS_BY_ID: Record<string, DecorativeGraphicDef> =
  Object.fromEntries(DECORATIVE_GRAPHICS.map((g) => [g.id, g]));
