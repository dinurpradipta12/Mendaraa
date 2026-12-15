import {
  AnimationPresetSchema,
  ComponentTypeSchema,
  InvitationDocumentSchema,
  type InvitationDocument,
} from '../document/schema';
import { scanTextSecurity } from './securityScanner';
import type {
  CompatibilityStatus,
  TemplateImportMetadata,
  UnsupportedItem,
  ValidationIssue,
} from './types';

export interface ValidationOutcome {
  issues: ValidationIssue[];
  isValid: boolean;
  hasSecurityBlockingIssues: boolean;
  compatibilityStatus: CompatibilityStatus;
}

const VALID_COMPONENT_TYPES = new Set<string>(ComponentTypeSchema.options);
const VALID_ANIMATION_PRESETS = new Set<string>(AnimationPresetSchema.options);
const SAFE_URL_PREFIXES = ['https://', 'http://', 'data:image/', 'data:audio/', 'data:font/', 'data:application/font', '/'];

function isSafeUrlReference(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:text/html')) {
    return false;
  }
  return SAFE_URL_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

export function validateImportedTemplate(
  doc: InvitationDocument | null,
  metadata: TemplateImportMetadata,
  unsupportedItems: UnsupportedItem[],
  priorIssues: ValidationIssue[],
  isNativeFormat: boolean
): ValidationOutcome {
  const issues: ValidationIssue[] = [...priorIssues];

  // 1. Metadata & License validation
  if (!metadata.name.trim()) {
    issues.push({
      id: 'meta_name_missing',
      severity: 'error',
      category: 'metadata',
      message: 'Template name is required.',
      path: 'metadata.name',
    });
  }
  if (!metadata.version.trim()) {
    issues.push({
      id: 'meta_version_missing',
      severity: 'warning',
      category: 'metadata',
      message: 'Template version is missing; defaulting to 1.0.0.',
      path: 'metadata.version',
    });
  }
  if (metadata.license.isUnknownLicense) {
    issues.push({
      id: 'meta_license_unknown',
      severity: 'warning',
      category: 'metadata',
      message:
        'Unknown license detected. Commercial use, modification, and redistribution are disabled by default until verified.',
      path: 'metadata.license',
    });
  }

  if (!doc) {
    issues.push({
      id: 'schema_null_doc',
      severity: 'error',
      category: 'schema',
      message: 'Conversion did not produce a valid Mendaraa document.',
      path: 'document',
    });
    const hasSecurityBlockingIssues = issues.some(
      (i) => i.severity === 'error' && i.category === 'security'
    );
    return {
      issues,
      isValid: false,
      hasSecurityBlockingIssues,
      compatibilityStatus: 'needs_review',
    };
  }

  // 2. JSON Schema validation (Zod)
  const parsed = InvitationDocumentSchema.safeParse(doc);
  if (!parsed.success) {
    for (const err of parsed.error.issues.slice(0, 12)) {
      issues.push({
        id: `schema_${err.path.join('_')}`,
        severity: 'error',
        category: 'schema',
        message: `${err.path.join('.') || 'document'}: ${err.message}`,
        path: err.path.join('.'),
      });
    }
  }

  // 3. Component types, asset references, font references, animations, responsive configs, security
  const declaredFontFamilies = new Set<string>(doc.customFonts.map((f) => f.familyName));
  const declaredAssetUrls = new Set<string>(doc.mediaAssets.map((a) => a.url));

  if (doc.pages.length === 0) {
    issues.push({
      id: 'schema_no_pages',
      severity: 'error',
      category: 'schema',
      message: 'Template must contain at least one page.',
      path: 'pages',
    });
  }

  for (let pIdx = 0; pIdx < doc.pages.length; pIdx += 1) {
    const page = doc.pages[pIdx];
    const pagePath = `pages[${pIdx}]`;

    // Responsive canvas validation
    if (
      page.canvas.desktop.width < 320 ||
      page.canvas.tablet.width < 320 ||
      page.canvas.mobile.width < 280
    ) {
      issues.push({
        id: `resp_canvas_${page.id}`,
        severity: 'warning',
        category: 'responsive',
        message: `Page "${page.name}" has unusually narrow responsive canvas dimensions.`,
        path: `${pagePath}.canvas`,
      });
    }

    // Page background asset check
    if (page.background.imageUrl && !isSafeUrlReference(page.background.imageUrl)) {
      issues.push({
        id: `asset_bg_${page.id}`,
        severity: 'error',
        category: 'security',
        message: `Unsafe background image URL on page "${page.name}".`,
        path: `${pagePath}.background.imageUrl`,
      });
    }

    for (let cIdx = 0; cIdx < page.components.length; cIdx += 1) {
      const comp = page.components[cIdx];
      const compPath = `${pagePath}.components[${cIdx}]`;

      // Component type validation
      if (!VALID_COMPONENT_TYPES.has(comp.type)) {
        issues.push({
          id: `comp_type_${comp.id}`,
          severity: 'error',
          category: 'component',
          message: `Unsupported component type "${comp.type}".`,
          path: `${compPath}.type`,
        });
      }

      // Responsive layout validation
      if (!comp.layout.desktop || comp.layout.desktop.width < 16 || comp.layout.desktop.height < 8) {
        issues.push({
          id: `resp_frame_${comp.id}`,
          severity: 'warning',
          category: 'responsive',
          message: `Component "${comp.name}" has a desktop frame smaller than minimum dimensions.`,
          path: `${compPath}.layout.desktop`,
        });
      }
      if (!comp.layout.mobile && !comp.layout.tablet) {
        issues.push({
          id: `resp_auto_${comp.id}`,
          severity: 'info',
          category: 'responsive',
          message: `Component "${comp.name}" relies on automatic responsive scaling for tablet/mobile.`,
          path: `${compPath}.layout`,
        });
      }

      // Font references
      const fontFamily = comp.style.typography?.fontFamily;
      if (fontFamily && fontFamily.length > 80) {
        issues.push({
          id: `font_len_${comp.id}`,
          severity: 'warning',
          category: 'font',
          message: `Component "${comp.name}" has an unusually long font family declaration.`,
          path: `${compPath}.style.typography.fontFamily`,
        });
      } else if (fontFamily && !declaredFontFamilies.has(fontFamily) && fontFamily.includes('/')) {
        issues.push({
          id: `font_ref_${comp.id}`,
          severity: 'warning',
          category: 'font',
          message: `Font "${fontFamily}" looks like a file path rather than a registered font family.`,
          path: `${compPath}.style.typography.fontFamily`,
        });
      }

      // Asset URL validation in props
      const src = typeof comp.props.src === 'string' ? comp.props.src : undefined;
      if (src) {
        if (!isSafeUrlReference(src)) {
          issues.push({
            id: `asset_unsafe_${comp.id}`,
            severity: 'error',
            category: 'security',
            message: `Unsafe media URL detected in "${comp.name}".`,
            path: `${compPath}.props.src`,
          });
        } else if (
          !src.startsWith('http://') &&
          !src.startsWith('https://') &&
          !src.startsWith('data:') &&
          !declaredAssetUrls.has(src)
        ) {
          issues.push({
            id: `asset_missing_${comp.id}`,
            severity: 'warning',
            category: 'asset',
            message: `Relative asset "${src}" in "${comp.name}" was not found in the imported package.`,
            path: `${compPath}.props.src`,
          });
        }
      }

      // Security scan on custom-html or text props
      if (comp.type === 'custom-html' && typeof comp.props.html === 'string') {
        issues.push(...scanTextSecurity(comp.props.html, `${compPath}.props.html`));
      }

      // Animation definitions validation
      for (const anim of comp.animations) {
        if (!VALID_ANIMATION_PRESETS.has(anim.preset)) {
          issues.push({
            id: `anim_preset_${comp.id}_${anim.id}`,
            severity: 'warning',
            category: 'animation',
            message: `Animation preset "${anim.preset}" on "${comp.name}" is unrecognized.`,
            path: `${compPath}.animations`,
          });
        }
        if (anim.durationMs < 50 || anim.durationMs > 20000) {
          issues.push({
            id: `anim_dur_${comp.id}_${anim.id}`,
            severity: 'warning',
            category: 'animation',
            message: `Animation duration (${anim.durationMs}ms) on "${comp.name}" is outside recommended bounds (50–20000ms).`,
            path: `${compPath}.animations`,
          });
        }
      }
    }
  }

  // Unsupported items warning summary
  for (let i = 0; i < unsupportedItems.length; i += 1) {
    const item = unsupportedItems[i];
    issues.push({
      id: `unsupported_${i}_${item.sourceType}`,
      severity: 'warning',
      category: 'component',
      message: `Unsupported external element "${item.sourceType}" at ${item.location}: ${item.reason} (${item.fallbackApplied})`,
      path: item.location,
    });
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const hasSecurityBlockingIssues = issues.some(
    (i) => i.severity === 'error' && i.category === 'security'
  );

  let compatibilityStatus: CompatibilityStatus;
  if (errorCount > 0 || hasSecurityBlockingIssues) {
    compatibilityStatus = 'needs_review';
  } else if (unsupportedItems.length > 0) {
    compatibilityStatus = 'partial';
  } else if (isNativeFormat) {
    compatibilityStatus = 'native';
  } else {
    compatibilityStatus = warningCount > 0 ? 'compatible' : 'compatible';
  }

  return {
    issues,
    isValid: errorCount === 0 && !hasSecurityBlockingIssues,
    hasSecurityBlockingIssues,
    compatibilityStatus,
  };
}
