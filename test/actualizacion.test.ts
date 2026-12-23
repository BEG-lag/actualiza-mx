import { describe, expect, it } from 'vitest';
import {
  ajustarAlPeso,
  calcularActualizacion,
  CalculationInputError,
  DATASET,
  factorDeActualizacion,
  mesesDeMora,
  moraDesdeProrroga,
  q,
  TASAS_MENSUALES,
  TASAS_RECARGOS,
  tasaMoraMensual,
  truncarDiezmilesimo,
  type TasaRecargosAnual,
} from '../src/index.ts';

/** Rates written here by hand so these cases do not depend on the data file. */
function tabla(rows: Record<number, string>): TasaRecargosAnual[] {
  return Object.entries(rows).map(([anio, prorroga]) => ({
    anio: Number(anio),
    prorroga,
    articulo: 'art. 8',
    dofFecha: '',
    url: '',
    verificado: true,
  }));
}

// The real rates (see src/data/recargos-lif.json): 0.75% to 2017, 0.98% 2018 to 2025, 1.38% in 2026.
const T_113 = tabla({ 2015: '0.75', 2016: '0.75', 2017: '0.75' });
const T_147 = tabla({
  2018: '0.98',
  2019: '0.98',
  2020: '0.98',
  2021: '0.98',
  2022: '0.98',
  2023: '0.98',
  2024: '0.98',
  2025: '0.98',
});
const T_207 = tabla({ 2026: '1.38' });
const T_ALL = [...T_113, ...T_147, ...T_207];

describe('factor de actualización (art. 17-A CFF)', () => {
  it('divides the two INPC and truncates to the ten-thousandth', () => {
    // 148.176 / 138.343 = 1.07107696... -> 1.0710 (truncated, not rounded)
    const { calculado, factor } = factorDeActualizacion('148.176', '138.343');
    expect(calculado.toFixed(8)).toBe('1.07107696');
    expect(factor.toFixed(4)).toBe('1.0710');
  });

  it('truncates, does not round: 1.02211117 -> 1.0221', () => {
    expect(factorDeActualizacion('128.046', '125.276').factor.toFixed(4)).toBe('1.0221');
    expect(truncarDiezmilesimo(q('1.99999')).toFixed(4)).toBe('1.9999');
  });

  it('is 1 when the ratio is below 1 (fifth paragraph)', () => {
    // April 2020 / March 2020 = 105.755 / 106.838 = 0.9899
    expect(factorDeActualizacion('105.755', '106.838').factor.toFixed(4)).toBe('1.0000');
  });
});

describe('meses de mora (art. 21, fifth paragraph)', () => {
  it('counts each month or fraction from the due date', () => {
    expect(mesesDeMora('2025-01-17', '2025-01-17')).toBe(0);
    expect(mesesDeMora('2025-01-17', '2025-01-18')).toBe(1);
    expect(mesesDeMora('2025-01-17', '2025-02-17')).toBe(1);
    expect(mesesDeMora('2025-01-17', '2025-02-18')).toBe(2);
    expect(mesesDeMora('2025-01-31', '2025-02-28')).toBe(1);
    expect(mesesDeMora('2025-01-31', '2025-03-01')).toBe(2);
    expect(mesesDeMora('2025-02-17', '2026-12-14')).toBe(22);
  });
});

