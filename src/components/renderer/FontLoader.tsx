import { useEffect } from 'react';
import type { CustomFontAsset, InvitationDocument } from '../../core/document/schema';
import { GOOGLE_FONT_CATALOG } from '../../core/document/defaults';

interface FontLoaderProps {
  document: InvitationDocument;
}

/**
 * Dynamically loads referenced Google Fonts and injects @font-face rules
 * for user-uploaded custom fonts (WOFF2, WOFF, TTF, OTF).
 */
export function FontLoader({ document: doc }: FontLoaderProps) {
  useEffect(() => {
    const usedFamilies = new Set<string>([doc.theme.headingFont, doc.theme.bodyFont]);
    for (const page of doc.pages) {
      for (const cmp of page.components) {
        if (cmp.style.typography?.fontFamily) {
          usedFamilies.add(cmp.style.typography.fontFamily);
        }
        const propHeadingFont = cmp.props?.headingFont;
        if (typeof propHeadingFont === 'string' && propHeadingFont.trim()) {
          usedFamilies.add(propHeadingFont.trim());
        }
        const propBodyFont = cmp.props?.bodyFont;
        if (typeof propBodyFont === 'string' && propBodyFont.trim()) {
          usedFamilies.add(propBodyFont.trim());
        }
      }
    }

    const googleCatalog = new Set<string>(GOOGLE_FONT_CATALOG);
    const toLoad = Array.from(usedFamilies).filter((f) => googleCatalog.has(f));
    if (toLoad.length === 0) return;

    const query = toLoad
      .map((f) => `family=${encodeURIComponent(f)}:wght@300;400;500;600;700`)
      .join('&');
    const href = `https://fonts.googleapis.com/css2?${query}&display=swap`;

    const existing = window.document.querySelector(`link[data-mendaraa-fonts="true"]`);
    if (existing) {
      if (existing.getAttribute('href') !== href) {
        existing.setAttribute('href', href);
      }
    } else {
      const link = window.document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.setAttribute('data-mendaraa-fonts', 'true');
      window.document.head.appendChild(link);
    }
  }, [doc.theme.headingFont, doc.theme.bodyFont, doc.pages]);

  useEffect(() => {
    const fonts: CustomFontAsset[] = doc.customFonts ?? [];
    const styleId = 'mendaraa-custom-fonts';
    let styleEl = window.document.getElementById(styleId) as HTMLStyleElement | null;
    if (fonts.length === 0) {
      styleEl?.remove();
      return;
    }

    if (!styleEl) {
      styleEl = window.document.createElement('style');
      styleEl.id = styleId;
      window.document.head.appendChild(styleEl);
    }

    const formatMap: Record<CustomFontAsset['format'], string> = {
      woff2: 'woff2',
      woff: 'woff',
      ttf: 'truetype',
      otf: 'opentype',
    };

    const seen = new Set<string>();
    const uniqueFonts = fonts.filter((f) => {
      if (!f.url || !f.familyName) return false;
      const key = `${f.familyName.toLowerCase()}|${f.weight}|${f.style}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    styleEl.textContent = uniqueFonts
      .map(
        (f) =>
          `@font-face { font-family: "${f.familyName.replace(/"/g, '')}"; src: url("${f.url}") format("${formatMap[f.format]}"); font-weight: ${f.weight}; font-style: ${f.style}; font-display: swap; }`
      )
      .join('\n');
  }, [doc.customFonts]);

  return null;
}
