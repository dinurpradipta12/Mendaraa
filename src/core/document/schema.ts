import { z } from 'zod';

export const CURRENT_SCHEMA_VERSION = 1 as const;

export const BreakpointSchema = z.enum(['desktop', 'tablet', 'mobile']);
export type Breakpoint = z.infer<typeof BreakpointSchema>;

export const EventTypeSchema = z.enum([
  'wedding',
  'engagement',
  'birthday',
  'graduation',
  'corporate',
  'custom',
]);
export type EventType = z.infer<typeof EventTypeSchema>;

export const ProjectStatusSchema = z.enum([
  'draft',
  'published',
  'unpublished',
  'archived',
]);
export type ProjectStatus = z.infer<typeof ProjectStatusSchema>;

export const TemplateCategorySchema = z.enum([
  'wedding',
  'engagement',
  'birthday',
  'graduation',
  'corporate',
  'minimalist',
  'elegant',
  'luxury',
  'modern',
  'traditional',
  'custom',
]);
export type TemplateCategory = z.infer<typeof TemplateCategorySchema>;

export const ComponentTypeSchema = z.enum([
  'text',
  'image',
  'video',
  'audio',
  'shape',
  'button',
  'divider',
  'icon',
  'countdown',
  'event-info',
  'map',
  'calendar',
  'rsvp',
  'couple-profile',
  'gallery',
  'slider',
  'banner',
  'navigation',
  'custom-html',
  'reusable-block',
]);
export type ComponentType = z.infer<typeof ComponentTypeSchema>;

export const FrameSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().min(16),
  height: z.number().min(8),
  rotation: z.number().default(0),
  visible: z.boolean().default(true),
});
export type Frame = z.infer<typeof FrameSchema>;

export const PartialFrameSchema = FrameSchema.partial();

export const ResponsiveLayoutSchema = z.object({
  desktop: FrameSchema,
  tablet: PartialFrameSchema.optional(),
  mobile: PartialFrameSchema.optional(),
});
export type ResponsiveLayout = z.infer<typeof ResponsiveLayoutSchema>;

export const AnimationTriggerSchema = z.enum([
  'entrance',
  'exit',
  'loop',
  'hover',
  'scroll',
  'click',
]);
export type AnimationTrigger = z.infer<typeof AnimationTriggerSchema>;

export const AnimationPresetSchema = z.enum([
  'none',
  'fade',
  'slide-up',
  'slide-down',
  'slide-left',
  'slide-right',
  'zoom',
  'scale',
  'rotate',
  'bounce',
  'reveal',
  'blur',
  'parallax',
  'custom',
]);
export type AnimationPreset = z.infer<typeof AnimationPresetSchema>;

export const KeyframeStepSchema = z.object({
  offset: z.number().min(0).max(1),
  opacity: z.number().min(0).max(1).optional(),
  translateX: z.number().optional(),
  translateY: z.number().optional(),
  scale: z.number().optional(),
  rotate: z.number().optional(),
  blur: z.number().min(0).optional(),
});
export type KeyframeStep = z.infer<typeof KeyframeStepSchema>;

export const ComponentAnimationSchema = z.object({
  id: z.string(),
  trigger: AnimationTriggerSchema.default('entrance'),
  preset: AnimationPresetSchema.default('fade'),
  durationMs: z.number().min(50).max(20000).default(700),
  delayMs: z.number().min(0).max(30000).default(0),
  easing: z.string().default('cubic-bezier(0.22, 1, 0.36, 1)'),
  direction: z.enum(['normal', 'reverse', 'alternate', 'alternate-reverse']).default('normal'),
  repeat: z.union([z.number().int().min(1).max(100), z.literal('infinite')]).default(1),
  playbackSpeed: z.number().min(0.25).max(4).default(1),
  keyframes: z.array(KeyframeStepSchema).optional(),
  trackColor: z.string().optional(),
});
export type ComponentAnimation = z.infer<typeof ComponentAnimationSchema>;

export const TypographyStyleSchema = z.object({
  fontFamily: z.string().default('Inter'),
  fontSize: z.number().min(8).max(240).default(16),
  tabletFontSize: z.number().min(8).max(240).optional(),
  mobileFontSize: z.number().min(8).max(240).optional(),
  fontWeight: z.union([z.number(), z.string()]).default(400),
  fontStyle: z.enum(['normal', 'italic']).default('normal').optional(),
  shearDeg: z.number().min(-45).max(45).default(0).optional(),
  lineHeight: z.number().min(0.6).max(4).default(1.4),
  letterSpacing: z.number().min(-10).max(40).default(0),
  textAlign: z.enum(['left', 'center', 'right', 'justify']).default('center'),
  textTransform: z.enum(['none', 'uppercase', 'lowercase', 'capitalize']).default('none'),
  textDecoration: z.enum(['none', 'underline', 'line-through']).default('none'),
});
export type TypographyStyle = z.infer<typeof TypographyStyleSchema>;

