import {
  CURRENT_SCHEMA_VERSION,
  type EventType,
  type InvitationDocument,
  type TemplateCategory,
} from '../document/schema';
import { createBlankPage, createComponent, SYSTEM_THEMES } from '../document/defaults';
import { generateId } from '../utils/tokens';
import {
  resolveLicenseMetadata,
  type CompatibilityStatus,
  type TemplateImportReport,
  type TemplateLicenseMetadata,
  type TemplateVersionRecord,
} from '../importer/types';
import { STARTER_PACK_TEMPLATES } from './starterPackCatalog';
import { WENDOLA_TEMPLATES } from './wendolaTemplates';
import { buildCanvaPagesImportResult } from '../importer/canvaPagesImporter';

export interface TemplateDefinition {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  eventType: EventType;
  tags: string[];
  accentSwatch: string;
  isSystem: boolean;
  isImported?: boolean;
  author: string;
  version: string;
  sourceUrl?: string;
  importedAt?: string;
  thumbnailUrl?: string;
  compatibilityStatus: CompatibilityStatus;
  license: TemplateLicenseMetadata;
  versionHistory?: TemplateVersionRecord[];
  importReport?: TemplateImportReport;
  buildDocument: (projectId: string, projectName?: string) => InvitationDocument;
}

const MENDARAA_CORE_LICENSE: TemplateLicenseMetadata = resolveLicenseMetadata({
  licenseName: 'MIT',
  spdxId: 'MIT',
  originalAuthor: 'Mendaraa Design Studio',
  sourceRepository: 'https://mendaraa.com/templates',
  attributionRequired: false,
  commercialUseAllowed: true,
  modificationAllowed: true,
  redistributionAllowed: true,
});

function buildIvoryWeddingDoc(projectId: string, projectName = 'Alya & Rafi Wedding'): InvitationDocument {
  const theme = SYSTEM_THEMES[0];
  const cover = createBlankPage('Cover', 0, theme);
  cover.components = [
    createComponent('text', theme, {
      name: 'Eyebrow Title',
      zIndex: 1,
      layout: {
        desktop: { x: 262, y: 74, width: 500, height: 36, rotation: 0, visible: true },
        mobile: { x: 24, y: 54, width: 342, height: 32 },
      },
      style: {
        color: theme.primaryColor,
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 4,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: theme.bodyFont,
          fontSize: 13,
          mobileFontSize: 11,
          fontWeight: 600,
          lineHeight: 1.4,
          letterSpacing: 4,
          textAlign: 'center',
          textTransform: 'uppercase',
          textDecoration: 'none',
        },
      },
      props: { text: 'THE WEDDING CELEBRATION OF' },
      animations: [
        {
          id: 'anim_1',
          trigger: 'entrance',
          preset: 'fade',
          durationMs: 700,
          delayMs: 100,
          easing: 'ease-out',
          direction: 'normal',
          repeat: 1,
          playbackSpeed: 1,
        },
      ],
    }),
    createComponent('text', theme, {
      name: 'Couple Names',
      zIndex: 2,
      layout: {
        desktop: { x: 162, y: 120, width: 700, height: 92, rotation: 0, visible: true },
        mobile: { x: 20, y: 96, width: 350, height: 78 },
      },
      style: {
        color: theme.textColor,
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 4,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: 'Cormorant Garamond',
          fontSize: 64,
          mobileFontSize: 44,
          fontWeight: 600,
          lineHeight: 1.1,
          letterSpacing: 1,
          textAlign: 'center',
          textTransform: 'none',
          textDecoration: 'none',
        },
      },
      props: { text: 'Alya & Rafi' },
      animations: [
        {
          id: 'anim_2',
          trigger: 'entrance',
          preset: 'slide-up',
          durationMs: 850,
          delayMs: 220,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          direction: 'normal',
          repeat: 1,
          playbackSpeed: 1,
        },
      ],
    }),
    createComponent('image', theme, {
      name: 'Hero Portrait',
      zIndex: 3,
      layout: {
        desktop: { x: 332, y: 230, width: 360, height: 290, rotation: 0, visible: true },
        mobile: { x: 45, y: 190, width: 300, height: 240 },
      },
      style: {
        borderRadius: 180,
        borderColor: theme.secondaryColor,
        borderWidth: 2,
        borderStyle: 'solid',
        opacity: 1,
        padding: 0,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'arch',
      },
      props: {
        src: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1000&q=80',
        alt: 'Alya and Rafi portrait',
        caption: '',
      },
      animations: [
        {
          id: 'anim_3',
          trigger: 'entrance',
          preset: 'zoom',
          durationMs: 900,
          delayMs: 320,
          easing: 'ease-out',
          direction: 'normal',
          repeat: 1,
          playbackSpeed: 1,
        },
      ],
    }),
    createComponent('text', theme, {
      name: 'Personalized Guest Greeting',
      zIndex: 4,
      layout: {
        desktop: { x: 212, y: 548, width: 600, height: 56, rotation: 0, visible: true },
        mobile: { x: 20, y: 460, width: 350, height: 60 },
      },
      style: {
        color: theme.textColor,
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 4,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: 'Cormorant Garamond',
          fontSize: 28,
          mobileFontSize: 22,
          fontWeight: 500,
          lineHeight: 1.3,
          letterSpacing: 0,
          textAlign: 'center',
          textTransform: 'none',
          textDecoration: 'none',
        },
      },
      props: { text: 'Dear {{guest.name}}' },
    }),
    createComponent('text', theme, {
      name: 'Date & Venue Line',
      zIndex: 5,
      layout: {
        desktop: { x: 212, y: 612, width: 600, height: 40, rotation: 0, visible: true },
        mobile: { x: 20, y: 530, width: 350, height: 48 },
      },
      style: {
        color: theme.mutedTextColor,
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 4,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: theme.bodyFont,
          fontSize: 15,
          mobileFontSize: 13,
          fontWeight: 400,
          lineHeight: 1.5,
          letterSpacing: 1,
          textAlign: 'center',
          textTransform: 'none',
          textDecoration: 'none',
        },
      },
      props: { text: 'Sunday, June 20, 2027 • The Glass Pavilion, Ubud, Bali' },
    }),
  ];

  const details = createBlankPage('Event & Venue', 1, theme);
  details.components = [
    createComponent('couple-profile', theme, {
      name: 'Couple Profile',
      zIndex: 1,
      layout: {
        desktop: { x: 242, y: 40, width: 540, height: 220, rotation: 0, visible: true },
        mobile: { x: 20, y: 24, width: 350, height: 300 },
      },
    }),
    createComponent('countdown', theme, {
      name: 'Event Countdown',
      zIndex: 2,
      layout: {
        desktop: { x: 292, y: 284, width: 440, height: 108, rotation: 0, visible: true },
        mobile: { x: 20, y: 344, width: 350, height: 96 },
      },
    }),
    createComponent('event-info', theme, {
      name: 'Ceremony Info',
      zIndex: 3,
      layout: {
        desktop: { x: 72, y: 420, width: 420, height: 220, rotation: 0, visible: true },
        mobile: { x: 20, y: 458, width: 350, height: 210 },
      },
    }),
    createComponent('map', theme, {
      name: 'Venue Map',
      zIndex: 4,
      layout: {
        desktop: { x: 520, y: 420, width: 432, height: 220, rotation: 0, visible: true },
        mobile: { x: 20, y: 684, width: 350, height: 200 },
      },
    }),
    createComponent('calendar', theme, {
      name: 'Save Date Button',
      zIndex: 5,
      layout: {
        desktop: { x: 382, y: 672, width: 260, height: 48, rotation: 0, visible: true },
        mobile: { x: 65, y: 904, width: 260, height: 48 },
      },
    }),
  ];
  details.canvas.mobile.height = 990;

  const galleryPage = createBlankPage('Gallery & RSVP', 2, theme);
  galleryPage.components = [
    createComponent('gallery', theme, {
      name: 'Moment Gallery',
      zIndex: 1,
      layout: {
        desktop: { x: 60, y: 48, width: 460, height: 380, rotation: 0, visible: true },
        mobile: { x: 16, y: 24, width: 358, height: 320 },
      },
    }),
    createComponent('rsvp', theme, {
      name: 'Guest RSVP Form',
      zIndex: 2,
      layout: {
        desktop: { x: 548, y: 48, width: 420, height: 410, rotation: 0, visible: true },
        mobile: { x: 16, y: 364, width: 358, height: 400 },
      },
    }),
  ];
  galleryPage.canvas.mobile.height = 820;

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    projectId,
    name: projectName,
    eventType: 'wedding',
    theme,
    audio: {
      enabled: true,
      sourceType: 'youtube',
      audioUrl: '',
      youtubeUrl: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
      title: 'Garden Ceremony Instrumental',
      autoplayAfterCover: true,
      loop: true,
      volume: 0.55,
      playerDesign: 'floating-pill',
    },
    customFonts: [],
    mediaAssets: [],
    pages: [cover, details, galleryPage],
    publish: {
      slug: '',
      seoTitle: `${projectName} — Digital Invitation`,
      seoDescription: 'Join us in celebrating our wedding day.',
      ogImageUrl:
        'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=80',
      coverGateEnabled: true,
      coverButtonLabel: 'Open Invitation',
      coverGreetingPrefix: 'Dear',
      allowRsvpUpdate: true,
    },
    updatedAt: new Date().toISOString(),
  };
}

