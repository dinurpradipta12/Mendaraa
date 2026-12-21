import { describe, expect, it } from 'vitest';
import {
  ComponentTypeSchema,
  InvitationDocumentSchema,
} from '../document/schema';
import { migrateDocument } from '../document/migrations';
import {
  createBlankDocument,
  createComponent,
  interpolateGuestText,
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
});
