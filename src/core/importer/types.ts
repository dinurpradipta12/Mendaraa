import type {
  EventType,
  InvitationDocument,
  TemplateCategory,
} from '../document/schema';

export type DetectedTemplateFormat =
  | 'mendaraa-native-json'
  | 'compatible-json'
  | 'html-css-package'
  | 'zip-package'
  | 'unknown';

export type CompatibilityStatus = 'native' | 'compatible' | 'partial' | 'needs_review';

export type PipelineStageKey =
  | 'file-inspection'
  | 'schema-detection'
  | 'asset-extraction'
  | 'component-mapping'
  | 'style-mapping'
  | 'animation-mapping'
  | 'responsive-mapping'
  | 'validation'
  | 'native-json';

export interface PipelineStageResult {
  key: PipelineStageKey;
  label: string;
  status: 'completed' | 'warning' | 'failed' | 'skipped';
  summary: string;
  durationMs: number;
}

export interface TemplateLicenseMetadata {
  licenseName: string;
  spdxId?: string;
  licenseUrl?: string;
  sourceRepository: string;
  originalAuthor: string;
  attributionRequired: boolean;
  commercialUseAllowed: boolean;
  modificationAllowed: boolean;
  redistributionAllowed: boolean;
  isUnknownLicense: boolean;
}

export interface UnsupportedItem {
  sourceType: string;
  location: string;
  reason: string;
  fallbackApplied: string;
}

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  category:
    | 'schema'
    | 'component'
    | 'asset'
    | 'font'
    | 'animation'
    | 'responsive'
    | 'metadata'
    | 'security';
  message: string;
  path?: string;
}

export interface TemplateImportMetadata {
  name: string;
  description: string;
  category: TemplateCategory;
  eventType: EventType;
  tags: string[];
  version: string;
  author: string;
  sourceUrl: string;
  sourceRepository: string;
  thumbnailUrl?: string;
  license: TemplateLicenseMetadata;
}

export interface TemplateImportReport {
  detectedFormat: DetectedTemplateFormat;
  sourceSchemaName: string;
  fileName: string;
  fileSizeBytes: number;
  extractedFiles: string[];
  extractedAssetCount: number;
  extractedFontCount: number;
  mappedComponentCount: number;
  mappedPageCount: number;
  unsupportedItems: UnsupportedItem[];
  validationIssues: ValidationIssue[];
  stages: PipelineStageResult[];
  compatibilityStatus: CompatibilityStatus;
  isValid: boolean;
  hasSecurityBlockingIssues: boolean;
  inspectedAt: string;
}

export interface TemplateImportResult {
  document: InvitationDocument | null;
  metadata: TemplateImportMetadata;
  report: TemplateImportReport;
}

export interface TemplateVersionRecord {
  id: string;
  version: string;
  changelog: string;
  createdAt: string;
  author: string;
  document: InvitationDocument;
  compatibilityStatus: CompatibilityStatus;
  validationIssueCount: number;
}

export interface TemplateImportJobRecord {
  id: string;
  ownerId: string;
  templateId?: string;
  templateName: string;
  sourceFileName: string;
  detectedFormat: DetectedTemplateFormat;
  status: 'succeeded' | 'failed' | 'needs_review';
  compatibilityStatus: CompatibilityStatus;
  licenseName: string;
  commercialUseAllowed: boolean;
  errorCount: number;
  warningCount: number;
  unsupportedCount: number;
  report: TemplateImportReport;
  createdAt: string;
}

export interface KnownLicensePreset {
  id: string;
  label: string;
  spdxId?: string;
  licenseUrl?: string;
  attributionRequired: boolean;
  commercialUseAllowed: boolean;
  modificationAllowed: boolean;
  redistributionAllowed: boolean;
  isUnknownLicense: boolean;
}