function buildBotanicalEngagementDoc(
  projectId: string,
  projectName = 'Nadia & Dimas Engagement'
): InvitationDocument {
  const theme = SYSTEM_THEMES[1];
  const cover = createBlankPage('Cover', 0, theme);
  cover.components = [
    createComponent('banner', theme, {
      name: 'Engagement Banner',
      zIndex: 1,
      props: {
        eyebrow: 'ENGAGEMENT CELEBRATION',
        title: 'Nadia & Dimas',
        subtitle: 'Saturday, August 14, 2027 • Bandung',
        imageUrl:
          'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1200&q=80',
        overlayOpacity: 0.42,
      },
    }),
    createComponent('text', theme, {
      name: 'Guest Greeting',
      zIndex: 2,
      layout: {
        desktop: { x: 212, y: 360, width: 600, height: 56, rotation: 0, visible: true },
        mobile: { x: 20, y: 290, width: 350, height: 56 },
      },
      props: { text: 'Warmly inviting {{guest.name}}' },
    }),
    createComponent('event-info', theme, {
      name: 'Engagement Details',
      zIndex: 3,
      layout: {
        desktop: { x: 80, y: 446, width: 420, height: 210, rotation: 0, visible: true },
        mobile: { x: 20, y: 360, width: 350, height: 210 },
      },
      props: {
        title: 'Intimate Engagement Dinner',
        dateText: 'Saturday, August 14, 2027',
        timeText: '06:00 PM — 09:30 PM WIB',
        venueName: 'Botanica Conservatory',
        address: 'Dago Pakar, Bandung, West Java',
        dressCode: 'Sage & Earth Tones',
      },
    }),
    createComponent('rsvp', theme, {
      name: 'RSVP Card',
      zIndex: 4,
      layout: {
        desktop: { x: 524, y: 446, width: 420, height: 390, rotation: 0, visible: true },
        mobile: { x: 20, y: 590, width: 350, height: 390 },
      },
    }),
  ];
  cover.canvas.desktop.height = 880;
  cover.canvas.mobile.height = 1020;

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    projectId,
    name: projectName,
    eventType: 'engagement',
    theme,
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
    customFonts: [],
    mediaAssets: [],
    pages: [cover],
    publish: {
      slug: '',
      seoTitle: `${projectName} — Engagement Invitation`,
      seoDescription: 'Celebrate our engagement evening together.',
      ogImageUrl: '',
      coverGateEnabled: true,
      coverButtonLabel: 'Open Invitation',
      coverGreetingPrefix: 'Dear',
      allowRsvpUpdate: true,
    },
    updatedAt: new Date().toISOString(),
  };
}

