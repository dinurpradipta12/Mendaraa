import {
  CURRENT_SCHEMA_VERSION,
  type CanvasComponent,
  type InvitationDocument,
  type InvitationPage,
  type ThemeConfig,
} from '../document/schema';
import { createBlankPage, createComponent } from '../document/defaults';
import { resolveLicenseMetadata } from '../importer/types';
import type { TemplateDefinition } from './catalog';

const WENDOLA_INSPIRED_LICENSE = resolveLicenseMetadata({
  licenseName: 'MIT',
  spdxId: 'MIT',
  originalAuthor: 'Mendaraa Design Studio',
  sourceRepository: 'Mendaraa Wendola-Inspired Suite (Layouts 1–5)',
  attributionRequired: false,
  commercialUseAllowed: true,
  modificationAllowed: true,
  redistributionAllowed: true,
});

// Commercial-free Unsplash wedding editorial photography
const PHOTOS = {
  coupleHero1:
    'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1000&q=85',
  coupleHero2:
    'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=1000&q=85',
  bouquet:
    'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=1000&q=85',
  botanical:
    'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=1000&q=85',
  roses:
    'https://images.unsplash.com/photo-1526047932273-341f2a7631f9?auto=format&fit=crop&w=1000&q=85',
  venue1:
    'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1000&q=85',
  venue2:
    'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1000&q=85',
  venue3:
    'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1000&q=85',
  rings:
    'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=1000&q=85',
  stationery:
    'https://images.unsplash.com/photo-1607190074257-dd4b7af0309f?auto=format&fit=crop&w=1000&q=85',
};

interface WendolaSuiteConfig {
  id: string;
  name: string;
  description: string;
  category: TemplateDefinition['category'];
  tags: string[];
  coupleTitle: string;
  partnerOne: string;
  partnerOneBio: string;
  partnerTwo: string;
  partnerTwoBio: string;
  dateEyebrow: string;
  dateDisplay: string;
  venueName: string;
  venueAddress: string;
  targetIso: string;
  heroStyle: 'navy-crimson' | 'cream-gold' | 'forest-mint' | 'slate-champagne' | 'terracotta-white';
  heroBg: string;
  heroText: string;
  heroMuted: string;
  bandBg: string;
  rsvpBg: string;
  rsvpDark?: boolean;
  theme: ThemeConfig;
  heroPhoto: string;
  secondaryPhoto: string;
  galleryPhotos: string[];
}

