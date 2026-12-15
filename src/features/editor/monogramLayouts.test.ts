import { describe, expect, it } from 'vitest';
import { SYSTEM_THEMES, createComponent } from '../../core/document/defaults';
import {
  extractInitial,
  getMonogramPalettes,
  MONOGRAM_PRESETS,
  resolveMonogramTokens,
} from './monogramLayouts';

describe('Monogram & Typography Lockup Generator', () => {
  const theme = SYSTEM_THEMES[0];
  const palette = getMonogramPalettes(theme)[0];

  it('extracts initials cleanly from full names and direct initials', () => {
    expect(extractInitial('Dinur', 'A')).toBe('D');
    expect(extractInitial('amalia', 'B')).toBe('A');
    expect(extractInitial('d', 'A')).toBe('D');
    expect(extractInitial('dr', 'A')).toBe('DR');
    expect(extractInitial('   ', 'X')).toBe('X');
  });

  it('detects initials-only mode vs full nickname mode', () => {
    const full = resolveMonogramTokens({
      first: 'Dinur',
      second: 'Amalia',
      subtitle: 'THE WEDDING OF',
      connector: '&',
    });
    expect(full.isInitialsOnly).toBe(false);
    expect(full.i1).toBe('D');
    expect(full.i2).toBe('A');

    const initials = resolveMonogramTokens({
      first: 'D',
      second: 'A',
      subtitle: '',
      connector: '&',
    });
    expect(initials.isInitialsOnly).toBe(true);
    expect(initials.i1).toBe('D');
    expect(initials.i2).toBe('A');
  });

  it('generates valid multi-layer component groups for all 10 presets', () => {
    expect(MONOGRAM_PRESETS.length).toBe(10);

    for (const preset of MONOGRAM_PRESETS) {
      const items = preset.build(
        { first: 'Dinur', second: 'Amalia', subtitle: '12 . 12 . 2026', connector: '&' },
        palette,
        1080,
        760
      );
      expect(items.length).toBeGreaterThanOrEqual(3);

      for (const item of items) {
        const cmp = createComponent(item.type, theme, item.overrides);
        expect(cmp.id).toBeTruthy();
        expect(cmp.layout.desktop.width).toBeGreaterThan(0);
        expect(cmp.layout.desktop.height).toBeGreaterThan(0);
      }
    }
  });
});