export const BlendModeSchema = z.enum([
  'normal',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
  'hard-light',
  'soft-light',
  'difference',
  'exclusion',
  'hue',
  'saturation',
  'color',
  'luminosity',
]);
export type BlendMode = z.infer<typeof BlendModeSchema>;

export const ComponentStyleSchema = z.object({
  color: z.string().optional(),
  backgroundColor: z.string().optional(),
  backgroundGradient: z.string().optional(),
  borderColor: z.string().optional(),
  borderWidth: z.number().min(0).max(40).default(0),
  borderStyle: z.enum(['solid', 'dashed', 'dotted', 'none']).default('solid'),
  borderRadius: z.number().min(0).max(999).default(0),
  boxShadow: z.string().optional(),
  textShadow: z.string().optional(),
  opacity: z.number().min(0).max(1).default(1),
  filterBlur: z.number().min(0).max(40).default(0).optional(),
  backdropBlur: z.number().min(0).max(40).default(0).optional(),
  blendMode: BlendModeSchema.default('normal').optional(),
  padding: z.number().min(0).max(120).default(0),
  objectFit: z.enum(['cover', 'contain', 'fill', 'none']).default('cover'),
  objectPosition: z.string().default('center'),
  imageMask: z.enum(['none', 'circle', 'arch', 'rounded', 'diamond', 'pill']).default('none'),
  typography: TypographyStyleSchema.optional(),
});
export type ComponentStyle = z.infer<typeof ComponentStyleSchema>;

export const CanvasComponentSchema = z.object({
  id: z.string(),
  type: ComponentTypeSchema,
  name: z.string().min(1),
  groupId: z.string().nullable().default(null),
  zIndex: z.number().int().default(0),
  locked: z.boolean().default(false),
  hidden: z.boolean().default(false),
  layout: ResponsiveLayoutSchema,
  style: ComponentStyleSchema.default({}),
  props: z.record(z.string(), z.unknown()).default({}),
  animations: z.array(ComponentAnimationSchema).default([]),
});
export type CanvasComponent = z.infer<typeof CanvasComponentSchema>;

export const LayerGroupSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  parentGroupId: z.string().nullable().default(null),
  locked: z.boolean().default(false),
  hidden: z.boolean().default(false),
  collapsed: z.boolean().default(false),
});
export type LayerGroup = z.infer<typeof LayerGroupSchema>;

export const PageBackgroundSchema = z.object({
  type: z.enum(['color', 'gradient', 'image', 'video']).default('color'),
  color: z.string().default('#faf8f5'),
  gradient: z.string().optional(),
  imageUrl: z.string().optional(),
  videoUrl: z.string().optional(),
  overlayColor: z.string().optional(),
  overlayOpacity: z.number().min(0).max(1).default(0),
  animation: z.enum(['none', 'ken-burns', 'gradient-shift', 'subtle-float']).default('none'),
});
export type PageBackground = z.infer<typeof PageBackgroundSchema>;

export const CanvasDimensionsSchema = z.object({
  desktop: z.object({ width: z.number().default(1024), height: z.number().default(760) }),
  tablet: z.object({ width: z.number().default(768), height: z.number().default(860) }),
  mobile: z.object({ width: z.number().default(390), height: z.number().default(780) }),
});
export type CanvasDimensions = z.infer<typeof CanvasDimensionsSchema>;

export const InvitationPageSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  order: z.number().int().min(0),
  canvas: CanvasDimensionsSchema.default({
    desktop: { width: 1024, height: 760 },
    tablet: { width: 768, height: 860 },
    mobile: { width: 390, height: 780 },
  }),
  background: PageBackgroundSchema.default({}),
  transition: z
    .enum([
      'none',
      'fade',
      'slide-up',
      'slide-down',
      'slide-left',
      'slide-right',
      'zoom',
      'blur',
      'flip',
    ])
    .default('fade'),
  transitionDurationMs: z.number().min(100).max(3000).default(520).optional(),
  transitionDelayMs: z.number().min(0).max(2000).default(0).optional(),
  transitionEasing: z.string().default('cubic-bezier(0.22, 1, 0.36, 1)').optional(),
  groups: z.array(LayerGroupSchema).default([]),
  components: z.array(CanvasComponentSchema).default([]),
});
export type InvitationPage = z.infer<typeof InvitationPageSchema>;

export const ThemeConfigSchema = z.object({
  id: z.string(),
  name: z.string(),
  primaryColor: z.string(),
  secondaryColor: z.string(),
  accentColor: z.string(),
  backgroundColor: z.string(),
  surfaceColor: z.string(),
  textColor: z.string(),
  mutedTextColor: z.string(),
  headingFont: z.string(),
  bodyFont: z.string(),
  borderRadius: z.number().default(12),
  spacingScale: z.number().default(1),
});
export type ThemeConfig = z.infer<typeof ThemeConfigSchema>;

