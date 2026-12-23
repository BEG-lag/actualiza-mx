/**
 * Form state of the web calculator and its encoding in the URL, so a result
 * can be shared as a link. Pure functions: tested in test/web-state.test.ts.
 */
import type { Locale } from '../../src/index.ts';

export type Tab = 'act' | 'int' | 'mul';

export interface FormState {
  readonly tab: Tab;
  // actualización y recargos
  readonly monto: string;
  readonly venc: string;
  readonly pago: string;
  readonly rec: boolean;
  readonly tope: boolean;
  readonly manual: string;
  // interés legal
  readonly capital: string;
  readonly tipo: 'civil' | 'mercantil';
  readonly desde: string;
  readonly hasta: string;
  readonly base: '365' | '360';
  // multas
  readonly cantidad: string;
  readonly unidad: 'auto' | 'uma' | 'salario-minimo';
  readonly fecha: string;
  readonly zona: 'general' | 'zlfn' | 'a' | 'b' | 'c';
}

export function example(today: string): FormState {
  return {
    tab: 'act',
    monto: '10000',
    venc: '2025-02-17',
    pago: today,
    rec: true,
    tope: true,
    manual: '',
    capital: '100000',
    tipo: 'civil',
    desde: '2025-01-15',
    hasta: today,
    cantidad: '100',
    unidad: 'auto',
    fecha: today,
    zona: 'general',
    base: '365',
  };
}

export function empty(today: string): FormState {
  return {
    ...example(today),
    monto: '',
    venc: '',
    capital: '',
    desde: '',
    cantidad: '',
    manual: '',
  };
}

const TABS: readonly Tab[] = ['act', 'int', 'mul'];
const TEXT_KEYS = ['monto', 'venc', 'pago', 'manual', 'capital', 'desde', 'hasta', 'cantidad', 'fecha'] as const;
const DATE_KEYS = new Set(['venc', 'pago', 'desde', 'hasta', 'fecha']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function pick<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Digits and separators: what a person may have typed as a number, readable or not. */
const NUMBER_LIKE = /^[\d.,$\s]{1,24}$/;

/**
 * Amounts go in the link as plain decimals. One that reads two ways goes as
 * typed, so reloading the page keeps it, with its error.
 */
function plain(raw: string, parse: (s: string) => string | null = parseAmount): string {
  return parse(raw) ?? (NUMBER_LIKE.test(raw) ? raw : '');
}

/**
 * State of the active tab for the link, without a leading mark. It goes
 * behind "#" (see `pageUrl`), the part of the address browsers do not send.
 */
export function encodeState(s: FormState, locale: Locale): string {
  const p = new URLSearchParams();
  p.set('c', s.tab);
  if (s.tab === 'act') {
    p.set('monto', plain(s.monto));
    p.set('venc', s.venc);
    p.set('pago', s.pago);
    if (!s.rec) p.set('rec', '0');
    if (!s.tope) p.set('tope', '0');
    if (s.manual !== '') p.set('manual', plain(s.manual, parseRate));
  } else if (s.tab === 'int') {
    p.set('capital', plain(s.capital));
    p.set('tipo', s.tipo);
    p.set('desde', s.desde);
    p.set('hasta', s.hasta);
    if (s.base === '360') p.set('base', '360');
  } else {
    p.set('cantidad', plain(s.cantidad));
    p.set('unidad', s.unidad);
    p.set('fecha', s.fecha);
    if (s.zona !== 'general') p.set('zona', s.zona);
  }
  if (locale === 'en') p.set('lang', 'en');
  return p.toString();
}

/** The part of the address that holds the state: after "#", or after "?" in links made before 2026-12-23. */
export function linkState(hash: string, search: string): string {
  const h = hash.replace(/^#/, '');
  return h.includes('=') ? h : search.replace(/^\?/, '');
}

/** Address of the page with the state behind "#" and no query string. */
export function pageUrl(pathname: string, state: string): string {
  return `${pathname}#${state}`;
}

/** Reads a shared link (see `linkState`). Returns null when the URL carries no calculator. */
export function decodeState(search: string, today: string): FormState | null {
  const p = new URLSearchParams(search);
  const tab = p.get('c');
  if (tab === null || !(TABS as readonly string[]).includes(tab)) return null;
  const base = empty(today);
  const text: Partial<Record<(typeof TEXT_KEYS)[number], string>> = {};
  for (const key of TEXT_KEYS) {
    const v = p.get(key);
    if (v === null) continue;
    const clean = DATE_KEYS.has(key)
      ? DATE_RE.test(v)
        ? v
        : ''
      : plain(v, key === 'manual' ? parseRate : parseAmount);
    if (clean !== '') text[key] = clean;
  }
  return {
    ...base,
    ...text,
    tab: tab as Tab,
    rec: p.get('rec') !== '0',
    tope: p.get('tope') !== '0',
    tipo: pick(p.get('tipo'), ['civil', 'mercantil'], base.tipo),
    base: pick(p.get('base'), ['365', '360'], base.base),
    unidad: pick(p.get('unidad'), ['auto', 'uma', 'salario-minimo'], base.unidad),
    zona: pick(p.get('zona'), ['general', 'zlfn', 'a', 'b', 'c'], base.zona),
  };
}

export function decodeLocale(search: string): Locale {
  return new URLSearchParams(search).get('lang') === 'en' ? 'en' : 'es';
}

const AMOUNT_RE = /^\$?\s*(\d+|\d{1,3}(?:,\d{3})+|\d{1,3}(?:\s\d{3})+)(?:\.(\d+))?$/;

/**
 * Accepts "12,345.67", "12345.67" and "$ 12 345": returns a plain decimal or
 * null. The decimal mark is the point; commas and spaces only separate
 * thousands, in groups of three. Anything that reads two ways ("10,5",
 * "1.234,56", "1.000") is null, so the caller can ask instead of guessing.
 */
export function parseAmount(raw: string, maxDecimals = 6): string | null {
  if (/^\$?\s*[1-9]\d{0,2}\.\d{3}$/.test(raw.trim())) return null;
  const m = AMOUNT_RE.exec(raw.trim());
  const whole = m?.[1]?.replace(/[,\s]/g, '');
  const decimals = m?.[2] ?? '';
  if (whole === undefined || whole.length > 15 || decimals.length > maxDecimals) return null;
  return decimals === '' ? whole : `${whole}.${decimals}`;
}

/** A percent rate: a plain decimal with a point. No thousands, so "1.125" reads one way. */
export function parseRate(raw: string): string | null {
  const s = raw.trim();
  return /^\d{1,3}(\.\d{1,6})?$/.test(s) ? s : null;
}
