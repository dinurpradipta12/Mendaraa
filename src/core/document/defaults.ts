import {
  CURRENT_SCHEMA_VERSION,
  type Breakpoint,
  type CanvasComponent,
  type ComponentType,
  type EventType,
  type Frame,
  type InvitationDocument,
  type InvitationPage,
  type PublishConfig,
  type ResponsiveLayout,
  type ThemeConfig,
} from './schema';
import { generateId } from '../utils/tokens';

export const SYSTEM_THEMES: ThemeConfig[] = [
  {
    id: 'theme-ivory-gold',
    name: 'Ivory & Warm Gold',
    primaryColor: '#8b6f47',
    secondaryColor: '#d4c3a3',
    accentColor: '#b8945f',
    backgroundColor: '#faf7f2',
    surfaceColor: '#ffffff',
    textColor: '#292524',
    mutedTextColor: '#78716c',
    headingFont: 'Cormorant Garamond',
    bodyFont: 'Plus Jakarta Sans',
    borderRadius: 12,
    spacingScale: 1,
  },
  {
    id: 'theme-botanical-sage',
    name: 'Botanical Sage',
    primaryColor: '#4a5d4e',
    secondaryColor: '#dce3dc',
    accentColor: '#7c9070',
    backgroundColor: '#f6f8f5',
    surfaceColor: '#ffffff',
    textColor: '#1f2922',
    mutedTextColor: '#5c6b60',
    headingFont: 'Playfair Display',
    bodyFont: 'Inter',
    borderRadius: 16,
    spacingScale: 1,
  },
  {
    id: 'theme-midnight-editorial',
    name: 'Midnight Editorial',
    primaryColor: '#d6b47c',
    secondaryColor: '#27272a',
    accentColor: '#e5c998',
    backgroundColor: '#141416',
    surfaceColor: '#1e1e22',
    textColor: '#f5f5f4',
    mutedTextColor: '#a8a29e',
    headingFont: 'Cormorant Garamond',
    bodyFont: 'Inter',
    borderRadius: 8,
    spacingScale: 1,
  },
  {
    id: 'theme-terracotta-bloom',
    name: 'Terracotta Bloom',
    primaryColor: '#a6543c',
    secondaryColor: '#f0dfd8',
    accentColor: '#c9785d',
    backgroundColor: '#fdf8f5',
    surfaceColor: '#ffffff',
    textColor: '#36231d',
    mutedTextColor: '#85675e',
    headingFont: 'Playfair Display',
    bodyFont: 'Plus Jakarta Sans',
    borderRadius: 14,
    spacingScale: 1,
  },
  {
    id: 'theme-modern-slate',
    name: 'Modern Slate',
    primaryColor: '#1e293b',
    secondaryColor: '#e2e8f0',
    accentColor: '#475569',
    backgroundColor: '#f8fafc',
    surfaceColor: '#ffffff',
    textColor: '#0f172a',
    mutedTextColor: '#64748b',
    headingFont: 'Plus Jakarta Sans',
    bodyFont: 'Inter',
    borderRadius: 10,
    spacingScale: 1,
  },
  {
    id: 'theme-evermore-letterpress',
    name: 'Evermore Letterpress',
    primaryColor: '#22304d',
    secondaryColor: '#e8dec9',
    accentColor: '#7a5a22',
    backgroundColor: '#f3ede2',
    surfaceColor: '#fbf8f2',
    textColor: '#1c2333',
    mutedTextColor: '#585f6f',
    headingFont: 'Bodoni Moda',
    bodyFont: 'Hanken Grotesk',
    borderRadius: 0,
    spacingScale: 1,
  },
];

export const GOOGLE_FONT_CATALOG = [
  'Bodoni Moda',
  'Hanken Grotesk',
  'Cormorant Garamond',
  'Playfair Display',
  'Plus Jakarta Sans',
  'Inter',
  'Lora',
  'Merriweather',
  'Montserrat',
  'Poppins',
  'Great Vibes',
  'Cinzel',
  'DM Sans',
  'Libre Baskerville',
] as const;

/**
 * Detects untouched legacy default mobile stub ({ x: 24, width: 342 }) from older component creation
 * so existing saved projects automatically benefit from clean proportional responsive scaling.
 */
