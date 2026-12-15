import type { InvitationDocument } from '../document/schema';
import { convertMendaraaStarterV2ToDocument } from '../importer/converter';
import type { TemplateDefinition } from './catalog';

const rawModules = import.meta.glob<{ default: Record<string, unknown> }>(
  './starterPack/*.json',
  { eager: true }
);

const docCache = new Map<string, InvitationDocument>();

export const STARTER_PACK_TEMPLATES: TemplateDefinition[] = Object.entries(rawModules)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, mod]) => {
    const raw = (mod.default ?? mod) as Record<string, unknown>;
    const fileName = path.split('/').pop() ?? 'starter.json';
    const tplRec = (raw.template ?? {}) as Record<string, unknown>;
    const themeRec = (raw.theme ?? {}) as Record<string, unknown>;
    const colorsRec = (themeRec.colors ?? {}) as Record<string, unknown>;

    // Convert once lazily via buildDocument and extract lightweight metadata upfront
    const initialConverted = convertMendaraaStarterV2ToDocument(raw, fileName);
    const id = typeof tplRec.id === 'string' ? `starter-${tplRec.id}` : `starter-${fileName}`;
    docCache.set(id, initialConverted.doc);

    return {
      id,
      name: initialConverted.metadata.name,
      description: initialConverted.metadata.description,
      category: initialConverted.metadata.category,
      eventType: initialConverted.metadata.eventType,
      tags: initialConverted.metadata.tags,
      accentSwatch:
        typeof colorsRec.primary === 'string'
          ? colorsRec.primary
          : initialConverted.doc.theme.primaryColor,
      isSystem: true,
      isImported: true,
      author: initialConverted.metadata.author,
      version: initialConverted.metadata.version,
      sourceUrl: initialConverted.metadata.sourceUrl || undefined,
      compatibilityStatus: 'compatible',
      license: initialConverted.metadata.license,
      buildDocument: (projectId: string, projectName?: string) => {
        const cached = docCache.get(id) ?? convertMendaraaStarterV2ToDocument(raw, fileName).doc;
        return {
          ...structuredClone(cached),
          projectId,
          name: projectName ?? initialConverted.metadata.name,
          updatedAt: new Date().toISOString(),
        };
      },
    };
  });
