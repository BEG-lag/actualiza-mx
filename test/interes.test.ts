import { describe, expect, it } from 'vitest';
import { calcularInteresLegal, CalculationInputError } from '../src/index.ts';

describe('interés legal (worked by hand)', () => {
  it('civil, 9% a year: $100,000 from 2025-01-15 to 2025-07-15', () => {
    // Days: 16 (rest of January) + 28 + 31 + 30 + 31 + 30 + 15 = 181.
    // 100,000 x 0.09 x 181 / 365 = 1,629,000 / 365 = 4,463.0137 -> $4,463.01
    const r = calcularInteresLegal({ capital: '100000', tipo: 'civil', desde: '2025-01-15', hasta: '2025-07-15' });
    expect(r.dias).toBe(181);
    expect(r.tasaAnual).toBe('9');
    expect(r.fundamento).toBe('Código Civil Federal, art. 2395');
    expect(r.interes.amount).toBe('4463.01');
    expect(r.total.amount).toBe('104463.01');
    expect(r.tasaDiaria).toBe('0.024658');
    expect(r.avisos.map((a) => a.code)).toEqual(['interes-convencional']);
  });

  it('mercantil, 6% a year: $250,000 for one year across a leap February', () => {
    // 2024-03-01 to 2025-03-01 is 365 days (February 2025 has 28).
    // 250,000 x 0.06 x 365 / 365 = 15,000.00
    const r = calcularInteresLegal({ capital: '250000', tipo: 'mercantil', desde: '2024-03-01', hasta: '2025-03-01' });
    expect(r.dias).toBe(365);
    expect(r.interes.amount).toBe('15000.00');
    expect(r.fundamento).toBe('Código de Comercio, art. 362');
    expect(r.avisos.map((a) => a.code)).toEqual(['interes-pactado']);
  });

  it('base of 360 days: 15,000 x 365 / 360 = 15,208.33', () => {
    const r = calcularInteresLegal({
      capital: '250000',
      tipo: 'mercantil',
      desde: '2024-03-01',
      hasta: '2025-03-01',
      baseDias: 360,
    });
    expect(r.interes.amount).toBe('15208.33');
    expect(r.baseDias).toBe(360);
  });

  it('counts a leap day: 2024-02-28 to 2024-03-01 is 2 days', () => {
    // 36,500 x 0.09 x 2 / 365 = 18.00
    const r = calcularInteresLegal({ capital: '36500', tipo: 'civil', desde: '2024-02-28', hasta: '2024-03-01' });
    expect(r.dias).toBe(2);
    expect(r.interes.amount).toBe('18.00');
  });

  it('zero days gives zero interest', () => {
    const r = calcularInteresLegal({ capital: '1000', tipo: 'civil', desde: '2026-01-01', hasta: '2026-01-01' });
    expect(r.interes.amount).toBe('0.00');
  });

  it('rejects reversed dates and negative principal', () => {
    expect(() => calcularInteresLegal({ capital: '1', tipo: 'civil', desde: '2026-02-01', hasta: '2026-01-01' })).toThrow(
      CalculationInputError,
    );
    expect(() => calcularInteresLegal({ capital: '-1', tipo: 'civil', desde: '2026-01-01', hasta: '2026-02-01' })).toThrow(
      CalculationInputError,
    );
    expect(() => calcularInteresLegal({ capital: '1', tipo: 'civil', desde: '2026-02-30', hasta: '2026-03-01' })).toThrow(
      RangeError,
    );
  });
});