describe('tasa de recargos (art. 21, first paragraph)', () => {
  it('adds 50% and rounds to the hundredth, up from 5 thousandths', () => {
    expect(moraDesdeProrroga('0.75').toFixed(2)).toBe('1.13'); // 1.125 -> 1.13
    expect(moraDesdeProrroga('0.98').toFixed(2)).toBe('1.47'); // 1.47
    expect(moraDesdeProrroga('1.38').toFixed(2)).toBe('2.07'); // 2.07
    expect(moraDesdeProrroga('1.13').toFixed(2)).toBe('1.70'); // 1.695 -> 1.70
    expect(moraDesdeProrroga('1.122').toFixed(2)).toBe('1.68'); // 1.683 -> 1.68
  });

  it('a typed rate wins over the table and is used as the mora rate', () => {
    expect(tasaMoraMensual('2025-06', T_147)?.mora.toFixed(2)).toBe('1.47');
    expect(tasaMoraMensual('2025-06', T_147, { 2025: '2' })?.mora.toFixed(2)).toBe('2.00');
    expect(tasaMoraMensual('1999-06', T_147)).toBeNull();
    expect(() => tasaMoraMensual('2025-06', T_147, { 2025: '-1' })).toThrow(RangeError);
  });
});

describe('calcularActualizacion (worked by hand)', () => {
  it('case 1: $10,000 due 2025-02-17, paid 2026-12-14 (rate changes in 2026)', () => {
    // INPC Jan 2025 = 138.343, INPC Nov 2026 = 148.176 -> factor 1.0710
    // 10,000 x 1.0710 = 10,710.00, actualización 710.00
    // 22 months: 11 start in 2025 (1.47%) and 11 in 2026 (2.07%)
    // 11 x 1.47 + 11 x 2.07 = 16.17 + 22.77 = 38.94%
    // 10,710.00 x 0.3894 = 4,170.474 -> 4,170.47; total 14,880.47; for payment (art. 20): 14,880
    const r = calcularActualizacion({
      monto: '10000',
      fechaVencimiento: '2025-02-17',
      fechaPago: '2026-12-14',
      tablaTasas: T_ALL,
    });
    expect(r.indiceAntiguo?.mes).toBe('2025-01');
    expect(r.indiceReciente?.mes).toBe('2026-11');
    expect(r.factor).toBe('1.0710');
    expect(r.montoActualizado.amount).toBe('10710.00');
    expect(r.actualizacion.amount).toBe('710.00');
    expect(r.recargos?.meses).toBe(22);
    expect(r.recargos?.detalle[10]?.desde).toBe('2025-12-18');
    expect(r.recargos?.detalle[10]?.tasaMora).toBe('1.47');
    expect(r.recargos?.detalle[11]?.desde).toBe('2026-01-18');
    expect(r.recargos?.detalle[11]?.tasaMora).toBe('2.07');
    expect(r.recargos?.tasaTotal).toBe('38.94');
    expect(r.recargos?.importe?.amount).toBe('4170.47');
    expect(r.total?.amount).toBe('14880.47');
    expect(r.totalAPagar?.amount).toBe('14880.00');
    expect(r.avisos).toEqual([]);
  });

  it('case 2: across the 2018 change of rate (1.13% to 1.47%)', () => {
    // Due 2017-11-17, paid 2018-03-10: 4 months of mora starting 2017-11-18,
    // 2017-12-18, 2018-01-18 and 2018-02-18 -> 1.13 + 1.13 + 1.47 + 1.47 = 5.20%
    // INPC Oct 2017 = 96.69826912675, Feb 2018 = 99.17137448164 -> 1.02557548 -> 1.0255
    // 50,000 x 1.0255 = 51,275.00; recargos 51,275.00 x 0.052 = 2,666.30
    const r = calcularActualizacion({
      monto: '50000',
      fechaVencimiento: '2017-11-17',
      fechaPago: '2018-03-10',
      tablaTasas: T_ALL,
    });
    expect(r.factor).toBe('1.0255');
    expect(r.actualizacion.amount).toBe('1275.00');
    expect(r.recargos?.detalle.map((m) => [m.desde, m.anio, m.tasaMora])).toEqual([
      ['2017-11-18', 2017, '1.13'],
      ['2017-12-18', 2017, '1.13'],
      ['2018-01-18', 2018, '1.47'],
      ['2018-02-18', 2018, '1.47'],
    ]);
    expect(r.recargos?.detalle.at(-1)?.hasta).toBe('2018-03-10');
    expect(r.recargos?.tasaTotal).toBe('5.20');
    expect(r.recargos?.importe?.amount).toBe('2666.30');
    expect(r.total?.amount).toBe('53941.30');
    expect(r.totalAPagar?.amount).toBe('53941.00');
  });

  it('case 3: INPC before August 2018 (series re-expressed by INEGI)', () => {
    // INPC Dec 2012 = 80.568243283851, Dec 2016 = 92.039034797764
    // ratio 1.14237361 -> 1.1423; 1,000 x 1.1423 = 1,142.30
    const r = calcularActualizacion({
      monto: '1000',
      fechaVencimiento: '2013-01-17',
      fechaPago: '2017-01-10',
      recargos: false,
    });
    expect(r.factor).toBe('1.1423');
    expect(r.montoActualizado.amount).toBe('1142.30');
    expect(r.recargos).toBeNull();
    expect(r.total?.amount).toBe('1142.30');
    expect(r.totalAPagar?.amount).toBe('1142.00');
    expect(r.avisos.map((a) => a.code)).toEqual(['inpc-reexpresado']);
  });

  it('case 4: paid late within the same month: factor 1, one month of recargos', () => {
    // Same month: factor 1, no index needed; 1 month x 2.07% of 8,000 = 165.60
    const r = calcularActualizacion({
      monto: '8000',
      fechaVencimiento: '2026-03-17',
      fechaPago: '2026-03-30',
      tablaTasas: T_ALL,
    });
    expect(r.factor).toBe('1.0000');
    expect(r.actualizacion.amount).toBe('0.00');
    expect(r.recargos?.meses).toBe(1);
    expect(r.recargos?.importe?.amount).toBe('165.60');
  });

  it('case 5: factor below 1 is 1', () => {
    // Due 2020-04-17 (INPC Mar 2020 = 106.838), paid 2020-05-10 (INPC Apr 2020 = 105.755)
    const r = calcularActualizacion({
      monto: '1000',
      fechaVencimiento: '2020-04-17',
      fechaPago: '2020-05-10',
      tablaTasas: T_ALL,
    });
    expect(r.factorCalculado.startsWith('0.9898')).toBe(true);
    expect(r.factor).toBe('1.0000');
    expect(r.avisos.map((a) => a.code)).toContain('factor-menor-a-uno');
    // 1 month x 1.47% of 1,000 = 14.70
    expect(r.recargos?.importe?.amount).toBe('14.70');
  });

  it('case 6: INPC not yet published uses the last one and warns', () => {
    const r = calcularActualizacion({
      monto: '1000',
      fechaVencimiento: '2026-11-17',
      fechaPago: '2027-01-20',
      tablaTasas: T_ALL,
    });
    expect(r.indiceReciente?.mesRequerido).toBe('2026-12');
    expect(r.indiceReciente?.mes).toBe('2026-11');
    expect(r.avisos.map((a) => a.code)).toContain('inpc-no-publicado');
    // Months: 2026-11-18 (2026), 2026-12-18 (2026), 2027-01-18 (2027, no rate)
    expect(r.recargos?.faltantes).toEqual([2027]);
    expect(r.recargos?.importe).toBeNull();
    expect(r.total).toBeNull();
    expect(r.avisos.map((a) => a.code)).toContain('tasa-faltante');
  });

  it('case 6b: a typed rate fills the gap', () => {
    // INPC Oct 2026 = 147.026 / Nov 2026 = 148.176 -> 1.0078; 1,000 -> 1,007.80
    // 3 months x 2.07% = 6.21%; 1,007.80 x 0.0621 = 62.58438 -> 62.58
    const r = calcularActualizacion({
      monto: '1000',
      fechaVencimiento: '2026-11-17',
      fechaPago: '2027-01-20',
      tablaTasas: T_ALL,
      tasasManuales: { 2027: '2.07' },
    });
    expect(r.factor).toBe('1.0078');
    expect(r.recargos?.detalle.at(-1)?.origen).toBe('manual');
    expect(r.recargos?.detalle.at(-1)?.tasaLif).toBeNull();
    expect(r.recargos?.tasaTotal).toBe('6.21');
    expect(r.recargos?.importe?.amount).toBe('62.58');
  });

  it('case 7: recargos stop at 60 months unless the cap is removed', () => {
    const base = { monto: '1000', fechaVencimiento: '2015-01-17', fechaPago: '2022-06-01', tablaTasas: T_ALL } as const;
    const capped = calcularActualizacion(base);
    expect(capped.recargos?.mesesTranscurridos).toBe(89);
    expect(capped.recargos?.meses).toBe(60);
    // Months 1 to 36 start in 2015 to 2017 (1.13%), 37 to 60 in 2018 and 2019 (1.47%):
    // 36 x 1.13 + 24 x 1.47 = 40.68 + 35.28 = 75.96%
    expect(capped.recargos?.tasaTotal).toBe('75.96');
    expect(capped.avisos.map((a) => a.code)).toContain('tope-cinco-anios');
    const art67 = calcularActualizacion({ ...base, topeMesesRecargos: null });
    expect(art67.recargos?.meses).toBe(89);
    // plus months 61 to 89 (2020 to 2022): 29 x 1.47 = 42.63 -> 118.59%
    expect(art67.recargos?.tasaTotal).toBe('118.59');
  });

  it('paid on the due date: nothing to add', () => {
    const r = calcularActualizacion({
      monto: '1234.56',
      fechaVencimiento: '2026-05-17',
      fechaPago: '2026-05-17',
      tablaTasas: T_ALL,
    });
    expect(r.factor).toBe('1.0000');
    expect(r.recargos?.meses).toBe(0);
    expect(r.total?.amount).toBe('1234.56');
    expect(r.totalAPagar?.amount).toBe('1235.00');
  });

  it('rejects bad input', () => {
    expect(() => calcularActualizacion({ monto: '-1', fechaVencimiento: '2026-01-17', fechaPago: '2026-02-17' })).toThrow(
      CalculationInputError,
    );
    expect(() => calcularActualizacion({ monto: '1', fechaVencimiento: '2026-02-17', fechaPago: '2026-01-17' })).toThrow(
      CalculationInputError,
    );
    // Before the first INPC in the data (January 2003)
    expect(() => calcularActualizacion({ monto: '1', fechaVencimiento: '2003-01-17', fechaPago: '2004-01-17' })).toThrow(
      /No hay INPC para 2002-12/,
    );
    const empty = { id: 'inpc' as const, observations: [] };
    expect(() =>
      calcularActualizacion({ monto: '1', fechaVencimiento: '2026-01-17', fechaPago: '2026-02-17', inpc: empty }),
    ).toThrow(CalculationInputError);
  });
});