function makeText(
  theme: ThemeConfig,
  opts: {
    name: string;
    zIndex: number;
    text: string;
    x: number;
    y: number;
    width: number;
    height: number;
    color: string;
    fontFamily: string;
    fontSize: number;
    mobileFontSize?: number;
    fontWeight?: number;
    letterSpacing?: number;
    textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
    textAlign?: 'left' | 'center' | 'right' | 'justify';
    delayMs?: number;
  }
): CanvasComponent {
  const mobW = Math.min(350, Math.max(240, Math.round(opts.width * 0.56)));
  return createComponent('text', theme, {
    name: opts.name,
    zIndex: opts.zIndex,
    layout: {
      desktop: { x: opts.x, y: opts.y, width: opts.width, height: opts.height, rotation: 0, visible: true },
      tablet: {
        x: Math.max(24, Math.round(opts.x * 0.75)),
        y: Math.round(opts.y * 0.94),
        width: Math.min(720, Math.round(opts.width * 0.8)),
        height: opts.height,
      },
      mobile: {
        x: Math.round((390 - mobW) / 2),
        y: Math.round(opts.y * 0.86),
        width: mobW,
        height: Math.max(30, Math.round(opts.height * 0.88)),
      },
    },
    style: {
      color: opts.color,
      borderWidth: 0,
      borderStyle: 'solid',
      borderRadius: 0,
      opacity: 1,
      padding: 4,
      objectFit: 'cover',
      objectPosition: 'center',
      imageMask: 'none',
      typography: {
        fontFamily: opts.fontFamily,
        fontSize: opts.fontSize,
        mobileFontSize: opts.mobileFontSize ?? Math.max(12, Math.round(opts.fontSize * 0.65)),
        fontWeight: opts.fontWeight ?? 400,
        lineHeight: 1.2,
        letterSpacing: opts.letterSpacing ?? 0,
        textAlign: opts.textAlign ?? 'center',
        textTransform: opts.textTransform ?? 'none',
        textDecoration: 'none',
      },
    },
    props: { text: opts.text },
    animations: [
      {
        id: `anim_${opts.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        trigger: 'entrance',
        preset: 'slide-up',
        durationMs: 750,
        delayMs: opts.delayMs ?? 120,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        direction: 'normal',
        repeat: 1,
        playbackSpeed: 1,
      },
    ],
  });
}

function buildWendolaDocument(
  cfg: WendolaSuiteConfig,
  projectId: string,
  projectName?: string
): InvitationDocument {
  const { theme } = cfg;

  // ==================== PAGE 1: COVER / HERO ====================
  const cover: InvitationPage = createBlankPage('Cover', 0, theme);
  cover.canvas = {
    desktop: { width: 1024, height: 860 },
    tablet: { width: 768, height: 860 },
    mobile: { width: 390, height: 780 },
  };
  cover.background.color = cfg.heroBg;
  cover.transition = 'fade';

  const coverComps: CanvasComponent[] = [
    // Decorative Gold/Theme Frame Border
    createComponent('shape', theme, {
      name: 'Hero Outer Frame',
      zIndex: 1,
      layout: {
        desktop: { x: 28, y: 24, width: 968, height: 812, rotation: 0, visible: true },
        tablet: { x: 20, y: 20, width: 728, height: 820 },
        mobile: { x: 12, y: 14, width: 366, height: 752 },
      },
      style: {
        color: cfg.heroStyle === 'slate-champagne' ? '#f1d395' : theme.accentColor,
        backgroundColor: 'transparent',
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 0.55,
        padding: 0,
        objectFit: 'contain',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: { shapeKind: 'vector-asset', assetId: 'border-double-hairline' },
    }),
    // Eyebrow Date / Location
    makeText(theme, {
      name: 'Hero Eyebrow',
      zIndex: 2,
      text: cfg.dateEyebrow,
      x: 162,
      y: 62,
      width: 700,
      height: 34,
      color: cfg.heroStyle === 'slate-champagne' ? '#eeab7c' : cfg.heroMuted,
      fontFamily: 'Manrope',
      fontSize: 13,
      mobileFontSize: 11,
      fontWeight: 700,
      letterSpacing: 3.5,
      textTransform: 'uppercase',
      delayMs: 80,
    }),
    // Script Couple Display Title (Great Vibes)
    makeText(theme, {
      name: 'Couple Script Names',
      zIndex: 3,
      text: cfg.coupleTitle,
      x: 112,
      y: 108,
      width: 800,
      height: 114,
      color: cfg.heroText,
      fontFamily: cfg.heroStyle === 'terracotta-white' ? 'Cinzel' : 'Great Vibes',
      fontSize: cfg.heroStyle === 'terracotta-white' ? 54 : 84,
      mobileFontSize: cfg.heroStyle === 'terracotta-white' ? 32 : 50,
      fontWeight: 400,
      letterSpacing: cfg.heroStyle === 'forest-mint' ? 4 : 1,
      delayMs: 180,
    }),
    // Date & Venue Subtitle
    makeText(theme, {
      name: 'Hero Date & Venue',
      zIndex: 4,
      text: `${cfg.dateDisplay}  •  ${cfg.venueName}`,
      x: 162,
      y: 226,
      width: 700,
      height: 38,
      color: cfg.heroMuted,
      fontFamily: 'Cinzel',
      fontSize: 17,
      mobileFontSize: 13,
      fontWeight: 600,
      letterSpacing: 2.5,
      textTransform: 'uppercase',
      delayMs: 260,
    }),
  ];

  // Layout-distinct Hero visual composition
  if (cfg.heroStyle === 'cream-gold') {
    // Wendola Layout 2: Twin Arched Portraits flanking center
    coverComps.push(
      createComponent('image', theme, {
        name: 'Left Arched Portrait',
        zIndex: 5,
        layout: {
          desktop: { x: 218, y: 288, width: 270, height: 360, rotation: 0, visible: true },
          tablet: { x: 114, y: 280, width: 250, height: 320 },
          mobile: { x: 45, y: 256, width: 300, height: 290 },
        },
        style: {
          borderColor: '#353022',
          borderWidth: 2,
          borderStyle: 'solid',
          borderRadius: 180,
          opacity: 1,
          padding: 0,
          objectFit: 'cover',
          objectPosition: 'center',
          imageMask: 'arch',
        },
        props: { src: cfg.heroPhoto, alt: cfg.coupleTitle },
      }),
      createComponent('image', theme, {
        name: 'Right Arched Portrait',
        zIndex: 6,
        layout: {
          desktop: { x: 536, y: 288, width: 270, height: 360, rotation: 0, visible: true },
          tablet: { x: 404, y: 280, width: 250, height: 320 },
          mobile: { x: 45, y: 256, width: 300, height: 290, visible: false },
        },
        style: {
          borderColor: '#c8af6b',
          borderWidth: 2,
          borderStyle: 'solid',
          borderRadius: 180,
          opacity: 1,
          padding: 0,
          objectFit: 'cover',
          objectPosition: 'center',
          imageMask: 'arch',
        },
        props: { src: cfg.secondaryPhoto, alt: 'Botanical Detail' },
      })
    );
  } else if (cfg.heroStyle === 'forest-mint') {
    // Wendola Layout 3: 3-Photo Overlapping Pill Strip with thick white borders
    const stripPhotos = [cfg.heroPhoto, cfg.secondaryPhoto, cfg.galleryPhotos[0]];
    stripPhotos.forEach((src, i) => {
      coverComps.push(
        createComponent('image', theme, {
          name: `Arched Showcase ${i + 1}`,
          zIndex: 5 + i,
          layout: {
            desktop: { x: 142 + i * 256, y: 292, width: 228, height: 350, rotation: 0, visible: true },
            tablet: { x: 64 + i * 220, y: 280, width: 200, height: 310 },
            mobile: { x: 55, y: 256, width: 280, height: 290, visible: i === 0 },
          },
          style: {
            borderColor: '#ffffff',
            borderWidth: 8,
            borderStyle: 'solid',
            borderRadius: 140,
            opacity: 1,
            padding: 0,
            objectFit: 'cover',
            objectPosition: 'center',
            imageMask: 'pill',
          },
          props: { src, alt: `${cfg.coupleTitle} ${i + 1}` },
        })
      );
    });
  } else if (cfg.heroStyle === 'terracotta-white') {
    // Wendola Layout 5: Full-Width Editorial Horizontal Showcase Banner
    coverComps.push(
      createComponent('image', theme, {
        name: 'Editorial Wide Showcase',
        zIndex: 5,
        layout: {
          desktop: { x: 112, y: 288, width: 800, height: 360, rotation: 0, visible: true },
          tablet: { x: 54, y: 276, width: 660, height: 320 },
          mobile: { x: 24, y: 252, width: 342, height: 280 },
        },
        style: {
          borderColor: '#d67a4b',
          borderWidth: 3,
          borderStyle: 'solid',
          borderRadius: 18,
          opacity: 1,
          padding: 0,
          objectFit: 'cover',
          objectPosition: 'center',
          imageMask: 'rounded',
        },
        props: { src: cfg.heroPhoto, alt: cfg.coupleTitle },
      })
    );
  } else {
    // Wendola Layout 1 (Navy/Crimson Arched Center) & Layout 4 (Slate/Champagne Gold Framed Center)
    coverComps.push(
      createComponent('image', theme, {
        name: 'Hero Center Portrait',
        zIndex: 5,
        layout: {
          desktop: { x: 332, y: 284, width: 360, height: 370, rotation: 0, visible: true },
          tablet: { x: 224, y: 276, width: 320, height: 330 },
          mobile: { x: 55, y: 252, width: 280, height: 296 },
        },
        style: {
          borderColor: cfg.heroStyle === 'slate-champagne' ? '#f1d395' : theme.primaryColor,
          borderWidth: 4,
          borderStyle: 'solid',
          borderRadius: cfg.heroStyle === 'slate-champagne' ? 20 : 190,
          opacity: 1,
          padding: 0,
          objectFit: 'cover',
          objectPosition: 'center',
          imageMask: cfg.heroStyle === 'slate-champagne' ? 'rounded' : 'arch',
        },
        props: { src: cfg.heroPhoto, alt: cfg.coupleTitle },
      })
    );
  }

  // Personalized Guest Greeting + Open Invitation Pill CTA
  coverComps.push(
    makeText(theme, {
      name: 'Guest Greeting',
      zIndex: 10,
      text: 'Dear {{guest_name}}',
      x: 262,
      y: 678,
      width: 500,
      height: 36,
      color: cfg.heroStyle === 'slate-champagne' ? '#f1d395' : cfg.heroText,
      fontFamily: 'Cinzel',
      fontSize: 18,
      mobileFontSize: 15,
      fontWeight: 600,
      letterSpacing: 1.5,
      delayMs: 360,
    }),
    createComponent('button', theme, {
      name: 'Open Invitation Button',
      zIndex: 11,
      layout: {
        desktop: { x: 382, y: 736, width: 260, height: 50, rotation: 0, visible: true },
        tablet: { x: 264, y: 726, width: 240, height: 48 },
        mobile: { x: 85, y: 650, width: 220, height: 46 },
      },
      style: {
        backgroundColor: theme.primaryColor,
        color: '#ffffff',
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 999,
        opacity: 1,
        padding: 10,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: 'Manrope',
          fontSize: 13,
          mobileFontSize: 12,
          fontWeight: 700,
          lineHeight: 1.2,
          letterSpacing: 2,
          textAlign: 'center',
          textTransform: 'uppercase',
          textDecoration: 'none',
        },
      },
      props: { label: 'Open Invitation', action: 'next-page', href: '' },
    })
  );
  cover.components = coverComps;

  // ==================== PAGE 2: COUPLE PROFILE & COUNTDOWN ====================
  const couplePage: InvitationPage = createBlankPage('Couple & Countdown', 1, theme);
  couplePage.canvas = {
    desktop: { width: 1024, height: 820 },
    tablet: { width: 768, height: 820 },
    mobile: { width: 390, height: 780 },
  };
  couplePage.background.color = theme.backgroundColor;
  couplePage.transition = 'slide-up';
  couplePage.components = [
    makeText(theme, {
      name: 'Couple Eyebrow',
      zIndex: 1,
      text: 'WE ARE GETTING MARRIED',
      x: 212,
      y: 52,
      width: 600,
      height: 30,
      color: theme.primaryColor,
      fontFamily: 'Manrope',
      fontSize: 12,
      fontWeight: 700,
      letterSpacing: 3.5,
      textTransform: 'uppercase',
    }),
    makeText(theme, {
      name: 'Couple Section Heading',
      zIndex: 2,
      text: 'Happy Couple',
      x: 162,
      y: 88,
      width: 700,
      height: 68,
      color: theme.textColor,
      fontFamily: 'Cinzel',
      fontSize: 48,
      mobileFontSize: 32,
      fontWeight: 500,
    }),
    createComponent('couple-profile', theme, {
      name: 'Bride & Groom Profile',
      zIndex: 3,
      layout: {
        desktop: { x: 112, y: 186, width: 800, height: 260, rotation: 0, visible: true },
        tablet: { x: 44, y: 180, width: 680, height: 250 },
        mobile: { x: 20, y: 168, width: 350, height: 280 },
      },
      props: {
        partnerOneName: cfg.partnerOne,
        partnerOneBio: cfg.partnerOneBio,
        partnerTwoName: cfg.partnerTwo,
        partnerTwoBio: cfg.partnerTwoBio,
      },
    }),
    makeText(theme, {
      name: 'Countdown Heading',
      zIndex: 4,
      text: 'Missing Days to Our Wedding',
      x: 212,
      y: 484,
      width: 600,
      height: 44,
      color: theme.textColor,
      fontFamily: 'Cinzel',
      fontSize: 28,
      mobileFontSize: 20,
      fontWeight: 500,
    }),
    createComponent('countdown', theme, {
      name: 'Wedding Countdown Timer',
      zIndex: 5,
      layout: {
        desktop: { x: 212, y: 550, width: 600, height: 124, rotation: 0, visible: true },
        tablet: { x: 94, y: 540, width: 580, height: 120 },
        mobile: { x: 20, y: 510, width: 350, height: 110 },
      },
      props: {
        label: cfg.dateDisplay,
        targetDate: cfg.targetIso,
      },
    }),
    createComponent('shape', theme, {
      name: 'Wax Seal Accent',
      zIndex: 6,
      layout: {
        desktop: { x: 462, y: 696, width: 100, height: 100, rotation: 0, visible: true },
        tablet: { x: 334, y: 690, width: 100, height: 100 },
        mobile: { x: 155, y: 650, width: 80, height: 80 },
      },
      style: {
        backgroundColor: 'transparent',
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 0.92,
        padding: 0,
        objectFit: 'contain',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: { shapeKind: 'decorative-graphic', graphicId: 'gfx-wax-olive' },
    }),
  ];

  // ==================== PAGE 3: OFFICIAL CEREMONY & TIMELINE ====================
  const eventPage: InvitationPage = createBlankPage('When & Where', 2, theme);
  eventPage.canvas = {
    desktop: { width: 1024, height: 840 },
    tablet: { width: 768, height: 840 },
    mobile: { width: 390, height: 800 },
  };
  eventPage.background.color = cfg.bandBg;
  eventPage.transition = 'slide-up';
  eventPage.components = [
    makeText(theme, {
      name: 'Event Eyebrow',
      zIndex: 1,
      text: 'CEREMONY & RECEPTION',
      x: 212,
      y: 48,
      width: 600,
      height: 30,
      color: theme.primaryColor,
      fontFamily: 'Manrope',
      fontSize: 12,
      fontWeight: 700,
      letterSpacing: 3.5,
      textTransform: 'uppercase',
    }),
    makeText(theme, {
      name: 'Event Section Heading',
      zIndex: 2,
      text: 'When & Where',
      x: 162,
      y: 84,
      width: 700,
      height: 68,
      color: theme.textColor,
      fontFamily: 'Cinzel',
      fontSize: 48,
      mobileFontSize: 32,
      fontWeight: 500,
    }),
    createComponent('event-info', theme, {
      name: 'Official Ceremony Card',
      zIndex: 3,
      layout: {
        desktop: { x: 72, y: 184, width: 420, height: 240, rotation: 0, visible: true },
        tablet: { x: 44, y: 176, width: 330, height: 230 },
        mobile: { x: 20, y: 164, width: 350, height: 210 },
      },
      style: {
        backgroundColor: '#ffffff',
        borderColor: theme.primaryColor,
        borderWidth: cfg.heroStyle === 'navy-crimson' ? 2 : 1,
        borderStyle: 'solid',
        borderRadius: 16,
        opacity: 1,
        padding: 18,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        title: 'Official Ceremony',
        date: cfg.dateDisplay,
        time: '15:00 — 17:00',
        venue: cfg.venueName,
        address: cfg.venueAddress,
      },
    }),
    createComponent('event-info', theme, {
      name: 'Evening Reception Card',
      zIndex: 4,
      layout: {
        desktop: { x: 532, y: 184, width: 420, height: 240, rotation: 0, visible: true },
        tablet: { x: 394, y: 176, width: 330, height: 230 },
        mobile: { x: 20, y: 392, width: 350, height: 210 },
      },
      style: {
        backgroundColor: '#ffffff',
        borderColor: theme.accentColor,
        borderWidth: cfg.heroStyle === 'navy-crimson' ? 2 : 1,
        borderStyle: 'solid',
        borderRadius: 16,
        opacity: 1,
        padding: 18,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        title: 'Dinner & Reception',
        date: cfg.dateDisplay,
        time: '18:30 — 22:00',
        venue: `${cfg.venueName} Ballroom`,
        address: cfg.venueAddress,
      },
    }),
    createComponent('map', theme, {
      name: 'Venue Location Map',
      zIndex: 5,
      layout: {
        desktop: { x: 162, y: 464, width: 700, height: 240, rotation: 0, visible: true },
        tablet: { x: 64, y: 454, width: 640, height: 230 },
        mobile: { x: 20, y: 620, width: 350, height: 150 },
      },
      props: {
        venueName: cfg.venueName,
        address: cfg.venueAddress,
        mapUrl: `https://maps.google.com/?q=${encodeURIComponent(cfg.venueName)}`,
      },
    }),
  ];

  // ==================== PAGE 4: PHOTO GALLERY ====================
  const galleryPage: InvitationPage = createBlankPage('Wedding Gallery', 3, theme);
  galleryPage.canvas = {
    desktop: { width: 1024, height: 820 },
    tablet: { width: 768, height: 820 },
    mobile: { width: 390, height: 780 },
  };
  galleryPage.background.color = theme.backgroundColor;
  galleryPage.transition = 'fade';
  galleryPage.components = [
    makeText(theme, {
      name: 'Gallery Eyebrow',
      zIndex: 1,
      text: 'CAPTURED MOMENTS',
      x: 212,
      y: 48,
      width: 600,
      height: 30,
      color: theme.primaryColor,
      fontFamily: 'Manrope',
      fontSize: 12,
      fontWeight: 700,
      letterSpacing: 3.5,
      textTransform: 'uppercase',
    }),
    makeText(theme, {
      name: 'Gallery Section Heading',
      zIndex: 2,
      text: 'Our Photo Gallery',
      x: 162,
      y: 84,
      width: 700,
      height: 68,
      color: theme.textColor,
      fontFamily: 'Cinzel',
      fontSize: 48,
      mobileFontSize: 32,
      fontWeight: 500,
    }),
    createComponent('gallery', theme, {
      name: 'Wedding Photo Grid',
      zIndex: 3,
      layout: {
        desktop: { x: 82, y: 184, width: 860, height: 540, rotation: 0, visible: true },
        tablet: { x: 44, y: 176, width: 680, height: 520 },
        mobile: { x: 20, y: 164, width: 350, height: 540 },
      },
      props: {
        layout: cfg.heroStyle === 'terracotta-white' ? 'carousel' : 'grid',
        columns: 3,
        gap: 14,
        borderRadius: 14,
        lightbox: true,
        images: cfg.galleryPhotos.map((url, idx) => ({
          id: `gal_${cfg.id}_${idx}`,
          url,
          caption: `Moment ${idx + 1}`,
        })),
      },
    }),
  ];

  // ==================== PAGE 5: RSVP ====================
  const rsvpPage: InvitationPage = createBlankPage('RSVP', 4, theme);
  rsvpPage.canvas = {
    desktop: { width: 1024, height: 780 },
    tablet: { width: 768, height: 780 },
    mobile: { width: 390, height: 760 },
  };
  rsvpPage.background.color = cfg.rsvpBg;
  rsvpPage.transition = 'slide-up';
  rsvpPage.components = [
    makeText(theme, {
      name: 'RSVP Eyebrow',
      zIndex: 1,
      text: 'KINDLY REPLY',
      x: 212,
      y: 52,
      width: 600,
      height: 30,
      color: cfg.rsvpDark ? '#f1d395' : theme.primaryColor,
      fontFamily: 'Manrope',
      fontSize: 12,
      fontWeight: 700,
      letterSpacing: 3.5,
      textTransform: 'uppercase',
    }),
    makeText(theme, {
      name: 'RSVP Heading',
      zIndex: 2,
      text: 'Will You Attend?',
      x: 162,
      y: 88,
      width: 700,
      height: 68,
      color: cfg.rsvpDark ? '#ffffff' : theme.textColor,
      fontFamily: 'Cinzel',
      fontSize: 48,
      mobileFontSize: 32,
      fontWeight: 500,
    }),
    createComponent('rsvp', theme, {
      name: 'Interactive RSVP Card',
      zIndex: 3,
      layout: {
        desktop: { x: 212, y: 184, width: 600, height: 420, rotation: 0, visible: true },
        tablet: { x: 104, y: 176, width: 560, height: 420 },
        mobile: { x: 20, y: 164, width: 350, height: 420 },
      },
      style: {
        backgroundColor: '#ffffff',
        borderColor: theme.primaryColor,
        borderWidth: 1,
        borderStyle: 'solid',
        borderRadius: 20,
        opacity: 1,
        padding: 24,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        heading: 'Confirm Attendance',
        subtitle: `Please respond before ${cfg.dateDisplay}.`,
        submitLabel: 'Send RSVP',
      },
    }),
    makeText(theme, {
      name: 'Footer Closing',
      zIndex: 4,
      text: `With Love, ${cfg.coupleTitle}`,
      x: 212,
      y: 650,
      width: 600,
      height: 56,
      color: cfg.rsvpDark ? '#f1d395' : theme.primaryColor,
      fontFamily: 'Great Vibes',
      fontSize: 42,
      mobileFontSize: 32,
    }),
  ];

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    projectId,
    name: projectName ?? cfg.name,
    eventType: 'wedding',
    theme,
    pages: [cover, couplePage, eventPage, galleryPage, rsvpPage],
    mediaAssets: [],
    customFonts: [],
    audio: {
      enabled: false,
      sourceType: 'upload',
      audioUrl: '',
      youtubeUrl: '',
      title: 'Wedding Soundtrack',
      autoplayAfterCover: true,
      loop: true,
      volume: 0.6,
      playerDesign: 'floating-pill',
    },
    publish: {
      slug: '',
      seoTitle: projectName ?? cfg.name,
      seoDescription: cfg.description,
      ogImageUrl: cfg.heroPhoto,
      coverGateEnabled: true,
      coverButtonLabel: 'Open Invitation',
      coverGreetingPrefix: 'Dear',
      allowRsvpUpdate: true,
    },
    updatedAt: new Date().toISOString(),
  };
}

