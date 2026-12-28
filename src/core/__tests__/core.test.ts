import { describe, expect, it } from 'vitest';
import {
  ComponentTypeSchema,
  InvitationDocumentSchema,
} from '../document/schema';
import { migrateDocument } from '../document/migrations';
import {
  autoAdjustPageFromMobile,
  createBlankDocument,
  createComponent,
  getPageContentBounds,
  interpolateGuestText,
  resolveEffectiveBreakpoint,
  resolveFrame,
  SYSTEM_THEMES,
} from '../document/defaults';
import { SYSTEM_TEMPLATES } from '../templates/catalog';
import {
  exportGuestsToCsv,
  GUEST_CSV_TEMPLATE,
  inferColumnMapping,
  parseCsv,
  validateGuestImport,
} from '../utils/csv';
import { parseYouTubeUrl } from '../utils/youtube';
import { sanitizeCustomHtmlForSandbox } from '../utils/sanitize';
import { generateSecureToken, slugify } from '../utils/tokens';
import {
  generateClientPin,
  hashClientPin,
  stripClientPortalSecrets,
  validateClientPinFormat,
  verifyClientPin,
} from '../utils/clientPortalAuth';
import { resolveAnimation } from '../animation/engine';
import {
  buildWhatsAppShareUrl,
  renderShareMessage,
  SHARE_MESSAGE_PRESETS,
} from '../utils/shareTemplates';