function buildMidnightBirthdayDoc(
  projectId: string,
  projectName = 'Elena Turns 30'
): InvitationDocument {
  const theme = SYSTEM_THEMES[2];
  const cover = createBlankPage('Soiree Cover', 0, theme);
  cover.components = [
    createComponent('text', theme, {
      name: 'Headline',
      zIndex: 1,
      layout: {
        desktop: { x: 162, y: 80, width: 700, height: 96, rotation: 0, visible: true },
        mobile: { x: 20, y: 56, width: 350, height: 80 },
      },
      style: {
        color: theme.primaryColor,
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 4,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: 'Cormorant Garamond',
          fontSize: 64,
          mobileFontSize: 42,
          fontWeight: 600,
          lineHeight: 1.05,
          letterSpacing: 2,
          textAlign: 'center',
          textTransform: 'uppercase',
          textDecoration: 'none',
        },
      },
      props: { text: 'Elena • Thirty' },
    }),
    createComponent('text', theme, {
      name: 'Guest Greeting',
      zIndex: 2,
      layout: {
        desktop: { x: 212, y: 196, width: 600, height: 48, rotation: 0, visible: true },
        mobile: { x: 20, y: 150, width: 350, height: 48 },
      },
      props: { text: 'Join us for cocktails & dinner, {{guest.name}}' },
    }),
    createComponent('countdown', theme, {
      name: 'Party Countdown',
      zIndex: 3,
      layout: {
        desktop: { x: 292, y: 274, width: 440, height: 108, rotation: 0, visible: true },
        mobile: { x: 20, y: 224, width: 350, height: 96 },
      },
      props: {
        targetDate: '2027-09-12T19:00:00+07:00',
        label: 'Until the midnight toast',
      },
    }),
    createComponent('event-info', theme, {
      name: 'Venue Info',
      zIndex: 4,
      layout: {
        desktop: { x: 76, y: 416, width: 420, height: 210, rotation: 0, visible: true },
        mobile: { x: 20, y: 344, width: 350, height: 210 },
      },
      props: {
        title: 'Rooftop Dinner & Jazz',
        dateText: 'Saturday, September 12, 2027',
        timeText: '07:00 PM — Late',
        venueName: 'Skye Lounge Jakarta',
        address: 'Menara BCA 56th Floor, Central Jakarta',
        dressCode: 'Black Tie / Gold Accent',
      },
    }),
    createComponent('rsvp', theme, {
      name: 'RSVP Form',
      zIndex: 5,
      layout: {
        desktop: { x: 528, y: 416, width: 420, height: 390, rotation: 0, visible: true },
        mobile: { x: 20, y: 576, width: 350, height: 390 },
      },
    }),
  ];
  cover.canvas.desktop.height = 860;
  cover.canvas.mobile.height = 1010;

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    projectId,
    name: projectName,
    eventType: 'birthday',
    theme,
    audio: {
      enabled: false,
      sourceType: 'upload',
      audioUrl: '',
      youtubeUrl: '',
      title: 'Background Music',
      autoplayAfterCover: true,
      loop: true,
      volume: 0.6,
      playerDesign: 'minimal-disc',
    },
    customFonts: [],
    mediaAssets: [],
    pages: [cover],
    publish: {
      slug: '',
      seoTitle: `${projectName} — Birthday Invitation`,
      seoDescription: 'An evening of music, dinner, and celebration.',
      ogImageUrl: '',
      coverGateEnabled: true,
      coverButtonLabel: 'Enter Soiree',
      coverGreetingPrefix: 'For',
      allowRsvpUpdate: true,
    },
    updatedAt: new Date().toISOString(),
  };
}

function buildCorporateSummitDoc(
  projectId: string,
  projectName = 'Mendaraa Design Summit 2027'
): InvitationDocument {
  const theme = SYSTEM_THEMES[4];
  const cover = createBlankPage('Summit Overview', 0, theme);
  cover.components = [
    createComponent('text', theme, {
      name: 'Summit Title',
      zIndex: 1,
      layout: {
        desktop: { x: 112, y: 64, width: 800, height: 84, rotation: 0, visible: true },
        mobile: { x: 20, y: 48, width: 350, height: 74 },
      },
      style: {
        color: theme.textColor,
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 4,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 44,
          mobileFontSize: 30,
          fontWeight: 700,
          lineHeight: 1.15,
          letterSpacing: -0.5,
          textAlign: 'center',
          textTransform: 'none',
          textDecoration: 'none',
        },
      },
      props: { text: 'Annual Design & Product Summit 2027' },
    }),
    createComponent('text', theme, {
      name: 'Executive Greeting',
      zIndex: 2,
      layout: {
        desktop: { x: 212, y: 164, width: 600, height: 48, rotation: 0, visible: true },
        mobile: { x: 20, y: 138, width: 350, height: 48 },
      },
      props: { text: 'VIP Invitation for {{guest.name}}' },
    }),
    createComponent('event-info', theme, {
      name: 'Conference Schedule',
      zIndex: 3,
      layout: {
        desktop: { x: 72, y: 248, width: 420, height: 220, rotation: 0, visible: true },
        mobile: { x: 20, y: 210, width: 350, height: 210 },
      },
      props: {
        title: 'Keynote & Executive Luncheon',
        dateText: 'Thursday, October 14, 2027',
        timeText: '09:00 AM — 05:00 PM WIB',
        venueName: 'Grand Ballroom, Pacific Place',
        address: 'SCBD, South Jakarta',
        dressCode: 'Business Smart',
      },
    }),
    createComponent('rsvp', theme, {
      name: 'Seat Registration',
      zIndex: 4,
      layout: {
        desktop: { x: 524, y: 248, width: 428, height: 390, rotation: 0, visible: true },
        mobile: { x: 20, y: 444, width: 350, height: 390 },
      },
      props: {
        heading: 'Confirm Delegate Seat',
        subheading: 'Please confirm your attendance for badge issuance.',
        maxGuests: 2,
        askMessage: true,
        customQuestion: 'Company / Role',
      },
    }),
    createComponent('calendar', theme, {
      name: 'Add to Work Calendar',
      zIndex: 5,
      layout: {
        desktop: { x: 152, y: 500, width: 260, height: 48, rotation: 0, visible: true },
        mobile: { x: 65, y: 856, width: 260, height: 48 },
      },
      props: {
        label: 'Add to Calendar',
        eventTitle: 'Annual Design & Product Summit 2027',
        startIso: '2027-10-14T09:00:00Z',
        endIso: '2027-10-14T17:00:00Z',
        location: 'Grand Ballroom, Pacific Place, Jakarta',
        description: 'VIP executive summit invitation.',
      },
    }),
  ];
  cover.canvas.mobile.height = 940;

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    projectId,
    name: projectName,
    eventType: 'corporate',
    theme,
    audio: {
      enabled: false,
      sourceType: 'upload',
      audioUrl: '',
      youtubeUrl: '',
      title: 'Background Music',
      autoplayAfterCover: false,
      loop: false,
      volume: 0.4,
      playerDesign: 'floating-pill',
    },
    customFonts: [],
    mediaAssets: [],
    pages: [cover],
    publish: {
      slug: '',
      seoTitle: `${projectName} — Delegate Invitation`,
      seoDescription: 'Official VIP invitation to the 2027 Design & Product Summit.',
      ogImageUrl: '',
      coverGateEnabled: false,
      coverButtonLabel: 'Open Invitation',
      coverGreetingPrefix: 'Welcome',
      allowRsvpUpdate: true,
    },
    updatedAt: new Date().toISOString(),
  };
}