const WENDOLA_SUITE_CONFIGS: WendolaSuiteConfig[] = [
  {
    id: 'tpl-wendola-layout-01-crimson-navy',
    name: 'Wendola 01 — Crimson Navy Romance',
    description:
      'Inspired by Wendola Main Layout 1: deep navy hero (#171C30), crimson rose pill accents (#B11C41), Great Vibes & Cinzel typography, ice-blue ceremony band, mosaic gallery & RSVP.',
    category: 'luxury',
    tags: ['wedding', 'luxury', 'navy', 'crimson', 'wendola'],
    coupleTitle: 'Jessica & Roman',
    partnerOne: 'Jessica Laurent',
    partnerOneBio: 'Daughter of Mr. & Mrs. Laurent — passionate florist & editorial designer.',
    partnerTwo: 'Roman Alexander',
    partnerTwoBio: 'Son of Mr. & Mrs. Alexander — architect & classical music lover.',
    dateEyebrow: 'DECEMBER 23, 2026 — BALI, INDONESIA',
    dateDisplay: '23 December 2026',
    venueName: 'Uluwatu Cliffside Pavilion',
    venueAddress: 'Jl. Raya Uluwatu No. 18, Pecatu, Bali',
    targetIso: '2026-12-23T09:00:00.000Z',
    heroStyle: 'navy-crimson',
    heroBg: '#171c30',
    heroText: '#ffffff',
    heroMuted: '#d6d9e6',
    bandBg: '#ebf6fc',
    rsvpBg: '#f7f8fb',
    theme: {
      id: 'theme-wendola-01',
      name: 'Wendola 01 — Crimson Navy',
      primaryColor: '#b11c41',
      secondaryColor: '#ebf6fc',
      accentColor: '#c0893b',
      backgroundColor: '#ffffff',
      surfaceColor: '#f7f7f7',
      textColor: '#0f0f0f',
      mutedTextColor: '#6a6a6a',
      headingFont: 'Cinzel',
      bodyFont: 'Manrope',
      borderRadius: 16,
      spacingScale: 1,
    },
    heroPhoto: PHOTOS.coupleHero1,
    secondaryPhoto: PHOTOS.bouquet,
    galleryPhotos: [PHOTOS.coupleHero1, PHOTOS.bouquet, PHOTOS.venue1, PHOTOS.rings, PHOTOS.roses, PHOTOS.venue2],
  },
  {
    id: 'tpl-wendola-layout-02-botanical-gold',
    name: 'Wendola 02 — Botanical Cream & Antique Gold',
    description:
      'Inspired by Wendola Home Layout 2: textured ivory paper (#FAFAFA), antique gold accents (#C8AF6B), espresso details, twin arched portraits, ceremony timeline & RSVP.',
    category: 'wedding',
    tags: ['wedding', 'botanical', 'gold', 'editorial', 'wendola'],
    coupleTitle: 'Jessica & Thomas',
    partnerOne: 'Jessica Loran',
    partnerOneBio: 'Curator of botanical art and timeless stationery.',
    partnerTwo: 'Thomas Walkar',
    partnerTwoBio: 'Fine-dining restaurateur and avid traveler.',
    dateEyebrow: 'STEPPING INTO FOREVER',
    dateDisplay: '12 December 2026',
    venueName: 'The Botanical Conservatory',
    venueAddress: 'Jl. Kemang Selatan No. 45, Jakarta',
    targetIso: '2026-12-12T10:00:00.000Z',
    heroStyle: 'cream-gold',
    heroBg: '#fafafa',
    heroText: '#0f0f0f',
    heroMuted: '#5b5344',
    bandBg: '#f7f5f0',
    rsvpBg: '#faf8f3',
    theme: {
      id: 'theme-wendola-02',
      name: 'Wendola 02 — Botanical Gold',
      primaryColor: '#c8af6b',
      secondaryColor: '#f3efe5',
      accentColor: '#353022',
      backgroundColor: '#ffffff',
      surfaceColor: '#f7f7f7',
      textColor: '#0f0f0f',
      mutedTextColor: '#6a6a6a',
      headingFont: 'Cinzel',
      bodyFont: 'Manrope',
      borderRadius: 16,
      spacingScale: 1,
    },
    heroPhoto: PHOTOS.coupleHero2,
    secondaryPhoto: PHOTOS.botanical,
    galleryPhotos: [PHOTOS.coupleHero2, PHOTOS.botanical, PHOTOS.stationery, PHOTOS.venue2, PHOTOS.rings, PHOTOS.roses],
  },
  {
    id: 'tpl-wendola-layout-03-forest-sage',
    name: 'Wendola 03 — Forest Green & Sage Mint',
    description:
      'Inspired by Wendola Home Layout 3: deep forest green hero (#1A2418), 3-photo white-framed pill showcase, soft sage mint (#F3FDF1) story & RSVP surfaces.',
    category: 'traditional',
    tags: ['wedding', 'botanical', 'forest', 'sage', 'wendola'],
    coupleTitle: 'Olivia & Peter',
    partnerOne: 'Olivia Hartono',
    partnerOneBio: 'Landscape architect with a love for quiet gardens.',
    partnerTwo: 'Peter Wijaya',
    partnerTwoBio: 'Documentary photographer & coffee roaster.',
    dateEyebrow: "ONE O'CLOCK IN THE AFTERNOON — THE WHITE CHURCH",
    dateDisplay: '12 . 12 . 2026',
    venueName: 'The White Garden Chapel',
    venueAddress: 'Jl. Dago Pakar Utara No. 12, Bandung',
    targetIso: '2026-12-12T06:00:00.000Z',
    heroStyle: 'forest-mint',
    heroBg: '#1a2418',
    heroText: '#ffffff',
    heroMuted: '#c8d6c4',
    bandBg: '#f3fdf1',
    rsvpBg: '#f3fdf1',
    theme: {
      id: 'theme-wendola-03',
      name: 'Wendola 03 — Forest Sage',
      primaryColor: '#577352',
      secondaryColor: '#f3fdf1',
      accentColor: '#c8af6b',
      backgroundColor: '#ffffff',
      surfaceColor: '#f3fdf1',
      textColor: '#121a11',
      mutedTextColor: '#5c665a',
      headingFont: 'Cinzel',
      bodyFont: 'Manrope',
      borderRadius: 18,
      spacingScale: 1,
    },
    heroPhoto: PHOTOS.venue3,
    secondaryPhoto: PHOTOS.coupleHero1,
    galleryPhotos: [PHOTOS.botanical, PHOTOS.coupleHero1, PHOTOS.venue3, PHOTOS.bouquet, PHOTOS.rings, PHOTOS.venue2],
  },
  {
    id: 'tpl-wendola-layout-04-slate-champagne',
    name: 'Wendola 04 — Slate Navy & Champagne Gold',
    description:
      'Inspired by Wendola Home Layout 4: slate navy Save-Our-Date hero (#1B2640), copper date highlight (#EEAB7C), champagne gold framing (#F1D395), and dark navy RSVP finale.',
    category: 'luxury',
    tags: ['wedding', 'luxury', 'slate', 'champagne', 'wendola'],
    coupleTitle: 'Kate & Mike',
    partnerOne: 'Kate Santoso',
    partnerOneBio: 'Creative director & lover of modern art.',
    partnerTwo: 'Mike Pratama',
    partnerTwoBio: 'Product designer & jazz pianist.',
    dateEyebrow: 'SAVE OUR DATE  •  17 . 09 . 26',
    dateDisplay: '17 September 2026',
    venueName: 'Lilou Grand Hotel Ballroom',
    venueAddress: 'Jl. Jenderal Sudirman Kav. 52, Jakarta',
    targetIso: '2026-09-17T10:00:00.000Z',
    heroStyle: 'slate-champagne',
    heroBg: '#1b2640',
    heroText: '#ffffff',
    heroMuted: '#c5cfe3',
    bandBg: '#f7f7f7',
    rsvpBg: '#1b2640',
    rsvpDark: true,
    theme: {
      id: 'theme-wendola-04',
      name: 'Wendola 04 — Slate Champagne',
      primaryColor: '#57678c',
      secondaryColor: '#eef1f7',
      accentColor: '#f1d395',
      backgroundColor: '#ffffff',
      surfaceColor: '#f7f7f7',
      textColor: '#0f0f0f',
      mutedTextColor: '#5a6270',
      headingFont: 'Cinzel',
      bodyFont: 'Manrope',
      borderRadius: 16,
      spacingScale: 1,
    },
    heroPhoto: PHOTOS.coupleHero2,
    secondaryPhoto: PHOTOS.venue1,
    galleryPhotos: [PHOTOS.coupleHero2, PHOTOS.venue1, PHOTOS.rings, PHOTOS.bouquet, PHOTOS.venue2, PHOTOS.stationery],
  },
  {
    id: 'tpl-wendola-layout-05-terracotta-editorial',
    name: 'Wendola 05 — Terracotta Editorial Minimalist',
    description:
      'Inspired by Wendola Home Layout 5: crisp white editorial canvas, burnt terracotta accents (#D67A4B), wide showcase photography, carousel gallery & warm modern RSVP.',
    category: 'modern',
    tags: ['wedding', 'modern', 'minimalist', 'terracotta', 'wendola'],
    coupleTitle: 'Nadia & Daniel',
    partnerOne: 'Nadia Kusuma',
    partnerOneBio: 'Interior stylist drawn to warm terracotta & natural light.',
    partnerTwo: 'Daniel Halim',
    partnerTwoBio: 'Film director & culinary enthusiast.',
    dateEyebrow: 'A COLORFUL EDITORIAL CELEBRATION',
    dateDisplay: '08 November 2026',
    venueName: 'Glasshouse Terracotta Courtyard',
    venueAddress: 'Jl. Petitenget No. 77, Seminyak, Bali',
    targetIso: '2026-11-08T09:30:00.000Z',
    heroStyle: 'terracotta-white',
    heroBg: '#ffffff',
    heroText: '#0f0f0f',
    heroMuted: '#d67a4b',
    bandBg: '#fdf7f4',
    rsvpBg: '#f7f7f7',
    theme: {
      id: 'theme-wendola-05',
      name: 'Wendola 05 — Terracotta Editorial',
      primaryColor: '#d67a4b',
      secondaryColor: '#fdf2ec',
      accentColor: '#252c43',
      backgroundColor: '#ffffff',
      surfaceColor: '#f7f7f7',
      textColor: '#0f0f0f',
      mutedTextColor: '#6a6a6a',
      headingFont: 'Cinzel',
      bodyFont: 'Manrope',
      borderRadius: 16,
      spacingScale: 1,
    },
    heroPhoto: PHOTOS.venue2,
    secondaryPhoto: PHOTOS.roses,
    galleryPhotos: [PHOTOS.venue2, PHOTOS.roses, PHOTOS.coupleHero1, PHOTOS.stationery, PHOTOS.bouquet, PHOTOS.venue3],
  },
];

export const WENDOLA_TEMPLATES: TemplateDefinition[] = WENDOLA_SUITE_CONFIGS.map((cfg) => ({
  id: cfg.id,
  name: cfg.name,
  description: cfg.description,
  category: cfg.category,
  eventType: 'wedding',
  tags: cfg.tags,
  accentSwatch: cfg.theme.primaryColor,
  isSystem: true,
  isImported: false,
  author: 'Mendaraa Design Studio',
  version: '1.0.0',
  compatibilityStatus: 'native',
  license: WENDOLA_INSPIRED_LICENSE,
  buildDocument: (projectId: string, projectName?: string) =>
    buildWendolaDocument(cfg, projectId, projectName),
}));
