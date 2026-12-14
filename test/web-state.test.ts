import { describe, expect, it } from 'vitest';
import { decodeLocale, decodeState, encodeState, example, parseAmount } from '../web/src/state.ts';

const TODAY = '2026-12-14';

describe('web state in the URL', () => {
  it('round-trips each calculator', () => {
    for (const tab of ['act', 'int', 'mul'] as const) {
      const s = { ...example(TODAY), tab, rec: false, tope: false, manual: '1.47', base: '360' as const, zona: 'c' as const };
      const back = decodeState(encodeState(s, 'es'), TODAY);
      expect(back?.tab).toBe(tab);
      if (tab === 'act') {
        expect(back?.monto).toBe('10000');
        expect(back?.rec).toBe(false);
        expect(back?.tope).toBe(false);
        expect(back?.manual).toBe('1.47');
      }
      if (tab === 'int') expect(back?.base).toBe('360');
      if (tab === 'mul') expect(back?.zona).toBe('c');
    }
  });

  it('ignores links without a calculator and drops malformed values', () => {
    expect(decodeState('', TODAY)).toBeNull();
    expect(decodeState('?c=xyz', TODAY)).toBeNull();
    const s = decodeState('?c=act&monto=abc&venc=2025-13&pago=2026-01-31&tipo=raro', TODAY);
    expect(s?.monto).toBe('');
    expect(s?.venc).toBe('');
    expect(s?.pago).toBe('2026-01-31');
    expect(s?.tipo).toBe('civil');
  });

  it('keeps the language', () => {
    expect(encodeState(example(TODAY), 'en')).toContain('lang=en');
    expect(decodeLocale('?lang=en')).toBe('en');
    expect(decodeLocale('?lang=fr')).toBe('es');
  });

  it('parses amounts written the Mexican way', () => {
    expect(parseAmount('$12,345.67')).toBe('12345.67');
    expect(parseAmount(' 1 000 ')).toBe('1000');
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('12,3a')).toBeNull();
  });
});