function buildTerracottaGraduationDoc(
  projectId: string,
  projectName = 'Bima Graduation Dinner'
): InvitationDocument {
  const theme = SYSTEM_THEMES[3];
  const cover = createBlankPage('Celebration', 0, theme);
  cover.components = [
    createComponent('text', theme, {
      name: 'Graduation Title',
      zIndex: 1,
      layout: {
        desktop: { x: 162, y: 72, width: 700, height: 84, rotation: 0, visible: true },
        mobile: { x: 20, y: 50, width: 350, height: 76 },
      },
      props: { text: 'Class of 2027 • Bima Pratama' },
    }),
    createComponent('text', theme, {
      name: 'Greeting',
      zIndex: 2,
      layout: {
        desktop: { x: 212, y: 170, width: 600, height: 48, rotation: 0, visible: true },
        mobile: { x: 20, y: 136, width: 350, height: 48 },
      },
      props: { text: 'Dear {{guest.name}}, let us celebrate this milestone!' },
    }),
    createComponent('event-info', theme, {
      name: 'Dinner Details',
      zIndex: 3,
      layout: {
        desktop: { x: 72, y: 256, width: 420, height: 210, rotation: 0, visible: true },
        mobile: { x: 20, y: 208, width: 350, height: 210 },
      },
      props: {
        title: 'Graduation Family Dinner',
        dateText: 'Sunday, July 18, 2027',
        timeText: '05:30 PM — 09:00 PM WIB',
        venueName: 'Plataran Menteng',
        address: 'Jl. HOS. Cokroaminoto No. 42, Jakarta',
        dressCode: 'Smart Casual',
      },
    }),
    createComponent('rsvp', theme, {
      name: 'RSVP',
      zIndex: 4,
      layout: {
        desktop: { x: 524, y: 256, width: 428, height: 390, rotation: 0, visible: true },
        mobile: { x: 20, y: 440, width: 350, height: 390 },
      },
    }),
  ];
  cover.canvas.mobile.height = 880;

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    projectId,
    name: projectName,
    eventType: 'graduation',
    theme,
    audio: {
      enabled: false,
      sourceType: 'upload',
      audioUrl: '',
      youtubeUrl: '',
      title: 'Background Music',
      autoplayAfterCover: true,
      loop: true,
      volume: 0.5,
      playerDesign: 'floating-pill',
    },
    customFonts: [],
    mediaAssets: [],
    pages: [cover],
    publish: {
      slug: '',
      seoTitle: `${projectName} — Graduation Invitation`,
      seoDescription: 'Join our graduation celebration dinner.',
      ogImageUrl: '',
      coverGateEnabled: true,
      coverButtonLabel: 'Open Invitation',
      coverGreetingPrefix: 'Dear',
      allowRsvpUpdate: true,
    },
    updatedAt: new Date().toISOString(),
  };
}