function isLegacyMobileStub(mobile: Partial<Frame> | undefined): boolean {
  if (!mobile) return true;
  const keys = Object.keys(mobile).filter((k) => mobile[k as keyof Frame] !== undefined);
  return (
    keys.length === 2 &&
    mobile.x === 24 &&
    mobile.width === 342 &&
    mobile.y === undefined &&
    mobile.height === undefined
  );
}

export interface ContentBounds {
  cx: number;
  cy: number;
  width: number;
  height: number;
}

/**
 * Computes the bounding box of visible non-full-bleed desktop components on a page
 * so Mobile/Tablet views scale the actual design content comfortably instead of shrinking empty side margins.
 */
export function getPageContentBounds(page: InvitationPage): ContentBounds {
  const srcW = Math.max(1, page.canvas.desktop.width);
  const srcH = Math.max(1, page.canvas.desktop.height);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const cmp of page.components) {
    if (cmp.hidden) continue;
    const f = cmp.layout.desktop;
    if (!f.visible) continue;
    if (f.width >= srcW * 0.92 && f.height >= srcH * 0.92) continue;
    minX = Math.min(minX, f.x);
    minY = Math.min(minY, f.y);
    maxX = Math.max(maxX, f.x + f.width);
    maxY = Math.max(maxY, f.y + f.height);
  }

  if (!Number.isFinite(minX)) {
    return { cx: srcW / 2, cy: srcH / 2, width: srcW, height: srcH };
  }

  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  return {
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    width,
    height,
  };
}

export function getUniformBreakpointScale(
  breakpoint: Breakpoint,
  canvasDims?: InvitationPage['canvas'],
  contentBounds?: ContentBounds
): number {
  if (breakpoint === 'desktop' || !canvasDims) return 1;
  const dstW = Math.max(1, canvasDims[breakpoint].width);
  const dstH = Math.max(1, canvasDims[breakpoint].height);

  if (contentBounds) {
    const padX = Math.min(48, Math.round(dstW * 0.1));
    const padY = Math.min(64, Math.round(dstH * 0.1));
    return Math.min(
      1,
      (dstW - padX) / Math.max(1, contentBounds.width),
      (dstH - padY) / Math.max(1, contentBounds.height)
    );
  }

  const srcW = Math.max(1, canvasDims.desktop.width);
  const srcH = Math.max(1, canvasDims.desktop.height);
  return Math.min(dstW / srcW, dstH / srcH);
}

export function resolveEffectiveBreakpoint(
  requested: Breakpoint,
  publish?: Partial<PublishConfig>
): Breakpoint {
  const desktopEnabled = publish?.desktopViewEnabled !== false;
  const tabletEnabled = publish?.tabletViewEnabled !== false;
  if (requested === 'desktop' && !desktopEnabled) {
    return tabletEnabled ? 'tablet' : 'mobile';
  }
  if (requested === 'tablet' && !tabletEnabled) {
    return 'mobile';
  }
  return requested;
}

export function resolveFrame(
  layout: ResponsiveLayout,
  breakpoint: Breakpoint,
  canvasDims?: InvitationPage['canvas'],
  contentBounds?: ContentBounds
): Frame {
  if (breakpoint === 'desktop') {
    return layout.desktop;
  }

  const baseDesktop = layout.desktop;
  let scaledBase: Frame = baseDesktop;

  if (canvasDims) {
    const srcW = Math.max(1, canvasDims.desktop.width);
    const srcH = Math.max(1, canvasDims.desktop.height);
    const dstW = Math.max(1, canvasDims[breakpoint].width);
    const dstH = Math.max(1, canvasDims[breakpoint].height);

    const isFullWidth = baseDesktop.width >= srcW * 0.92;
    const isFullHeight = baseDesktop.height >= srcH * 0.92;

    const s = getUniformBreakpointScale(breakpoint, canvasDims, contentBounds);
    const anchorSrcCx = contentBounds ? contentBounds.cx : srcW / 2;
    const anchorSrcCy = contentBounds ? contentBounds.cy : srcH / 2;
    const dstCx = dstW / 2;
    const dstCy = dstH / 2;

    const elCx = baseDesktop.x + baseDesktop.width / 2;
    const elCy = baseDesktop.y + baseDesktop.height / 2;

    const nextW = isFullWidth ? dstW : Math.max(16, Math.round(baseDesktop.width * s));
    const nextH = isFullHeight ? dstH : Math.max(8, Math.round(baseDesktop.height * s));
    const nextCx = dstCx + (elCx - anchorSrcCx) * s;
    const nextCy = dstCy + (elCy - anchorSrcCy) * s;

    scaledBase = {
      ...baseDesktop,
      x: isFullWidth ? 0 : Math.round(nextCx - nextW / 2),
      y: isFullHeight ? 0 : Math.round(nextCy - nextH / 2),
      width: nextW,
      height: nextH,
    };
  }

  if (breakpoint === 'tablet') {
    return {
      ...scaledBase,
      ...(layout.tablet ?? {}),
    };
  }

  const explicitMobile = isLegacyMobileStub(layout.mobile) ? undefined : layout.mobile;
  return {
    ...scaledBase,
    ...(layout.tablet && !canvasDims ? layout.tablet : {}),
    ...(explicitMobile ?? {}),
  };
}

