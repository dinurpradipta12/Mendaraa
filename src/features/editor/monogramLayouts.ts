import type { CanvasComponent, ComponentType, ThemeConfig } from '../../core/document/schema';

export interface MonogramPalette {
  id: string;
  label: string;
  primary: string;
  accent: string;
  muted: string;
}

export interface MonogramInput {
  first: string;
  second: string;
  subtitle: string;
  connector: string;
}

export interface MonogramLayoutItem {
  type: ComponentType;
  overrides: Partial<CanvasComponent>;
}

export interface MonogramPreset {
  id: string;
  name: string;
  fontsLabel: string;
  description: string;
  build: (
    input: MonogramInput,
    palette: MonogramPalette,
    canvasWidth: number,
    canvasHeight: number
  ) => MonogramLayoutItem[];
}

export function extractInitial(raw: string, fallback: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.length <= 2) return trimmed.toUpperCase();
  return trimmed.charAt(0).toUpperCase();
}

export function resolveMonogramTokens(input: MonogramInput) {
  const firstClean = input.first.trim() || 'Dinur';
  const secondClean = input.second.trim() || 'Amalia';
  const i1 = extractInitial(firstClean, 'D');
  const i2 = extractInitial(secondClean, 'A');
  const isInitialsOnly = firstClean.length <= 2 && secondClean.length <= 2;
  const connector = input.connector.trim() || '&';
  const subtitle = input.subtitle.trim();
  return {
    first: firstClean,
    second: secondClean,
    i1,
    i2,
    isInitialsOnly,
    connector,
    subtitle,
  };
}

export function getMonogramPalettes(theme: ThemeConfig): MonogramPalette[] {
  return [
    {
      id: 'theme',
      label: 'Tema Aktif',
      primary: theme.primaryColor,
      accent: theme.accentColor,
      muted: theme.mutedTextColor,
    },
    {
      id: 'champagne',
      label: 'Champagne',
      primary: '#8b6f47',
      accent: '#b8945f',
      muted: '#7d756b',
    },
    {
      id: 'editorial-ink',
      label: 'Editorial Ink',
      primary: '#1f1f23',
      accent: '#9a7b4f',
      muted: '#6b6b73',
    },
    {
      id: 'rose-mauve',
      label: 'Rose Mauve',
      primary: '#7c4d52',
      accent: '#c48f94',
      muted: '#8c7275',
    },
    {
      id: 'sage-gold',
      label: 'Sage Gold',
      primary: '#3f5a4a',
      accent: '#b49257',
      muted: '#6f7d74',
    },
  ];
}

const textStyle = (color: string, opacity = 1): CanvasComponent['style'] => ({
  color,
  borderWidth: 0,
  borderStyle: 'solid',
  borderRadius: 0,
  opacity,
  padding: 0,
  objectFit: 'cover',
  objectPosition: 'center',
  imageMask: 'none',
});

const shapeOutlineStyle = (
  borderColor: string,
  borderWidth = 1.5,
  borderRadius = 0,
  opacity = 0.65
): CanvasComponent['style'] => ({
  backgroundColor: 'transparent',
  color: borderColor,
  borderColor,
  borderWidth,
  borderStyle: 'solid',
  borderRadius,
  opacity,
  padding: 0,
  objectFit: 'cover',
  objectPosition: 'center',
  imageMask: 'none',
});

function makeText(
  name: string,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  typography: Partial<NonNullable<CanvasComponent['style']['typography']>>,
  opacity = 1
): MonogramLayoutItem {
  return {
    type: 'text',
    overrides: {
      name,
      layout: { desktop: { x: Math.round(x), y: Math.round(y), width, height, rotation: 0, visible: true } },
      style: {
        ...textStyle(color, opacity),
        typography: {
          fontFamily: 'Cormorant Garamond',
          fontSize: 32,
          fontWeight: 500,
          lineHeight: 1.1,
          letterSpacing: 0,
          textAlign: 'center',
          textTransform: 'none',
          textDecoration: 'none',
          ...typography,
        },
      },
      props: { text },
    },
  };
}

function makeDivider(
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  rotation = 0,
  opacity = 0.7
): MonogramLayoutItem {
  return {
    type: 'divider',
    overrides: {
      name,
      layout: {
        desktop: { x: Math.round(x), y: Math.round(y), width, height, rotation, visible: true },
      },
      style: textStyle(color, opacity),
      props: { variant: 'line', thickness: 1 },
    },
  };
}