function buildEvermoreWeddingDoc(
  projectId: string,
  projectName = 'Clementine & Oliver — Evermore'
): InvitationDocument {
  const theme = SYSTEM_THEMES.find((t) => t.id === 'theme-evermore-letterpress') ?? SYSTEM_THEMES[0];

  // Page 1: Formal Letterpress Invitation Suite
  const invitationPage = createBlankPage('The Invitation', 0, theme);
  invitationPage.canvas.desktop.height = 820;
  invitationPage.canvas.mobile.height = 860;
  invitationPage.components = [
    createComponent('image', theme, {
      name: 'Estate Left Photo',
      zIndex: 1,
      layout: {
        desktop: { x: 42, y: 120, width: 220, height: 270, rotation: -3, visible: true },
        mobile: { x: 20, y: 24, width: 165, height: 120, rotation: 0, visible: true },
      },
      style: {
        borderColor: '#fbf8f2',
        borderWidth: 6,
        borderStyle: 'solid',
        borderRadius: 0,
        boxShadow: '0 18px 36px -16px rgba(28, 35, 51, 0.28)',
        opacity: 1,
        padding: 0,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        src: '/templates/evermore/estate.jpg',
        alt: 'Ashcombe Park estate exterior',
        caption: '',
      },
    }),
    createComponent('image', theme, {
      name: 'Florals Right Photo',
      zIndex: 2,
      layout: {
        desktop: { x: 762, y: 210, width: 220, height: 280, rotation: 3, visible: true },
        mobile: { x: 205, y: 24, width: 165, height: 120, rotation: 0, visible: true },
      },
      style: {
        borderColor: '#fbf8f2',
        borderWidth: 6,
        borderStyle: 'solid',
        borderRadius: 0,
        boxShadow: '0 18px 36px -16px rgba(28, 35, 51, 0.28)',
        opacity: 1,
        padding: 0,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        src: '/templates/evermore/florals.jpg',
        alt: 'Botanical wedding florals',
        caption: '',
      },
    }),
    createComponent('shape', theme, {
      name: 'Cotton Paper Card',
      zIndex: 3,
      layout: {
        desktop: { x: 232, y: 52, width: 560, height: 710, rotation: 0, visible: true },
        mobile: { x: 16, y: 162, width: 358, height: 660, rotation: 0, visible: true },
      },
      style: {
        backgroundColor: '#fbf8f2',
        borderColor: 'rgba(34, 48, 77, 0.18)',
        borderWidth: 1,
        borderStyle: 'solid',
        borderRadius: 0,
        boxShadow: '0 24px 50px -22px rgba(28, 35, 51, 0.3)',
        opacity: 1,
        padding: 0,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: { shapeKind: 'rectangle' },
    }),
    createComponent('text', theme, {
      name: 'Monogram Crest',
      zIndex: 4,
      layout: {
        desktop: { x: 432, y: 84, width: 160, height: 48, rotation: 0, visible: true },
        mobile: { x: 115, y: 184, width: 160, height: 44, rotation: 0, visible: true },
      },
      style: {
        color: '#7a5a22',
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 4,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: 'Bodoni Moda',
          fontSize: 32,
          mobileFontSize: 26,
          fontWeight: 500,
          lineHeight: 1.1,
          letterSpacing: 4,
          textAlign: 'center',
          textTransform: 'uppercase',
          textDecoration: 'none',
        },
      },
      props: { text: 'C & O' },
    }),
    createComponent('text', theme, {
      name: 'Hosts Line',
      zIndex: 5,
      layout: {
        desktop: { x: 272, y: 146, width: 480, height: 68, rotation: 0, visible: true },
        mobile: { x: 32, y: 236, width: 326, height: 70, rotation: 0, visible: true },
      },
      style: {
        color: '#585f6f',
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 4,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: 'Hanken Grotesk',
          fontSize: 13,
          mobileFontSize: 12,
          fontWeight: 500,
          lineHeight: 1.65,
          letterSpacing: 1.5,
          textAlign: 'center',
          textTransform: 'uppercase',
          textDecoration: 'none',
        },
      },
      props: { text: 'MR & MRS EDWARD WARD\nrequest the pleasure of your company' },
    }),
    createComponent('text', theme, {
      name: 'Couple Names',
      zIndex: 6,
      layout: {
        desktop: { x: 256, y: 224, width: 512, height: 146, rotation: 0, visible: true },
        mobile: { x: 24, y: 314, width: 342, height: 124, rotation: 0, visible: true },
      },
      style: {
        color: '#22304d',
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 4,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: 'Bodoni Moda',
          fontSize: 48,
          mobileFontSize: 34,
          fontWeight: 400,
          lineHeight: 1.12,
          letterSpacing: 0,
          textAlign: 'center',
          textTransform: 'none',
          textDecoration: 'none',
        },
      },
      props: { text: 'Clementine Rose\n& Oliver James Hale' },
      animations: [
        {
          id: 'ev_anim_1',
          trigger: 'entrance',
          preset: 'fade',
          durationMs: 850,
          delayMs: 120,
          easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
          direction: 'normal',
          repeat: 1,
          playbackSpeed: 1,
        },
      ],
    }),
    createComponent('text', theme, {
      name: 'Personalized Guest Greeting',
      zIndex: 7,
      layout: {
        desktop: { x: 282, y: 382, width: 460, height: 48, rotation: 0, visible: true },
        mobile: { x: 28, y: 446, width: 334, height: 44, rotation: 0, visible: true },
      },
      style: {
        color: '#7a5a22',
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 4,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: 'Bodoni Moda',
          fontSize: 22,
          mobileFontSize: 18,
          fontWeight: 500,
          lineHeight: 1.3,
          letterSpacing: 0.5,
          textAlign: 'center',
          textTransform: 'none',
          textDecoration: 'none',
        },
      },
      props: { text: 'Dear {{guest.name}}' },
    }),
    createComponent('divider', theme, {
      name: 'Gold Foil Rule',
      zIndex: 8,
      layout: {
        desktop: { x: 392, y: 438, width: 240, height: 22, rotation: 0, visible: true },
        mobile: { x: 95, y: 498, width: 200, height: 20, rotation: 0, visible: true },
      },
      style: {
        color: '#b28c45',
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 0.85,
        padding: 0,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: { variant: 'ornament', thickness: 1 },
    }),
    createComponent('text', theme, {
      name: 'Date & Venue Wording',
      zIndex: 9,
      layout: {
        desktop: { x: 272, y: 472, width: 480, height: 118, rotation: 0, visible: true },
        mobile: { x: 28, y: 526, width: 334, height: 118, rotation: 0, visible: true },
      },
      style: {
        color: '#1c2333',
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 4,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: 'Hanken Grotesk',
          fontSize: 15,
          mobileFontSize: 13,
          fontWeight: 400,
          lineHeight: 1.65,
          letterSpacing: 0.3,
          textAlign: 'center',
          textTransform: 'none',
          textDecoration: 'none',
        },
      },
      props: {
        text: 'Saturday, the nineteenth of June 2027 · 2:00 pm\nAshcombe Park · Little Wrenham, Oxfordshire\nBlack tie optional · Carriages at midnight',
      },
    }),
    createComponent('button', theme, {
      name: 'Reply Button',
      zIndex: 10,
      layout: {
        desktop: { x: 302, y: 626, width: 196, height: 46, rotation: 0, visible: true },
        mobile: { x: 36, y: 668, width: 318, height: 44, rotation: 0, visible: true },
      },
      style: {
        backgroundColor: '#22304d',
        color: '#fbf8f2',
        borderRadius: 0,
        borderWidth: 0,
        borderStyle: 'solid',
        opacity: 1,
        padding: 12,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: 'Hanken Grotesk',
          fontSize: 12,
          fontWeight: 600,
          lineHeight: 1.2,
          letterSpacing: 2.2,
          textAlign: 'center',
          textTransform: 'uppercase',
          textDecoration: 'none',
        },
      },
      props: { label: 'Reply by 1 May', href: '#rsvp', action: 'scroll-rsvp' },
    }),
    createComponent('calendar', theme, {
      name: 'Save Date Calendar',
      zIndex: 11,
      layout: {
        desktop: { x: 518, y: 626, width: 204, height: 46, rotation: 0, visible: true },
        mobile: { x: 36, y: 724, width: 318, height: 44, rotation: 0, visible: true },
      },
      style: {
        backgroundColor: 'transparent',
        color: '#22304d',
        borderColor: 'rgba(34, 48, 77, 0.32)',
        borderWidth: 1,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 10,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        label: 'Add to Calendar',
        eventTitle: 'Clementine & Oliver Wedding',
        startIso: '2027-06-19T13:00:00Z',
        endIso: '2027-06-19T23:00:00Z',
        location: 'Ashcombe Park, Little Wrenham, Oxfordshire',
        description: 'Ceremony in the Walled Garden at 2:00 pm, reception in the Tithe Barn.',
      },
    }),
  ];

  // Page 2: Deep Navy Countdown Band & Our Story
  const storyPage = createBlankPage('Countdown & Story', 1, theme);
  storyPage.canvas.desktop.height = 780;
  storyPage.canvas.mobile.height = 880;
  storyPage.components = [
    createComponent('countdown', theme, {
      name: 'Until We Say I Do',
      zIndex: 1,
      layout: {
        desktop: { x: 0, y: 0, width: 1024, height: 152, rotation: 0, visible: true },
        mobile: { x: 0, y: 0, width: 390, height: 140, rotation: 0, visible: true },
      },
      style: {
        backgroundColor: '#171f31',
        color: '#e2cb92',
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 24,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: 'Bodoni Moda',
          fontSize: 30,
          mobileFontSize: 22,
          fontWeight: 500,
          lineHeight: 1.1,
          letterSpacing: 1,
          textAlign: 'center',
          textTransform: 'none',
          textDecoration: 'none',
        },
      },
      props: {
        targetDate: '2027-06-19T14:00:00+01:00',
        label: 'UNTIL WE SAY I DO · 19 JUNE 2027',
      },
    }),
    createComponent('image', theme, {
      name: 'Couple Garden Portrait',
      zIndex: 2,
      layout: {
        desktop: { x: 76, y: 210, width: 360, height: 480, rotation: 0, visible: true },
        mobile: { x: 35, y: 170, width: 320, height: 280, rotation: 0, visible: true },
      },
      style: {
        borderColor: '#fbf8f2',
        borderWidth: 10,
        borderStyle: 'solid',
        borderRadius: 0,
        boxShadow: '0 22px 44px -18px rgba(28, 35, 51, 0.25)',
        opacity: 1,
        padding: 0,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        src: '/templates/evermore/couple.jpg',
        alt: 'Clementine and Oliver at Ashcombe Park',
        caption: 'Ashcombe Park, the afternoon we chose it',
      },
    }),
    createComponent('reusable-block', theme, {
      name: 'Our Story Card',
      zIndex: 3,
      layout: {
        desktop: { x: 484, y: 230, width: 468, height: 420, rotation: 0, visible: true },
        mobile: { x: 20, y: 474, width: 350, height: 370, rotation: 0, visible: true },
      },
      style: {
        backgroundColor: '#fbf8f2',
        color: '#1c2333',
        borderColor: 'rgba(34, 48, 77, 0.16)',
        borderWidth: 1,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 36,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        badge: 'OUR STORY · EST. WINTER 2019',
        title: 'A library card, a borrowed umbrella and seven years since',
        body: 'We met in the reading room of the Kingsbridge library in the winter of 2019, both reaching for the last copy of the same book. Seven years, two flats and one opinionated spaniel later, we would love you to be with us in the garden where Clementine’s grandparents were married.',
      },
    }),
  ];

  // Page 3: Ceremony, Reception & Stay Gallery
  const detailsPage = createBlankPage('Ceremony & Stay', 2, theme);
  detailsPage.background.color = '#ebe3d4';
  detailsPage.canvas.desktop.height = 820;
  detailsPage.canvas.mobile.height = 1040;
  detailsPage.components = [
    createComponent('event-info', theme, {
      name: 'The Ceremony Card',
      zIndex: 1,
      layout: {
        desktop: { x: 64, y: 52, width: 430, height: 240, rotation: 0, visible: true },
        mobile: { x: 20, y: 28, width: 350, height: 220, rotation: 0, visible: true },
      },
      props: {
        title: 'The Ceremony — 2:00 pm',
        dateText: 'Saturday, 19 June 2027',
        timeText: '2:00 pm · Seated by 1:45 pm',
        venueName: 'The Walled Garden, Ashcombe Park',
        address: 'Wet weather: The Orangery beside the main house',
        dressCode: 'Unplugged ceremony · Phones away',
      },
    }),
    createComponent('event-info', theme, {
      name: 'The Reception Card',
      zIndex: 2,
      layout: {
        desktop: { x: 530, y: 52, width: 430, height: 240, rotation: 0, visible: true },
        mobile: { x: 20, y: 268, width: 350, height: 220, rotation: 0, visible: true },
      },
      props: {
        title: 'The Reception — 5:30 pm',
        dateText: 'Saturday, 19 June 2027',
        timeText: '5:30 pm — Carriages at midnight',
        venueName: 'The Tithe Barn, Ashcombe Park',
        address: 'Three-course dinner, speeches, and live band from 8:30 pm',
        dressCode: 'Black Tie Optional',
      },
    }),
    createComponent('gallery', theme, {
      name: 'Estate & Stay Gallery',
      zIndex: 3,
      layout: {
        desktop: { x: 64, y: 326, width: 896, height: 430, rotation: 0, visible: true },
        mobile: { x: 20, y: 512, width: 350, height: 480, rotation: 0, visible: true },
      },
      props: {
        layoutMode: 'grid',
        columns: 3,
        gap: 16,
        borderRadius: 0,
        autoplay: false,
        showArrows: true,
        showPagination: true,
        lightbox: true,
        images: [
          { id: 'ev_g1', url: '/templates/evermore/ceremony.jpg', caption: 'The Walled Garden' },
          { id: 'ev_g2', url: '/templates/evermore/reception.jpg', caption: 'The Tithe Barn' },
          { id: 'ev_g3', url: '/templates/evermore/stay-hotel.jpg', caption: 'Ashcombe House Hotel' },
          { id: 'ev_g4', url: '/templates/evermore/stay-inn.jpg', caption: 'The Wrenham Inn' },
          { id: 'ev_g5', url: '/templates/evermore/stay-rectory.jpg', caption: 'The Old Rectory' },
          { id: 'ev_g6', url: '/templates/evermore/estate.jpg', caption: 'Ashcombe Park Estate' },
        ],
      },
    }),
  ];

  // Page 4: Reply Card (RSVP) & Registry
  const rsvpPage = createBlankPage('Reply Card (RSVP)', 3, theme);
  rsvpPage.canvas.desktop.height = 680;
  rsvpPage.canvas.mobile.height = 760;
  rsvpPage.components = [
    createComponent('rsvp', theme, {
      name: 'Evermore Reply Card',
      zIndex: 1,
      layout: {
        desktop: { x: 84, y: 80, width: 470, height: 440, rotation: 0, visible: true },
        mobile: { x: 20, y: 36, width: 350, height: 420, rotation: 0, visible: true },
      },
      props: {
        heading: 'Kindly Reply by 1 May 2027',
        subheading: 'Please confirm your attendance and menu preferences below.',
        maxGuests: 4,
        askMessage: true,
        customQuestion: 'Menu choice & dietary notes',
      },
    }),
    createComponent('reusable-block', theme, {
      name: 'Registry & Wishes Note',
      zIndex: 2,
      layout: {
        desktop: { x: 590, y: 120, width: 350, height: 320, rotation: 0, visible: true },
        mobile: { x: 20, y: 484, width: 350, height: 220, rotation: 0, visible: true },
      },
      style: {
        backgroundColor: '#171f31',
        color: '#fbf8f2',
        borderColor: '#7a5a22',
        borderWidth: 1,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 32,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        badge: 'REGISTRY & CARRIAGES',
        title: 'Your presence is our greatest gift',
        body: 'Everything takes place at Ashcombe Park. Local taxis and midnight carriages can be arranged via the venue concierge.',
      },
    }),
  ];

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    projectId,
    name: projectName,
    eventType: 'wedding',
    theme,
    audio: {
      enabled: false,
      sourceType: 'upload',
      audioUrl: '',
      youtubeUrl: '',
      title: 'String Trio Prelude',
      autoplayAfterCover: true,
      loop: true,
      volume: 0.5,
      playerDesign: 'floating-pill',
    },
    customFonts: [],
    mediaAssets: [],
    pages: [invitationPage, storyPage, detailsPage, rsvpPage],
    publish: {
      slug: '',
      seoTitle: `${projectName} — Wedding Invitation`,
      seoDescription:
        'Clementine Rose & Oliver James Hale request the pleasure of your company on 19 June 2027 at Ashcombe Park, Oxfordshire.',
      ogImageUrl: '/templates/evermore/estate.jpg',
      coverGateEnabled: true,
      coverButtonLabel: 'Press Seal to Open',
      coverGreetingPrefix: 'An invitation for',
      allowRsvpUpdate: true,
    },
    updatedAt: new Date().toISOString(),
  };
}

