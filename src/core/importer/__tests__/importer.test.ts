import { beforeEach, describe, expect, it } from 'vitest';
import { runTemplateImportPipeline } from '../converter';
import {
  SAMPLE_EXTERNAL_HTML_FILENAME,
  SAMPLE_EXTERNAL_HTML_TEMPLATE,
  SAMPLE_EXTERNAL_JSON_FILENAME,
  SAMPLE_EXTERNAL_JSON_TEMPLATE,
} from '../sampleExternalTemplates';
import { resolveLicenseMetadata } from '../types';
import { buildStoreZip } from '../zipReader';
import { buildCanvaPagesImportResult } from '../canvaPagesImporter';
import { sanitizeIconifySvg, searchStockPhotos } from '../../assets/assetHubService';
import { SYSTEM_TEMPLATES } from '../../templates/catalog';
import { STARTER_PACK_TEMPLATES } from '../../templates/starterPackCatalog';
import { WENDOLA_TEMPLATES } from '../../templates/wendolaTemplates';
import { InvitationDocumentSchema } from '../../document/schema';
import { repository } from '../../../services/repository';
import { useEditorStore } from '../../../features/editor/editorStore';

describe('Mendaraa Template Importer & Conversion Engine', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('imports Native Mendaraa JSON cleanly with native compatibility status', async () => {
    const nativeDoc = SYSTEM_TEMPLATES[0].buildDocument('native_test', 'Ivory Native');
    const payload = JSON.stringify({
      ...nativeDoc,
      license: 'MIT',
      metadata: {
        name: 'Ivory Native Export',
        category: 'wedding',
        author: 'Mendaraa Studio',
        version: '1.0.0',
      },
    });

    const result = await runTemplateImportPipeline({
      fileName: 'ivory-native.json',
      text: payload,
    });

    expect(result.report.detectedFormat).toBe('mendaraa-native-json');
    expect(result.report.isValid).toBe(true);
    expect(result.report.compatibilityStatus).toBe('native');
    expect(result.document?.pages.length).toBeGreaterThan(0);
    expect(result.metadata.license.commercialUseAllowed).toBe(true);
  });

  it('converts external JSON schema, maps components/styles/animations/responsive, and reports unsupported widgets', async () => {
    const result = await runTemplateImportPipeline({
      fileName: SAMPLE_EXTERNAL_JSON_FILENAME,
      text: JSON.stringify(SAMPLE_EXTERNAL_JSON_TEMPLATE),
    });

    expect(result.report.detectedFormat).toBe('compatible-json');
    expect(result.report.isValid).toBe(true);
    expect(result.report.hasSecurityBlockingIssues).toBe(false);
    expect(result.report.compatibilityStatus).toBe('partial');
    expect(result.report.stages).toHaveLength(9);

    // Unsupported external widget MUST be reported, never silently discarded
    expect(result.report.unsupportedItems).toHaveLength(1);
    expect(result.report.unsupportedItems[0].sourceType).toBe('webgl-confetti-cannon');

    // Mapped Mendaraa document has 2 pages, theme, animations, and desktop/tablet/mobile frames
    expect(result.document).not.toBeNull();
    expect(result.document!.pages).toHaveLength(2);
    expect(result.document!.theme.primaryColor).toBe('#7c5c3e');
    const firstComp = result.document!.pages[0].components[0];
    expect(firstComp.layout.desktop).toBeDefined();
    expect(firstComp.layout.tablet).toBeDefined();
    expect(firstComp.layout.mobile).toBeDefined();
    expect(firstComp.animations.length).toBeGreaterThan(0);
  });

  it('converts HTML/CSS template packages into editable multi-page Mendaraa documents', async () => {
    const result = await runTemplateImportPipeline({
      fileName: SAMPLE_EXTERNAL_HTML_FILENAME,
      text: SAMPLE_EXTERNAL_HTML_TEMPLATE,
    });

    expect(result.report.detectedFormat).toBe('html-css-package');
    expect(result.report.isValid).toBe(true);
    expect(result.document).not.toBeNull();
    expect(result.document!.pages).toHaveLength(2);
    expect(result.document!.theme.primaryColor).toBe('#4a5d4e');
    expect(result.metadata.license.spdxId).toBe('CC0-1.0');
    expect(result.metadata.license.commercialUseAllowed).toBe(true);
  });

  it('unpacks ZIP template packages, extracts assets, and resolves relative image paths', async () => {
    const tinyPng = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const manifestJson = JSON.stringify({
      name: 'ZIP Floral Wedding',
      category: 'wedding',
      license: 'MIT',
      author: 'Zip Creator',
      sections: [
        {
          name: 'Cover',
          elements: [
            { type: 'heading', text: 'Raka & Maya' },
            { type: 'image', src: './assets/floral.png', alt: 'Floral Crest' },
          ],
        },
      ],
    });

    const zipBytes = buildStoreZip([
      { path: 'template.json', content: manifestJson },
      { path: 'assets/floral.png', content: tinyPng },
    ]);

    const result = await runTemplateImportPipeline({
      fileName: 'zip-floral-wedding.zip',
      mimeType: 'application/zip',
      bytes: zipBytes,
    });

    expect(result.report.detectedFormat).toBe('zip-package');
    expect(result.report.isValid).toBe(true);
    expect(result.report.extractedAssetCount).toBe(1);
    const imgComp = result.document!.pages[0].components.find((c) => c.type === 'image');
    expect(imgComp).toBeDefined();
    expect(String(imgComp!.props.src)).toMatch(/^data:image\/png;base64,/);
  });

  it('rejects templates containing unsafe scripts, inline event handlers, or executable files', async () => {
    const maliciousHtml = `<!DOCTYPE html><html><body><section><h1>Hi</h1><script>alert('xss')</script><button onclick="steal()">Click</button></section></body></html>`;
    const res = await runTemplateImportPipeline({
      fileName: 'malicious.html',
      text: maliciousHtml,
    });

    expect(res.report.hasSecurityBlockingIssues).toBe(true);
    expect(res.report.isValid).toBe(false);
    expect(res.document).toBeNull();
    expect(res.report.validationIssues.some((i) => i.category === 'security')).toBe(true);
  });

  it('never automatically classifies an unknown license as free for commercial use', () => {
    const unknown = resolveLicenseMetadata({
      licenseName: 'Some Random Unverified License 2026',
      originalAuthor: 'Mystery Designer',
    });

    expect(unknown.isUnknownLicense).toBe(true);
    expect(unknown.commercialUseAllowed).toBe(false);
    expect(unknown.modificationAllowed).toBe(false);
    expect(unknown.redistributionAllowed).toBe(false);
    expect(unknown.attributionRequired).toBe(true);
  });

  it('completes full 9-step acceptance workflow: upload -> inspect -> convert -> validate -> save -> version/rollback -> edit -> save project', async () => {
    const user = await repository.register('importer_admin@mendaraa.local', 'Pass1234!', 'Admin User');

    // 1–4. Upload external JSON, inspect schema, convert, and validate
    const importResult = await runTemplateImportPipeline({
      fileName: SAMPLE_EXTERNAL_JSON_FILENAME,
      text: JSON.stringify(SAMPLE_EXTERNAL_JSON_TEMPLATE),
    });
    expect(importResult.report.isValid).toBe(true);
    expect(importResult.document).not.toBeNull();

    // 5–6. Save into Template Library & verify import log + version history
    const { template, job } = await repository.saveImportedTemplate(user, {
      document: importResult.document!,
      metadata: importResult.metadata,
      report: importResult.report,
    });
    expect(template.name).toBe('Garden Velvet Wedding');
    expect(template.version).toBe('1.0.0');
    expect(job.status).toBe('succeeded');
    expect(repository.listImportJobs(user)).toHaveLength(1);

    // Verify template update & rollback
    const updatedTpl = repository.updateCustomTemplate(user, template.id, {
      name: 'Garden Velvet Wedding Deluxe',
      changelog: 'Updated display title',
    });
    expect(updatedTpl?.version).toBe('1.0.1');
    expect(updatedTpl?.versionHistory).toHaveLength(2);

    const originalVersionId = updatedTpl!.versionHistory![1].id;
    const rolledBack = repository.rollbackCustomTemplateVersion(user, template.id, originalVersionId);
    expect(rolledBack?.version).toBe('1.0.2');
    expect(rolledBack?.versionHistory?.[0].changelog).toContain('Rolled back to v1.0.0');

    // 7. Create project from imported template & open in native editor store
    const project = await repository.createProject(user, {
      name: 'Clara & Adrian Live',
      eventType: template.eventType,
      template,
    });
    useEditorStore.getState().loadDocument(project.document);

    // 8. Edit components natively (move, resize, recolor)
    const state = useEditorStore.getState();
    const targetComp = state.document!.pages[0].components[1]; // Couple Display Title
    expect(targetComp).toBeDefined();
    state.updateComponentFrame(targetComp.id, { x: 180, y: 150, width: 660 });
    state.updateComponent(targetComp.id, (c) => ({
      ...c,
      style: { ...c.style, color: '#5b3a29' },
      props: { ...c.props, text: 'Clara & Adrian — Customized' },
    }));

    // 9. Save customized invitation and verify persistence
    const editedDoc = useEditorStore.getState().document!;
    await repository.saveProjectDocument(user, project.id, editedDoc);

    const reloaded = await repository.getProject(user, project.id);
    expect(reloaded).not.toBeNull();
    const savedComp = reloaded!.document.pages[0].components.find((c) => c.id === targetComp.id);
    expect(savedComp?.props.text).toBe('Clara & Adrian — Customized');
    expect(savedComp?.style.color).toBe('#5b3a29');
    expect(savedComp?.layout.desktop.x).toBe(180);
  });

  it('loads and validates all 80 Mendaraa Starter v2 JSON templates against InvitationDocumentSchema', () => {
    expect(STARTER_PACK_TEMPLATES).toHaveLength(80);
    for (const tpl of STARTER_PACK_TEMPLATES) {
      const doc = tpl.buildDocument(`test_${tpl.id}`, tpl.name);
      const parsed = InvitationDocumentSchema.safeParse(doc);
      expect(parsed.success, `Template ${tpl.id} (${tpl.name}) failed Zod validation`).toBe(true);
      expect(doc.pages.length).toBeGreaterThan(0);
      expect(doc.pages[0].components.length).toBeGreaterThan(0);
    }
  });

  it('converts Canva exported PNG pages into a valid hybrid Mendaraa template with editable placeholders', () => {
    const res = buildCanvaPagesImportResult(
      [
        {
          fileName: 'canva-page-1.png',
          dataUrl: '/templates/canva/botanical-ivory-canva-bg.png',
          mimeType: 'image/png',
          sizeBytes: 120000,
        },
        {
          fileName: 'canva-page-2.png',
          dataUrl: '/templates/canva/botanical-ivory-canva-bg.png',
          mimeType: 'image/png',
          sizeBytes: 120000,
        },
      ],
      {
        templateName: 'Olive & Gold Botanical',
        category: 'wedding',
        sourceUrl: 'https://canva.link/b1ch3lw0inlyyxq',
        includePlaceholders: true,
      }
    );

    expect(res.report.isValid).toBe(true);
    expect(res.document).not.toBeNull();
    expect(res.document!.pages).toHaveLength(2);
    expect(res.document!.pages[0].background.type).toBe('image');
    expect(res.document!.pages[0].components.length).toBeGreaterThanOrEqual(5);
    expect(InvitationDocumentSchema.safeParse(res.document).success).toBe(true);
  });

  it('sanitizes Iconify SVGs safely and filters curated stock photos cleanly', async () => {
    const safe = sanitizeIconifySvg(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2L15 8z"/></svg>'
    );
    expect(safe).not.toBeNull();
    expect(safe!.viewBox).toBe('0 0 24 24');
    expect(safe!.innerSvg).toContain('<path');

    // Reject malicious SVG with script or inline handler
    expect(sanitizeIconifySvg('<svg viewBox="0 0 24 24"><script>alert(1)</script></svg>')).toBeNull();
    expect(sanitizeIconifySvg('<svg viewBox="0 0 24 24"><path onload="evil()" /></svg>')).toBeNull();

    const stock = await searchStockPhotos('', 'textures');
    expect(stock.source).toBe('curated');
    expect(stock.items.length).toBeGreaterThan(0);
    expect(stock.items.every((p) => p.category === 'textures')).toBe(true);
  });

  it('builds and validates all 5 Wendola Wedding Invitation Home Layouts cleanly', () => {
    expect(WENDOLA_TEMPLATES).toHaveLength(5);
    for (const tpl of WENDOLA_TEMPLATES) {
      const doc = tpl.buildDocument(`test_${tpl.id}`, tpl.name);
      const parsed = InvitationDocumentSchema.safeParse(doc);
      expect(parsed.success, `Wendola template ${tpl.id} failed Zod validation`).toBe(true);
      expect(doc.pages).toHaveLength(5);
      expect(doc.pages[0].components.length).toBeGreaterThanOrEqual(5);
    }
  });
});