describe('ajuste al peso (art. 20 CFF)', () => {
  it('1 to 50 centavos go down, 51 to 99 go up', () => {
    expect(ajustarAlPeso(1234_50n)).toBe(1234_00n);
    expect(ajustarAlPeso(1234_51n)).toBe(1235_00n);
    expect(ajustarAlPeso(1234_01n)).toBe(1234_00n);
    expect(ajustarAlPeso(1234_99n)).toBe(1235_00n);
    expect(ajustarAlPeso(-1234_51n)).toBe(-1235_00n);
  });
});

describe('bundled data', () => {
  it('has the INPC of every month from January 2003 with no gaps', () => {
    const months = DATASET.inpc.observations.map((o) => o.date);
    expect(months[0]).toBe('2003-01');
    for (let i = 1; i < months.length; i += 1) {
      const [y, m] = (months[i - 1] ?? '').split('-').map(Number) as [number, number];
      const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
      expect(months[i]).toBe(next);
    }
  });
});

describe('tasaFaltantes', () => {
  it('fills only the years without a rate', () => {
    // 2026 from the table (2.07), 2027 from tasaFaltantes (2.00): 2.07 + 2.07 + 2.00 = 6.14
    const r = calcularActualizacion({
      monto: '1000',
      fechaVencimiento: '2026-11-17',
      fechaPago: '2027-01-20',
      tablaTasas: T_ALL,
      tasaFaltantes: '2',
    });
    expect(r.recargos?.detalle.map((m) => m.tasaMora)).toEqual(['2.07', '2.07', '2.00']);
    expect(r.recargos?.tasaTotal).toBe('6.14');
    expect(r.recargos?.faltantes).toEqual([]);
  });
});