function buildCanvaOliveBotanicalDoc(
  projectId: string,
  projectName = 'Olive & Gold Botanical (Canva)'
): InvitationDocument {
  const imported = buildCanvaPagesImportResult(
    [
      {
        fileName: 'canva-olive-cover.png',
        dataUrl: '/templates/canva/botanical-ivory-canva-bg.png',
        mimeType: 'image/png',
        sizeBytes: 1200000,
      },
      {
        fileName: 'canva-olive-details.png',
        dataUrl: '/templates/canva/botanical-ivory-canva-bg.png',
        mimeType: 'image/png',
        sizeBytes: 1200000,
      },
    ],
    {
      templateName: projectName,
      category: 'wedding',
      eventType: 'wedding',
      author: 'Canva × Mendaraa Studio',
      sourceUrl: 'https://canva.link/b1ch3lw0inlyyxq',
      includePlaceholders: true,
      primaryColor: '#5c6b4f',
      textColor: '#2a2a24',
      backgroundColor: '#f8f5ee',
    }
  );
  return {
    ...imported.document!,
    projectId,
    name: projectName,
  };
}

export const SYSTEM_TEMPLATES: TemplateDefinition[] = [
  ...WENDOLA_TEMPLATES,
  {
    id: 'tpl-canva-olive-gold-botanical',
    name: 'Olive & Gold Botanical (Canva Hybrid)',
    description:
      'Designed in Canva (watercolor olive leaves & gold frame) and imported into Mendaraa with fully editable native placeholders (couple names, guest greeting, countdown, event details & RSVP).',
    category: 'wedding',
    eventType: 'wedding',
    tags: ['canva', 'wedding', 'luxury', 'botanical', 'hybrid'],
    accentSwatch: '#5c6b4f',
    isSystem: true,
    isImported: true,
    author: 'Canva × Mendaraa Studio',
    version: '1.0.0',
    sourceUrl: 'https://canva.link/b1ch3lw0inlyyxq',
    compatibilityStatus: 'native',
    license: MENDARAA_CORE_LICENSE,
    buildDocument: buildCanvaOliveBotanicalDoc,
  },
  {
    id: 'tpl-evermore-letterpress-wedding',
    name: 'Evermore Letterpress Wedding',
    description:
      'Ink navy on cotton paper, antique gold foil, Bodoni Moda serif, 4-page suite with story, stay gallery & RSVP.',
    category: 'wedding',
    eventType: 'wedding',
    tags: ['wedding', 'luxury', 'elegant', 'traditional'],
    accentSwatch: '#22304d',
    isSystem: true,
    author: 'Mendaraa Design Studio',
    version: '1.0.0',
    compatibilityStatus: 'native',
    license: MENDARAA_CORE_LICENSE,
    buildDocument: buildEvermoreWeddingDoc,
  },
  {
    id: 'tpl-ivory-editorial-wedding',
    name: 'Ivory Editorial Wedding',
    description: 'Timeless serif typography, arch portrait frame, multi-page ceremony & RSVP.',
    category: 'wedding',
    eventType: 'wedding',
    tags: ['wedding', 'elegant', 'minimalist'],
    accentSwatch: '#8b6f47',
    isSystem: true,
    author: 'Mendaraa Design Studio',
    version: '1.0.0',
    compatibilityStatus: 'native',
    license: MENDARAA_CORE_LICENSE,
    buildDocument: buildIvoryWeddingDoc,
  },
  {
    id: 'tpl-botanical-engagement',
    name: 'Botanical Garden Engagement',
    description: 'Soft sage palette with hero banner, dinner details, and integrated RSVP.',
    category: 'engagement',
    eventType: 'engagement',
    tags: ['engagement', 'modern', 'minimalist'],
    accentSwatch: '#4a5d4e',
    isSystem: true,
    author: 'Mendaraa Design Studio',
    version: '1.0.0',
    compatibilityStatus: 'native',
    license: MENDARAA_CORE_LICENSE,
    buildDocument: buildBotanicalEngagementDoc,
  },
  {
    id: 'tpl-midnight-soiree-birthday',
    name: 'Midnight Gold Soiree',
    description: 'High-contrast dark editorial layout with live countdown and rooftop venue card.',
    category: 'birthday',
    eventType: 'birthday',
    tags: ['birthday', 'luxury', 'elegant', 'modern'],
    accentSwatch: '#d6b47c',
    isSystem: true,
    author: 'Mendaraa Design Studio',
    version: '1.0.0',
    compatibilityStatus: 'native',
    license: MENDARAA_CORE_LICENSE,
    buildDocument: buildMidnightBirthdayDoc,
  },
  {
    id: 'tpl-slate-corporate-summit',
    name: 'Executive Summit & Gala',
    description: 'Clean Swiss-inspired corporate event layout with delegate registration and calendar sync.',
    category: 'corporate',
    eventType: 'corporate',
    tags: ['corporate', 'minimalist', 'modern'],
    accentSwatch: '#1e293b',
    isSystem: true,
    author: 'Mendaraa Design Studio',
    version: '1.0.0',
    compatibilityStatus: 'native',
    license: MENDARAA_CORE_LICENSE,
    buildDocument: buildCorporateSummitDoc,
  },
  {
    id: 'tpl-terracotta-graduation',
    name: 'Terracotta Milestone',
    description: 'Warm celebration design crafted for graduation dinners and family gatherings.',
    category: 'graduation',
    eventType: 'graduation',
    tags: ['graduation', 'traditional', 'elegant'],
    accentSwatch: '#a6543c',
    isSystem: true,
    author: 'Mendaraa Design Studio',
    version: '1.0.0',
    compatibilityStatus: 'native',
    license: MENDARAA_CORE_LICENSE,
    buildDocument: buildTerracottaGraduationDoc,
  },
  ...STARTER_PACK_TEMPLATES,
];

