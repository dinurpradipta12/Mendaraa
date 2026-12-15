export type VectorAssetCategory = 'borders' | 'ornaments' | 'floral' | 'watercolor';

export interface VectorAssetDef {
  id: string;
  name: string;
  category: VectorAssetCategory;
  viewBox: string;
  defaultWidth: number;
  defaultHeight: number;
  /** Returns inner SVG markup using primary, secondary, accent colors and a unique idPrefix for defs */
  renderInner: (colors: {
    primary: string;
    secondary: string;
    accent: string;
    uid: string;
  }) => string;
}

export const VECTOR_ASSET_CATEGORIES: Array<{
  id: VectorAssetCategory;
  label: string;
}> = [
  { id: 'borders', label: 'Borders' },
  { id: 'ornaments', label: 'Ornaments' },
  { id: 'floral', label: 'Floral' },
  { id: 'watercolor', label: 'Watercolor' },
];

export const VECTOR_ASSETS: VectorAssetDef[] = [
  // =========================================================================
  // 1. BORDERS (14 assets)
  // =========================================================================
  {
    id: 'border-classic-double',
    name: 'Classic Double Frame',
    category: 'borders',
    viewBox: '0 0 200 260',
    defaultWidth: 420,
    defaultHeight: 540,
    renderInner: ({ primary }) => `
      <rect x="8" y="8" width="184" height="244" fill="none" stroke="${primary}" stroke-width="1.6"/>
      <rect x="15" y="15" width="170" height="230" fill="none" stroke="${primary}" stroke-width="0.7" opacity="0.75"/>
    `,
  },
  {
    id: 'border-royal-corners',
    name: 'Royal Corner Flourish',
    category: 'borders',
    viewBox: '0 0 200 260',
    defaultWidth: 420,
    defaultHeight: 540,
    renderInner: ({ primary, accent }) => `
      <rect x="14" y="14" width="172" height="232" fill="none" stroke="${primary}" stroke-width="1.2"/>
      <path d="M14 42 C14 24 24 14 42 14 M186 42 C186 24 176 14 158 14 M14 218 C14 236 24 246 42 246 M186 218 C186 236 176 246 158 246" fill="none" stroke="${accent}" stroke-width="2"/>
      <circle cx="24" cy="24" r="3" fill="${accent}"/>
      <circle cx="176" cy="24" r="3" fill="${accent}"/>
      <circle cx="24" cy="236" r="3" fill="${accent}"/>
      <circle cx="176" cy="236" r="3" fill="${accent}"/>
    `,
  },
  {
    id: 'border-art-deco',
    name: 'Art Deco Stepped',
    category: 'borders',
    viewBox: '0 0 200 260',
    defaultWidth: 420,
    defaultHeight: 540,
    renderInner: ({ primary }) => `
      <path d="M26 10 H174 V22 H188 V238 H174 V250 H26 V238 H12 V22 H26 Z" fill="none" stroke="${primary}" stroke-width="1.5"/>
      <path d="M32 18 H168 V28 H180 V232 H168 V242 H32 V232 H20 V28 H32 Z" fill="none" stroke="${primary}" stroke-width="0.75" opacity="0.7"/>
    `,
  },
  {
    id: 'border-wedding-arch',
    name: 'Wedding Arch Frame',
    category: 'borders',
    viewBox: '0 0 200 260',
    defaultWidth: 380,
    defaultHeight: 500,
    renderInner: ({ primary }) => `
      <path d="M14 248 V104 A86 86 0 0 1 186 104 V248 Z" fill="none" stroke="${primary}" stroke-width="1.8"/>
      <path d="M22 240 V106 A78 78 0 0 1 178 106 V240 Z" fill="none" stroke="${primary}" stroke-width="0.7" opacity="0.7"/>
    `,
  },
  {
    id: 'border-pointed-arch',
    name: 'Gothic Pointed Arch',
    category: 'borders',
    viewBox: '0 0 200 260',
    defaultWidth: 380,
    defaultHeight: 500,
    renderInner: ({ primary, accent }) => `
      <path d="M16 248 V110 Q16 42 100 12 Q184 42 184 110 V248 Z" fill="none" stroke="${primary}" stroke-width="1.6"/>
      <path d="M24 240 V112 Q24 52 100 22 Q176 52 176 112 V240 Z" fill="none" stroke="${accent}" stroke-width="0.8" opacity="0.8"/>
    `,
  },
  {
    id: 'border-dotted-minimal',
    name: 'Dotted Minimal Frame',
    category: 'borders',
    viewBox: '0 0 200 260',
    defaultWidth: 420,
    defaultHeight: 540,
    renderInner: ({ primary }) => `
      <rect x="12" y="12" width="176" height="236" rx="14" fill="none" stroke="${primary}" stroke-width="1.5" stroke-dasharray="2 5" stroke-linecap="round"/>
      <rect x="20" y="20" width="160" height="220" rx="10" fill="none" stroke="${primary}" stroke-width="0.7" opacity="0.5"/>
    `,
  },
  {
    id: 'border-scalloped',
    name: 'Vintage Scallop Frame',
    category: 'borders',
    viewBox: '0 0 200 260',
    defaultWidth: 420,
    defaultHeight: 540,
    renderInner: ({ primary }) => `
      <path d="M24 14 H176 A12 12 0 0 0 188 26 V234 A12 12 0 0 0 176 246 H24 A12 12 0 0 0 12 234 V26 A12 12 0 0 0 24 14 Z" fill="none" stroke="${primary}" stroke-width="1.6"/>
      <path d="M30 22 H170 A10 10 0 0 0 180 32 V228 A10 10 0 0 0 170 238 H30 A10 10 0 0 0 20 228 V32 A10 10 0 0 0 30 22 Z" fill="none" stroke="${primary}" stroke-width="0.7" opacity="0.65"/>
    `,
  },
  {
    id: 'border-diamond-corners',
    name: 'Diamond Corner Frame',
    category: 'borders',
    viewBox: '0 0 200 260',
    defaultWidth: 420,
    defaultHeight: 540,
    renderInner: ({ primary, accent }) => `
      <rect x="16" y="16" width="168" height="228" fill="none" stroke="${primary}" stroke-width="1.3"/>
      <polygon points="16,8 24,16 16,24 8,16" fill="${accent}"/>
      <polygon points="184,8 192,16 184,24 176,16" fill="${accent}"/>
      <polygon points="16,236 24,244 16,252 8,244" fill="${accent}"/>
      <polygon points="184,236 192,244 184,252 176,244" fill="${accent}"/>
    `,
  },
  {
    id: 'border-botanical-vine',
    name: 'Botanical Side Frame',
    category: 'borders',
    viewBox: '0 0 200 260',
    defaultWidth: 420,
    defaultHeight: 540,
    renderInner: ({ primary, accent }) => `
      <rect x="16" y="16" width="168" height="228" rx="6" fill="none" stroke="${primary}" stroke-width="1.1"/>
      <path d="M16 90 Q4 100 16 112 Q28 100 16 90 M16 125 Q4 135 16 147 Q28 135 16 125 M16 160 Q4 170 16 182 Q28 170 16 160" fill="${accent}" opacity="0.65"/>
      <path d="M184 90 Q172 100 184 112 Q196 100 184 90 M184 125 Q172 135 184 147 Q196 135 184 125 M184 160 Q172 170 184 182 Q196 170 184 160" fill="${accent}" opacity="0.65"/>
    `,
  },
  {
    id: 'border-oval-medallion',
    name: 'Oval Medallion',
    category: 'borders',
    viewBox: '0 0 200 260',
    defaultWidth: 340,
    defaultHeight: 440,
    renderInner: ({ primary, accent }) => `
      <ellipse cx="100" cy="130" rx="84" ry="116" fill="none" stroke="${primary}" stroke-width="1.6"/>
      <ellipse cx="100" cy="130" rx="76" ry="108" fill="none" stroke="${accent}" stroke-width="0.8" stroke-dasharray="3 3"/>
    `,
  },
  {
    id: 'border-octagon-crest',
    name: 'Octagon Crest Frame',
    category: 'borders',
    viewBox: '0 0 200 260',
    defaultWidth: 380,
    defaultHeight: 480,
    renderInner: ({ primary }) => `
      <polygon points="48,12 152,12 188,48 188,212 152,248 48,248 12,212 12,48" fill="none" stroke="${primary}" stroke-width="1.6"/>
      <polygon points="52,20 148,20 180,52 180,208 148,240 52,240 20,208 20,52" fill="none" stroke="${primary}" stroke-width="0.7" opacity="0.65"/>
    `,
  },
  {
    id: 'border-ribbon-header',
    name: 'Crest Top-Bottom Frame',
    category: 'borders',
    viewBox: '0 0 200 260',
    defaultWidth: 420,
    defaultHeight: 540,
    renderInner: ({ primary, accent }) => `
      <path d="M18 32 H70 Q100 8 130 32 H182 V228 H130 Q100 252 70 228 H18 Z" fill="none" stroke="${primary}" stroke-width="1.5"/>
      <circle cx="100" cy="20" r="3" fill="${accent}"/>
      <circle cx="100" cy="240" r="3" fill="${accent}"/>
    `,
  },
  {
    id: 'border-filigree-bars',
    name: 'Editorial Top-Bottom Rule',
    category: 'borders',
    viewBox: '0 0 240 160',
    defaultWidth: 460,
    defaultHeight: 300,
    renderInner: ({ primary, accent }) => `
      <line x1="16" y1="16" x2="224" y2="16" stroke="${primary}" stroke-width="1.5"/>
      <line x1="36" y1="22" x2="204" y2="22" stroke="${primary}" stroke-width="0.6" opacity="0.7"/>
      <polygon points="120,10 126,16 120,22 114,16" fill="${accent}"/>
      <line x1="16" y1="144" x2="224" y2="144" stroke="${primary}" stroke-width="1.5"/>
      <line x1="36" y1="138" x2="204" y2="138" stroke="${primary}" stroke-width="0.6" opacity="0.7"/>
      <polygon points="120,138 126,144 120,150 114,144" fill="${accent}"/>
    `,
  },
  {
    id: 'border-modern-brackets',
    name: 'Modern Corner Brackets',
    category: 'borders',
    viewBox: '0 0 200 260',
    defaultWidth: 420,
    defaultHeight: 540,
    renderInner: ({ primary }) => `
      <path d="M14 48 V14 H48 M152 14 H186 V48 M186 212 V246 H152 M48 246 H14 V212" fill="none" stroke="${primary}" stroke-width="2.2" stroke-linecap="square"/>
    `,
  },

  // =========================================================================
  // 2. WEDDING ORNAMENTS (14 assets)
  // =========================================================================
  {
    id: 'orn-wedding-rings',
    name: 'Interlocking Rings',
    category: 'ornaments',
    viewBox: '0 0 160 90',
    defaultWidth: 200,
    defaultHeight: 112,
    renderInner: ({ primary, accent }) => `
      <circle cx="62" cy="48" r="26" fill="none" stroke="${primary}" stroke-width="3.2"/>
      <circle cx="98" cy="48" r="26" fill="none" stroke="${accent}" stroke-width="3.2"/>
      <polygon points="98,12 104,20 98,25 92,20" fill="${primary}"/>
      <line x1="98" y1="6" x2="98" y2="10" stroke="${accent}" stroke-width="1.5" stroke-linecap="round"/>
      <line x1="88" y1="11" x2="91" y2="14" stroke="${accent}" stroke-width="1.5" stroke-linecap="round"/>
      <line x1="108" y1="11" x2="105" y2="14" stroke="${accent}" stroke-width="1.5" stroke-linecap="round"/>
    `,
  },
  {
    id: 'orn-calligraphic-flourish',
    name: 'Calligraphic Flourish',
    category: 'ornaments',
    viewBox: '0 0 240 60',
    defaultWidth: 320,
    defaultHeight: 80,
    renderInner: ({ primary, accent }) => `
      <path d="M16 30 Q54 10 88 30 Q105 40 120 30 Q135 20 152 30 Q186 50 224 30" fill="none" stroke="${primary}" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M72 30 Q96 14 120 30 Q144 46 168 30" fill="none" stroke="${accent}" stroke-width="1.2" opacity="0.85"/>
      <circle cx="120" cy="30" r="3.5" fill="${accent}"/>
    `,
  },
  {
    id: 'orn-crest-divider',
    name: 'Symmetrical Crest',
    category: 'ornaments',
    viewBox: '0 0 240 60',
    defaultWidth: 320,
    defaultHeight: 80,
    renderInner: ({ primary, accent }) => `
      <line x1="14" y1="30" x2="92" y2="30" stroke="${primary}" stroke-width="1.2"/>
      <line x1="148" y1="30" x2="226" y2="30" stroke="${primary}" stroke-width="1.2"/>
      <path d="M98 30 L120 12 L142 30 L120 48 Z" fill="none" stroke="${primary}" stroke-width="1.5"/>
      <polygon points="120,20 130,30 120,40 110,30" fill="${accent}"/>
      <circle cx="84" cy="30" r="2.2" fill="${primary}"/>
      <circle cx="156" cy="30" r="2.2" fill="${primary}"/>
    `,
  },
  {
    id: 'orn-royal-crown',
    name: 'Royal Crown Topper',
    category: 'ornaments',
    viewBox: '0 0 140 90',
    defaultWidth: 160,
    defaultHeight: 100,
    renderInner: ({ primary, accent }) => `
      <path d="M24 68 L18 32 L46 48 L70 20 L94 48 L122 32 L116 68 Z" fill="none" stroke="${primary}" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="24" y1="75" x2="116" y2="75" stroke="${primary}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="18" cy="27" r="3.5" fill="${accent}"/>
      <circle cx="70" cy="14" r="4" fill="${accent}"/>
      <circle cx="122" cy="27" r="3.5" fill="${accent}"/>
    `,
  },
  {
    id: 'orn-laurel-wreath',
    name: 'Laurel Wreath',
    category: 'ornaments',
    viewBox: '0 0 180 180',
    defaultWidth: 240,
    defaultHeight: 240,
    renderInner: ({ primary, accent }) => `
      <path d="M90 158 C44 152 24 114 28 74 C32 42 54 24 78 18" fill="none" stroke="${primary}" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M90 158 C136 152 156 114 152 74 C148 42 126 24 102 18" fill="none" stroke="${primary}" stroke-width="1.5" stroke-linecap="round"/>
      <ellipse cx="42" cy="126" rx="10" ry="4.5" transform="rotate(-35 42 126)" fill="${accent}" opacity="0.8"/>
      <ellipse cx="32" cy="96" rx="10" ry="4.5" transform="rotate(-12 32 96)" fill="${primary}" opacity="0.8"/>
      <ellipse cx="38" cy="64" rx="10" ry="4.5" transform="rotate(18 38 64)" fill="${accent}" opacity="0.8"/>
      <ellipse cx="56" cy="36" rx="9" ry="4" transform="rotate(42 56 36)" fill="${primary}" opacity="0.8"/>
      <ellipse cx="138" cy="126" rx="10" ry="4.5" transform="rotate(35 138 126)" fill="${accent}" opacity="0.8"/>
      <ellipse cx="148" cy="96" rx="10" ry="4.5" transform="rotate(12 148 96)" fill="${primary}" opacity="0.8"/>
      <ellipse cx="142" cy="64" rx="10" ry="4.5" transform="rotate(-18 142 64)" fill="${accent}" opacity="0.8"/>
      <ellipse cx="124" cy="36" rx="9" ry="4" transform="rotate(-42 124 36)" fill="${primary}" opacity="0.8"/>
      <circle cx="90" cy="158" r="3.5" fill="${primary}"/>
    `,
  },
  {
    id: 'orn-heraldic-shield',
    name: 'Heraldic Monogram Crest',
    category: 'ornaments',
    viewBox: '0 0 160 180',
    defaultWidth: 200,
    defaultHeight: 220,
    renderInner: ({ primary, secondary }) => `
      <path d="M26 24 H134 V98 C134 134 108 156 80 168 C52 156 26 134 26 98 Z" fill="${secondary}" fill-opacity="0.35" stroke="${primary}" stroke-width="2"/>
      <path d="M35 33 H125 V96 C125 126 103 146 80 156 C57 146 35 126 35 96 Z" fill="none" stroke="${primary}" stroke-width="0.9"/>
    `,
  },
  {
    id: 'orn-heart-emblem',
    name: 'Filigree Heart Emblem',
    category: 'ornaments',
    viewBox: '0 0 140 120',
    defaultWidth: 160,
    defaultHeight: 136,
    renderInner: ({ primary, accent }) => `
      <path d="M70 102 C66 98 20 68 20 40 C20 22 34 12 49 12 C59 12 66 18 70 25 C74 18 81 12 91 12 C106 12 120 22 120 40 C120 68 74 98 70 102 Z" fill="none" stroke="${primary}" stroke-width="2"/>
      <path d="M70 88 C67 85 32 62 32 42 C32 29 42 22 52 22 C60 22 66 27 70 33 C74 27 80 22 88 22 C98 22 108 29 108 42 C108 62 73 85 70 88 Z" fill="none" stroke="${accent}" stroke-width="1" stroke-dasharray="3 3"/>
    `,
  },
  {
    id: 'orn-starburst-halo',
    name: 'Celestial Starburst',
    category: 'ornaments',
    viewBox: '0 0 140 140',
    defaultWidth: 150,
    defaultHeight: 150,
    renderInner: ({ primary, accent }) => `
      <path d="M70 8 L76 58 L132 70 L76 82 L70 132 L64 82 L8 70 L64 58 Z" fill="${primary}"/>
      <path d="M32 32 L66 64 L108 32 L76 66 L108 108 L66 76 L32 108 L64 66 Z" fill="${accent}" opacity="0.65"/>
      <circle cx="70" cy="70" r="6" fill="#ffffff" opacity="0.85"/>
    `,
  },
  {
    id: 'orn-ribbon-scroll',
    name: 'Vintage Ribbon Banner',
    category: 'ornaments',
    viewBox: '0 0 260 74',
    defaultWidth: 320,
    defaultHeight: 92,
    renderInner: ({ primary, secondary }) => `
      <path d="M12 24 L42 24 L42 58 L12 58 L24 41 Z M248 24 L218 24 L218 58 L248 58 L236 41 Z" fill="${secondary}" stroke="${primary}" stroke-width="1.3"/>
      <path d="M36 16 Q130 6 224 16 V52 Q130 42 36 52 Z" fill="${secondary}" fill-opacity="0.7" stroke="${primary}" stroke-width="1.6"/>
    `,
  },
  {
    id: 'orn-diamond-filigree',
    name: 'Diamond Filigree Line',
    category: 'ornaments',
    viewBox: '0 0 240 48',
    defaultWidth: 320,
    defaultHeight: 64,
    renderInner: ({ primary, accent }) => `
      <line x1="12" y1="24" x2="228" y2="24" stroke="${primary}" stroke-width="1"/>
      <polygon points="120,8 136,24 120,40 104,24" fill="${accent}" stroke="${primary}" stroke-width="1.2"/>
      <polygon points="84,18 90,24 84,30 78,24" fill="${primary}"/>
      <polygon points="156,18 162,24 156,30 150,24" fill="${primary}"/>
    `,
  },
  {
    id: 'orn-champagne-toast',
    name: 'Celebration Toast',
    category: 'ornaments',
    viewBox: '0 0 140 140',
    defaultWidth: 150,
    defaultHeight: 150,
    renderInner: ({ primary, accent }) => `
      <path d="M46 28 L58 70 Q60 78 52 80 L48 81 M52 80 L44 114 M32 114 H56" fill="none" stroke="${primary}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M46 28 L34 32 L46 74" fill="none" stroke="${primary}" stroke-width="2" stroke-linecap="round"/>
      <path d="M94 28 L82 70 Q80 78 88 80 L92 81 M88 80 L96 114 M84 114 H108" fill="none" stroke="${primary}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M94 28 L106 32 L94 74" fill="none" stroke="${primary}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="70" cy="20" r="3" fill="${accent}"/>
      <circle cx="62" cy="12" r="2" fill="${accent}"/>
      <circle cx="79" cy="14" r="2" fill="${accent}"/>
    `,
  },
  {
    id: 'orn-twin-doves',
    name: 'Twin Love Birds',
    category: 'ornaments',
    viewBox: '0 0 200 100',
    defaultWidth: 240,
    defaultHeight: 120,
    renderInner: ({ primary, accent }) => `
      <path d="M26 70 Q44 36 74 44 Q86 48 92 56 Q72 68 48 68 L26 70 Z" fill="none" stroke="${primary}" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M52 46 Q46 22 68 28" fill="none" stroke="${primary}" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M174 70 Q156 36 126 44 Q114 48 108 56 Q128 68 152 68 L174 70 Z" fill="none" stroke="${primary}" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M148 46 Q154 22 132 28" fill="none" stroke="${primary}" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M100 32 C98 28 92 28 92 33 C92 38 100 43 100 43 C100 43 108 38 108 33 C108 28 102 28 100 32 Z" fill="${accent}"/>
    `,
  },
  {
    id: 'orn-wax-seal',
    name: 'Wax Seal Medallion',
    category: 'ornaments',
    viewBox: '0 0 120 120',
    defaultWidth: 120,
    defaultHeight: 120,
    renderInner: ({ primary, secondary }) => `
      <path d="M60 8 C76 7 92 14 102 27 C112 40 113 58 108 75 C103 91 89 106 72 110 C55 114 35 109 22 96 C9 83 7 63 12 46 C17 29 30 14 47 10 C51 9 56 8 60 8 Z" fill="${primary}"/>
      <circle cx="60" cy="60" r="36" fill="none" stroke="${secondary}" stroke-width="1.8" opacity="0.85"/>
      <circle cx="60" cy="60" r="30" fill="none" stroke="${secondary}" stroke-width="0.9" stroke-dasharray="2 3" opacity="0.75"/>
      <path d="M60 46 L64 56 L74 60 L64 64 L60 74 L56 64 L46 60 L56 56 Z" fill="${secondary}"/>
    `,
  },
  {
    id: 'orn-corner-scroll',
    name: 'Corner Lace Ornament',
    category: 'ornaments',
    viewBox: '0 0 120 120',
    defaultWidth: 140,
    defaultHeight: 140,
    renderInner: ({ primary, accent }) => `
      <path d="M12 108 V12 H108" fill="none" stroke="${primary}" stroke-width="2" stroke-linecap="round"/>
      <path d="M12 68 Q34 68 38 38 Q68 34 68 12" fill="none" stroke="${primary}" stroke-width="1.4"/>
      <path d="M12 42 Q26 42 26 26 Q42 26 42 12" fill="none" stroke="${accent}" stroke-width="1.2"/>
      <circle cx="24" cy="24" r="3" fill="${accent}"/>
    `,
  },

  // =========================================================================
  // 3. FLORAL AESTHETICS (14 assets)
  // =========================================================================
  {
    id: 'flr-rose-lineart',
    name: 'Minimalist Rose Line',
    category: 'floral',
    viewBox: '0 0 140 200',
    defaultWidth: 160,
    defaultHeight: 230,
    renderInner: ({ primary, accent }) => `
      <path d="M70 76 C70 116 68 156 64 190" fill="none" stroke="${primary}" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M68 134 C44 128 32 114 38 104 C50 104 62 116 68 134 Z" fill="none" stroke="${primary}" stroke-width="1.5"/>
      <path d="M67 152 C92 146 104 132 98 122 C86 122 74 134 67 152 Z" fill="none" stroke="${primary}" stroke-width="1.5"/>
      <path d="M70 76 C46 74 36 52 48 34 C58 20 82 20 92 34 C104 52 94 74 70 76 Z" fill="none" stroke="${accent}" stroke-width="1.8"/>
      <path d="M70 64 C56 62 52 46 60 36 C68 28 80 34 78 46 C76 54 66 54 66 46" fill="none" stroke="${primary}" stroke-width="1.4" stroke-linecap="round"/>
    `,
  },
  {
    id: 'flr-olive-branch',
    name: 'Botanical Olive Branch',
    category: 'floral',
    viewBox: '0 0 200 110',
    defaultWidth: 260,
    defaultHeight: 140,
    renderInner: ({ primary, accent }) => `
      <path d="M16 90 Q96 58 184 26" fill="none" stroke="${primary}" stroke-width="1.6" stroke-linecap="round"/>
      <ellipse cx="52" cy="64" rx="16" ry="6" transform="rotate(-38 52 64)" fill="${accent}" opacity="0.75"/>
      <ellipse cx="78" cy="78" rx="15" ry="6" transform="rotate(14 78 78)" fill="${primary}" opacity="0.8"/>
      <ellipse cx="102" cy="44" rx="16" ry="6" transform="rotate(-42 102 44)" fill="${primary}" opacity="0.8"/>
      <ellipse cx="128" cy="58" rx="15" ry="6" transform="rotate(10 128 58)" fill="${accent}" opacity="0.75"/>
      <ellipse cx="152" cy="26" rx="14" ry="5.5" transform="rotate(-40 152 26)" fill="${accent}" opacity="0.8"/>
      <ellipse cx="176" cy="36" rx="12" ry="5" transform="rotate(12 176 36)" fill="${primary}" opacity="0.85"/>
    `,
  },
  {
    id: 'flr-eucalyptus-sprig',
    name: 'Eucalyptus Stem',
    category: 'floral',
    viewBox: '0 0 120 220',
    defaultWidth: 140,
    defaultHeight: 250,
    renderInner: ({ primary, accent }) => `
      <path d="M60 208 Q54 116 62 18" fill="none" stroke="${primary}" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="42" cy="164" r="14" fill="${accent}" opacity="0.45" stroke="${primary}" stroke-width="1.2"/>
      <circle cx="76" cy="144" r="13" fill="${accent}" opacity="0.45" stroke="${primary}" stroke-width="1.2"/>
      <circle cx="40" cy="112" r="13" fill="${accent}" opacity="0.55" stroke="${primary}" stroke-width="1.2"/>
      <circle cx="78" cy="92" r="12" fill="${accent}" opacity="0.55" stroke="${primary}" stroke-width="1.2"/>
      <circle cx="44" cy="62" r="10" fill="${accent}" opacity="0.65" stroke="${primary}" stroke-width="1.2"/>
      <circle cx="74" cy="44" r="9" fill="${accent}" opacity="0.65" stroke="${primary}" stroke-width="1.2"/>
      <circle cx="62" cy="20" r="6" fill="${primary}" opacity="0.8"/>
    `,
  },
  {
    id: 'flr-peony-outline',
    name: 'Peony Bloom Line',
    category: 'floral',
    viewBox: '0 0 160 160',
    defaultWidth: 190,
    defaultHeight: 190,
    renderInner: ({ primary, accent }) => `
      <circle cx="80" cy="80" r="14" fill="${accent}" opacity="0.45"/>
      <path d="M80 22 C98 22 108 42 96 58 C118 46 138 62 128 84 C140 100 124 126 100 118 C108 138 86 146 70 132 C52 144 30 126 42 106 C20 102 22 72 44 66 C34 44 58 22 80 22 Z" fill="none" stroke="${primary}" stroke-width="1.6"/>
      <path d="M80 42 C92 42 98 54 90 66 C104 62 114 76 104 88 C108 102 92 112 80 104 C68 112 52 102 56 88 C46 76 56 62 70 66 C62 54 68 42 80 42 Z" fill="none" stroke="${accent}" stroke-width="1.3"/>
      <circle cx="80" cy="80" r="5" fill="${primary}"/>
    `,
  },
  {
    id: 'flr-wildflower-cluster',
    name: 'Wildflower Bouquet',
    category: 'floral',
    viewBox: '0 0 160 200',
    defaultWidth: 190,
    defaultHeight: 230,
    renderInner: ({ primary, accent }) => `
      <path d="M80 186 Q76 122 50 56 M80 186 Q82 118 82 34 M80 186 Q86 122 112 62" fill="none" stroke="${primary}" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="50" cy="52" r="12" fill="none" stroke="${accent}" stroke-width="1.6"/>
      <circle cx="50" cy="52" r="4" fill="${primary}"/>
      <circle cx="82" cy="30" r="14" fill="none" stroke="${primary}" stroke-width="1.6"/>
      <circle cx="82" cy="30" r="5" fill="${accent}"/>
      <circle cx="112" cy="58" r="11" fill="none" stroke="${accent}" stroke-width="1.6"/>
      <circle cx="112" cy="58" r="3.5" fill="${primary}"/>
      <ellipse cx="64" cy="138" rx="14" ry="5" transform="rotate(-35 64 138)" fill="${primary}" opacity="0.65"/>
      <ellipse cx="98" cy="132" rx="14" ry="5" transform="rotate(35 98 132)" fill="${primary}" opacity="0.65"/>
    `,
  },
  {
    id: 'flr-fern-frond',
    name: 'Fern Frond Silhouette',
    category: 'floral',
    viewBox: '0 0 120 220',
    defaultWidth: 130,
    defaultHeight: 240,
    renderInner: ({ primary }) => `
      <path d="M60 208 Q64 112 58 14" fill="none" stroke="${primary}" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M60 176 L26 164 M60 176 L94 164 M61 148 L22 134 M61 148 L98 134 M61 120 L26 106 M61 120 L94 106 M60 92 L32 80 M60 92 L88 80 M59 64 L38 54 M59 64 L80 54 M58 38 L44 30 M58 38 L72 30" stroke="${primary}" stroke-width="3.2" stroke-linecap="round" opacity="0.82"/>
    `,
  },
  {
    id: 'flr-lavender-trio',
    name: 'Lavender Stalks',
    category: 'floral',
    viewBox: '0 0 120 210',
    defaultWidth: 140,
    defaultHeight: 240,
    renderInner: ({ primary, accent }) => `
      <path d="M60 198 L40 62 M60 198 L60 36 M60 198 L82 68" fill="none" stroke="${primary}" stroke-width="1.4" stroke-linecap="round"/>
      <g fill="${accent}">
        <ellipse cx="40" cy="60" rx="5" ry="9"/><ellipse cx="44" cy="76" rx="5" ry="8"/><ellipse cx="38" cy="88" rx="4.5" ry="7"/>
        <ellipse cx="60" cy="34" rx="5.5" ry="10"/><ellipse cx="55" cy="52" rx="5" ry="8"/><ellipse cx="65" cy="54" rx="5" ry="8"/><ellipse cx="60" cy="70" rx="5" ry="8"/>
        <ellipse cx="82" cy="66" rx="5" ry="9"/><ellipse cx="78" cy="82" rx="5" ry="8"/><ellipse cx="85" cy="94" rx="4.5" ry="7"/>
      </g>
    `,
  },
  {
    id: 'flr-jasmine-corner',
    name: 'Jasmine Corner Vine',
    category: 'floral',
    viewBox: '0 0 160 160',
    defaultWidth: 190,
    defaultHeight: 190,
    renderInner: ({ primary, accent }) => `
      <path d="M16 146 Q24 62 62 34 Q96 14 146 16" fill="none" stroke="${primary}" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="48" cy="52" r="10" fill="none" stroke="${accent}" stroke-width="1.6"/>
      <circle cx="48" cy="52" r="3" fill="${primary}"/>
      <circle cx="88" cy="24" r="9" fill="none" stroke="${accent}" stroke-width="1.6"/>
      <circle cx="88" cy="24" r="2.8" fill="${primary}"/>
      <ellipse cx="26" cy="98" rx="12" ry="5" transform="rotate(-65 26 98)" fill="${primary}" opacity="0.7"/>
      <ellipse cx="122" cy="24" rx="12" ry="5" transform="rotate(-10 122 24)" fill="${primary}" opacity="0.7"/>
    `,
  },
  {
    id: 'flr-sakura-branch',
    name: 'Blossom Branch',
    category: 'floral',
    viewBox: '0 0 220 110',
    defaultWidth: 280,
    defaultHeight: 140,
    renderInner: ({ primary, accent }) => `
      <path d="M12 88 Q88 64 142 46 Q178 34 208 22" fill="none" stroke="${primary}" stroke-width="2" stroke-linecap="round"/>
      <path d="M98 60 Q116 36 138 26" fill="none" stroke="${primary}" stroke-width="1.4" stroke-linecap="round"/>
      <g fill="${accent}" opacity="0.8">
        <circle cx="72" cy="64" r="10"/><circle cx="136" cy="28" r="11"/><circle cx="176" cy="36" r="12"/><circle cx="200" cy="22" r="7"/>
      </g>
      <g fill="${primary}">
        <circle cx="72" cy="64" r="3"/><circle cx="136" cy="28" r="3"/><circle cx="176" cy="36" r="3.5"/>
      </g>
    `,
  },
  {
    id: 'flr-magnolia-stem',
    name: 'Magnolia Single Stem',
    category: 'floral',
    viewBox: '0 0 140 200',
    defaultWidth: 160,
    defaultHeight: 230,
    renderInner: ({ primary, secondary, accent }) => `
      <path d="M70 90 Q74 142 66 190" fill="none" stroke="${primary}" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M70 88 C42 74 34 40 52 24 C64 36 70 58 70 88 Z" fill="${secondary}" fill-opacity="0.55" stroke="${primary}" stroke-width="1.4"/>
      <path d="M70 88 C98 74 106 40 88 24 C76 36 70 58 70 88 Z" fill="${secondary}" fill-opacity="0.55" stroke="${primary}" stroke-width="1.4"/>
      <path d="M70 88 C56 56 58 24 70 14 C82 24 84 56 70 88 Z" fill="${accent}" fill-opacity="0.45" stroke="${primary}" stroke-width="1.4"/>
    `,
  },
  {
    id: 'flr-tropical-palm',
    name: 'Tropical Palm Fan',
    category: 'floral',
    viewBox: '0 0 160 190',
    defaultWidth: 180,
    defaultHeight: 215,
    renderInner: ({ primary, accent }) => `
      <line x1="80" y1="180" x2="80" y2="96" stroke="${primary}" stroke-width="2" stroke-linecap="round"/>
      <path d="M80 96 L28 74 M80 96 L38 46 M80 96 L58 26 M80 96 L80 18 M80 96 L102 26 M80 96 L122 46 M80 96 L132 74" stroke="${primary}" stroke-width="6" stroke-linecap="round" opacity="0.22"/>
      <path d="M80 96 L28 74 M80 96 L38 46 M80 96 L58 26 M80 96 L80 18 M80 96 L102 26 M80 96 L122 46 M80 96 L132 74" stroke="${accent}" stroke-width="1.8" stroke-linecap="round"/>
    `,
  },
  {
    id: 'flr-babys-breath',
    name: "Baby's Breath Spray",
    category: 'floral',
    viewBox: '0 0 150 180',
    defaultWidth: 170,
    defaultHeight: 205,
    renderInner: ({ primary, accent }) => `
      <path d="M75 168 L75 60 M75 112 L38 66 M75 104 L112 58 M75 82 L50 38 M75 78 L104 34" fill="none" stroke="${primary}" stroke-width="1.1" stroke-linecap="round"/>
      <g fill="${accent}">
        <circle cx="38" cy="66" r="5"/><circle cx="50" cy="38" r="5.5"/><circle cx="75" cy="24" r="6"/><circle cx="75" cy="56" r="4.5"/><circle cx="104" cy="34" r="5.5"/><circle cx="112" cy="58" r="5"/><circle cx="56" cy="84" r="4"/><circle cx="96" cy="78" r="4"/>
      </g>
    `,
  },
  {
    id: 'flr-crescent-wreath',
    name: 'Crescent Floral Wreath',
    category: 'floral',
    viewBox: '0 0 180 180',
    defaultWidth: 230,
    defaultHeight: 230,
    renderInner: ({ primary, accent }) => `
      <circle cx="90" cy="90" r="68" fill="none" stroke="${primary}" stroke-width="1.2" opacity="0.7"/>
      <circle cx="90" cy="90" r="62" fill="none" stroke="${primary}" stroke-width="0.6" opacity="0.45"/>
      <g fill="${accent}" opacity="0.8">
        <circle cx="36" cy="126" r="11"/><circle cx="54" cy="146" r="14"/><circle cx="82" cy="158" r="11"/><circle cx="24" cy="98" r="9"/>
      </g>
      <circle cx="54" cy="146" r="4" fill="${primary}"/>
      <circle cx="36" cy="126" r="3" fill="${primary}"/>
    `,
  },
  {
    id: 'flr-daisy-duo',
    name: 'Pressed Daisy Pair',
    category: 'floral',
    viewBox: '0 0 160 160',
    defaultWidth: 180,
    defaultHeight: 180,
    renderInner: ({ primary, secondary, accent }) => `
      <g transform="translate(56 60)">
        <ellipse cx="0" cy="-22" rx="7" ry="16" fill="${secondary}" stroke="${primary}" stroke-width="1"/>
        <ellipse cx="0" cy="22" rx="7" ry="16" fill="${secondary}" stroke="${primary}" stroke-width="1"/>
        <ellipse cx="-22" cy="0" rx="16" ry="7" fill="${secondary}" stroke="${primary}" stroke-width="1"/>
        <ellipse cx="22" cy="0" rx="16" ry="7" fill="${secondary}" stroke="${primary}" stroke-width="1"/>
        <circle cx="0" cy="0" r="9" fill="${accent}"/>
      </g>
      <g transform="translate(110 104) scale(0.75)">
        <ellipse cx="0" cy="-22" rx="7" ry="16" fill="${secondary}" stroke="${primary}" stroke-width="1"/>
        <ellipse cx="0" cy="22" rx="7" ry="16" fill="${secondary}" stroke="${primary}" stroke-width="1"/>
        <ellipse cx="-22" cy="0" rx="16" ry="7" fill="${secondary}" stroke="${primary}" stroke-width="1"/>
        <ellipse cx="22" cy="0" rx="16" ry="7" fill="${secondary}" stroke="${primary}" stroke-width="1"/>
        <circle cx="0" cy="0" r="9" fill="${accent}"/>
      </g>
    `,
  },

  // =========================================================================
  // 4. FLORAL PETAL WATERCOLOR AESTHETICS (14 assets)
  // =========================================================================
  {
    id: 'wc-rose-wash',
    name: 'Watercolor Rose Wash',
    category: 'watercolor',
    viewBox: '0 0 180 180',
    defaultWidth: 220,
    defaultHeight: 220,
    renderInner: ({ primary, secondary, accent, uid }) => `
      <defs>
        <radialGradient id="${uid}-g1" cx="45%" cy="45%" r="55%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.75"/>
          <stop offset="65%" stop-color="${secondary}" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="${secondary}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="88" cy="88" r="66" fill="url(#${uid}-g1)"/>
      <ellipse cx="70" cy="76" rx="34" ry="26" transform="rotate(-24 70 76)" fill="${accent}" opacity="0.28"/>
      <ellipse cx="108" cy="84" rx="32" ry="24" transform="rotate(28 108 84)" fill="${primary}" opacity="0.22"/>
      <ellipse cx="88" cy="110" rx="34" ry="24" fill="${secondary}" opacity="0.45"/>
      <path d="M88 64 C74 64 68 78 76 88 C84 96 100 92 98 80 C96 72 86 72 86 80" fill="none" stroke="${primary}" stroke-width="1.3" opacity="0.7" stroke-linecap="round"/>
    `,
  },
  {
    id: 'wc-corner-bouquet',
    name: 'Watercolor Corner Bloom',
    category: 'watercolor',
    viewBox: '0 0 200 200',
    defaultWidth: 260,
    defaultHeight: 260,
    renderInner: ({ primary, secondary, accent, uid }) => `
      <defs>
        <radialGradient id="${uid}-cb" cx="25%" cy="25%" r="75%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.65"/>
          <stop offset="55%" stop-color="${secondary}" stop-opacity="0.38"/>
          <stop offset="100%" stop-color="${secondary}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="56" cy="56" r="88" fill="url(#${uid}-cb)"/>
      <ellipse cx="116" cy="36" rx="34" ry="14" transform="rotate(-12 116 36)" fill="${primary}" opacity="0.25"/>
      <ellipse cx="36" cy="116" rx="14" ry="34" transform="rotate(-12 36 116)" fill="${primary}" opacity="0.25"/>
      <circle cx="54" cy="54" r="24" fill="${accent}" opacity="0.35"/>
      <path d="M18 152 Q34 74 64 52 Q96 28 158 20" fill="none" stroke="${primary}" stroke-width="1.2" opacity="0.6" stroke-linecap="round"/>
    `,
  },
  {
    id: 'wc-floating-petals',
    name: 'Floating Petal Drift',
    category: 'watercolor',
    viewBox: '0 0 240 140',
    defaultWidth: 300,
    defaultHeight: 175,
    renderInner: ({ primary, secondary, accent }) => `
      <path d="M36 96 C20 76 34 52 54 62 C64 68 58 92 36 96 Z" fill="${accent}" opacity="0.45"/>
      <path d="M98 46 C86 24 108 10 124 24 C132 34 118 52 98 46 Z" fill="${primary}" opacity="0.28"/>
      <path d="M148 98 C134 76 154 54 176 66 C188 76 172 100 148 98 Z" fill="${secondary}" opacity="0.72"/>
      <path d="M196 42 C186 26 204 14 218 26 C224 34 212 48 196 42 Z" fill="${accent}" opacity="0.52"/>
      <circle cx="78" cy="84" r="10" fill="${accent}" opacity="0.22"/>
      <circle cx="176" cy="34" r="8" fill="${primary}" opacity="0.18"/>
    `,
  },
  {
    id: 'wc-peony-wash',
    name: 'Soft Peony Wash',
    category: 'watercolor',
    viewBox: '0 0 180 180',
    defaultWidth: 220,
    defaultHeight: 220,
    renderInner: ({ primary, secondary, accent, uid }) => `
      <defs>
        <radialGradient id="${uid}-pw" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.72"/>
          <stop offset="70%" stop-color="${secondary}" stop-opacity="0.4"/>
          <stop offset="100%" stop-color="${secondary}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="90" cy="90" r="74" fill="url(#${uid}-pw)"/>
      <circle cx="68" cy="74" r="30" fill="${accent}" opacity="0.25"/>
      <circle cx="112" cy="78" r="28" fill="${primary}" opacity="0.2"/>
      <circle cx="90" cy="112" r="30" fill="${secondary}" opacity="0.5"/>
      <circle cx="90" cy="88" r="12" fill="${primary}" opacity="0.45"/>
    `,
  },
  {
    id: 'wc-blush-wreath',
    name: 'Watercolor Blush Wreath',
    category: 'watercolor',
    viewBox: '0 0 200 200',
    defaultWidth: 260,
    defaultHeight: 260,
    renderInner: ({ primary, secondary, accent }) => `
      <circle cx="100" cy="100" r="74" fill="none" stroke="${secondary}" stroke-width="18" opacity="0.55"/>
      <circle cx="100" cy="100" r="74" fill="none" stroke="${accent}" stroke-width="10" stroke-dasharray="36 28" stroke-linecap="round" opacity="0.38"/>
      <circle cx="100" cy="100" r="74" fill="none" stroke="${primary}" stroke-width="1.1" opacity="0.65"/>
      <ellipse cx="44" cy="144" rx="22" ry="14" transform="rotate(-35 44 144)" fill="${accent}" opacity="0.45"/>
      <ellipse cx="156" cy="56" rx="22" ry="14" transform="rotate(-35 156 56)" fill="${accent}" opacity="0.45"/>
    `,
  },
  {
    id: 'wc-botanical-cluster',
    name: 'Botanical Wash Spray',
    category: 'watercolor',
    viewBox: '0 0 200 150',
    defaultWidth: 250,
    defaultHeight: 190,
    renderInner: ({ primary, secondary, accent }) => `
      <ellipse cx="70" cy="86" rx="46" ry="26" transform="rotate(-20 70 86)" fill="${secondary}" opacity="0.55"/>
      <ellipse cx="126" cy="64" rx="44" ry="22" transform="rotate(18 126 64)" fill="${accent}" opacity="0.38"/>
      <ellipse cx="96" cy="106" rx="36" ry="18" transform="rotate(-8 96 106)" fill="${primary}" opacity="0.22"/>
      <path d="M26 116 Q100 76 176 38" fill="none" stroke="${primary}" stroke-width="1.4" opacity="0.65" stroke-linecap="round"/>
    `,
  },
  {
    id: 'wc-arch-splash',
    name: 'Watercolor Arch Wash',
    category: 'watercolor',
    viewBox: '0 0 200 260',
    defaultWidth: 340,
    defaultHeight: 440,
    renderInner: ({ primary, secondary, accent, uid }) => `
      <defs>
        <linearGradient id="${uid}-aw" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.45"/>
          <stop offset="55%" stop-color="${secondary}" stop-opacity="0.5"/>
          <stop offset="100%" stop-color="${primary}" stop-opacity="0.22"/>
        </linearGradient>
      </defs>
      <path d="M18 248 V104 A82 82 0 0 1 182 104 V248 Z" fill="url(#${uid}-aw)"/>
      <path d="M26 240 V106 A74 74 0 0 1 174 106 V240 Z" fill="none" stroke="${primary}" stroke-width="1" opacity="0.55"/>
    `,
  },
  {
    id: 'wc-sakura-petals',
    name: 'Falling Sakura Petals',
    category: 'watercolor',
    viewBox: '0 0 180 200',
    defaultWidth: 210,
    defaultHeight: 235,
    renderInner: ({ primary, secondary, accent }) => `
      <path d="M52 38 C36 22 60 8 72 24 C78 34 66 48 52 38 Z" fill="${accent}" opacity="0.5"/>
      <path d="M126 54 C112 36 138 22 148 40 C154 50 140 64 126 54 Z" fill="${secondary}" opacity="0.8"/>
      <path d="M78 102 C62 82 90 66 102 86 C108 98 92 114 78 102 Z" fill="${accent}" opacity="0.42"/>
      <path d="M40 152 C26 134 52 120 62 138 C68 148 54 162 40 152 Z" fill="${primary}" opacity="0.25"/>
      <path d="M118 164 C104 146 130 132 140 150 C146 160 132 174 118 164 Z" fill="${accent}" opacity="0.48"/>
    `,
  },
  {
    id: 'wc-leaf-wash-pair',
    name: 'Pastel Leaf Wash Pair',
    category: 'watercolor',
    viewBox: '0 0 180 160',
    defaultWidth: 210,
    defaultHeight: 190,
    renderInner: ({ primary, secondary, accent }) => `
      <path d="M26 132 C22 72 68 24 126 26 C120 84 74 132 26 132 Z" fill="${secondary}" opacity="0.72"/>
      <path d="M58 142 C72 86 116 52 162 62 C148 114 104 146 58 142 Z" fill="${accent}" opacity="0.38"/>
      <path d="M26 132 Q74 80 126 26 M58 142 Q110 100 162 62" fill="none" stroke="${primary}" stroke-width="1.2" opacity="0.55" stroke-linecap="round"/>
    `,
  },
  {
    id: 'wc-floral-crest',
    name: 'Watercolor Floral Crest',
    category: 'watercolor',
    viewBox: '0 0 220 120',
    defaultWidth: 280,
    defaultHeight: 150,
    renderInner: ({ primary, secondary, accent, uid }) => `
      <defs>
        <radialGradient id="${uid}-fc" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.6"/>
          <stop offset="100%" stop-color="${secondary}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <ellipse cx="110" cy="60" rx="92" ry="44" fill="url(#${uid}-fc)"/>
      <ellipse cx="70" cy="60" rx="34" ry="18" transform="rotate(-14 70 60)" fill="${secondary}" opacity="0.6"/>
      <ellipse cx="150" cy="60" rx="34" ry="18" transform="rotate(14 150 60)" fill="${secondary}" opacity="0.6"/>
      <circle cx="110" cy="60" r="20" fill="${accent}" opacity="0.45"/>
      <circle cx="110" cy="60" r="6" fill="${primary}" opacity="0.75"/>
    `,
  },
  {
    id: 'wc-petal-halo',
    name: 'Soft Abstract Halo',
    category: 'watercolor',
    viewBox: '0 0 200 200',
    defaultWidth: 250,
    defaultHeight: 250,
    renderInner: ({ primary, secondary, accent, uid }) => `
      <defs>
        <radialGradient id="${uid}-ph" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${secondary}" stop-opacity="0.65"/>
          <stop offset="55%" stop-color="${accent}" stop-opacity="0.32"/>
          <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="88" fill="url(#${uid}-ph)"/>
      <circle cx="100" cy="100" r="56" fill="none" stroke="${primary}" stroke-width="0.9" opacity="0.45"/>
    `,
  },
  {
    id: 'wc-hydrangea-cloud',
    name: 'Hydrangea Petal Cloud',
    category: 'watercolor',
    viewBox: '0 0 200 160',
    defaultWidth: 240,
    defaultHeight: 195,
    renderInner: ({ primary, secondary, accent }) => `
      <circle cx="76" cy="76" r="36" fill="${secondary}" opacity="0.65"/>
      <circle cx="118" cy="72" r="34" fill="${accent}" opacity="0.36"/>
      <circle cx="96" cy="102" r="32" fill="${primary}" opacity="0.22"/>
      <circle cx="64" cy="98" r="24" fill="${accent}" opacity="0.3"/>
      <circle cx="132" cy="96" r="24" fill="${secondary}" opacity="0.55"/>
    `,
  },
  {
    id: 'wc-dualtone-sprig',
    name: 'Dual-Tone Petal Sprig',
    category: 'watercolor',
    viewBox: '0 0 140 210',
    defaultWidth: 165,
    defaultHeight: 245,
    renderInner: ({ primary, secondary, accent }) => `
      <path d="M70 198 Q62 110 74 20" fill="none" stroke="${primary}" stroke-width="1.3" opacity="0.65" stroke-linecap="round"/>
      <ellipse cx="46" cy="144" rx="22" ry="12" transform="rotate(-32 46 144)" fill="${secondary}" opacity="0.72"/>
      <ellipse cx="92" cy="118" rx="22" ry="12" transform="rotate(28 92 118)" fill="${accent}" opacity="0.44"/>
      <ellipse cx="48" cy="84" rx="20" ry="11" transform="rotate(-28 48 84)" fill="${accent}" opacity="0.48"/>
      <ellipse cx="90" cy="56" rx="18" ry="10" transform="rotate(26 90 56)" fill="${secondary}" opacity="0.72"/>
      <ellipse cx="74" cy="24" rx="12" ry="16" fill="${primary}" opacity="0.28"/>
    `,
  },
  {
    id: 'wc-ribbon-petals',
    name: 'Watercolor Wash Strip',
    category: 'watercolor',
    viewBox: '0 0 260 90',
    defaultWidth: 340,
    defaultHeight: 115,
    renderInner: ({ primary, secondary, accent, uid }) => `
      <defs>
        <linearGradient id="${uid}-ws" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${secondary}" stop-opacity="0"/>
          <stop offset="25%" stop-color="${secondary}" stop-opacity="0.75"/>
          <stop offset="55%" stop-color="${accent}" stop-opacity="0.45"/>
          <stop offset="80%" stop-color="${primary}" stop-opacity="0.25"/>
          <stop offset="100%" stop-color="${primary}" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <path d="M8 46 Q74 16 136 42 Q196 68 252 38 L252 64 Q190 82 132 58 Q70 36 8 64 Z" fill="url(#${uid}-ws)"/>
      <line x1="36" y1="48" x2="224" y2="48" stroke="${primary}" stroke-width="0.9" opacity="0.45"/>
    `,
  },
];

export const VECTOR_ASSETS_BY_ID: Record<string, VectorAssetDef> = Object.fromEntries(
  VECTOR_ASSETS.map((a) => [a.id, a])
);
