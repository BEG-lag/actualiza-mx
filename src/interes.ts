/**
 * Legal interest, simple, between two dates.
 *
 * Civil: "El interés legal es el nueve por ciento anual" (Código Civil
 * Federal, art. 2395). Commercial: debtors who delay payment owe, "desde el
 * día siguiente al del vencimiento", the agreed interest or, failing that,
 * "el seis por ciento anual" (Código de Comercio, art. 362).
 *
 * interest = capital x annual rate x days / base, where days counts from the
 * day after `desde` through `hasta` inclusive (that is, hasta minus desde).
 */
import { daysBetween, isLeapYear, parseDate } from './dates.ts';
import { money, type Money } from './money.ts';
import { CalculationInputError, notice, type Notice } from './notices.ts';
import { q, Rational, type Decimalish } from './rational.ts';

export type TipoInteres = 'civil' | 'mercantil';

export const TASA_LEGAL: Readonly<Record<TipoInteres, { anual: string; fundamento: string; fundamentoEn: string }>> = {
  civil: { anual: '9', fundamento: 'Código Civil Federal, art. 2395', fundamentoEn: 'Federal Civil Code, art. 2395' },
  mercantil: { anual: '6', fundamento: 'Código de Comercio, art. 362', fundamentoEn: 'Commercial Code, art. 362' },
};

export interface InteresInput {
  readonly capital: Decimalish;
  readonly tipo: TipoInteres;
  /** Due date, or the day from which interest runs (excluded from the count). */
  readonly desde: string;
  /** Last day of interest (included), usually the payment date. */
  readonly hasta: string;
  /** Days in the year for the daily rate (default 365). */
  readonly baseDias?: 365 | 360;
}

export interface InteresResult {
  readonly capital: Money;
  readonly tipo: TipoInteres;
  readonly tasaAnual: string;
  readonly fundamento: string;
  readonly fundamentoEn: string;
  readonly desde: string;
  readonly hasta: string;
  readonly dias: number;
  readonly baseDias: 365 | 360;
  /** Daily rate in percent, 6 decimals for display. */
  readonly tasaDiaria: string;
  readonly interes: Money;
  readonly total: Money;
  readonly avisos: readonly Notice[];
}

/** February 29 days after `desde`, through `hasta`. */
function contarBisiestos(desde: string, hasta: string): number {
  let n = 0;
  for (let y = parseDate(desde).year; y <= parseDate(hasta).year; y += 1) {
    const d = `${String(y).padStart(4, '0')}-02-29`;
    if (isLeapYear(y) && d > desde && d <= hasta) n += 1;
  }
  return n;
}

export function calcularInteresLegal(input: InteresInput): InteresResult {
  parseDate(input.desde);
  parseDate(input.hasta);
  const capital = q(input.capital);
  if (capital.isNegative()) {
    throw new CalculationInputError('El capital no puede ser negativo.', 'The principal cannot be negative.');
  }
  const dias = daysBetween(input.desde, input.hasta);
  if (dias < 0) {
    throw new CalculationInputError('La fecha final es anterior a la inicial.', 'The end date is before the start date.');
  }
  const baseDias = input.baseDias ?? 365;
  const legal = TASA_LEGAL[input.tipo];
  const tasa = q(legal.anual);
  const interes = capital
    .mul(tasa)
    .mul(Rational.of(dias))
    .div(Rational.of(100 * baseDias));
  const avisos: Notice[] = [];
  if (input.tipo === 'mercantil') {
    avisos.push(
      notice(
        'interes-pactado',
        'info',
        'El 6% anual aplica sólo si no se pactó interés moratorio (art. 362 del Código de Comercio). Si hay pacto, rige el pactado, sujeto al control de usura.',
        'The 6% a year applies only when no default interest was agreed (Commercial Code, art. 362). If one was agreed, it governs, subject to usury review.',
      ),
    );
  } else {
    avisos.push(
      notice(
        'interes-convencional',
        'info',
        'El 9% anual es el interés legal; si las partes pactaron otro, rige el convencional (art. 2395 del Código Civil Federal). Los códigos civiles de cada estado pueden fijar otra tasa.',
        'The 9% a year is the legal rate; an agreed rate governs if there is one (Federal Civil Code, art. 2395). State civil codes may set a different rate.',
      ),
    );
  }
  const bisiestos = baseDias === 365 && dias >= 365 ? contarBisiestos(input.desde, input.hasta) : 0;
  if (bisiestos > 0) {
    const sin = money(interes.mul(Rational.of(dias - bisiestos)).div(Rational.of(dias)));
    avisos.push(
      notice(
        'anio-bisiesto',
        'warning',
        `[SUPUESTO] El periodo incluye ${bisiestos === 1 ? 'un 29 de febrero' : `${bisiestos} días 29 de febrero`} y se cuentan todos los días sobre base 365, así que un año bisiesto causa un poco más del ${legal.anual}%. La ley fija la tasa por año y no dice cómo contar ese día; sin contarlo, el interés sería ${sin.formatted}.`,
        `[ASSUMPTION] The period includes ${bisiestos === 1 ? 'one February 29' : `${bisiestos} February 29 days`} and every day counts on a 365-day base, so a leap year accrues slightly more than ${legal.anual}%. The law sets the rate by year and does not say how to count that day; leaving it out, the interest would be ${sin.formatted}.`,
      ),
    );
  }
  const capitalM = money(capital);
  const interesM = money(interes);
  return {
    capital: capitalM,
    tipo: input.tipo,
    tasaAnual: legal.anual,
    fundamento: legal.fundamento,
    fundamentoEn: legal.fundamentoEn,
    desde: input.desde,
    hasta: input.hasta,
    dias,
    baseDias,
    tasaDiaria: tasa.div(Rational.of(baseDias)).toFixed(6),
    interes: interesM,
    total: money(Rational.of(BigInt(capitalM.centavos + interesM.centavos), 100n)),
    avisos,
  };
}
