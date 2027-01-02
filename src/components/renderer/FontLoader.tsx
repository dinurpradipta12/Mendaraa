import { useEffect } from 'react';
import type { CustomFontAsset, InvitationDocument } from '../../core/document/schema';
import { GOOGLE_FONT_CATALOG } from '../../core/document/defaults';

/**
 * Exact valid weight ranges supported by Google Fonts CSS2 API for each catalog family.
 * Requesting an unsupported weight (e.g. 300 on Playfair Display or wght@ on Great Vibes)
 * causes Google Fonts to return HTTP 400 and breaks font loading across browsers, while
 * omitting 800/900 triggers aggressive iOS CoreText faux-bold widening.
 */
export const GOOGLE_FONT_WEIGHT_SPECS: Record<string, string> = {
  'Bodoni Moda': '400;500;600;700;800;900',
  'Hanken Grotesk': '300;400;500;600;700;800;900',
  'Cormorant Garamond': '300;400;500;600;700',
  'Playfair Display': '400;500;600;700;800;900',
  'Plus Jakarta Sans': '300;400;500;600;700;800',
  Inter: '300;400;500;600;700;800;900',
  Lora: '400;500;600;700',
  Merriweather: '300;400;700;900',
  Montserrat: '300;400;500;600;700;800;900',
  Poppins: '300;400;500;600;700;800;900',
  'Great Vibes': '',
  Cinzel: '400;500;600;700;800;900',
  'DM Sans': '300;400;500;600;700;800;900',
  'Libre Baskerville': '400;700',
};

export function buildGoogleFontsHref(families: string[]): string | null {
  const googleCatalog = new Set<string>(GOOGLE_FONT_CATALOG);
  const seen = new Set<string>();
  const validFamilies: string[] = [];
  for (const raw of families) {
    const fam = raw.trim();
    if (!fam || !googleCatalog.has(fam) || seen.has(fam)) continue;
    seen.add(fam);
    validFamilies.push(fam);
  }
  if (validFamilies.length === 0) return null;

  const query = validFamilies
    .map((f) => {
      const spec = GOOGLE_FONT_WEIGHT_SPECS[f] ?? '400;500;600;700';
      return spec
        ? `family=${encodeURIComponent(f)}:wght@${spec}`
        : `family=${encodeURIComponent(f)}`;
    })
    .join('&');
  return `https://fonts.googleapis.com/css2?${query}&display=swap`;
}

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

    const href = buildGoogleFontsHref(Array.from(usedFamilies));
    if (!href) return;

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