/**
 * Automatically adapts a page's Tablet or Desktop layout from its current Mobile layout
 * without ever altering the resolved Mobile frames or Mobile font sizes.
 *
 * - Full-bleed background images/shapes expand edge-to-edge on the target viewport.
 * - Full-width horizontal shape overlays (e.g. bottom gradient fades) span the full target width.
 * - All foreground design elements preserve their exact relative composition, aspect ratio,
 *   layering, rotation, and proportional typography, centered cleanly on the target stage.
 * - When adjusting Desktop, both Mobile and Tablet frames/font sizes are frozen first so
 *   neither Mobile nor Tablet is disturbed.
 */
export function autoAdjustPageFromMobile(
  page: InvitationPage,
  target: 'tablet' | 'desktop'
): InvitationPage {
  const srcW = Math.max(1, page.canvas.mobile.width);
  const srcH = Math.max(1, page.canvas.mobile.height);
  const dstW = Math.max(1, page.canvas[target].width);
  const dstH = Math.max(1, page.canvas[target].height);

  const origDesktopBounds = getPageContentBounds(page);
  const origMobileScale = getUniformBreakpointScale('mobile', page.canvas, origDesktopBounds);
  const origTabletScale = getUniformBreakpointScale('tablet', page.canvas, origDesktopBounds);

  // 1. Snapshot exact resolved Mobile (and Tablet) state BEFORE any mutation
  const snapshots = page.components.map((cmp) => {
    const mobileFrame = resolveFrame(cmp.layout, 'mobile', page.canvas, origDesktopBounds);
    const tabletFrame = resolveFrame(cmp.layout, 'tablet', page.canvas, origDesktopBounds);
    const typo = cmp.style.typography;
    const hasExplicitMobile = Boolean(cmp.layout.mobile && cmp.layout.mobile.y !== undefined);
    const mobileFontSize = typo
      ? typo.mobileFontSize !== undefined && (hasExplicitMobile || typo.mobileFontSize !== 28)
        ? typo.mobileFontSize
        : Math.max(8, Math.round(typo.fontSize * origMobileScale))
      : undefined;
    const tabletFontSize = typo
      ? typo.tabletFontSize ?? Math.max(8, Math.round(typo.fontSize * origTabletScale))
      : undefined;

    const isBgRemoved = Boolean(cmp.props && (cmp.props as Record<string, unknown>).bgRemoved);
    const isFullBleedBg =
      (cmp.type === 'image' || cmp.type === 'shape') &&
      !isBgRemoved &&
      !mobileFrame.rotation &&
      mobileFrame.width >= srcW * 0.9 &&
      mobileFrame.height >= srcH * 0.9;
    const isFullWidthBand =
      !isFullBleedBg &&
      cmp.type === 'shape' &&
      !mobileFrame.rotation &&
      mobileFrame.width >= srcW * 0.9 &&
      mobileFrame.height < srcH * 0.9;

    return {
      cmp,
      mobileFrame,
      tabletFrame,
      mobileFontSize,
      tabletFontSize,
      isFullBleedBg,
      isFullWidthBand,
    };
  });

  // 2. Measure foreground mobile content bounds to choose a crisp, non-clipping uniform scale
  let minY = Infinity;
  let maxY = -Infinity;
  let minX = Infinity;
  let maxX = -Infinity;
  for (const s of snapshots) {
    if (s.cmp.hidden || !s.mobileFrame.visible) continue;
    if (s.isFullBleedBg || s.isFullWidthBand) continue;
    minX = Math.min(minX, s.mobileFrame.x);
    minY = Math.min(minY, s.mobileFrame.y);
    maxX = Math.max(maxX, s.mobileFrame.x + s.mobileFrame.width);
    maxY = Math.max(maxY, s.mobileFrame.y + s.mobileFrame.height);
  }

  const baseFitScale = Math.min(dstW / srcW, dstH / srcH);
  let uniformScale = baseFitScale;
  if (Number.isFinite(minY) && Number.isFinite(maxY)) {
    const contentW = Math.max(1, maxX - minX);
    const contentH = Math.max(1, maxY - minY);
    const maxBonus = target === 'desktop' ? 1.1 : 1.06;
    const padX = Math.round(dstW * 0.06);
    const padY = Math.round(dstH * 0.04);
    const headroomScale = Math.min(
      maxBonus,
      (dstW - padX) / contentW,
      (dstH - padY) / contentH
    );
    // Only gently scale up if mobile content has comfortable vertical margin
    if (minY >= 24 && maxY <= srcH - 24 && headroomScale > baseFitScale) {
      uniformScale = Math.min(maxBonus, headroomScale);
    } else if (contentH * baseFitScale > dstH - 16) {
      uniformScale = Math.max(0.45, Math.min(baseFitScale, (dstH - 16) / contentH));
    }
  }

  const scaleY = dstH / srcH;
  const srcCx = srcW / 2;
  const srcCy = srcH / 2;
  const dstCx = dstW / 2;
  const dstCy = dstH / 2;

  // 3. Map every component cleanly to target breakpoint while locking Mobile untouched
  const nextComponents: CanvasComponent[] = snapshots.map((snap) => {
    const { cmp, mobileFrame, tabletFrame, mobileFontSize, tabletFontSize, isFullBleedBg, isFullWidthBand } =
      snap;

    // Preserve ornaments/elements that are hidden on Mobile (e.g. Desktop-only or Tablet-only ornaments)
    if (!mobileFrame.visible) {
      if (target === 'tablet') return cmp;
      return {
        ...cmp,
        layout: {
          desktop: cmp.layout.desktop,
          tablet: tabletFrame,
          mobile: mobileFrame,
        },
        style: cmp.style.typography
          ? {
              ...cmp.style,
              typography: {
                ...cmp.style.typography,
                tabletFontSize,
                mobileFontSize,
              },
            }
          : cmp.style,
      };
    }

    let targetFrame: Frame;
    if (isFullBleedBg) {
      targetFrame = {
        ...mobileFrame,
        x: 0,
        y: 0,
        width: dstW,
        height: dstH,
      };
    } else if (isFullWidthBand) {
      targetFrame = {
        ...mobileFrame,
        x: 0,
        y: Math.round(mobileFrame.y * scaleY),
        width: dstW,
        height: Math.max(8, Math.round(mobileFrame.height * scaleY)),
      };
    } else {
      const elCx = mobileFrame.x + mobileFrame.width / 2;
      const elCy = mobileFrame.y + mobileFrame.height / 2;
      const nextW = Math.max(16, Math.round(mobileFrame.width * uniformScale));
      const nextH = Math.max(8, Math.round(mobileFrame.height * uniformScale));
      const nextCx = dstCx + (elCx - srcCx) * uniformScale;
      const nextCy = dstCy + (elCy - srcCy) * uniformScale;
      targetFrame = {
        ...mobileFrame,
        x: Math.round(nextCx - nextW / 2),
        y: Math.round(nextCy - nextH / 2),
        width: nextW,
        height: nextH,
      };
    }

    const nextTargetFontSize =
      mobileFontSize !== undefined
        ? Math.max(8, Math.min(240, Math.round(mobileFontSize * uniformScale)))
        : undefined;

    if (target === 'tablet') {
      // Only update tablet override; desktop & mobile stay 100% untouched
      return {
        ...cmp,
        layout: {
          ...cmp.layout,
          tablet: targetFrame,
        },
        style: cmp.style.typography
          ? {
              ...cmp.style,
              typography: {
                ...cmp.style.typography,
                tabletFontSize: nextTargetFontSize,
              },
            }
          : cmp.style,
      };
    }

    // Target is 'desktop': freeze mobile & tablet frames/font sizes so neither shifts
    return {
      ...cmp,
      layout: {
        desktop: targetFrame,
        tablet: tabletFrame,
        mobile: mobileFrame,
      },
      style: cmp.style.typography
        ? {
            ...cmp.style,
            typography: {
              ...cmp.style.typography,
              fontSize: nextTargetFontSize ?? cmp.style.typography.fontSize,
              tabletFontSize,
              mobileFontSize,
            },
          }
        : cmp.style,
    };
  });

  return {
    ...page,
    components: nextComponents,
  };
}