describe('bundled rate table (src/data/recargos-lif.json)', () => {
  it('has every year from 2003 to 2027, each verified in the official text', () => {
    expect(TASAS_RECARGOS.map((r) => r.anio)).toEqual(Array.from({ length: 25 }, (_, i) => 2003 + i));
    for (const r of TASAS_RECARGOS) {
      expect(r.verificado).toBe(true);
      expect(r.url).toMatch(/^https:\/\/www\.dof\.gob\.mx\/nota_detalle\.php\?codigo=\d+&fecha=\d{2}\/\d{2}\/\d{4}$/);
      expect(r.dofFecha < `${r.anio}-01-01`).toBe(true);
    }
    expect(TASAS_MENSUALES).toHaveLength(36);
    expect(TASAS_MENSUALES.every((m) => m.verificado && m.mes >= '2003-01' && m.mes <= '2005-12')).toBe(true);
  });

  it('gives the rate the LIF of each year sets, plus 50%', () => {
    expect(tasaMoraMensual('2017-12')?.mora.toFixed(2)).toBe('1.13'); // 0.75
    expect(tasaMoraMensual('2018-01')?.mora.toFixed(2)).toBe('1.47'); // 0.98
    expect(tasaMoraMensual('2025-12')?.mora.toFixed(2)).toBe('1.47'); // 0.98
    expect(tasaMoraMensual('2026-01')?.mora.toFixed(2)).toBe('2.07'); // 1.38, LIF 2026 art. 11
    expect(tasaMoraMensual('2027-06')?.mora.toFixed(2)).toBe('2.07'); // 1.38, LIF 2027 art. 11
    expect(tasaMoraMensual('2003-01')).toMatchObject({ origen: 'mensual' });
    expect(tasaMoraMensual('2003-01')?.mora.toFixed(2)).toBe('2.01');
    expect(tasaMoraMensual('2028-01')).toBeNull();
  });

  it('case 8: 2003, with the monthly rates the SHCP published', () => {
    // Due 2003-02-17, paid 2003-04-10. INPC Jan 2003 = 53.525440675316,
    // Mar 2003 = 54.012930412786 -> 1.00910763 -> 1.0091; 20,000 x 1.0091 = 20,182.00
    // Months start 2003-02-18 (February: 2.15%) and 2003-03-18 (March: 1.94%) = 4.09%
    // 20,182.00 x 0.0409 = 825.4438 -> 825.44; total 21,007.44 -> 21,007
    const r = calcularActualizacion({ monto: '20000', fechaVencimiento: '2003-02-17', fechaPago: '2003-04-10' });
    expect(r.factor).toBe('1.0091');
    expect(r.recargos?.detalle.map((m) => [m.origen, m.tasaMora])).toEqual([
      ['mensual', '2.15'],
      ['mensual', '1.94'],
    ]);
    expect(r.recargos?.importe?.amount).toBe('825.44');
    expect(r.totalAPagar?.amount).toBe('21007.00');
  });

  it('case 1 with the bundled data gives the same as by hand', () => {
    const r = calcularActualizacion({ monto: '10000', fechaVencimiento: '2025-02-17', fechaPago: '2026-12-14' });
    expect(r.recargos?.tasaTotal).toBe('38.94');
    expect(r.totalAPagar?.amount).toBe('14880.00');
  });
});