describe('Document Schema, Components & Templates', () => {
  it('creates and validates all 20 component types', () => {
    const theme = SYSTEM_THEMES[0];
    const allTypes = ComponentTypeSchema.options;
    expect(allTypes).toHaveLength(20);

    const doc = createBlankDocument('proj_1', 'Test Invitation', 'wedding', theme);
    doc.pages[0].components = allTypes.map((type, idx) =>
      createComponent(type, theme, { zIndex: idx + 1 })
    );

    const parsed = InvitationDocumentSchema.parse(doc);
    expect(parsed.pages[0].components).toHaveLength(20);
    expect(migrateDocument(parsed).schemaVersion).toBe(1);
  });

  it('builds valid editable documents for every system template', () => {
    expect(SYSTEM_TEMPLATES.length).toBeGreaterThanOrEqual(5);
    for (const tpl of SYSTEM_TEMPLATES) {
      const doc = tpl.buildDocument('proj_test', tpl.name);
      const parsed = InvitationDocumentSchema.parse(doc);
      expect(parsed.pages.length).toBeGreaterThanOrEqual(1);
      expect(parsed.pages[0].components.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('resolves independent responsive frames per breakpoint', () => {
    const cmp = createComponent('text', SYSTEM_THEMES[0], {
      layout: {
        desktop: { x: 200, y: 100, width: 600, height: 80, rotation: 0, visible: true },
        tablet: { x: 80, width: 520 },
        mobile: { x: 20, width: 350, visible: false },
      },
    });

    expect(resolveFrame(cmp.layout, 'desktop').width).toBe(600);
    expect(resolveFrame(cmp.layout, 'tablet').width).toBe(520);
    expect(resolveFrame(cmp.layout, 'tablet').y).toBe(100);
    expect(resolveFrame(cmp.layout, 'mobile').width).toBe(350);
    expect(resolveFrame(cmp.layout, 'mobile').visible).toBe(false);
  });

  it('interpolates personalized guest greeting tokens', () => {
    expect(
      interpolateGuestText('Dear {{guest.name}}, welcome ({{guest.group}})!', {
        displayName: 'Budi Santoso',
        groupName: 'Family',
      })
    ).toBe('Dear Budi Santoso, welcome (Family)!');
    expect(
      interpolateGuestText('DEAR {{GUEST_NAME}} — {{guest_name}} ({{guest_group}})', {
        displayName: 'Dinur & Amalia',
        groupName: 'Family',
      })
    ).toBe('DEAR Dinur & Amalia — Dinur & Amalia (Family)');
  });

  it('auto-adjusts Desktop and Tablet from Mobile without altering Mobile layout', () => {
    const theme = SYSTEM_THEMES[0];
    const doc = createBlankDocument('proj_auto', 'Auto Adjust Test', 'wedding', theme);
    const page = doc.pages[0];
    const bg = createComponent('image', theme, {
      name: 'Full BG',
      layout: {
        desktop: { x: 0, y: 0, width: 1024, height: 760, rotation: 0, visible: true },
        mobile: { x: 0, y: 0, width: 390, height: 760, rotation: 0, visible: true },
      },
    });
    const title = createComponent('text', theme, {
      name: 'Title',
      layout: {
        desktop: { x: 40, y: 40, width: 300, height: 80, rotation: 0, visible: true },
        mobile: { x: 45, y: 120, width: 300, height: 70, rotation: 0, visible: true },
      },
      style: {
        ...createComponent('text', theme).style,
        typography: {
          ...createComponent('text', theme).style.typography!,
          fontSize: 48,
          mobileFontSize: 28,
        },
      },
    });
    const implicitMobileBtn = createComponent('button', theme, {
      name: 'CTA',
      layout: {
        desktop: { x: 120, y: 500, width: 200, height: 48, rotation: 0, visible: true },
      },
    });
    page.components = [bg, title, implicitMobileBtn];

    const boundsBefore = getPageContentBounds(page);
    const mobileBefore = page.components.map((c) =>
      resolveFrame(c.layout, 'mobile', page.canvas, boundsBefore)
    );

    const adjustedDesktop = autoAdjustPageFromMobile(page, 'desktop');
    const adjustedBoth = autoAdjustPageFromMobile(adjustedDesktop, 'tablet');

    // Mobile frames MUST remain 100% identical after adjusting both Desktop and Tablet
    const boundsAfter = getPageContentBounds(adjustedBoth);
    const mobileAfter = adjustedBoth.components.map((c) =>
      resolveFrame(c.layout, 'mobile', adjustedBoth.canvas, boundsAfter)
    );
    expect(mobileAfter).toEqual(mobileBefore);

    // Full-bleed background expands edge-to-edge on Desktop & Tablet
    expect(adjustedBoth.components[0].layout.desktop).toMatchObject({
      x: 0,
      y: 0,
      width: page.canvas.desktop.width,
      height: page.canvas.desktop.height,
    });
    expect(adjustedBoth.components[0].layout.tablet).toMatchObject({
      x: 0,
      y: 0,
      width: page.canvas.tablet.width,
      height: page.canvas.tablet.height,
    });

    // Centered mobile title (cx=195 on 390) stays horizontally centered on Desktop (cx=512 on 1024) & Tablet (cx=384 on 768)
    const desktopTitle = adjustedBoth.components[1].layout.desktop;
    const tabletTitle = resolveFrame(adjustedBoth.components[1].layout, 'tablet', adjustedBoth.canvas);
    expect(Math.abs(desktopTitle.x + desktopTitle.width / 2 - 512)).toBeLessThanOrEqual(2);
    expect(Math.abs(tabletTitle.x + tabletTitle.width / 2 - 384)).toBeLessThanOrEqual(2);
    // Explicit mobileFontSize (28) is preserved intact
    expect(adjustedBoth.components[1].style.typography?.mobileFontSize).toBe(28);
  });

  it('resolves effective breakpoint when Desktop or Tablet views are disabled (Mobile-Only mode)', () => {
    expect(resolveEffectiveBreakpoint('desktop', { desktopViewEnabled: false, tabletViewEnabled: false })).toBe('mobile');
    expect(resolveEffectiveBreakpoint('tablet', { desktopViewEnabled: false, tabletViewEnabled: false })).toBe('mobile');
    expect(resolveEffectiveBreakpoint('mobile', { desktopViewEnabled: false, tabletViewEnabled: false })).toBe('mobile');
    expect(resolveEffectiveBreakpoint('desktop', { desktopViewEnabled: false, tabletViewEnabled: true })).toBe('tablet');
    expect(resolveEffectiveBreakpoint('tablet', { desktopViewEnabled: true, tabletViewEnabled: false })).toBe('mobile');
    expect(resolveEffectiveBreakpoint('desktop', { desktopViewEnabled: true, tabletViewEnabled: true })).toBe('desktop');
  });
});

describe('CSV Import, Validation & Export', () => {
  it('parses UTF-8 CSV template, detects duplicates and invalid emails', () => {
    const csv = [
      '\uFEFFguest_name,guest_email,guest_phone,guest_group',
      'Budi Santoso,budi@example.com,081234567890,Family',
      'Budi Santoso,budi@example.com,081234567890,Family',
      'Siti Aminah,invalid-email,081234567891,Friends',
      ',missing@example.com,0812,VIP',
      '"Rina, M.Sc.",rina@example.com,081234567892,VIP',
    ].join('\n');

    const parsed = parseCsv(csv);
    expect(parsed.headers).toEqual(['guest_name', 'guest_email', 'guest_phone', 'guest_group']);
    const mapping = inferColumnMapping(parsed.headers);
    const report = validateGuestImport(parsed, mapping);

    expect(report.totalRows).toBe(5);
    expect(report.validRows).toHaveLength(2);
    expect(report.validRows[1].fullName).toBe('Rina, M.Sc.');
    expect(report.duplicateRows).toHaveLength(1);
    expect(report.errorRows).toHaveLength(2);
  });

  it('exports guests to RFC 4180 CSV and provides valid template', () => {
    expect(parseCsv(GUEST_CSV_TEMPLATE).rows.length).toBeGreaterThanOrEqual(2);
    const out = exportGuestsToCsv([
      {
        fullName: 'Budi Santoso',
        displayName: 'Mr. Budi',
        email: 'budi@example.com',
        phone: '08123',
        groupName: 'Family',
        invitationStatus: 'sent',
        rsvpStatus: 'attending',
        personalizedUrl: 'https://mendaraa.com/g/abc123',
      },
    ]);
    expect(out).toContain('personalized_url');
    expect(out).toContain('https://mendaraa.com/g/abc123');
  });
});

describe('Security, YouTube, Tokens & Animation Engine', () => {
  it('validates YouTube URLs and rejects unsafe hosts', () => {
    expect(parseYouTubeUrl('https://www.youtube.com/watch?v=jfKfPfyJRdk').valid).toBe(true);
    expect(parseYouTubeUrl('https://youtu.be/jfKfPfyJRdk').embedUrl).toContain(
      'youtube-nocookie.com/embed/jfKfPfyJRdk'
    );
    expect(parseYouTubeUrl('https://evil.example/watch?v=jfKfPfyJRdk').valid).toBe(false);
    expect(parseYouTubeUrl('javascript:alert(1)').valid).toBe(false);
  });

  it('sanitizes custom HTML for sandboxed iframe rendering', () => {
    const dirty =
      '<div onclick="alert(1)">Hello<script>fetch("/steal")</script><a href="javascript:alert(2)">x</a></div>';
    const clean = sanitizeCustomHtmlForSandbox(dirty);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('javascript:');
  });

  it('generates unpredictable URL-safe tokens and clean slugs', () => {
    const t1 = generateSecureToken(24);
    const t2 = generateSecureToken(24);
    expect(t1).not.toBe(t2);
    expect(t1).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(slugify('Alya & Rafi Wedding 2027!')).toBe('alya-rafi-wedding-2027');
  });

  it('resolves custom keyframes and animation timings', () => {
    const resolved = resolveAnimation({
      id: 'a1',
      trigger: 'entrance',
      preset: 'custom',
      durationMs: 1000,
      delayMs: 200,
      easing: 'ease-out',
      direction: 'normal',
      repeat: 1,
      playbackSpeed: 2,
      keyframes: [
        { offset: 0, opacity: 0, translateY: 20 },
        { offset: 1, opacity: 1, translateY: 0 },
      ],
    });
    expect(resolved.options.duration).toBe(500);
    expect(resolved.options.delay).toBe(200);
    expect(resolved.frames).toHaveLength(2);
  });

  it('renders formatted share message templates with guest name and personalized URL', () => {
    const msg = renderShareMessage(SHARE_MESSAGE_PRESETS[0].body, {
      guestName: 'Budi Santoso',
      guestGroup: 'Family',
      eventName: 'Alya & Rafi Wedding',
      invitationUrl: 'https://mendaraa.com/g/abc123token',
    });
    expect(msg).toContain('Budi Santoso');
    expect(msg).toContain('Alya & Rafi Wedding');
    expect(msg).toContain('https://mendaraa.com/g/abc123token');

    const waUrl = buildWhatsAppShareUrl(msg, '081234567890');
    expect(waUrl).toContain('https://wa.me/6281234567890?text=');
  });

  it('generates, validates, hashes, verifies, and strips client portal PIN secrets', async () => {
    const generated = generateClientPin(6);
    expect(generated).toMatch(/^\d{6}$/);
    expect(validateClientPinFormat(generated).valid).toBe(true);
    expect(validateClientPinFormat('12').valid).toBe(false);
    expect(validateClientPinFormat('bad-pin!').valid).toBe(false);
    expect(validateClientPinFormat(' 48 29 10 ').normalized).toBe('482910');

    const salt = generateSecureToken(16);
    const hash = await hashClientPin('482910', salt);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await verifyClientPin('482910', salt, hash)).toBe(true);
    expect(await verifyClientPin('000000', salt, hash)).toBe(false);

    const doc = createBlankDocument('proj-pin-test', 'Test Wedding', 'wedding');
    doc.publish.clientPortalEnabled = true;
    doc.publish.clientPortalPinHash = hash;
    doc.publish.clientPortalPinSalt = salt;

    const stripped = stripClientPortalSecrets(doc);
    expect(stripped.publish.clientPortalEnabled).toBeUndefined();
    expect(stripped.publish.clientPortalPinHash).toBeUndefined();
    expect(stripped.publish.clientPortalPinSalt).toBeUndefined();
    // Original object is not mutated
    expect(doc.publish.clientPortalPinHash).toBe(hash);
  });
});
