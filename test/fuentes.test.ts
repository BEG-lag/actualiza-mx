import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { moraDesdeProrroga, TASAS_MENSUALES, TASAS_RECARGOS } from '../src/index.ts';

const doc = readFileSync(new URL('../docs/fuentes.md', import.meta.url), 'utf8');

describe('docs/fuentes.md matches the data file', () => {
  it('lists every year with its rate, mora rate and DOF note', () => {
    for (const r of TASAS_RECARGOS) {
      const row = doc.split('\n').find((l) => l.startsWith(`| ${r.anio} |`));
      expect(row, String(r.anio)).toBeDefined();
      expect(row).toContain(r.url);
      if (r.prorroga !== null) {
        expect(row).toContain(`${r.prorroga}%`);
        expect(row).toContain(`${moraDesdeProrroga(r.prorroga).toFixed(2)}%`);
      }
    }
  });

  it('lists every monthly rate of 2003 to 2005', () => {
    for (const m of TASAS_MENSUALES) {
      expect(doc).toContain(`| ${m.mes} | ${m.plazo}% | ${m.mora}% | ${m.dofFecha} | [nota](${m.url}) |`);
    }
  });
});
