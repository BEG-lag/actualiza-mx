import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { calcularActualizacion, calcularInteresLegal, convertirMulta } from '../src/index.ts';

const readmes = ['README.md', 'README.es.md'].map((f) => [f, readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')] as const);

describe('README examples match the library', () => {
  const r = calcularActualizacion({ monto: '10000', fechaVencimiento: '2025-02-17', fechaPago: '2026-12-14' });
  const expected = [
    `r.factor;                    // '${r.factor}'`,
    `r.actualizacion.formatted;   // '${r.actualizacion.formatted}'`,
    `r.recargos?.meses;           // ${r.recargos?.meses ?? ''}`,
    `r.recargos?.tasaTotal;       // '${r.recargos?.tasaTotal ?? ''}'`,
    `r.recargos?.importe?.formatted; // '${r.recargos?.importe?.formatted ?? ''}'`,
    `r.totalAPagar?.formatted;    // '${r.totalAPagar?.formatted ?? ''}'`,
    `.interes.formatted;        // '${calcularInteresLegal({ capital: '100000', tipo: 'civil', desde: '2025-01-15', hasta: '2025-07-15' }).interes.formatted}'`,
    `pesos.formatted; // '${convertirMulta({ cantidad: '100', unidad: 'uma', fecha: '2026-03-10' }).pesos.formatted}'`,
    `pesos.formatted; // '${convertirMulta({ cantidad: '30', unidad: 'auto', fecha: '2010-05-05' }).pesos.formatted}'`,
  ];
  for (const [file, text] of readmes) {
    it(file, () => {
      for (const line of expected) expect(text, line).toContain(line);
    });
  }
});
