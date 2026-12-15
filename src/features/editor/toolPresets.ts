import type { CanvasComponent, ComponentType, ThemeConfig } from '../../core/document/schema';

export interface ToolPresetItem {
  id: string;
  label: string;
  description?: string;
  /** Visual preview kind for rich thumbnails in the picker drawer */
  previewKind?: 'shape' | 'icon' | 'divider' | 'text' | 'button' | 'card';
  shapeKind?: string;
  iconName?: string;
  dividerVariant?: string;
  sampleText?: string;
  overrides: Partial<CanvasComponent>;
}

export interface ToolCatalogGroup {
  type: ComponentType;
  title: string;
  subtitle: string;
  layout: 'grid-3' | 'grid-2' | 'list';
  presets: ToolPresetItem[];
}

export const SHAPE_SVG_PATHS: Record<string, string> = {
  triangle: 'M 50 6 L 94 92 L 6 92 Z',
  diamond: 'M 50 4 L 96 50 L 50 96 L 4 50 Z',
  pentagon: 'M 50 5 L 95 38 L 78 92 L 22 92 L 5 38 Z',
  hexagon: 'M 26 8 L 74 8 L 96 50 L 74 92 L 26 92 L 4 50 Z',
  octagon: 'M 30 6 L 70 6 L 94 30 L 94 70 L 70 94 L 30 94 L 6 70 L 6 30 Z',
  star: 'M 50 5 L 62 36 L 95 38 L 69 59 L 78 92 L 50 73 L 22 92 L 31 59 L 5 38 L 38 36 Z',
  heart:
    'M 50 88 C 47 85 10 60 10 34 C 10 18 22 8 36 8 C 44 8 48 13 50 18 C 52 13 56 8 64 8 C 78 8 90 18 90 34 C 90 60 53 85 50 88 Z',
  blob: 'M 55 8 C 74 10 92 24 92 46 C 92 69 78 90 54 92 C 30 94 10 78 8 54 C 6 30 22 14 40 9 C 45 8 50 8 55 8 Z',
  ribbon: 'M 6 22 L 94 22 L 84 50 L 94 78 L 6 78 L 16 50 Z',
};

const baseStyle = (
  theme: ThemeConfig,
  patch: Partial<CanvasComponent['style']>
): CanvasComponent['style'] => ({
  color: theme.textColor,
  borderWidth: 0,
  borderStyle: 'solid',
  borderRadius: 0,
  opacity: 1,
  padding: 0,
  objectFit: 'cover',
  objectPosition: 'center',
  imageMask: 'none',
  ...patch,
});