export const KNOWN_LICENSE_PRESETS: KnownLicensePreset[] = [
  {
    id: 'MIT',
    label: 'MIT License',
    spdxId: 'MIT',
    licenseUrl: 'https://opensource.org/licenses/MIT',
    attributionRequired: true,
    commercialUseAllowed: true,
    modificationAllowed: true,
    redistributionAllowed: true,
    isUnknownLicense: false,
  },
  {
    id: 'Apache-2.0',
    label: 'Apache License 2.0',
    spdxId: 'Apache-2.0',
    licenseUrl: 'https://opensource.org/licenses/Apache-2.0',
    attributionRequired: true,
    commercialUseAllowed: true,
    modificationAllowed: true,
    redistributionAllowed: true,
    isUnknownLicense: false,
  },
  {
    id: 'CC0-1.0',
    label: 'CC0 1.0 Universal (Public Domain)',
    spdxId: 'CC0-1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    attributionRequired: false,
    commercialUseAllowed: true,
    modificationAllowed: true,
    redistributionAllowed: true,
    isUnknownLicense: false,
  },
  {
    id: 'CC-BY-4.0',
    label: 'Creative Commons Attribution 4.0 (CC BY 4.0)',
    spdxId: 'CC-BY-4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    attributionRequired: true,
    commercialUseAllowed: true,
    modificationAllowed: true,
    redistributionAllowed: true,
    isUnknownLicense: false,
  },
  {
    id: 'CC-BY-SA-4.0',
    label: 'Creative Commons Attribution-ShareAlike 4.0',
    spdxId: 'CC-BY-SA-4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    attributionRequired: true,
    commercialUseAllowed: true,
    modificationAllowed: true,
    redistributionAllowed: true,
    isUnknownLicense: false,
  },
  {
    id: 'CC-BY-NC-4.0',
    label: 'Creative Commons NonCommercial 4.0 (CC BY-NC 4.0)',
    spdxId: 'CC-BY-NC-4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-nc/4.0/',
    attributionRequired: true,
    commercialUseAllowed: false,
    modificationAllowed: true,
    redistributionAllowed: true,
    isUnknownLicense: false,
  },
  {
    id: 'Proprietary',
    label: 'Proprietary / Custom Restricted',
    attributionRequired: true,
    commercialUseAllowed: false,
    modificationAllowed: false,
    redistributionAllowed: false,
    isUnknownLicense: false,
  },
  {
    id: 'Unknown',
    label: 'Unknown / Unverified License',
    attributionRequired: true,
    commercialUseAllowed: false,
    modificationAllowed: false,
    redistributionAllowed: false,
    isUnknownLicense: true,
  },
];

/**
 * Resolves a license string into strict license metadata.
 * SAFETY INVARIANT: Unknown or unrecognized licenses are NEVER classified as free for commercial use.
 */
export function resolveLicenseMetadata(input?: {
  licenseName?: string;
  spdxId?: string;
  licenseUrl?: string;
  sourceRepository?: string;
  originalAuthor?: string;
  attributionRequired?: boolean;
  commercialUseAllowed?: boolean;
  modificationAllowed?: boolean;
  redistributionAllowed?: boolean;
}): TemplateLicenseMetadata {
  const rawName = (input?.licenseName || input?.spdxId || '').trim();
  const normalized = rawName.toLowerCase();

  const matched = KNOWN_LICENSE_PRESETS.find((preset) => {
    if (preset.id === 'Unknown') return false;
    return (
      preset.id.toLowerCase() === normalized ||
      preset.label.toLowerCase() === normalized ||
      (preset.spdxId && preset.spdxId.toLowerCase() === normalized) ||
      (normalized.includes('mit') && preset.id === 'MIT') ||
      (normalized.includes('apache') && preset.id === 'Apache-2.0') ||
      (normalized.includes('cc0') && preset.id === 'CC0-1.0') ||
      (normalized.includes('cc-by-nc') && preset.id === 'CC-BY-NC-4.0') ||
      (normalized.includes('cc by-nc') && preset.id === 'CC-BY-NC-4.0') ||
      (normalized.includes('cc-by-sa') && preset.id === 'CC-BY-SA-4.0') ||
      (normalized.includes('cc by-sa') && preset.id === 'CC-BY-SA-4.0') ||
      ((normalized === 'cc-by' || normalized.includes('cc-by-4') || normalized.includes('cc by 4')) &&
        preset.id === 'CC-BY-4.0')
    );
  });

  if (!matched) {
    // Unknown license: NEVER automatically classify as free for commercial use
    return {
      licenseName: rawName || 'Unknown / Unverified License',
      spdxId: undefined,
      licenseUrl: input?.licenseUrl,
      sourceRepository: input?.sourceRepository?.trim() || '',
      originalAuthor: input?.originalAuthor?.trim() || 'Unknown Author',
      attributionRequired: true,
      commercialUseAllowed: false,
      modificationAllowed: false,
      redistributionAllowed: false,
      isUnknownLicense: true,
    };
  }

  return {
    licenseName: matched.label,
    spdxId: matched.spdxId,
    licenseUrl: input?.licenseUrl || matched.licenseUrl,
    sourceRepository: input?.sourceRepository?.trim() || '',
    originalAuthor: input?.originalAuthor?.trim() || 'Unknown Author',
    attributionRequired: input?.attributionRequired ?? matched.attributionRequired,
    commercialUseAllowed: input?.commercialUseAllowed ?? matched.commercialUseAllowed,
    modificationAllowed: input?.modificationAllowed ?? matched.modificationAllowed,
    redistributionAllowed: input?.redistributionAllowed ?? matched.redistributionAllowed,
    isUnknownLicense: false,
  };
}
