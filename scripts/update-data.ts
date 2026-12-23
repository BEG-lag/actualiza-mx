/**
 * Refreshes the bundled snapshot of official values from the static API of
 * indicadores-mx (https://beg-lag.github.io/indicadores-mx/v1/). That project
 * reads every value from the Diario Oficial de la Federación and links each
 * one to its DOF note; this script keeps only what the calculators need.
 *
 *   node scripts/update-data.ts
 *
 * It writes src/data/snapshot/<series>.json only when the API answers with a
 * well-formed series that is not shorter than the current snapshot, so a bad
 * upstream answer can never delete history. A stored series that ends later
 * than the API's (a value read in the DOF before indicadores-mx had it) is
 * kept as it is until the API catches up. A one-line summary of what
 * changed goes to .cache/data-summary.txt for the commit message.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE = 'https://beg-lag.github.io/indicadores-mx/v1';
const ROOT = resolve(import.meta.dirname, '..');
const OUT = resolve(ROOT, 'src/data/snapshot');

const SERIES = [
  'inpc',
  'uma-diaria',
  'salario-minimo-general',
  'salario-minimo-zlfn',
  'salario-minimo-area-a',
  'salario-minimo-area-b',
  'salario-minimo-area-c',
] as const;

interface ApiObservation {
  date: string;
  value: number;
  valid_to?: string | null;
  source?: { dof_date?: string; url?: string; origin?: string };
}

interface ApiSeries {
  series: string;
  last: string;
  observations: ApiObservation[];
}

export interface SnapshotObservation {
  date: string;
  value: string;
  valid_to?: string;
  dof_date?: string;
  url?: string;
}

export interface Snapshot {
  series: string;
  api: string;
  last: string;
  count: number;
  observations: SnapshotObservation[];
}

function isApiSeries(x: unknown, id: string): x is ApiSeries {
  if (typeof x !== 'object' || x === null) return false;
  const o = x as Record<string, unknown>;
  return (
    o['series'] === id &&
    Array.isArray(o['observations']) &&
    o['observations'].every(
      (ob: unknown) =>
        typeof ob === 'object' &&
        ob !== null &&
        typeof (ob as Record<string, unknown>)['date'] === 'string' &&
        typeof (ob as Record<string, unknown>)['value'] === 'number' &&
        Number.isFinite((ob as Record<string, unknown>)['value']),
    )
  );
}

export function toSnapshot(api: ApiSeries): Snapshot {
  const observations = api.observations.map((o) => {
    const out: SnapshotObservation = { date: o.date, value: String(o.value) };
    if (o.valid_to) out.valid_to = o.valid_to;
    if (o.source?.dof_date) out.dof_date = o.source.dof_date;
    if (o.source?.url) out.url = o.source.url;
    return out;
  });
  observations.sort((a, b) => a.date.localeCompare(b.date));
  const last = observations.at(-1)?.date ?? '';
  return { series: api.series, api: `${BASE}/${api.series}/all.json`, last, count: observations.length, observations };
}

/**
 * What to do with a downloaded series: `write` it, or `keep` the stored one
 * because it has a more recent value. Throws when the download lost history.
 */
export function decidir(previous: Snapshot | null, snap: Snapshot): 'write' | 'keep' {
  if (!previous) return 'write';
  if (snap.last < previous.last && snap.count >= previous.count - 1) return 'keep';
  if (snap.count < previous.count) {
    throw new Error(`${snap.series}: the API returned ${snap.count} values, fewer than the ${previous.count} already stored`);
  }
  return 'write';
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const changes: string[] = [];
  for (const id of SERIES) {
    const res = await fetch(`${BASE}/${id}/all.json`);
    if (!res.ok) throw new Error(`${id}: HTTP ${res.status}`);
    const body: unknown = await res.json();
    if (!isApiSeries(body, id)) throw new Error(`${id}: unexpected shape`);
    const snap = toSnapshot(body);
    const file = resolve(OUT, `${id}.json`);
    const previous = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Snapshot) : null;
    if (decidir(previous, snap) === 'keep') {
      console.log(`${id}: the API ends on ${snap.last}, the stored copy on ${previous?.last ?? ''}; kept`);
      continue;
    }
    const text = `${JSON.stringify(snap, null, 1)}\n`;
    if (previous && readFileSync(file, 'utf8') === text) continue;
    writeFileSync(file, text);
    changes.push(`${id} through ${snap.last}`);
  }
  mkdirSync(resolve(ROOT, '.cache'), { recursive: true });
  const summary = changes.length > 0 ? changes.join(', ') : 'no changes';
  writeFileSync(resolve(ROOT, '.cache/data-summary.txt'), summary);
  console.log(summary);
}

if (import.meta.main) {
  await main();
}