export function cloneDocumentAsTemplate(
  doc: InvitationDocument,
  name: string,
  category: TemplateCategory,
  overrides?: Partial<
    Pick<
      TemplateDefinition,
      | 'id'
      | 'description'
      | 'tags'
      | 'author'
      | 'version'
      | 'sourceUrl'
      | 'importedAt'
      | 'thumbnailUrl'
      | 'compatibilityStatus'
      | 'license'
      | 'versionHistory'
      | 'importReport'
      | 'isImported'
    >
  >
): TemplateDefinition {
  const snapshot = structuredClone(doc);
  return {
    id: overrides?.id ?? generateId('tpl'),
    name,
    description: overrides?.description ?? `Custom template saved from "${doc.name}".`,
    category,
    eventType: doc.eventType,
    tags: overrides?.tags ?? [category, 'custom'],
    accentSwatch: doc.theme.primaryColor,
    isSystem: false,
    isImported: overrides?.isImported ?? false,
    author: overrides?.author ?? 'Workspace Creator',
    version: overrides?.version ?? '1.0.0',
    sourceUrl: overrides?.sourceUrl,
    importedAt: overrides?.importedAt,
    thumbnailUrl: overrides?.thumbnailUrl,
    compatibilityStatus: overrides?.compatibilityStatus ?? 'native',
    license: overrides?.license ?? MENDARAA_CORE_LICENSE,
    versionHistory: overrides?.versionHistory,
    importReport: overrides?.importReport,
    buildDocument: (projectId: string, projectName?: string) => ({
      ...structuredClone(snapshot),
      projectId,
      name: projectName ?? name,
      updatedAt: new Date().toISOString(),
    }),
  };
}