export function getToolCatalog(type: ComponentType, theme: ThemeConfig): ToolCatalogGroup {
  switch (type) {
    case 'shape':
      return {
        type: 'shape',
        title: 'Shapes',
        subtitle: 'Pilih bentuk geometris & dekoratif untuk dimasukkan ke canvas.',
        layout: 'grid-3',
        presets: [
          {
            id: 'shape-rect',
            label: 'Rectangle',
            previewKind: 'shape',
            shapeKind: 'rectangle',
            overrides: {
              name: 'Rectangle',
              layout: { desktop: { x: 260, y: 180, width: 220, height: 140, rotation: 0, visible: true } },
              style: baseStyle(theme, { backgroundColor: theme.secondaryColor, borderRadius: 0 }),
              props: { shapeKind: 'rectangle' },
            },
          },
          {
            id: 'shape-rounded',
            label: 'Rounded',
            previewKind: 'shape',
            shapeKind: 'rounded',
            overrides: {
              name: 'Rounded Box',
              layout: { desktop: { x: 260, y: 180, width: 220, height: 140, rotation: 0, visible: true } },
              style: baseStyle(theme, { backgroundColor: theme.secondaryColor, borderRadius: 20 }),
              props: { shapeKind: 'rounded' },
            },
          },
          {
            id: 'shape-pill',
            label: 'Pill',
            previewKind: 'shape',
            shapeKind: 'pill',
            overrides: {
              name: 'Pill Shape',
              layout: { desktop: { x: 260, y: 200, width: 240, height: 72, rotation: 0, visible: true } },
              style: baseStyle(theme, { backgroundColor: theme.secondaryColor, borderRadius: 999 }),
              props: { shapeKind: 'pill' },
            },
          },
          {
            id: 'shape-circle',
            label: 'Circle',
            previewKind: 'shape',
            shapeKind: 'circle',
            overrides: {
              name: 'Circle',
              layout: { desktop: { x: 300, y: 180, width: 160, height: 160, rotation: 0, visible: true } },
              style: baseStyle(theme, { backgroundColor: theme.secondaryColor, borderRadius: 999 }),
              props: { shapeKind: 'circle' },
            },
          },
          {
            id: 'shape-oval',
            label: 'Oval',
            previewKind: 'shape',
            shapeKind: 'oval',
            overrides: {
              name: 'Oval',
              layout: { desktop: { x: 260, y: 190, width: 240, height: 140, rotation: 0, visible: true } },
              style: baseStyle(theme, { backgroundColor: theme.secondaryColor, borderRadius: 999 }),
              props: { shapeKind: 'oval' },
            },
          },
          {
            id: 'shape-arch',
            label: 'Arch',
            previewKind: 'shape',
            shapeKind: 'arch',
            overrides: {
              name: 'Wedding Arch',
              layout: { desktop: { x: 290, y: 150, width: 180, height: 240, rotation: 0, visible: true } },
              style: baseStyle(theme, { backgroundColor: theme.secondaryColor }),
              props: { shapeKind: 'arch' },
            },
          },
          {
            id: 'shape-triangle',
            label: 'Triangle',
            previewKind: 'shape',
            shapeKind: 'triangle',
            overrides: {
              name: 'Triangle',
              layout: { desktop: { x: 300, y: 180, width: 170, height: 160, rotation: 0, visible: true } },
              style: baseStyle(theme, { backgroundColor: theme.secondaryColor }),
              props: { shapeKind: 'triangle' },
            },
          },
          {
            id: 'shape-diamond',
            label: 'Diamond',
            previewKind: 'shape',
            shapeKind: 'diamond',
            overrides: {
              name: 'Diamond',
              layout: { desktop: { x: 300, y: 180, width: 160, height: 160, rotation: 0, visible: true } },
              style: baseStyle(theme, { backgroundColor: theme.secondaryColor }),
              props: { shapeKind: 'diamond' },
            },
          },
          {
            id: 'shape-pentagon',
            label: 'Pentagon',
            previewKind: 'shape',
            shapeKind: 'pentagon',
            overrides: {
              name: 'Pentagon',
              layout: { desktop: { x: 300, y: 180, width: 160, height: 160, rotation: 0, visible: true } },
              style: baseStyle(theme, { backgroundColor: theme.secondaryColor }),
              props: { shapeKind: 'pentagon' },
            },
          },
          {
            id: 'shape-hexagon',
            label: 'Hexagon',
            previewKind: 'shape',
            shapeKind: 'hexagon',
            overrides: {
              name: 'Hexagon',
              layout: { desktop: { x: 300, y: 180, width: 170, height: 150, rotation: 0, visible: true } },
              style: baseStyle(theme, { backgroundColor: theme.secondaryColor }),
              props: { shapeKind: 'hexagon' },
            },
          },
          {
            id: 'shape-octagon',
            label: 'Octagon',
            previewKind: 'shape',
            shapeKind: 'octagon',
            overrides: {
              name: 'Octagon',
              layout: { desktop: { x: 300, y: 180, width: 160, height: 160, rotation: 0, visible: true } },
              style: baseStyle(theme, { backgroundColor: theme.secondaryColor }),
              props: { shapeKind: 'octagon' },
            },
          },
          {
            id: 'shape-star',
            label: 'Star',
            previewKind: 'shape',
            shapeKind: 'star',
            overrides: {
              name: 'Star',
              layout: { desktop: { x: 300, y: 180, width: 150, height: 150, rotation: 0, visible: true } },
              style: baseStyle(theme, { backgroundColor: theme.accentColor }),
              props: { shapeKind: 'star' },
            },
          },
          {
            id: 'shape-heart',
            label: 'Heart',
            previewKind: 'shape',
            shapeKind: 'heart',
            overrides: {
              name: 'Heart',
              layout: { desktop: { x: 300, y: 180, width: 150, height: 140, rotation: 0, visible: true } },
              style: baseStyle(theme, { backgroundColor: theme.primaryColor }),
              props: { shapeKind: 'heart' },
            },
          },
          {
            id: 'shape-blob',
            label: 'Organic',
            previewKind: 'shape',
            shapeKind: 'blob',
            overrides: {
              name: 'Organic Blob',
              layout: { desktop: { x: 280, y: 170, width: 190, height: 180, rotation: 0, visible: true } },
              style: baseStyle(theme, { backgroundColor: theme.secondaryColor }),
              props: { shapeKind: 'blob' },
            },
          },
          {
            id: 'shape-frame',
            label: 'Outline',
            previewKind: 'shape',
            shapeKind: 'frame-outline',
            overrides: {
              name: 'Outline Frame',
              layout: { desktop: { x: 240, y: 150, width: 260, height: 320, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                backgroundColor: 'transparent',
                borderColor: theme.primaryColor,
                borderWidth: 2,
                borderStyle: 'solid',
                borderRadius: 12,
              }),
              props: { shapeKind: 'rectangle' },
            },
          },
          {
            id: 'shape-ribbon',
            label: 'Ribbon',
            previewKind: 'shape',
            shapeKind: 'ribbon',
            overrides: {
              name: 'Ribbon Banner',
              layout: { desktop: { x: 220, y: 200, width: 280, height: 74, rotation: 0, visible: true } },
              style: baseStyle(theme, { backgroundColor: theme.primaryColor }),
              props: { shapeKind: 'ribbon' },
            },
          },
        ],
      };

    case 'text':
      return {
        type: 'text',
        title: 'Text Styles',
        subtitle: 'Pilih gaya tipografi atau sapaan personal tamu.',
        layout: 'list',
        presets: [
          {
            id: 'text-heading',
            label: 'Display Heading',
            description: 'Judul besar untuk nama pasangan atau acara',
            previewKind: 'text',
            sampleText: 'Alya & Rafi',
            overrides: {
              name: 'Display Heading',
              layout: { desktop: { x: 200, y: 140, width: 460, height: 84, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.textColor,
                padding: 8,
                typography: {
                  fontFamily: theme.headingFont,
                  fontSize: 48,
                  mobileFontSize: 34,
                  fontWeight: 600,
                  lineHeight: 1.15,
                  letterSpacing: 0,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'Alya & Rafi' },
            },
          },
          {
            id: 'text-subheading',
            label: 'Subheading',
            description: 'Teks pembuka / keterangan singkat',
            previewKind: 'text',
            sampleText: 'THE WEDDING CELEBRATION',
            overrides: {
              name: 'Subheading',
              layout: { desktop: { x: 220, y: 120, width: 420, height: 48, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.primaryColor,
                padding: 6,
                typography: {
                  fontFamily: theme.bodyFont,
                  fontSize: 14,
                  mobileFontSize: 12,
                  fontWeight: 600,
                  lineHeight: 1.4,
                  letterSpacing: 3,
                  textAlign: 'center',
                  textTransform: 'uppercase',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'The Wedding Celebration' },
            },
          },
          {
            id: 'text-body',
            label: 'Body Paragraph',
            description: 'Paragraf undangan atau doa restu',
            previewKind: 'text',
            sampleText: 'With gratitude and joy, we invite you to celebrate with us.',
            overrides: {
              name: 'Body Paragraph',
              layout: { desktop: { x: 200, y: 220, width: 460, height: 96, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.textColor,
                padding: 8,
                typography: {
                  fontFamily: theme.bodyFont,
                  fontSize: 16,
                  mobileFontSize: 14,
                  fontWeight: 400,
                  lineHeight: 1.65,
                  letterSpacing: 0,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: {
                text: 'Dengan memohon rahmat dan ridho Tuhan Yang Maha Esa, kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri acara kami.',
              },
            },
          },
          {
            id: 'text-guest',
            label: 'Sapaan Tamu Dinamis',
            description: 'Otomatis menampilkan nama tamu dari link /g/token',
            previewKind: 'text',
            sampleText: 'Kepada Yth. {{guest.name}}',
            overrides: {
              name: 'Guest Greeting',
              layout: { desktop: { x: 210, y: 180, width: 440, height: 64, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.textColor,
                padding: 8,
                typography: {
                  fontFamily: theme.headingFont,
                  fontSize: 28,
                  mobileFontSize: 22,
                  fontWeight: 600,
                  lineHeight: 1.25,
                  letterSpacing: 0,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'Kepada Yth. {{guest.name}}' },
            },
          },
          {
            id: 'text-monogram',
            label: 'Monogram / Inisial',
            description: 'Inisial elegan untuk cover undangan',
            previewKind: 'text',
            sampleText: 'A & R',
            overrides: {
              name: 'Monogram',
              layout: { desktop: { x: 320, y: 120, width: 200, height: 90, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.primaryColor,
                padding: 4,
                typography: {
                  fontFamily: theme.headingFont,
                  fontSize: 56,
                  mobileFontSize: 42,
                  fontWeight: 400,
                  lineHeight: 1.1,
                  letterSpacing: 4,
                  textAlign: 'center',
                  textTransform: 'uppercase',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'A & R' },
            },
          },
          {
            id: 'text-script-calligraphy',
            label: 'Script Calligraphy',
            description: 'Gaya kaligrafi sambung romantis untuk nama pasangan',
            previewKind: 'text',
            sampleText: 'Alya & Rafi',
            overrides: {
              name: 'Script Calligraphy',
              layout: { desktop: { x: 180, y: 140, width: 520, height: 96, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.textColor,
                padding: 6,
                typography: {
                  fontFamily: 'Great Vibes',
                  fontSize: 68,
                  mobileFontSize: 44,
                  fontWeight: 400,
                  lineHeight: 1.15,
                  letterSpacing: 1,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'Alya & Rafi' },
            },
          },
          {
            id: 'text-date-venue',
            label: 'Tanggal & Lokasi',
            description: 'Baris tanggal dan tempat acara dengan tracking lebar',
            previewKind: 'text',
            sampleText: 'SABTU, 24 OKTOBER 2026 • BALI',
            overrides: {
              name: 'Tanggal & Lokasi',
              layout: { desktop: { x: 180, y: 210, width: 520, height: 42, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.primaryColor,
                padding: 4,
                typography: {
                  fontFamily: 'Cinzel',
                  fontSize: 15,
                  mobileFontSize: 12,
                  fontWeight: 600,
                  lineHeight: 1.4,
                  letterSpacing: 3,
                  textAlign: 'center',
                  textTransform: 'uppercase',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'Sabtu, 24 Oktober 2026 • Bali' },
            },
          },
          {
            id: 'text-guest-formal',
            label: 'Sapaan Tamu Formal',
            description: 'Sapaan resmi dinamis lengkap dengan "di Tempat"',
            previewKind: 'text',
            sampleText: 'Kepada Yth. Bapak/Ibu/Saudara/i {{guest.name}}',
            overrides: {
              name: 'Sapaan Tamu Formal',
              layout: { desktop: { x: 180, y: 180, width: 520, height: 86, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.textColor,
                padding: 8,
                typography: {
                  fontFamily: theme.headingFont,
                  fontSize: 22,
                  mobileFontSize: 17,
                  fontWeight: 600,
                  lineHeight: 1.45,
                  letterSpacing: 0,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'Kepada Yth. Bapak/Ibu/Saudara/i\n{{guest.name}}\ndi Tempat' },
            },
          },
          {
            id: 'text-guest-english',
            label: 'English Guest Greeting',
            description: 'Dynamic guest greeting in English for /g/token links',
            previewKind: 'text',
            sampleText: 'Dear {{guest.name}}',
            overrides: {
              name: 'English Guest Greeting',
              layout: { desktop: { x: 220, y: 180, width: 440, height: 56, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.primaryColor,
                padding: 6,
                typography: {
                  fontFamily: theme.headingFont,
                  fontSize: 28,
                  mobileFontSize: 21,
                  fontWeight: 500,
                  lineHeight: 1.3,
                  letterSpacing: 0.5,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'Dear {{guest.name}}' },
            },
          },
          {
            id: 'text-salam-semua',
            label: 'Semua Salam Sekaligus',
            description: 'Salam lintas agama lengkap (Islam, Kristen, Katolik, Hindu, Buddha, Konghucu)',
            previewKind: 'text',
            sampleText: 'Assalamu’alaikum Wr. Wb. • Salam Sejahtera • Shalom • Om Swastiastu • Namo Buddhaya • Salam Kebajikan',
            overrides: {
              name: 'Semua Salam Sekaligus',
              layout: { desktop: { x: 140, y: 140, width: 620, height: 96, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.primaryColor,
                padding: 8,
                typography: {
                  fontFamily: theme.headingFont,
                  fontSize: 20,
                  mobileFontSize: 15,
                  fontWeight: 600,
                  lineHeight: 1.55,
                  letterSpacing: 0.4,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: {
                text: 'Assalamu’alaikum Warahmatullahi Wabarakatuh\nSalam Sejahtera bagi Kita Semua • Shalom\nOm Swastiastu • Namo Buddhaya • Salam Kebajikan',
              },
            },
          },
          {
            id: 'text-salam-nusantara',
            label: 'Salam Nusantara Ringkas',
            description: 'Gabungan salam ringkas untuk acara umum / corporate',
            previewKind: 'text',
            sampleText: 'Assalamu’alaikum Wr. Wb. • Salam Sejahtera • Om Swastiastu',
            overrides: {
              name: 'Salam Nusantara Ringkas',
              layout: { desktop: { x: 160, y: 150, width: 580, height: 54, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.textColor,
                padding: 6,
                typography: {
                  fontFamily: theme.bodyFont,
                  fontSize: 15,
                  mobileFontSize: 12,
                  fontWeight: 600,
                  lineHeight: 1.5,
                  letterSpacing: 0.5,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: {
                text: 'Assalamu’alaikum Wr. Wb.  •  Salam Sejahtera  •  Om Swastiastu',
              },
            },
          },
          {
            id: 'text-salam-hangat',
            label: 'Salam Biasa / Hangat',
            description: 'Pembuka santai, hangat, dan universal untuk semua acara',
            previewKind: 'text',
            sampleText: 'Salam Hangat & Penuh Kebahagiaan',
            overrides: {
              name: 'Salam Hangat',
              layout: { desktop: { x: 200, y: 150, width: 480, height: 52, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.primaryColor,
                padding: 6,
                typography: {
                  fontFamily: theme.headingFont,
                  fontSize: 26,
                  mobileFontSize: 20,
                  fontWeight: 600,
                  lineHeight: 1.3,
                  letterSpacing: 0.5,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'Salam Hangat & Penuh Kebahagiaan' },
            },
          },
          {
            id: 'text-salam-sejahtera',
            label: 'Salam Sejahtera',
            description: 'Salam formal umum & Kristiani',
            previewKind: 'text',
            sampleText: 'Salam Sejahtera bagi Kita Semua',
            overrides: {
              name: 'Salam Sejahtera',
              layout: { desktop: { x: 200, y: 150, width: 480, height: 52, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.textColor,
                padding: 6,
                typography: {
                  fontFamily: theme.headingFont,
                  fontSize: 25,
                  mobileFontSize: 19,
                  fontWeight: 600,
                  lineHeight: 1.35,
                  letterSpacing: 0.3,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'Salam Sejahtera bagi Kita Semua' },
            },
          },
          {
            id: 'text-salam-shalom',
            label: 'Shalom (Kristiani / Katolik)',
            description: 'Salam pembuka undangan pemberkatan nikah',
            previewKind: 'text',
            sampleText: 'Shalom, Kasih Karunia & Damai Sejahtera',
            overrides: {
              name: 'Salam Shalom',
              layout: { desktop: { x: 180, y: 150, width: 520, height: 54, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.primaryColor,
                padding: 6,
                typography: {
                  fontFamily: theme.headingFont,
                  fontSize: 26,
                  mobileFontSize: 20,
                  fontWeight: 600,
                  lineHeight: 1.35,
                  letterSpacing: 0.3,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'Shalom, Kasih Karunia & Damai Sejahtera' },
            },
          },
          {
            id: 'text-salam-om-swastiastu',
            label: 'Om Swastiastu (Hindu)',
            description: 'Salam pembuka tradisi Bali / Hindu',
            previewKind: 'text',
            sampleText: 'Om Swastiastu',
            overrides: {
              name: 'Om Swastiastu',
              layout: { desktop: { x: 220, y: 140, width: 440, height: 60, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.primaryColor,
                padding: 6,
                typography: {
                  fontFamily: theme.headingFont,
                  fontSize: 32,
                  mobileFontSize: 24,
                  fontWeight: 600,
                  lineHeight: 1.25,
                  letterSpacing: 1,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'Om Swastiastu' },
            },
          },
          {
            id: 'text-salam-namo-buddhaya',
            label: 'Namo Buddhaya (Buddha)',
            description: 'Salam pembuka tradisi Buddhis',
            previewKind: 'text',
            sampleText: 'Namo Buddhaya',
            overrides: {
              name: 'Namo Buddhaya',
              layout: { desktop: { x: 220, y: 140, width: 440, height: 60, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.primaryColor,
                padding: 6,
                typography: {
                  fontFamily: theme.headingFont,
                  fontSize: 32,
                  mobileFontSize: 24,
                  fontWeight: 600,
                  lineHeight: 1.25,
                  letterSpacing: 1,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'Namo Buddhaya' },
            },
          },
          {
            id: 'text-salam-kebajikan',
            label: 'Salam Kebajikan (Konghucu)',
            description: 'Wei De Dong Tian — Salam Kebajikan',
            previewKind: 'text',
            sampleText: 'Wei De Dong Tian • Salam Kebajikan',
            overrides: {
              name: 'Salam Kebajikan',
              layout: { desktop: { x: 200, y: 150, width: 480, height: 54, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.primaryColor,
                padding: 6,
                typography: {
                  fontFamily: theme.headingFont,
                  fontSize: 25,
                  mobileFontSize: 19,
                  fontWeight: 600,
                  lineHeight: 1.35,
                  letterSpacing: 0.5,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'Wei De Dong Tian • Salam Kebajikan' },
            },
          },
          {
            id: 'text-arab-basmalah',
            label: 'Basmalah (Bahasa Arab)',
            description: 'Kaligrafi Arab Bismillahirrahmanirrahim dengan font Amiri',
            previewKind: 'text',
            sampleText: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
            overrides: {
              name: 'Basmalah Arab',
              layout: { desktop: { x: 180, y: 120, width: 520, height: 74, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.primaryColor,
                padding: 6,
                typography: {
                  fontFamily: 'Amiri',
                  fontSize: 36,
                  mobileFontSize: 26,
                  fontWeight: 700,
                  lineHeight: 1.5,
                  letterSpacing: 0,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ' },
            },
          },
          {
            id: 'text-arab-salam',
            label: 'Assalamu’alaikum (Bahasa Arab)',
            description: 'Tulisan Arab lengkap Assalamu’alaikum Warahmatullahi Wabarakatuh',
            previewKind: 'text',
            sampleText: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ',
            overrides: {
              name: 'Assalamualaikum Arab',
              layout: { desktop: { x: 150, y: 140, width: 580, height: 74, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.textColor,
                padding: 6,
                typography: {
                  fontFamily: 'Amiri',
                  fontSize: 32,
                  mobileFontSize: 23,
                  fontWeight: 700,
                  lineHeight: 1.5,
                  letterSpacing: 0,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ' },
            },
          },
          {
            id: 'text-salam-islam-latin',
            label: 'Assalamu’alaikum (Latin)',
            description: 'Salam pembuka Islami huruf Latin elegan',
            previewKind: 'text',
            sampleText: 'Assalamu’alaikum Warahmatullahi Wabarakatuh',
            overrides: {
              name: 'Assalamualaikum Latin',
              layout: { desktop: { x: 160, y: 150, width: 560, height: 56, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.primaryColor,
                padding: 6,
                typography: {
                  fontFamily: theme.headingFont,
                  fontSize: 26,
                  mobileFontSize: 19,
                  fontWeight: 600,
                  lineHeight: 1.35,
                  letterSpacing: 0.3,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'Assalamu’alaikum Warahmatullahi Wabarakatuh' },
            },
          },
          {
            id: 'text-arab-doa-pengantin',
            label: 'Doa Pengantin (Bahasa Arab)',
            description: 'Barakallahu laka wa baraka ‘alaika wa jama’a bainakuma fi khair',
            previewKind: 'text',
            sampleText: 'بَارَكَ اللَّهُ لَكَ وَبَارَكَ عَلَيْكَ وَجَمَعَ بَيْنَكُمَا فِي خَيْرٍ',
            overrides: {
              name: 'Doa Pengantin Arab',
              layout: { desktop: { x: 130, y: 160, width: 620, height: 112, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.textColor,
                padding: 8,
                typography: {
                  fontFamily: 'Amiri',
                  fontSize: 28,
                  mobileFontSize: 21,
                  fontWeight: 400,
                  lineHeight: 1.65,
                  letterSpacing: 0,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: {
                text: 'بَارَكَ اللَّهُ لَكَ وَبَارَكَ عَلَيْكَ وَجَمَعَ بَيْنَكُمَا فِي خَيْرٍ\n“Semoga Allah memberkahimu di waktu bahagia dan susah, serta menyatukan kalian berdua dalam kebaikan.”',
              },
            },
          },
          {
            id: 'text-ayat-arrum',
            label: 'Kutipan QS. Ar-Rum: 21',
            description: 'Ayat suci tentang sakinah, mawaddah, warahmah',
            previewKind: 'text',
            sampleText: '“Dan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan pasangan...” (QS. Ar-Rum: 21)',
            overrides: {
              name: 'QS. Ar-Rum 21',
              layout: { desktop: { x: 150, y: 180, width: 580, height: 130, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.textColor,
                padding: 10,
                typography: {
                  fontFamily: theme.headingFont,
                  fontSize: 18,
                  mobileFontSize: 14,
                  fontWeight: 400,
                  lineHeight: 1.65,
                  letterSpacing: 0.2,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: {
                text: '“Dan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan untukmu pasangan-pasangan dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang.”\n— QS. Ar-Rum: 21',
              },
            },
          },
          {
            id: 'text-quote-romantis',
            label: 'Kutipan Romantis (Quote)',
            description: 'Quote puitis untuk halaman kisah cinta atau penutup',
            previewKind: 'text',
            sampleText: '“Two souls with but a single thought, two hearts that beat as one.”',
            overrides: {
              name: 'Romantic Quote',
              layout: { desktop: { x: 170, y: 190, width: 540, height: 92, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.textColor,
                padding: 8,
                typography: {
                  fontFamily: 'Cormorant Garamond',
                  fontSize: 24,
                  mobileFontSize: 18,
                  fontWeight: 500,
                  lineHeight: 1.5,
                  letterSpacing: 0.3,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: {
                text: '“Two souls with but a single thought, two hearts that beat as one.”',
              },
            },
          },
          {
            id: 'text-penutup-terima-kasih',
            label: 'Penutup & Terima Kasih',
            description: 'Kalimat penutup sopan di akhir undangan',
            previewKind: 'text',
            sampleText: 'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir...',
            overrides: {
              name: 'Penutup & Terima Kasih',
              layout: { desktop: { x: 160, y: 200, width: 560, height: 110, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.textColor,
                padding: 8,
                typography: {
                  fontFamily: theme.bodyFont,
                  fontSize: 15,
                  mobileFontSize: 13,
                  fontWeight: 400,
                  lineHeight: 1.65,
                  letterSpacing: 0,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: {
                text: 'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu. Atas kehadiran serta doa restunya, kami ucapkan terima kasih.',
              },
            },
          },
          {
            id: 'text-wassalam',
            label: 'Wassalamu’alaikum (Penutup)',
            description: 'Salam penutup Islami di bagian akhir undangan',
            previewKind: 'text',
            sampleText: 'Wassalamu’alaikum Warahmatullahi Wabarakatuh',
            overrides: {
              name: 'Wassalamualaikum',
              layout: { desktop: { x: 160, y: 220, width: 560, height: 54, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.primaryColor,
                padding: 6,
                typography: {
                  fontFamily: theme.headingFont,
                  fontSize: 25,
                  mobileFontSize: 18,
                  fontWeight: 600,
                  lineHeight: 1.35,
                  letterSpacing: 0.3,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'Wassalamu’alaikum Warahmatullahi Wabarakatuh' },
            },
          },
          {
            id: 'text-hormat-kami',
            label: 'Kami yang Berbahagia',
            description: 'Penutup nama keluarga besar mempelai',
            previewKind: 'text',
            sampleText: 'Kami yang berbahagia,\nKeluarga Besar Kedua Mempelai',
            overrides: {
              name: 'Kami yang Berbahagia',
              layout: { desktop: { x: 200, y: 220, width: 480, height: 74, rotation: 0, visible: true } },
              style: baseStyle(theme, {
                color: theme.textColor,
                padding: 6,
                typography: {
                  fontFamily: theme.headingFont,
                  fontSize: 22,
                  mobileFontSize: 17,
                  fontWeight: 500,
                  lineHeight: 1.45,
                  letterSpacing: 0.3,
                  textAlign: 'center',
                  textTransform: 'none',
                  textDecoration: 'none',
                },
              }),
              props: { text: 'Kami yang berbahagia,\nKeluarga Besar Kedua Mempelai' },
            },
          },
        ],
      };

    case 'image':
      return {
        type: 'image',
        title: 'Image Frames',
        subtitle: 'Pilih bingkai & masking foto untuk canvas.',
        layout: 'grid-2',
        presets: [
          {
            id: 'img-rect',
            label: 'Full Frame',
            description: 'Foto persegi panjang standar',
            overrides: {
              name: 'Image',
              style: baseStyle(theme, { borderRadius: 0, imageMask: 'none' }),
            },
          },
          {
            id: 'img-rounded',
            label: 'Rounded Card',
            description: 'Sudut melengkung lembut',
            overrides: {
              name: 'Rounded Photo',
              style: baseStyle(theme, { borderRadius: 18, imageMask: 'none', boxShadow: '0 10px 28px rgba(0,0,0,0.08)' }),
            },
          },
          {
            id: 'img-arch',
            label: 'Wedding Arch',
            description: 'Bingkai lengkung elegan',
            overrides: {
              name: 'Arch Photo',
              layout: { desktop: { x: 300, y: 130, width: 260, height: 340, rotation: 0, visible: true } },
              style: baseStyle(theme, { imageMask: 'arch' }),
            },
          },
          {
            id: 'img-circle',
            label: 'Circle Portrait',
            description: 'Potret bulat untuk profil',
            overrides: {
              name: 'Circle Photo',
              layout: { desktop: { x: 310, y: 160, width: 220, height: 220, rotation: 0, visible: true } },
              style: baseStyle(theme, { imageMask: 'circle' }),
            },
          },
          {
            id: 'img-polaroid',
            label: 'Framed Border',
            description: 'Foto dengan frame putih klasik',
            overrides: {
              name: 'Framed Photo',
              style: baseStyle(theme, {
                backgroundColor: '#ffffff',
                borderColor: '#e5e0d8',
                borderWidth: 1,
                borderRadius: 6,
                padding: 12,
                boxShadow: '0 12px 30px rgba(0,0,0,0.1)',
              }),
            },
          },
          {
            id: 'img-diamond',
            label: 'Diamond Mask',
            description: 'Potongan foto belah ketupat',
            overrides: {
              name: 'Diamond Photo',
              layout: { desktop: { x: 310, y: 160, width: 220, height: 220, rotation: 0, visible: true } },
              style: baseStyle(theme, { imageMask: 'diamond' }),
            },
          },
        ],
      };

    case 'button':
      return {
        type: 'button',
        title: 'Buttons & CTAs',
        subtitle: 'Pilih gaya tombol aksi undangan.',
        layout: 'list',
        presets: [
          {
            id: 'btn-primary',
            label: 'Solid Primary',
            previewKind: 'button',
            overrides: {
              name: 'Primary Button',
              style: baseStyle(theme, {
                backgroundColor: theme.primaryColor,
                color: '#ffffff',
                borderRadius: 999,
                padding: 10,
              }),
              props: { label: 'Buka Undangan', href: '#rsvp' },
            },
          },
          {
            id: 'btn-outline',
            label: 'Outline Minimal',
            previewKind: 'button',
            overrides: {
              name: 'Outline Button',
              style: baseStyle(theme, {
                backgroundColor: 'transparent',
                color: theme.primaryColor,
                borderColor: theme.primaryColor,
                borderWidth: 1.5,
                borderRadius: 999,
                padding: 10,
              }),
              props: { label: 'Konfirmasi RSVP', href: '#rsvp' },
            },
          },
          {
            id: 'btn-square',
            label: 'Editorial Square',
            previewKind: 'button',
            overrides: {
              name: 'Square Button',
              style: baseStyle(theme, {
                backgroundColor: theme.textColor,
                color: '#ffffff',
                borderRadius: 6,
                padding: 10,
              }),
              props: { label: 'Lihat Lokasi', href: 'https://maps.google.com' },
            },
          },
          {
            id: 'btn-soft',
            label: 'Soft Accent Pill',
            previewKind: 'button',
            overrides: {
              name: 'Soft Pill Button',
              style: baseStyle(theme, {
                backgroundColor: theme.secondaryColor,
                color: theme.textColor,
                borderRadius: 999,
                padding: 10,
              }),
              props: { label: 'Kirim Ucapan', href: '#rsvp' },
            },
          },
        ],
      };

    case 'divider':
      return {
        type: 'divider',
        title: 'Dividers',
        subtitle: 'Pilih garis pemisah antar bagian.',
        layout: 'list',
        presets: [
          {
            id: 'div-line',
            label: 'Hairline',
            previewKind: 'divider',
            dividerVariant: 'line',
            overrides: { name: 'Hairline Divider', props: { variant: 'line' } },
          },
          {
            id: 'div-ornament',
            label: 'Ornament Sparkle',
            previewKind: 'divider',
            dividerVariant: 'ornament',
            overrides: { name: 'Ornament Divider', props: { variant: 'ornament' } },
          },
          {
            id: 'div-dotted',
            label: 'Dotted Line',
            previewKind: 'divider',
            dividerVariant: 'dotted',
            overrides: { name: 'Dotted Divider', props: { variant: 'dotted' } },
          },
          {
            id: 'div-double',
            label: 'Double Rule',
            previewKind: 'divider',
            dividerVariant: 'double',
            overrides: { name: 'Double Divider', props: { variant: 'double' } },
          },
          {
            id: 'div-thick',
            label: 'Accent Bar',
            previewKind: 'divider',
            dividerVariant: 'thick',
            overrides: { name: 'Accent Bar', props: { variant: 'thick' } },
          },
        ],
      };

    case 'icon':
      return {
        type: 'icon',
        title: 'Icons',
        subtitle: 'Pilih ikon dekoratif untuk undangan.',
        layout: 'grid-3',
        presets: [
          { id: 'ico-sparkles', label: 'Sparkles', previewKind: 'icon', iconName: 'sparkles', overrides: { name: 'Sparkles Icon', props: { iconName: 'sparkles', strokeWidth: 1.5 } } },
          { id: 'ico-heart', label: 'Heart', previewKind: 'icon', iconName: 'heart', overrides: { name: 'Heart Icon', props: { iconName: 'heart', strokeWidth: 1.5 } } },
          { id: 'ico-calendar', label: 'Calendar', previewKind: 'icon', iconName: 'calendar', overrides: { name: 'Calendar Icon', props: { iconName: 'calendar', strokeWidth: 1.5 } } },
          { id: 'ico-map', label: 'Location', previewKind: 'icon', iconName: 'map-pin', overrides: { name: 'Location Icon', props: { iconName: 'map-pin', strokeWidth: 1.5 } } },
          { id: 'ico-music', label: 'Music', previewKind: 'icon', iconName: 'music', overrides: { name: 'Music Icon', props: { iconName: 'music', strokeWidth: 1.5 } } },
          { id: 'ico-gift', label: 'Gift', previewKind: 'icon', iconName: 'gift', overrides: { name: 'Gift Icon', props: { iconName: 'gift', strokeWidth: 1.5 } } },
          { id: 'ico-star', label: 'Star', previewKind: 'icon', iconName: 'star', overrides: { name: 'Star Icon', props: { iconName: 'star', strokeWidth: 1.5 } } },
          { id: 'ico-flower', label: 'Flower', previewKind: 'icon', iconName: 'flower', overrides: { name: 'Flower Icon', props: { iconName: 'flower', strokeWidth: 1.5 } } },
          { id: 'ico-crown', label: 'Crown', previewKind: 'icon', iconName: 'crown', overrides: { name: 'Crown Icon', props: { iconName: 'crown', strokeWidth: 1.5 } } },
          { id: 'ico-award', label: 'Award', previewKind: 'icon', iconName: 'award', overrides: { name: 'Award Icon', props: { iconName: 'award', strokeWidth: 1.5 } } },
          { id: 'ico-mail', label: 'Mail', previewKind: 'icon', iconName: 'mail', overrides: { name: 'Mail Icon', props: { iconName: 'mail', strokeWidth: 1.5 } } },
        ],
      };

    case 'countdown':
      return {
        type: 'countdown',
        title: 'Countdown Timer',
        subtitle: 'Pilih tampilan hitung mundur hari acara.',
        layout: 'list',
        presets: [
          {
            id: 'cd-classic',
            label: 'Classic Light Card',
            description: 'Kartu terang dengan 4 kotak hari/jam/menit/detik',
            overrides: {
              name: 'Countdown Classic',
              style: baseStyle(theme, { backgroundColor: theme.surfaceColor, borderRadius: 16, padding: 14 }),
              props: { label: 'Menuju Hari Bahagia' },
            },
          },
          {
            id: 'cd-transparent',
            label: 'Minimal Transparent',
            description: 'Tanpa kotak background, menyatu dengan canvas',
            overrides: {
              name: 'Countdown Minimal',
              style: baseStyle(theme, { backgroundColor: 'transparent', padding: 8 }),
              props: { label: 'Counting Down' },
            },
          },
          {
            id: 'cd-dark',
            label: 'Luxury Dark Box',
            description: 'Kontras gelap elegan untuk tema formal',
            overrides: {
              name: 'Countdown Dark',
              style: baseStyle(theme, { backgroundColor: '#18181b', color: '#ffffff', borderRadius: 18, padding: 16 }),
              props: { label: 'Save The Date' },
            },
          },
        ],
      };

    case 'event-info':
      return {
        type: 'event-info',
        title: 'Event Info Cards',
        subtitle: 'Pilih kartu jadwal acara.',
        layout: 'list',
        presets: [
          {
            id: 'ev-ceremony',
            label: 'Akad / Ceremony',
            description: 'Jadwal akad nikah atau pemberkatan',
            overrides: {
              name: 'Akad / Ceremony',
              props: {
                title: 'Akad Nikah',
                dateText: 'Minggu, 20 Desember 2026',
                timeText: '08:00 – 10:00 WIB',
                venueName: 'Masjid Agung / Glass Pavilion',
                address: 'Jl. Merdeka No. 10, Jakarta',
                dressCode: 'Dress code: Soft Ivory / Sage',
              },
            },
          },
          {
            id: 'ev-reception',
            label: 'Resepsi / Reception',
            description: 'Jadwal resepsi & jamuan tamu',
            overrides: {
              name: 'Reception Card',
              props: {
                title: 'Resepsi Pernikahan',
                dateText: 'Minggu, 20 Desember 2026',
                timeText: '11:00 – 14:00 WIB',
                venueName: 'Grand Ballroom Hotel',
                address: 'Jl. Sudirman Kav. 88, Jakarta',
                dressCode: 'Formal / Batik Nasional',
              },
            },
          },
          {
            id: 'ev-custom',
            label: 'General Event Card',
            description: 'Cocok untuk ulang tahun, wisuda, atau corporate',
            overrides: {
              name: 'Event Details',
              props: {
                title: 'Detail Acara',
                dateText: 'Sabtu, 26 Desember 2026',
                timeText: '18:30 WIB – Selesai',
                venueName: 'Skyline Lounge',
                address: 'Jakarta Selatan',
                dressCode: 'Smart Casual',
              },
            },
          },
        ],
      };

    case 'map':
      return {
        type: 'map',
        title: 'Location & Map',
        subtitle: 'Pilih kartu peta & petunjuk arah.',
        layout: 'list',
        presets: [
          {
            id: 'map-card',
            label: 'Venue Map Card',
            description: 'Peta interaktif lengkap dengan tombol Google Maps',
            overrides: { name: 'Location Map' },
          },
          {
            id: 'map-compact',
            label: 'Compact Map Box',
            description: 'Ukuran ringkas untuk layout mobile',
            overrides: {
              name: 'Compact Map',
              layout: { desktop: { x: 240, y: 180, width: 340, height: 210, rotation: 0, visible: true } },
            },
          },
        ],
      };

    case 'calendar':
      return {
        type: 'calendar',
        title: 'Calendar Button',
        subtitle: 'Tombol simpan jadwal (.ics) ke kalender tamu.',
        layout: 'list',
        presets: [
          {
            id: 'cal-pill',
            label: 'Save the Date Pill',
            description: 'Tombol kapsul dengan ikon kalender',
            overrides: {
              name: 'Save the Date',
              style: baseStyle(theme, {
                backgroundColor: theme.primaryColor,
                color: '#ffffff',
                borderRadius: 999,
                padding: 10,
              }),
              props: { label: 'Simpan ke Kalender' },
            },
          },
          {
            id: 'cal-outline',
            label: 'Minimal Outline',
            description: 'Tombol garis tipis elegan',
            overrides: {
              name: 'Calendar Outline',
              style: baseStyle(theme, {
                backgroundColor: 'transparent',
                color: theme.textColor,
                borderColor: theme.primaryColor,
                borderWidth: 1.5,
                borderRadius: 12,
                padding: 10,
              }),
              props: { label: 'Add to Calendar' },
            },
          },
        ],
      };

    case 'rsvp':
      return {
        type: 'rsvp',
        title: 'RSVP Forms',
        subtitle: 'Formulir konfirmasi kehadiran & ucapan tamu.',
        layout: 'list',
        presets: [
          {
            id: 'rsvp-full',
            label: 'Complete RSVP & Wishes',
            description: 'Nama, kehadiran, jumlah tamu, dan kolom doa/ucapan',
            overrides: { name: 'RSVP Form' },
          },
          {
            id: 'rsvp-bordered',
            label: 'Framed RSVP Card',
            description: 'Kartu RSVP dengan garis bingkai & bayangan lembut',
            overrides: {
              name: 'Framed RSVP',
              style: baseStyle(theme, {
                backgroundColor: theme.surfaceColor,
                borderColor: theme.secondaryColor,
                borderWidth: 1,
                borderRadius: 20,
                padding: 20,
                boxShadow: '0 12px 32px rgba(0,0,0,0.06)',
              }),
            },
          },
        ],
      };

    case 'couple-profile':
      return {
        type: 'couple-profile',
        title: 'Couple Profile',
        subtitle: 'Pilih kartu perkenalan mempelai / tuan rumah.',
        layout: 'list',
        presets: [
          {
            id: 'cp-classic',
            label: 'Classic Couple Card',
            description: 'Foto & biodata dua mempelai berdampingan',
            overrides: { name: 'Couple Profile' },
          },
          {
            id: 'cp-framed',
            label: 'Editorial Framed Card',
            description: 'Dengan bingkai halus dan latar permukaan tema',
            overrides: {
              name: 'Framed Couple Profile',
              style: baseStyle(theme, {
                backgroundColor: theme.surfaceColor,
                borderColor: theme.secondaryColor,
                borderWidth: 1,
                borderRadius: 20,
                padding: 18,
              }),
            },
          },
        ],
      };

    case 'gallery':
      return {
        type: 'gallery',
        title: 'Photo Galleries',
        subtitle: 'Pilih layout galeri foto untuk undangan.',
        layout: 'grid-2',
        presets: [
          {
            id: 'gal-grid',
            label: '3-Column Grid',
            description: 'Susunan grid rapi 3 kolom',
            overrides: { name: 'Grid Gallery', props: { layoutMode: 'grid', columns: 3, gap: 10, lightbox: true } },
          },
          {
            id: 'gal-masonry',
            label: 'Masonry',
            description: 'Gaya Pinterest dinamis',
            overrides: { name: 'Masonry Gallery', props: { layoutMode: 'masonry', columns: 3, gap: 10, lightbox: true } },
          },
          {
            id: 'gal-carousel',
            label: 'Carousel',
            description: 'Slide interaktif + panah',
            overrides: { name: 'Carousel Gallery', props: { layoutMode: 'carousel', showArrows: true, showPagination: true, autoplay: true } },
          },
          {
            id: 'gal-cover',
            label: 'Cover 2-Col',
            description: 'Galeri 2 kolom besar',
            overrides: { name: 'Cover Gallery', props: { layoutMode: 'grid', columns: 2, gap: 12, lightbox: true } },
          },
        ],
      };

    case 'slider':
      return {
        type: 'slider',
        title: 'Image Sliders',
        subtitle: 'Pilih gaya slider foto otomatis atau manual.',
        layout: 'list',
        presets: [
          {
            id: 'sld-horizontal',
            label: 'Horizontal Slider',
            description: 'Slider lebar dengan panah & pagination',
            overrides: { name: 'Horizontal Slider', props: { layoutMode: 'horizontal-slider', showArrows: true, showPagination: true, autoplay: true } },
          },
          {
            id: 'sld-fullscreen',
            label: 'Fullscreen Showcase',
            description: 'Tampilan penuh elegan untuk prewedding',
            overrides: {
              name: 'Fullscreen Slider',
              layout: { desktop: { x: 100, y: 120, width: 640, height: 420, rotation: 0, visible: true } },
              props: { layoutMode: 'fullscreen-slider', showArrows: true, showPagination: true, autoplay: true },
            },
          },
        ],
      };

    case 'video':
      return {
        type: 'video',
        title: 'Video Embeds',
        subtitle: 'Tambahkan video prewedding atau teaser acara.',
        layout: 'list',
        presets: [
          {
            id: 'vid-youtube',
            label: 'YouTube Video Frame',
            description: 'Embed aman YouTube 16:9',
            overrides: { name: 'YouTube Video', props: { youtubeUrl: '', controls: true } },
          },
          {
            id: 'vid-mp4',
            label: 'Direct MP4 Player',
            description: 'Video MP4/WebM dengan kontrol pemutar',
            overrides: { name: 'MP4 Video', props: { src: '', controls: true, muted: true, loop: true } },
          },
        ],
      };

    case 'audio':
      return {
        type: 'audio',
        title: 'Audio Players',
        subtitle: 'Pilih gaya pemutar musik undangan.',
        layout: 'list',
        presets: [
          {
            id: 'aud-pill',
            label: 'Floating Pill Player',
            description: 'Pemutar musik kapsul ringkas',
            overrides: {
              name: 'Audio Pill',
              style: baseStyle(theme, {
                backgroundColor: theme.surfaceColor,
                borderColor: theme.secondaryColor,
                borderWidth: 1,
                borderRadius: 999,
                padding: 12,
              }),
            },
          },
          {
            id: 'aud-dark',
            label: 'Dark Minimal Bar',
            description: 'Pemutar musik kontras gelap',
            overrides: {
              name: 'Dark Audio Bar',
              style: baseStyle(theme, {
                backgroundColor: '#18181b',
                color: '#ffffff',
                borderRadius: 16,
                padding: 12,
              }),
            },
          },
        ],
      };

    case 'banner':
      return {
        type: 'banner',
        title: 'Hero Banners',
        subtitle: 'Pilih blok pembuka undangan.',
        layout: 'list',
        presets: [
          {
            id: 'ban-editorial',
            label: 'Editorial Light Banner',
            description: 'Judul tengah elegan dengan latar lembut',
            overrides: { name: 'Hero Banner' },
          },
          {
            id: 'ban-dark',
            label: 'Dark Luxury Cover',
            description: 'Banner gelap dramatis dengan teks putih',
            overrides: {
              name: 'Dark Hero Banner',
              style: baseStyle(theme, {
                backgroundColor: '#171f31',
                color: '#ffffff',
                borderRadius: 20,
                padding: 28,
              }),
            },
          },
        ],
      };

    case 'navigation':
      return {
        type: 'navigation',
        title: 'Navigation Bars',
        subtitle: 'Navigasi cepat antar halaman undangan.',
        layout: 'list',
        presets: [
          {
            id: 'nav-pill',
            label: 'Floating Pill Nav',
            description: 'Menu kapsul rapi di atas/bawah halaman',
            overrides: { name: 'Page Navigation' },
          },
          {
            id: 'nav-dark',
            label: 'Dark Capsule Nav',
            description: 'Gaya kapsul gelap modern',
            overrides: {
              name: 'Dark Navigation',
              style: baseStyle(theme, {
                backgroundColor: '#171f31',
                color: '#ffffff',
                borderRadius: 999,
                padding: 10,
              }),
            },
          },
        ],
      };

    case 'reusable-block':
      return {
        type: 'reusable-block',
        title: 'Reusable Cards',
        subtitle: 'Kartu informasi siap pakai untuk undangan.',
        layout: 'list',
        presets: [
          {
            id: 'card-gift',
            label: 'Wedding Gift / Angpao',
            description: 'Kartu ucapan terima kasih & info hadiah',
            overrides: {
              name: 'Gift & Wishes Card',
              props: {
                title: 'Wedding Gift',
                body: 'Doa restu Anda merupakan karunia yang sangat berarti bagi kami.',
              },
            },
          },
          {
            id: 'card-dresscode',
            label: 'Dress Code Card',
            description: 'Panduan busana & palet warna tamu',
            overrides: {
              name: 'Dress Code Card',
              props: {
                title: 'Dress Code',
                body: 'Kami mengundang tamu mengenakan busana bernuansa Earth Tone, Ivory, atau Sage.',
              },
            },
          },
          {
            id: 'card-note',
            label: 'Guest Note / Protocol',
            description: 'Catatan penting kehadiran atau parkir venue',
            overrides: {
              name: 'Guest Note',
              props: {
                title: 'Catatan Tamu',
                body: 'Tersedia layanan valet gratis di lobi utama mulai pukul 08:00 WIB.',
              },
            },
          },
        ],
      };

    case 'custom-html':
      return {
        type: 'custom-html',
        title: 'Custom HTML (Sandboxed)',
        subtitle: 'Sisipkan potongan HTML aman dalam iframe sandbox.',
        layout: 'list',
        presets: [
          {
            id: 'html-badge',
            label: 'Custom Badge Snippet',
            description: 'Lencana dekoratif HTML/CSS terisolasi',
            overrides: {
              name: 'HTML Badge',
              props: {
                html: '<div style="display:flex;align-items:center;justify-content:center;height:100%;font-family:serif;letter-spacing:0.2em;text-transform:uppercase;font-size:12px;border:1px solid #c9b99b;border-radius:999px;padding:8px 20px;">Save The Date · 2026</div>',
              },
            },
          },
          {
            id: 'html-blank',
            label: 'Blank HTML Sandbox',
            description: 'Mulai dari kode HTML kustom sendiri',
            overrides: {
              name: 'Custom HTML',
              props: {
                html: '<div style="padding:16px;text-align:center;font-family:sans-serif;font-size:13px;">Custom Sandboxed HTML Block</div>',
              },
            },
          },
        ],
      };
  }
}