export function interpolateGuestText(
  text: string,
  guest?: { displayName?: string; fullName?: string; groupName?: string } | null
): string {
  const displayName = guest?.displayName || guest?.fullName || 'Honored Guest';
  const fullName = guest?.fullName || displayName;
  const groupName = guest?.groupName || 'Guest';
  return text
    .replace(/\{\{\s*guest[._]display[_-]?name\s*\}\}/gi, displayName)
    .replace(/\{\{\s*guest[._]full[_-]?name\s*\}\}/gi, fullName)
    .replace(/\{\{\s*(?:guest[._]?name|nama[._]?tamu|tamu|guest)\s*\}\}/gi, displayName)
    .replace(/\{\{\s*(?:guest[._]?group|grup[._]?tamu)\s*\}\}/gi, groupName);
}

export function createComponent(
  type: ComponentType,
  theme: ThemeConfig,
  overrides: Partial<CanvasComponent> = {}
): CanvasComponent {
  const id = overrides.id ?? generateId('cmp');
  const baseDesktop: Frame = {
    x: 160,
    y: 120,
    width: 360,
    height: 80,
    rotation: 0,
    visible: true,
  };

  const defaultsByType: Record<
    ComponentType,
    { name: string; frame: Partial<Frame>; mobileFrame?: Partial<Frame>; style: CanvasComponent['style']; props: Record<string, unknown> }
  > = {
    text: {
      name: 'Text Block',
      frame: { width: 420, height: 72 },
      mobileFrame: { x: 24, width: 342 },
      style: {
        color: theme.textColor,
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 1,
        padding: 8,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: theme.headingFont,
          fontSize: 36,
          fontWeight: 600,
          lineHeight: 1.2,
          letterSpacing: 0,
          textAlign: 'center',
          textTransform: 'none',
          textDecoration: 'none',
        },
      },
      props: { text: 'Dear {{guest.name}}, you are warmly invited' },
    },
    image: {
      name: 'Image',
      frame: { width: 360, height: 260 },
      mobileFrame: { x: 24, width: 342, height: 220 },
      style: {
        borderRadius: theme.borderRadius,
        borderWidth: 0,
        borderStyle: 'solid',
        opacity: 1,
        padding: 0,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        src: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1000&q=80',
        alt: 'Invitation focal photograph',
        caption: '',
      },
    },
    video: {
      name: 'Video',
      frame: { width: 480, height: 270 },
      mobileFrame: { x: 20, width: 350, height: 200 },
      style: {
        borderRadius: theme.borderRadius,
        borderWidth: 0,
        borderStyle: 'solid',
        opacity: 1,
        padding: 0,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        src: '',
        youtubeUrl: '',
        posterUrl: '',
        controls: true,
        muted: true,
        loop: false,
      },
    },
    audio: {
      name: 'Audio Player',
      frame: { width: 320, height: 68 },
      mobileFrame: { x: 35, width: 320, height: 68 },
      style: {
        backgroundColor: theme.surfaceColor,
        color: theme.textColor,
        borderColor: theme.secondaryColor,
        borderWidth: 1,
        borderStyle: 'solid',
        borderRadius: 999,
        opacity: 1,
        padding: 12,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        title: 'Our Song',
        artist: 'Acoustic Ensemble',
        audioUrl: '',
        youtubeUrl: '',
        loop: true,
      },
    },
    shape: {
      name: 'Shape',
      frame: { width: 200, height: 200 },
      mobileFrame: { x: 95, width: 180, height: 180 },
      style: {
        backgroundColor: theme.secondaryColor,
        borderColor: theme.primaryColor,
        borderWidth: 1,
        borderStyle: 'solid',
        borderRadius: 16,
        opacity: 0.9,
        padding: 0,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: { shapeKind: 'rectangle' },
    },
    button: {
      name: 'Action Button',
      frame: { width: 220, height: 48 },
      mobileFrame: { x: 85, width: 220, height: 48 },
      style: {
        backgroundColor: theme.primaryColor,
        color: '#ffffff',
        borderRadius: 999,
        borderWidth: 0,
        borderStyle: 'solid',
        opacity: 1,
        padding: 12,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: theme.bodyFont,
          fontSize: 14,
          fontWeight: 600,
          lineHeight: 1.2,
          letterSpacing: 1,
          textAlign: 'center',
          textTransform: 'uppercase',
          textDecoration: 'none',
        },
      },
      props: { label: 'Confirm Attendance', href: '#rsvp', action: 'scroll-rsvp' },
    },
    divider: {
      name: 'Divider',
      frame: { width: 320, height: 24 },
      mobileFrame: { x: 45, width: 300, height: 24 },
      style: {
        color: theme.primaryColor,
        borderWidth: 0,
        borderStyle: 'solid',
        borderRadius: 0,
        opacity: 0.7,
        padding: 0,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: { variant: 'ornament', thickness: 1 },
    },
    icon: {
      name: 'Icon',
      frame: { width: 56, height: 56 },
      mobileFrame: { x: 167, width: 48, height: 48 },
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
      },
      props: { iconName: 'sparkles', strokeWidth: 1.5 },
    },
    countdown: {
      name: 'Countdown Timer',
      frame: { width: 440, height: 110 },
      mobileFrame: { x: 20, width: 350, height: 96 },
      style: {
        backgroundColor: theme.surfaceColor,
        color: theme.textColor,
        borderColor: theme.secondaryColor,
        borderWidth: 1,
        borderStyle: 'solid',
        borderRadius: theme.borderRadius,
        opacity: 1,
        padding: 16,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
        typography: {
          fontFamily: theme.headingFont,
          fontSize: 28,
          mobileFontSize: 22,
          fontWeight: 600,
          lineHeight: 1.1,
          letterSpacing: 0,
          textAlign: 'center',
          textTransform: 'none',
          textDecoration: 'none',
        },
      },
      props: {
        targetDate: '2027-06-20T10:00:00+07:00',
        label: 'Counting down to the celebration',
      },
    },
    'event-info': {
      name: 'Event Information',
      frame: { width: 420, height: 210 },
      mobileFrame: { x: 20, width: 350, height: 210 },
      style: {
        backgroundColor: theme.surfaceColor,
        color: theme.textColor,
        borderColor: theme.secondaryColor,
        borderWidth: 1,
        borderStyle: 'solid',
        borderRadius: theme.borderRadius,
        opacity: 1,
        padding: 24,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        title: 'Wedding Ceremony & Reception',
        dateText: 'Sunday, June 20, 2027',
        timeText: '10:00 AM — 03:00 PM WIB',
        venueName: 'The Glass Pavilion, Ubud',
        address: 'Jl. Raya Sanggingan No. 88, Gianyar, Bali',
        dressCode: 'Formal Garden Attire',
      },
    },
    map: {
      name: 'Location Map',
      frame: { width: 460, height: 260 },
      mobileFrame: { x: 20, width: 350, height: 220 },
      style: {
        backgroundColor: theme.surfaceColor,
        color: theme.textColor,
        borderColor: theme.secondaryColor,
        borderWidth: 1,
        borderStyle: 'solid',
        borderRadius: theme.borderRadius,
        opacity: 1,
        padding: 0,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        venueName: 'The Glass Pavilion, Ubud',
        address: 'Ubud, Bali, Indonesia',
        latitude: -8.5069,
        longitude: 115.2625,
        mapsUrl: 'https://maps.google.com/?q=-8.5069,115.2625',
      },
    },
    calendar: {
      name: 'Add to Calendar',
      frame: { width: 260, height: 52 },
      mobileFrame: { x: 65, width: 260, height: 52 },
      style: {
        backgroundColor: theme.surfaceColor,
        color: theme.primaryColor,
        borderColor: theme.primaryColor,
        borderWidth: 1,
        borderStyle: 'solid',
        borderRadius: 999,
        opacity: 1,
        padding: 12,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        label: 'Save to Calendar',
        eventTitle: 'Alya & Rafi Wedding',
        startIso: '2027-06-20T10:00:00Z',
        endIso: '2027-06-20T15:00:00Z',
        location: 'The Glass Pavilion, Ubud, Bali',
        description: 'We look forward to celebrating with you.',
      },
    },
    rsvp: {
      name: 'RSVP Form',
      frame: { width: 460, height: 390 },
      mobileFrame: { x: 20, width: 350, height: 400 },
      style: {
        backgroundColor: theme.surfaceColor,
        color: theme.textColor,
        borderColor: theme.secondaryColor,
        borderWidth: 1,
        borderStyle: 'solid',
        borderRadius: theme.borderRadius,
        opacity: 1,
        padding: 24,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        heading: 'Kindly Reply (RSVP)',
        subheading: 'Please confirm your attendance before June 1, 2027.',
        maxGuests: 4,
        askMessage: true,
        customQuestion: 'Any dietary preferences?',
      },
    },
    'couple-profile': {
      name: 'Couple Profile',
      frame: { width: 540, height: 240 },
      mobileFrame: { x: 20, width: 350, height: 340 },
      style: {
        backgroundColor: theme.surfaceColor,
        color: theme.textColor,
        borderColor: theme.secondaryColor,
        borderWidth: 1,
        borderStyle: 'solid',
        borderRadius: theme.borderRadius,
        opacity: 1,
        padding: 20,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        personOneName: 'Alya Prameswari',
        personOneSubtitle: 'Daughter of Mr. Hendra & Mrs. Ratna',
        personOnePhoto:
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
        personTwoName: 'Rafi Mahendra',
        personTwoSubtitle: 'Son of Mr. Surya & Mrs. Dewi',
        personTwoPhoto:
          'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
      },
    },
    gallery: {
      name: 'Photo Gallery',
      frame: { width: 640, height: 380 },
      mobileFrame: { x: 16, width: 358, height: 360 },
      style: {
        borderRadius: theme.borderRadius,
        borderWidth: 0,
        borderStyle: 'solid',
        opacity: 1,
        padding: 0,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        layoutMode: 'grid', // grid | masonry | carousel | fullscreen-slider | horizontal-slider | vertical-slider | hero | cover
        columns: 3,
        gap: 12,
        aspectRatio: '4/3',
        borderRadius: 10,
        autoplay: false,
        showArrows: true,
        showPagination: true,
        lightbox: true,
        images: [
          {
            id: 'gal_1',
            url: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80',
            caption: 'Morning Light',
          },
          {
            id: 'gal_2',
            url: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=800&q=80',
            caption: 'Garden Walk',
          },
          {
            id: 'gal_3',
            url: 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=800&q=80',
            caption: 'Golden Hour',
          },
        ],
      },
    },
    slider: {
      name: 'Image Slider',
      frame: { width: 580, height: 320 },
      mobileFrame: { x: 16, width: 358, height: 240 },
      style: {
        borderRadius: theme.borderRadius,
        borderWidth: 0,
        borderStyle: 'solid',
        opacity: 1,
        padding: 0,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        autoplay: true,
        intervalMs: 4500,
        showArrows: true,
        showPagination: true,
        slides: [
          {
            id: 'sl_1',
            url: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1000&q=80',
            caption: 'Celebration Begins',
          },
          {
            id: 'sl_2',
            url: 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=1000&q=80',
            caption: 'Together Forever',
          },
        ],
      },
    },
    banner: {
      name: 'Hero Banner',
      frame: { x: 0, y: 0, width: 1024, height: 320 },
      mobileFrame: { x: 0, y: 0, width: 390, height: 260 },
      style: {
        backgroundColor: theme.primaryColor,
        color: '#ffffff',
        borderRadius: 0,
        borderWidth: 0,
        borderStyle: 'solid',
        opacity: 1,
        padding: 32,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        eyebrow: 'THE WEDDING OF',
        title: 'Alya & Rafi',
        subtitle: 'Sunday, June 20, 2027 • Bali',
        imageUrl:
          'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=80',
        overlayOpacity: 0.45,
      },
    },
    navigation: {
      name: 'Page Navigation',
      frame: { x: 212, y: 24, width: 600, height: 48 },
      mobileFrame: { x: 16, y: 16, width: 358, height: 44 },
      style: {
        backgroundColor: theme.surfaceColor,
        color: theme.textColor,
        borderColor: theme.secondaryColor,
        borderWidth: 1,
        borderStyle: 'solid',
        borderRadius: 999,
        opacity: 0.95,
        padding: 8,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        items: [
          { label: 'Cover', pageIndex: 0 },
          { label: 'Details', pageIndex: 1 },
          { label: 'Gallery', pageIndex: 2 },
          { label: 'RSVP', pageIndex: 3 },
        ],
      },
    },
    'custom-html': {
      name: 'Custom HTML (Sandboxed)',
      frame: { width: 420, height: 160 },
      mobileFrame: { x: 20, width: 350, height: 160 },
      style: {
        backgroundColor: theme.surfaceColor,
        borderColor: theme.secondaryColor,
        borderWidth: 1,
        borderStyle: 'solid',
        borderRadius: 10,
        opacity: 1,
        padding: 0,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        html: '<div style="font-family: sans-serif; padding: 16px; text-align: center;"><h3>Custom Sandboxed Block</h3><p>Scripts are blocked for security.</p></div>',
      },
    },
    'reusable-block': {
      name: 'Reusable Card',
      frame: { width: 360, height: 150 },
      mobileFrame: { x: 20, width: 350, height: 150 },
      style: {
        backgroundColor: theme.surfaceColor,
        color: theme.textColor,
        borderColor: theme.secondaryColor,
        borderWidth: 1,
        borderStyle: 'solid',
        borderRadius: theme.borderRadius,
        opacity: 1,
        padding: 20,
        objectFit: 'cover',
        objectPosition: 'center',
        imageMask: 'none',
      },
      props: {
        badge: 'SPECIAL NOTE',
        title: 'Gift & Wishes',
        body: 'Your presence and blessings are the greatest gift we could ask for.',
      },
    },
  };

  const preset = defaultsByType[type];
  const desktop: Frame = { ...baseDesktop, ...preset.frame, ...(overrides.layout?.desktop ?? {}) };

  return {
    id,
    type,
    name: overrides.name ?? preset.name,
    groupId: overrides.groupId ?? null,
    zIndex: overrides.zIndex ?? 1,
    locked: overrides.locked ?? false,
    hidden: overrides.hidden ?? false,
    layout: {
      desktop,
      tablet: overrides.layout?.tablet,
      mobile: overrides.layout?.mobile,
    },
    style: {
      ...preset.style,
      ...(overrides.style ?? {}),
    },
    props: {
      ...preset.props,
      ...(overrides.props ?? {}),
    },
    animations: overrides.animations ?? [],
  };
}

export function createBlankPage(name: string, order: number, theme: ThemeConfig): InvitationPage {
  return {
    id: generateId('page'),
    name,
    order,
    canvas: {
      desktop: { width: 1024, height: 760 },
      tablet: { width: 768, height: 860 },
      mobile: { width: 390, height: 780 },
    },
    background: {
      type: 'color',
      color: theme.backgroundColor,
      overlayOpacity: 0,
      animation: 'none',
    },
    transition: 'fade',
    groups: [],
    components: [],
  };
}

export function createBlankDocument(
  projectId: string,
  name: string,
  eventType: EventType = 'wedding',
  theme: ThemeConfig = SYSTEM_THEMES[0]
): InvitationDocument {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    projectId,
    name,
    eventType,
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
    pages: [createBlankPage('Cover', 0, theme)],
    publish: {
      slug: '',
      seoTitle: name,
      seoDescription: `You are invited to ${name}.`,
      ogImageUrl: '',
      coverGateEnabled: true,
      coverButtonLabel: 'Open Invitation',
      coverGreetingPrefix: 'Dear',
      allowRsvpUpdate: true,
      shareMessageTemplate: '',
    },
    updatedAt: new Date().toISOString(),
  };
}
