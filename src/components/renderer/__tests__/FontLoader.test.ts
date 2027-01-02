import { describe, expect, it } from 'vitest';
import { buildGoogleFontsHref, GOOGLE_FONT_WEIGHT_SPECS } from '../FontLoader';
import { GOOGLE_FONT_CATALOG } from '../../../core/document/defaults';

describe('FontLoader buildGoogleFontsHref', () => {
  it('defines valid weight specs for every catalog font', () => {
    for (const family of GOOGLE_FONT_CATALOG) {
      expect(family in GOOGLE_FONT_WEIGHT_SPECS).toBe(true);
    }
  });

  it('omits :wght@ for single-weight Great Vibes', () => {
    const href = buildGoogleFontsHref(['Great Vibes']);
    expect(href).toBe('https://fonts.googleapis.com/css2?family=Great%20Vibes&display=swap');
  });

  it('includes 800;900 for bold display fonts and excludes invalid 300 on Playfair Display / Cinzel', () => {
    const href = buildGoogleFontsHref(['Montserrat', 'Poppins', 'Playfair Display', 'Cinzel']);
    expect(href).toContain('family=Montserrat:wght@300;400;500;600;700;800;900');
    expect(href).toContain('family=Poppins:wght@300;400;500;600;700;800;900');
    expect(href).toContain('family=Playfair%20Display:wght@400;500;600;700;800;900');
    expect(href).toContain('family=Cinzel:wght@400;500;600;700;800;900');
  });

  it('filters out unknown/custom font families and deduplicates', () => {
    const href = buildGoogleFontsHref(['My Custom Upload', 'Lora', 'Lora']);
    expect(href).toBe('https://fonts.googleapis.com/css2?family=Lora:wght@400;500;600;700&display=swap');
    expect(buildGoogleFontsHref(['My Custom Upload'])).toBeNull();
  });
});
