import type { InvitationDocument, TemplateCategory } from '../document/schema';
import { slugify } from '../utils/tokens';

export interface MendaraaTemplateExportMeta {
  name?: string;
  category?: TemplateCategory;
  description?: string;
  author?: string;
  tags?: string[];
  version?: string;
}

/**
 * Produces a clean, shareable Mendaraa Native JSON document that strips private
 * project/slug identifiers and can be re-imported 100% natively into Mendaraa Template Importer.
 */
export function buildMendaraaExportJson(
  doc: InvitationDocument,
  meta?: MendaraaTemplateExportMeta
): Record<string, unknown> {
  const cloned = structuredClone(doc);
  const exportName = meta?.name?.trim() || cloned.name || 'Mendaraa Template';

  // Strip private project-specific publishing slug so shared JSON is safe & portable
  cloned.projectId = 'portable-template';
  cloned.name = exportName;
  cloned.publish = {
    ...cloned.publish,
    slug: '',
  };

  return {
    ...cloned,
    metadata: {
      name: exportName,
      category: meta?.category ?? cloned.eventType ?? 'custom',
      description:
        meta?.description?.trim() ||
        `Exported from Mendaraa Invitation (${cloned.pages.length} pages).`,
      author: meta?.author?.trim() || 'Mendaraa Creator',
      tags: meta?.tags?.length ? meta.tags : [meta?.category ?? cloned.eventType ?? 'custom', 'mendaraa'],
      version: meta?.version ?? '1.0.0',
      license: 'MIT',
      exportedAt: new Date().toISOString(),
    },
  };
}

export function serializeMendaraaExportJson(
  doc: InvitationDocument,
  meta?: MendaraaTemplateExportMeta
): string {
  return JSON.stringify(buildMendaraaExportJson(doc, meta), null, 2);
}

export function downloadMendaraaTemplateJson(
  doc: InvitationDocument,
  meta?: MendaraaTemplateExportMeta
): string {
  const jsonText = serializeMendaraaExportJson(doc, meta);
  const baseSlug = slugify(meta?.name?.trim() || doc.name || 'mendaraa-template') || 'mendaraa-template';
  const fileName = `${baseSlug}-mendaraa-template.json`;

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return fileName;
}
