import { describe, expect, it } from 'vitest';
import { createBlankDocument, SYSTEM_THEMES } from '../document/defaults';
import { runTemplateImportPipeline } from '../importer/converter';
import { buildMendaraaExportJson, serializeMendaraaExportJson } from './templateExport';

describe('Mendaraa Template Export & Native Re-Import Round-Trip', () => {
  it('strips private slug/projectId and re-imports cleanly as Mendaraa Native JSON', async () => {
    const doc = createBlankDocument('secret-proj-123', 'Dinur & Amalia Wedding', 'wedding', SYSTEM_THEMES[0]);
    doc.publish.slug = 'private-slug-123';

    const exported = buildMendaraaExportJson(doc, {
      name: 'Tema Dinur Elegan',
      category: 'wedding',
      author: 'Arunika',
    });

    expect(exported.projectId).toBe('portable-template');
    expect((exported.publish as { slug: string }).slug).toBe('');

    const jsonText = serializeMendaraaExportJson(doc, {
      name: 'Tema Dinur Elegan',
      category: 'wedding',
      author: 'Arunika',
    });

    const imported = await runTemplateImportPipeline({
      fileName: 'tema-dinur-elegan-mendaraa-template.json',
      text: jsonText,
    });

    expect(imported.report.detectedFormat).toBe('mendaraa-native-json');
    expect(imported.report.compatibilityStatus).toBe('native');
    expect(imported.document).not.toBeNull();
    expect(imported.document?.pages.length).toBe(doc.pages.length);
  });
});
