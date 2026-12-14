/**
 * Official series consumed from indicadores-mx
 * (https://beg-lag.github.io/indicadores-mx/v1/). That project reads every
 * value from the Diario Oficial de la Federación and links it to its note.
 *
 * The library ships a snapshot (src/data/snapshot, refreshed by
 * `npm run data:update` and a scheduled workflow). Callers can pass fresher
 * data: `datasetFromApi` accepts the `all.json` files of the API as they are.
 */
import inpcJson from './snapshot/inpc.json' with { type: 'json' };
import umaJson from './snapshot/uma-diaria.json' with { type: 'json' };
import smGeneralJson from './snapshot/salario-minimo-general.json' with { type: 'json' };
import smZlfnJson from './snapshot/salario-minimo-zlfn.json' with { type: 'json' };
import smAJson from './snapshot/salario-minimo-area-a.json' with { type: 'json' };
import smBJson from './snapshot/salario-minimo-area-b.json' with { type: 'json' };
import smCJson from './snapshot/salario-minimo-area-c.json' with { type: 'json' };

export const API_BASE = 'https://beg-lag.github.io/indicadores-mx/v1';

export interface Observation {
  /** "YYYY-MM" for the INPC, first day of validity "YYYY-MM-DD" otherwise. */
  readonly date: string;
  /** Exact decimal as text. */
  readonly value: string;
  /** Last day of validity, when the series has one and it is known. */
  readonly validTo?: string;
  /** Date of the DOF note that published the value. */
  readonly dofDate?: string;
  /** Official page of that note (or of the open data file). */
  readonly url?: string;
}

export interface Series {
  readonly id: SeriesId;
  readonly observations: readonly Observation[];
}

export const SERIES_IDS = [
  'inpc',
  'uma-diaria',
  'salario-minimo-general',
  'salario-minimo-zlfn',
  'salario-minimo-area-a',
  'salario-minimo-area-b',
  'salario-minimo-area-c',
] as const;

export type SeriesId = (typeof SERIES_IDS)[number];

export type Dataset = Readonly<Record<SeriesId, Series>>;

interface SnapshotFile {
  series: string;
  observations: { date: string; value: string; valid_to?: string; dof_date?: string; url?: string }[];
}

function fromSnapshot(id: SeriesId, file: SnapshotFile): Series {
  return {
    id,
    observations: file.observations.map((o) => ({
      date: o.date,
      value: o.value,
      ...(o.valid_to ? { validTo: o.valid_to } : {}),
      ...(o.dof_date ? { dofDate: o.dof_date } : {}),
      ...(o.url ? { url: o.url } : {}),
    })),
  };
}

/** The snapshot bundled with this version of the library. */
export const DATASET: Dataset = {
  inpc: fromSnapshot('inpc', inpcJson),
  'uma-diaria': fromSnapshot('uma-diaria', umaJson),
  'salario-minimo-general': fromSnapshot('salario-minimo-general', smGeneralJson),
  'salario-minimo-zlfn': fromSnapshot('salario-minimo-zlfn', smZlfnJson),
  'salario-minimo-area-a': fromSnapshot('salario-minimo-area-a', smAJson),
  'salario-minimo-area-b': fromSnapshot('salario-minimo-area-b', smBJson),
  'salario-minimo-area-c': fromSnapshot('salario-minimo-area-c', smCJson),
};

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

const DATE_OR_MONTH = /^\d{4}-\d{2}(-\d{2})?$/;

/**
 * Converts one `v1/{series}/all.json` file of indicadores-mx into a Series.
 * Throws if the file does not have the documented shape, so a broken
 * download never replaces good data.
 */
export function seriesFromApi(id: SeriesId, body: unknown): Series {
  if (!isRecord(body) || body['series'] !== id || !Array.isArray(body['observations'])) {
    throw new TypeError(`indicadores-mx: unexpected file for ${id}`);
  }
  const observations: Observation[] = body['observations'].map((raw: unknown) => {
    if (!isRecord(raw)) throw new TypeError(`indicadores-mx: bad observation in ${id}`);
    const { date, value } = raw;
    if (
      typeof date !== 'string' ||
      !DATE_OR_MONTH.test(date) ||
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value <= 0
    ) {
      throw new TypeError(`indicadores-mx: bad observation in ${id}`);
    }
    const source = isRecord(raw['source']) ? raw['source'] : {};
    const validTo = raw['valid_to'];
    const dofDate = source['dof_date'];
    const url = source['url'];
    return {
      date,
      value: String(value),
      ...(typeof validTo === 'string' ? { validTo } : {}),
      ...(typeof dofDate === 'string' ? { dofDate } : {}),
      ...(typeof url === 'string' ? { url } : {}),
    };
  });
  observations.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return { id, observations };
}

/**
 * Builds a dataset from API files, keeping the bundled snapshot for any
 * series that is missing or shorter than the snapshot.
 */
export function datasetFromApi(files: Partial<Record<SeriesId, unknown>>, base: Dataset = DATASET): Dataset {
  const out = { ...base } as Record<SeriesId, Series>;
  for (const id of SERIES_IDS) {
    const body = files[id];
    if (body === undefined) continue;
    const series = seriesFromApi(id, body);
    if (series.observations.length >= base[id].observations.length) out[id] = series;
  }
  return out;
}

/** The observation in force on `date` ("YYYY-MM-DD") of a series with validity ranges. */
export function valueOn(series: Series, date: string): Observation | null {
  let found: Observation | null = null;
  for (const o of series.observations) {
    if (o.date <= date) found = o;
    else break;
  }
  if (found?.validTo !== undefined && found.validTo < date) return null;
  return found;
}

/** The INPC of a month ("YYYY-MM"), or null if it is not in the series. */
export function inpcOf(series: Series, month: string): Observation | null {
  return series.observations.find((o) => o.date === month) ?? null;
}

/** Last month with a published INPC. */
export function lastInpcMonth(series: Series): string {
  return series.observations.at(-1)?.date ?? '';
}
