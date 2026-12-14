import { describe, expect, it } from 'vitest';
import { CalculationInputError, convertirMulta, DATASET } from '../src/index.ts';

describe('multas en UMA o salario mínimo (worked by hand)', () => {
  it('100 UMA on 2026-03-10: 100 x $117.31 = $11,731.00', () => {
    const r = convertirMulta({ cantidad: '100', unidad: 'uma', fecha: '2026-03-10' });
    expect(r.serie).toBe('uma-diaria');
    expect(r.valorDiario.amount).toBe('117.31');
    expect(r.vigenteDesde).toBe('2026-02-01');
    expect(r.pesos.amount).toBe('11731.00');
    expect(r.fuente.url).toContain('dof.gob.mx');
    expect(r.avisos).toEqual([]);
  });

  it('January still uses the previous UMA: 20 UMA on 2023-01-31 = 20 x $96.22 = $1,924.40', () => {
    const r = convertirMulta({ cantidad: '20', unidad: 'uma', fecha: '2023-01-31' });
    expect(r.valorDiario.amount).toBe('96.22');
    expect(r.pesos.amount).toBe('1924.40');
    expect(r.vigenteHasta).toBe('2023-01-31');
  });

  it('auto picks the UMA from 2016-01-28: 50 x $73.04 = $3,652.00', () => {
    const r = convertirMulta({ cantidad: '50', unidad: 'auto', fecha: '2016-01-28' });
    expect(r.unidad).toBe('uma');
    expect(r.pesos.amount).toBe('3652.00');
  });

  it('auto picks the minimum wage before: 30 days on 2010-05-05, area A $57.46 = $1,723.80', () => {
    const r = convertirMulta({ cantidad: '30', unidad: 'auto', fecha: '2010-05-05' });
    expect(r.unidad).toBe('salario-minimo');
    expect(r.serie).toBe('salario-minimo-area-a');
    expect(r.valorDiario.amount).toBe('57.46');
    expect(r.pesos.amount).toBe('1723.80');
    expect(r.avisos.map((a) => a.code)).toEqual(['general-es-area-a']);
  });

  it('area C in 2010: 30 x $54.47 = $1,634.10', () => {
    const r = convertirMulta({ cantidad: '30', unidad: 'salario-minimo', zona: 'c', fecha: '2010-05-05' });
    expect(r.pesos.amount).toBe('1634.10');
  });

  it('area C after its merger into B (2014): area B $63.77', () => {
    const r = convertirMulta({ cantidad: '1', unidad: 'salario-minimo', zona: 'c', fecha: '2014-06-01' });
    expect(r.serie).toBe('salario-minimo-area-b');
    expect(r.valorDiario.amount).toBe('63.77');
    expect(r.avisos.map((a) => a.code)).toEqual(['area-c-en-b']);
  });

  it('areas A and B after October 2015 use the general wage', () => {
    const r = convertirMulta({ cantidad: '1', unidad: 'salario-minimo', zona: 'b', fecha: '2015-12-01' });
    expect(r.serie).toBe('salario-minimo-general');
    expect(r.valorDiario.amount).toBe('70.10');
  });

  it('minimum wage after 2016 warns about the desindexation', () => {
    const r = convertirMulta({ cantidad: '10', unidad: 'salario-minimo', fecha: '2026-06-01' });
    expect(r.valorDiario.amount).toBe('315.04');
    expect(r.pesos.amount).toBe('3150.40');
    expect(r.avisos.map((a) => a.code)).toEqual(['desindexacion']);
  });

  it('Northern Border zone from 2019: 10 x $440.87 = $4,408.70', () => {
    const r = convertirMulta({ cantidad: '10', unidad: 'salario-minimo', zona: 'zlfn', fecha: '2026-06-01' });
    expect(r.pesos.amount).toBe('4408.70');
    expect(() => convertirMulta({ cantidad: '10', unidad: 'salario-minimo', zona: 'zlfn', fecha: '2018-06-01' })).toThrow(
      CalculationInputError,
    );
  });

  it('fractions of UMA are exact: 0.5 UMA in 2025 = $56.57', () => {
    // 113.14 / 2 = 56.57
    expect(convertirMulta({ cantidad: '0.5', unidad: 'uma', fecha: '2025-07-01' }).pesos.amount).toBe('56.57');
  });

  it('refuses the UMA before it existed and dates before the data', () => {
    expect(() => convertirMulta({ cantidad: '1', unidad: 'uma', fecha: '2016-01-27' })).toThrow(CalculationInputError);
    expect(() => convertirMulta({ cantidad: '1', unidad: 'salario-minimo', fecha: '1992-12-31' })).toThrow(/BRECHA DE DATO/);
    expect(() => convertirMulta({ cantidad: '-1', unidad: 'uma', fecha: '2020-01-01' })).toThrow(CalculationInputError);
  });

  it('reports a gap when the data has no value in force', () => {
    const datos = { ...DATASET, 'uma-diaria': { id: 'uma-diaria' as const, observations: [] } };
    expect(() => convertirMulta({ cantidad: '1', unidad: 'uma', fecha: '2020-01-01', datos })).toThrow(/BRECHA DE DATO/);
  });
});
