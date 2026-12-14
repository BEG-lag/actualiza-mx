/**
 * Calendar helpers on plain ISO strings ("YYYY-MM-DD" and "YYYY-MM").
 * No time zones are involved: a date is a civil day, compared as text or
 * converted to a day number since 1970-01-01 (proleptic Gregorian).
 */

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_RE = /^(\d{4})-(\d{2})$/;

export interface CivilDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export class DateInputError extends RangeError {
  override name = 'DateInputError';
}

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(y: number, m: number): number {
  return [31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] ?? 0;
}

/** Parses "YYYY-MM-DD" and checks that the day exists. */
export function parseDate(s: string): CivilDate {
  const m = DATE_RE.exec(s);
  if (!m) throw new DateInputError(`Fecha inválida, se espera AAAA-MM-DD: "${s}"`);
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new DateInputError(`Fecha inexistente: "${s}"`);
  }
  return { year, month, day };
}

export function formatDate(d: CivilDate): string {
  return `${String(d.year).padStart(4, '0')}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

/** Parses "YYYY-MM" into [year, month]. */
export function parseMonth(s: string): [number, number] {
  const m = MONTH_RE.exec(s);
  const year = Number(m?.[1]);
  const month = Number(m?.[2]);
  if (!m || month < 1 || month > 12) throw new DateInputError(`Mes inválido, se espera AAAA-MM: "${s}"`);
  return [year, month];
}

export function formatMonth(year: number, month: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}

/** "YYYY-MM" of a date. */
export function monthOf(date: string): string {
  return date.slice(0, 7);
}

/** Adds (or subtracts) whole months to a "YYYY-MM". */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = parseMonth(month);
  const index = y * 12 + (m - 1) + delta;
  return formatMonth(Math.floor(index / 12), (index % 12) + 1);
}

/** Number of calendar months from `a` to `b` ("YYYY-MM"); negative if b is earlier. */
export function monthsBetween(a: string, b: string): number {
  const [ya, ma] = parseMonth(a);
  const [yb, mb] = parseMonth(b);
  return yb * 12 + mb - (ya * 12 + ma);
}

/** Day number since 1970-01-01 (Howard Hinnant's days_from_civil). */
export function dayNumber(date: string): number {
  const { year, month, day } = parseDate(date);
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const mp = (month + 9) % 12;
  const doy = Math.floor((153 * mp + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

/** Days from `a` to `b`: b minus a (0 for the same day). */
export function daysBetween(a: string, b: string): number {
  return dayNumber(b) - dayNumber(a);
}

/** Adds days to a date. */
export function addDays(date: string, days: number): string {
  // civil_from_days
  const z = dayNumber(date) + days + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0);
  return formatDate({ year, month, day });
}

/**
 * Same day of the month, `n` months later. When that month is shorter, the
 * result is its last day (January 31 plus one month is February 28 or 29).
 */
export function addMonths(date: string, n: number): string {
  const d = parseDate(date);
  const [y, m] = parseMonth(shiftMonth(formatMonth(d.year, d.month), n));
  return formatDate({ year: y, month: m, day: Math.min(d.day, daysInMonth(y, m)) });
}

/** Today in Mexico City, as "YYYY-MM-DD". */
export function todayInMexicoCity(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(now);
}
