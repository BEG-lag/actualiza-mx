import { describe, expect, it } from 'vitest';
import { DATASET, datasetFromApi, inpcOf, lastInpcMonth, seriesFromApi, valueOn } from '../src/index.ts';
import { decidir, type Snapshot } from '../scripts/update-data.ts';

/** Shape of a v1/{series}/all.json file of indicadores-mx, as served. */
const API_INPC = {
  series: 'inpc',
  name: { es: 'INPC', en: 'INPC' },
  count: 2,
  observations: [
    {
      date: '2026-12',
      value: 149.001,
      source: { origin: 'dof', dof_date: '2027-01-09', url: 'https://dof.gob.mx/x', checked: true },
    },
    { date: '2003-01', value: 53.525440675316, source: { origin: 'inegi', checked: false } },
  ],
};

describe('indicadores-mx API files', () => {
  it('reads an all.json file, sorts it and keeps the source', () => {
    const s = seriesFromApi('inpc', API_INPC);
    expect(s.observations.map((o) => o.date)).toEqual(['2003-01', '2026-12']);
    expect(s.observations[1]).toEqual({ date: '2026-12', value: '149.001', dofDate: '2027-01-09', url: 'https://dof.gob.mx/x' });
    expect(s.observations[0]).toEqual({ date: '2003-01', value: '53.525440675316' });
  });

  it('keeps valid_to of wage series', () => {
    const s = seriesFromApi('uma-diaria', {
      series: 'uma-diaria',
      observations: [{ date: '2026-02-01', value: 117.31, valid_to: '2027-01-31', source: {} }],
    });
    expect(s.observations[0]?.validTo).toBe('2027-01-31');
  });

  it('rejects files with another shape', () => {
    expect(() => seriesFromApi('inpc', null)).toThrow(TypeError);
    expect(() => seriesFromApi('inpc', { series: 'udis', observations: [] })).toThrow(TypeError);
    expect(() => seriesFromApi('inpc', { series: 'inpc', observations: [1] })).toThrow(TypeError);
    expect(() => seriesFromApi('inpc', { series: 'inpc', observations: [{ date: '2026', value: 1 }] })).toThrow(TypeError);
    expect(() => seriesFromApi('inpc', { series: 'inpc', observations: [{ date: '2026-01', value: -1 }] })).toThrow(TypeError);
  });

  it('a shorter download never replaces the bundled snapshot', () => {
    const d = datasetFromApi({ inpc: API_INPC });
    expect(d.inpc).toBe(DATASET.inpc);
    const longer = {
      series: 'inpc',
      observations: [
        ...DATASET.inpc.observations.map((o) => ({ date: o.date, value: Number(o.value) })),
        { date: '2026-12', value: 149.001 },
      ],
    };
    const fresh = datasetFromApi({ inpc: longer });
    expect(lastInpcMonth(fresh.inpc)).toBe('2026-12');
    expect(fresh['uma-diaria']).toBe(DATASET['uma-diaria']);
  });

  it('looks up values in force and INPC months', () => {
    expect(valueOn(DATASET['uma-diaria'], '2016-01-27')).toBeNull();
    // The last UMA in the data ends on January 31 of the next year (UMA law, art. 5); it is not extended.
    expect(valueOn(DATASET['uma-diaria'], '2099-01-01')).toBeNull();
    expect(valueOn(DATASET['salario-minimo-area-c'], '2013-01-01')).toBeNull();
    expect(inpcOf(DATASET.inpc, '2002-12')).toBeNull();
    expect(inpcOf(DATASET.inpc, '2026-11')?.value).toBe('148.176');
    expect(lastInpcMonth({ id: 'inpc', observations: [] })).toBe('');
  });
});

describe('scripts/update-data.ts', () => {
  const snap = (last: string, count: number): Snapshot => ({ series: 's', api: '', last, count, observations: [] });
  it('keeps a stored value the API does not have yet, and refuses a series that lost history', () => {
    expect(decidir(null, snap('2026-01-01', 13))).toBe('write');
    expect(decidir(snap('2027-01-01', 14), snap('2026-01-01', 13))).toBe('keep');
    expect(decidir(snap('2027-01-01', 14), snap('2027-01-01', 14))).toBe('write');
    expect(() => decidir(snap('2027-01-01', 14), snap('2027-01-01', 13))).toThrow(/fewer/);
    expect(() => decidir(snap('2027-01-01', 14), snap('2020-01-01', 6))).toThrow(/fewer/);
  });
});