export const AudioConfigSchema = z.object({
  enabled: z.boolean().default(false),
  sourceType: z.enum(['upload', 'youtube', 'url']).default('upload'),
  audioUrl: z.string().default(''),
  youtubeUrl: z.string().default(''),
  title: z.string().default('Background Music'),
  autoplayAfterCover: z.boolean().default(true),
  loop: z.boolean().default(true),
  volume: z.number().min(0).max(1).default(0.6),
  startSeconds: z.number().min(0).default(0).optional(),
  endSeconds: z.number().min(0).optional(),
  playerDesign: z.enum(['floating-pill', 'minimal-disc', 'hidden-control']).default('floating-pill'),
});
export type AudioConfig = z.infer<typeof AudioConfigSchema>;

export const CustomFontAssetSchema = z.object({
  id: z.string(),
  familyName: z.string().min(1),
  format: z.enum(['woff2', 'woff', 'ttf', 'otf']),
  url: z.string().min(1),
  weight: z.string().default('400'),
  style: z.string().default('normal'),
});
export type CustomFontAsset = z.infer<typeof CustomFontAssetSchema>;

export const MediaAssetRefSchema = z.object({
  id: z.string(),
  kind: z.enum(['image', 'audio', 'video', 'font']),
  name: z.string(),
  folder: z.string().default('All Media'),
  url: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number().nonnegative(),
  width: z.number().optional(),
  height: z.number().optional(),
  createdAt: z.string(),
});
export type MediaAssetRef = z.infer<typeof MediaAssetRefSchema>;

export const CoverGateAnimationSchema = z.enum([
  'slide-up',
  'slide-down',
  'fade',
  'zoom-out',
  'blur-dissolve',
  'curtain-split',
  'flip-open',
  'circle-reveal',
]);
export type CoverGateAnimation = z.infer<typeof CoverGateAnimationSchema>;

export const PublishConfigSchema = z.object({
  slug: z.string().default(''),
  seoTitle: z.string().default(''),
  seoDescription: z.string().default(''),
  ogImageUrl: z.string().default(''),
  coverGateEnabled: z.boolean().default(true),
  coverGateAnimation: CoverGateAnimationSchema.default('slide-up').optional(),
  coverGateDurationMs: z.number().min(250).max(2000).default(750).optional(),
  coverGateEasing: z.string().default('cubic-bezier(0.22, 1, 0.36, 1)').optional(),
  coverButtonLabel: z.string().default('Open Invitation'),
  coverGreetingPrefix: z.string().default('Dear'),
  allowRsvpUpdate: z.boolean().default(true),
  shareMessageTemplate: z.string().optional(),
  desktopViewEnabled: z.boolean().default(true).optional(),
  tabletViewEnabled: z.boolean().default(true).optional(),
  clientPortalEnabled: z.boolean().default(false).optional(),
  clientPortalPinHash: z.string().optional(),
  clientPortalPinSalt: z.string().optional(),
});
export type PublishConfig = z.infer<typeof PublishConfigSchema>;

export const InvitationDocumentSchema = z.object({
  schemaVersion: z.number().int().min(1).default(CURRENT_SCHEMA_VERSION),
  projectId: z.string(),
  name: z.string().min(1),
  eventType: EventTypeSchema.default('wedding'),
  theme: ThemeConfigSchema,
  audio: AudioConfigSchema.default({}),
  customFonts: z.array(CustomFontAssetSchema).default([]),
  mediaAssets: z.array(MediaAssetRefSchema).default([]),
  pages: z.array(InvitationPageSchema).min(1),
  publish: PublishConfigSchema.default({}),
  updatedAt: z.string(),
});
export type InvitationDocument = z.infer<typeof InvitationDocumentSchema>;

export interface ProjectRecord {
  id: string;
  workspaceId: string;
  ownerId: string;
  name: string;
  eventType: EventType;
  status: ProjectStatus;
  slug: string | null;
  thumbnailUrl: string | null;
  versionNumber: number;
  document: InvitationDocument;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface GuestRecord {
  id: string;
  projectId: string;
  fullName: string;
  displayName: string;
  email: string;
  phone: string;
  groupName: string;
  invitationStatus: 'pending' | 'sent' | 'opened';
  rsvpStatus: 'pending' | 'attending' | 'not_attending' | 'maybe';
  token: string;
  customFields: Record<string, string>;
  createdAt: string;
}

export interface RsvpRecord {
  id: string;
  projectId: string;
  guestId: string | null;
  token: string | null;
  respondentName: string;
  attendance: 'attending' | 'not_attending' | 'maybe';
  guestCount: number;
  message: string;
  customAnswers: Record<string, string>;
  submittedAt: string;
}

export interface AnalyticsSummary {
  totalVisits: number;
  uniqueVisits: number;
  guestLinkVisits: number;
  rsvpTotal: number;
  attendingCount: number;
  notAttendingCount: number;
  maybeCount: number;
  totalAttendees: number;
  devices: {
    mobile: number;
    tablet: number;
    desktop: number;
  };
  recentEvents: Array<{
    id: string;
    eventType: 'page_view' | 'guest_view' | 'rsvp_submit' | 'share_click';
    deviceCategory: 'mobile' | 'tablet' | 'desktop' | 'unknown';
    createdAt: string;
  }>;
}