export const MONOGRAM_PRESETS: MonogramPreset[] = [
  {
    id: 'interlocking-classic',
    name: 'Interlocking Classic',
    fontsLabel: 'Cormorant Garamond + Plus Jakarta Sans',
    description: 'Inisial diagonal tumpang-tindih dengan ampersand italic & nama lengkap.',
    build: (input, pal, cw, ch) => {
      const t = resolveMonogramTokens(input);
      const cx = cw / 2;
      const cy = ch / 2;
      const items: MonogramLayoutItem[] = [];

      if (t.subtitle) {
        items.push(
          makeText('Monogram Subtitle', t.subtitle, cx - 180, cy - 150, 360, 26, pal.accent, {
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: 4.5,
            textTransform: 'uppercase',
          })
        );
      }

      items.push(
        makeText('Initial 1', t.i1, cx - 110, cy - 115, 130, 140, pal.primary, {
          fontFamily: 'Cormorant Garamond',
          fontSize: 124,
          fontWeight: 400,
          lineHeight: 1,
        }),
        makeText('Connector', t.connector, cx - 45, cy - 42, 90, 96, pal.muted, {
          fontFamily: 'Great Vibes',
          fontSize: 74,
          fontWeight: 400,
          lineHeight: 1,
        }, 0.85),
        makeText('Initial 2', t.i2, cx - 18, cy - 35, 130, 140, pal.primary, {
          fontFamily: 'Cormorant Garamond',
          fontSize: 124,
          fontWeight: 400,
          lineHeight: 1,
        })
      );

      if (!t.isInitialsOnly) {
        items.push(
          makeText(
            'Couple Names',
            `${t.first} ${t.connector} ${t.second}`,
            cx - 210,
            cy + 108,
            420,
            52,
            pal.primary,
            {
              fontFamily: 'Cormorant Garamond',
              fontSize: 38,
              fontWeight: 500,
              letterSpacing: 1,
            }
          )
        );
      }

      return items;
    },
  },
  {
    id: 'royal-crest',
    name: 'Royal Crest Monogram',
    fontsLabel: 'Cinzel + Great Vibes',
    description: 'Lingkaran bingkai tipis, inisial terpisah garis vertikal, dan kaligrafi.',
    build: (input, pal, cw, ch) => {
      const t = resolveMonogramTokens(input);
      const cx = cw / 2;
      const cy = ch / 2;
      const items: MonogramLayoutItem[] = [
        {
          type: 'shape',
          overrides: {
            name: 'Crest Ring',
            layout: {
              desktop: { x: Math.round(cx - 88), y: Math.round(cy - 108), width: 176, height: 176, rotation: 0, visible: true },
            },
            style: shapeOutlineStyle(pal.accent, 1.5, 999, 0.7),
            props: { shapeKind: 'circle' },
          },
        },
        makeText('Initial Left', t.i1, cx - 80, cy - 58, 72, 76, pal.primary, {
          fontFamily: 'Cinzel',
          fontSize: 52,
          fontWeight: 500,
          textAlign: 'right',
        }),
        makeDivider('Vertical Bar', cx - 34, cy - 22, 68, 2, pal.accent, 90, 0.75),
        makeText('Initial Right', t.i2, cx + 8, cy - 58, 72, 76, pal.primary, {
          fontFamily: 'Cinzel',
          fontSize: 52,
          fontWeight: 500,
          textAlign: 'left',
        }),
      ];

      if (!t.isInitialsOnly) {
        items.push(
          makeText(
            'Script Names',
            `${t.first} ${t.connector} ${t.second}`,
            cx - 220,
            cy + 80,
            440,
            58,
            pal.primary,
            {
              fontFamily: 'Great Vibes',
              fontSize: 44,
              fontWeight: 400,
            }
          )
        );
      }

      if (t.subtitle) {
        items.push(
          makeText('Crest Subtitle', t.subtitle, cx - 180, cy + 140, 360, 24, pal.muted, {
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 10.5,
            fontWeight: 600,
            letterSpacing: 4,
            textTransform: 'uppercase',
          })
        );
      }

      return items;
    },
  },
  {
    id: 'calligraphy-overlay',
    name: 'Calligraphy Overlay',
    fontsLabel: 'Cinzel Watermark + Great Vibes',
    description: 'Inisial besar transparan di belakang dengan tulisan kaligrafi menyilang.',
    build: (input, pal, cw, ch) => {
      const t = resolveMonogramTokens(input);
      const cx = cw / 2;
      const cy = ch / 2;
      const items: MonogramLayoutItem[] = [
        makeText('Watermark Initials', `${t.i1} ${t.i2}`, cx - 190, cy - 86, 380, 150, pal.accent, {
          fontFamily: 'Cinzel',
          fontSize: 126,
          fontWeight: 500,
          letterSpacing: 14,
          lineHeight: 1,
        }, 0.2),
        makeText(
          'Overlay Script',
          t.isInitialsOnly ? `${t.i1} ${t.connector} ${t.i2}` : `${t.first} ${t.connector} ${t.second}`,
          cx - 240,
          cy - 34,
          480,
          76,
          pal.primary,
          {
            fontFamily: 'Great Vibes',
            fontSize: 58,
            fontWeight: 400,
            lineHeight: 1.1,
          }
        ),
      ];

      if (t.subtitle) {
        items.push(
          makeText('Overlay Caption', t.subtitle, cx - 180, cy + 54, 360, 24, pal.muted, {
            fontFamily: 'Manrope',
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: 4.5,
            textTransform: 'uppercase',
          })
        );
      }

      return items;
    },
  },
  {
    id: 'stacked-editorial',
    name: 'Stacked Editorial Serif',
    fontsLabel: 'Playfair Display + Cormorant Italic',
    description: 'Nama tersusun vertikal bergaya majalah pernikahan mewah.',
    build: (input, pal, cw, ch) => {
      const t = resolveMonogramTokens(input);
      const cx = cw / 2;
      const cy = ch / 2;
      const items: MonogramLayoutItem[] = [];

      if (t.subtitle) {
        items.push(
          makeText('Editorial Header', t.subtitle, cx - 180, cy - 138, 360, 24, pal.accent, {
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 10.5,
            fontWeight: 600,
            letterSpacing: 4.5,
            textTransform: 'uppercase',
          })
        );
      }

      items.push(
        makeText('Name Top', t.first, cx - 220, cy - 104, 440, 68, pal.primary, {
          fontFamily: 'Playfair Display',
          fontSize: 54,
          fontWeight: 500,
          letterSpacing: 2,
          textTransform: 'uppercase',
        }),
        makeText('Ampersand Mid', t.connector, cx - 60, cy - 32, 120, 48, pal.accent, {
          fontFamily: 'Great Vibes',
          fontSize: 42,
          fontWeight: 400,
        }),
        makeText('Name Bottom', t.second, cx - 220, cy + 20, 440, 68, pal.primary, {
          fontFamily: 'Playfair Display',
          fontSize: 54,
          fontWeight: 500,
          letterSpacing: 2,
          textTransform: 'uppercase',
        })
      );

      return items;
    },
  },
  {
    id: 'minimalist-split-bar',
    name: 'Minimalist Split Bar',
    fontsLabel: 'Cinzel + Manrope Tracked',
    description: 'Inisial kanan-kiri dengan garis horizontal simetris & tipografi modern.',
    build: (input, pal, cw, ch) => {
      const t = resolveMonogramTokens(input);
      const cx = cw / 2;
      const cy = ch / 2;
      const items: MonogramLayoutItem[] = [
        makeText('Split Initial 1', t.i1, cx - 140, cy - 58, 70, 64, pal.primary, {
          fontFamily: 'Cinzel',
          fontSize: 48,
          fontWeight: 500,
        }),
        makeDivider('Left Hairline', cx - 68, cy - 26, 38, 2, pal.accent, 0, 0.8),
        makeText('Center Connector', t.connector, cx - 26, cy - 42, 52, 34, pal.accent, {
          fontFamily: 'Great Vibes',
          fontSize: 28,
        }),
        makeDivider('Right Hairline', cx + 30, cy - 26, 38, 2, pal.accent, 0, 0.8),
        makeText('Split Initial 2', t.i2, cx + 70, cy - 58, 70, 64, pal.primary, {
          fontFamily: 'Cinzel',
          fontSize: 48,
          fontWeight: 500,
        }),
      ];

      if (!t.isInitialsOnly) {
        items.push(
          makeText(
            'Tracked Names',
            `${t.first}  ${t.connector}  ${t.second}`,
            cx - 210,
            cy + 20,
            420,
            30,
            pal.primary,
            {
              fontFamily: 'Manrope',
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: 5,
              textTransform: 'uppercase',
            }
          )
        );
      }

      if (t.subtitle) {
        items.push(
          makeText('Split Subtitle', t.subtitle, cx - 180, cy + 54, 360, 22, pal.muted, {
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 10,
            fontWeight: 500,
            letterSpacing: 3.5,
            textTransform: 'uppercase',
          })
        );
      }

      return items;
    },
  },
  {
    id: 'arched-monogram-seal',
    name: 'Arched Monogram Seal',
    fontsLabel: 'Cinzel + Great Vibes + Arch Frame',
    description: 'Bingkai lengkung wedding arch membungkus inisial & nama pasangan.',
    build: (input, pal, cw, ch) => {
      const t = resolveMonogramTokens(input);
      const cx = cw / 2;
      const cy = ch / 2;
      const items: MonogramLayoutItem[] = [
        {
          type: 'shape',
          overrides: {
            name: 'Arch Frame',
            layout: {
              desktop: { x: Math.round(cx - 105), y: Math.round(cy - 140), width: 210, height: 270, rotation: 0, visible: true },
            },
            style: shapeOutlineStyle(pal.accent, 1.5, 0, 0.65),
            props: { shapeKind: 'arch' },
          },
        },
        makeText('Arch Monogram', `${t.i1}${t.connector}${t.i2}`, cx - 95, cy - 72, 190, 74, pal.primary, {
          fontFamily: 'Cinzel',
          fontSize: 50,
          fontWeight: 500,
          letterSpacing: 4,
        }),
        makeDivider('Arch Divider', cx - 36, cy + 8, 72, 2, pal.accent, 0, 0.7),
      ];

      if (!t.isInitialsOnly) {
        items.push(
          makeText('Arch Names', `${t.first} ${t.connector} ${t.second}`, cx - 100, cy + 20, 200, 44, pal.primary, {
            fontFamily: 'Great Vibes',
            fontSize: 30,
            fontWeight: 400,
          })
        );
      }

      if (t.subtitle) {
        items.push(
          makeText('Arch Date', t.subtitle, cx - 95, cy + 76, 190, 22, pal.muted, {
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 9.5,
            fontWeight: 600,
            letterSpacing: 3,
            textTransform: 'uppercase',
          })
        );
      }

      return items;
    },
  },
  {
    id: 'modern-magazine',
    name: 'Modern Magazine Lockup',
    fontsLabel: 'Bodoni Moda + Great Vibes',
    description: 'Komposisi kontras tinggi: nama kapital asimetris dengan ampersand besar.',
    build: (input, pal, cw, ch) => {
      const t = resolveMonogramTokens(input);
      const cx = cw / 2;
      const cy = ch / 2;
      const items: MonogramLayoutItem[] = [
        makeText('Magazine Name 1', t.first, cx - 220, cy - 82, 340, 62, pal.primary, {
          fontFamily: 'Bodoni Moda',
          fontSize: 52,
          fontWeight: 600,
          letterSpacing: 4,
          textAlign: 'left',
          textTransform: 'uppercase',
        }),
        makeText('Magazine Ampersand', t.connector, cx - 50, cy - 42, 100, 96, pal.accent, {
          fontFamily: 'Great Vibes',
          fontSize: 78,
          fontWeight: 400,
          lineHeight: 1,
        }, 0.9),
        makeText('Magazine Name 2', t.second, cx - 120, cy + 12, 340, 62, pal.primary, {
          fontFamily: 'Bodoni Moda',
          fontSize: 52,
          fontWeight: 600,
          letterSpacing: 4,
          textAlign: 'right',
          textTransform: 'uppercase',
        }),
      ];

      if (t.subtitle) {
        items.push(
          makeText('Magazine Tagline', t.subtitle, cx - 190, cy + 88, 380, 24, pal.muted, {
            fontFamily: 'Hanken Grotesk',
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: 4,
            textTransform: 'uppercase',
          })
        );
      }

      return items;
    },
  },
  {
    id: 'diamond-emblem',
    name: 'Diamond Emblem',
    fontsLabel: 'Cinzel + Cormorant Garamond',
    description: 'Bingkai belah ketupat elegan dengan inisial di tengah dan nama di bawah.',
    build: (input, pal, cw, ch) => {
      const t = resolveMonogramTokens(input);
      const cx = cw / 2;
      const cy = ch / 2;
      const items: MonogramLayoutItem[] = [
        {
          type: 'shape',
          overrides: {
            name: 'Diamond Border',
            layout: {
              desktop: { x: Math.round(cx - 72), y: Math.round(cy - 102), width: 144, height: 144, rotation: 0, visible: true },
            },
            style: shapeOutlineStyle(pal.accent, 1.5, 0, 0.75),
            props: { shapeKind: 'diamond' },
          },
        },
        makeText('Diamond Initials', `${t.i1} · ${t.i2}`, cx - 72, cy - 54, 144, 52, pal.primary, {
          fontFamily: 'Cinzel',
          fontSize: 36,
          fontWeight: 500,
          letterSpacing: 3,
        }),
      ];

      if (!t.isInitialsOnly) {
        items.push(
          makeText(
            'Diamond Names',
            `${t.first} ${t.connector} ${t.second}`,
            cx - 210,
            cy + 62,
            420,
            46,
            pal.primary,
            {
              fontFamily: 'Cormorant Garamond',
              fontSize: 34,
              fontWeight: 500,
              letterSpacing: 1.5,
            }
          )
        );
      }

      if (t.subtitle) {
        items.push(
          makeText('Diamond Subtitle', t.subtitle, cx - 180, cy + 112, 360, 22, pal.muted, {
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: 3.5,
            textTransform: 'uppercase',
          })
        );
      }

      return items;
    },
  },
  {
    id: 'romantic-script-duo',
    name: 'Romantic Script Duo',
    fontsLabel: 'Great Vibes + Cormorant Small-Caps',
    description: 'Tajuk klasik di atas, nama pasangan kaligrafi besar, dan garis tipis.',
    build: (input, pal, cw, ch) => {
      const t = resolveMonogramTokens(input);
      const cx = cw / 2;
      const cy = ch / 2;
      const items: MonogramLayoutItem[] = [
        makeText(
          'Romantic Kicker',
          t.subtitle || 'THE WEDDING CELEBRATION',
          cx - 200,
          cy - 76,
          400,
          24,
          pal.accent,
          {
            fontFamily: 'Cinzel',
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: 4.5,
            textTransform: 'uppercase',
          }
        ),
        makeText(
          'Romantic Script Title',
          `${t.first} ${t.connector} ${t.second}`,
          cx - 250,
          cy - 40,
          500,
          82,
          pal.primary,
          {
            fontFamily: 'Great Vibes',
            fontSize: 64,
            fontWeight: 400,
            lineHeight: 1.1,
          }
        ),
        makeDivider('Romantic Rule', cx - 64, cy + 52, 128, 2, pal.accent, 0, 0.7),
      ];

      return items;
    },
  },
  {
    id: 'luxury-vertical-spine',
    name: 'Luxury Vertical Spine',
    fontsLabel: 'Cormorant Garamond + Plus Jakarta Sans',
    description: 'Susunan inisial vertikal simetris dengan aksen garis untuk cover minimalis.',
    build: (input, pal, cw, ch) => {
      const t = resolveMonogramTokens(input);
      const cx = cw / 2;
      const cy = ch / 2;
      const items: MonogramLayoutItem[] = [
        makeText('Spine Top Initial', t.i1, cx - 55, cy - 136, 110, 82, pal.primary, {
          fontFamily: 'Cormorant Garamond',
          fontSize: 74,
          fontWeight: 400,
          lineHeight: 1,
        }),
        makeDivider('Spine Line Top', cx - 22, cy - 48, 44, 2, pal.accent, 0, 0.75),
        makeText('Spine Ampersand', t.connector, cx - 40, cy - 38, 80, 38, pal.accent, {
          fontFamily: 'Great Vibes',
          fontSize: 32,
        }),
        makeDivider('Spine Line Bottom', cx - 22, cy + 8, 44, 2, pal.accent, 0, 0.75),
        makeText('Spine Bottom Initial', t.i2, cx - 55, cy + 16, 110, 82, pal.primary, {
          fontFamily: 'Cormorant Garamond',
          fontSize: 74,
          fontWeight: 400,
          lineHeight: 1,
        }),
      ];

      if (!t.isInitialsOnly) {
        items.push(
          makeText(
            'Spine Names',
            `${t.first} ${t.connector} ${t.second}`,
            cx - 200,
            cy + 108,
            400,
            26,
            pal.muted,
            {
              fontFamily: 'Plus Jakarta Sans',
              fontSize: 12,
              fontWeight: 600,
              letterSpacing: 4,
              textTransform: 'uppercase',
            }
          )
        );
      }

      return items;
    },
  },
];
