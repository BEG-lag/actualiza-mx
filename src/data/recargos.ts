/**
 * Monthly surcharge rates (tasas de recargos) by year.
 *
 * Art. 21 CFF: "La tasa de recargos para cada uno de los meses de mora será
 * la que resulte de incrementar en 50% a la que mediante Ley fije anualmente
 * el Congreso de la Unión", to the hundredth, rounding up when the thousandth
 * digit is 5 or more. The Ley de Ingresos de la Federación (LIF) of each year
 * sets that base rate, the one for "prórroga para el pago de créditos
 * fiscales".
 *
 * From 2003 to 2005 the LIF set 1.5% reducible by an inflation formula and
 * the SHCP published in the DOF the rates of each month; those monthly mora
 * rates (`TASAS_MENSUALES`) take precedence over the yearly row.
 *
 * Every row says whether it was read in the official text (`verificado`). A
 * period without a rate carries `prorroga: null` and the calculator asks for
 * it ([BRECHA DE DATO]).
 */
import { q, Rational, type Decimalish } from '../rational.ts';
import recargosJson from './recargos-lif.json' with { type: 'json' };

export interface TasaRecargosAnual {
  readonly anio: number;
  /** Monthly rate for prórroga set by that year's LIF, percent; null if unconfirmed. */
  readonly prorroga: string | null;
  /** Article of the LIF. */
  readonly articulo: string;
  /** Publication of the LIF in the DOF. */
  readonly dofFecha: string;
  readonly url: string;
  /** True when the rate was read in the official text. */
  readonly verificado: boolean;
  readonly cita?: string;
  readonly urlDiputados?: string;
  readonly nota?: string;
}

export interface TasaRecargosMensual {
  /** "YYYY-MM". */
  readonly mes: string;
  /** Monthly mora rate published for that month, percent. */
  readonly mora: string;
  /** Rate for prórroga published with it, percent. */
  readonly plazo: string;
  readonly titulo: string;
  readonly dofFecha: string;
  readonly url: string;
  readonly verificado: boolean;
  readonly cita?: string;
  readonly nota?: string;
}

/** The data file src/data/recargos-lif.json, one row per year. */
export const TASAS_RECARGOS: readonly TasaRecargosAnual[] = recargosJson.anios;

/** Monthly rates published by the SHCP (2003 to 2005). */
export const TASAS_MENSUALES: readonly TasaRecargosMensual[] = recargosJson.meses;

/** When the current scheme of art. 21 (LIF rate plus 50%) and the table start. */
export const ESQUEMA_RECARGOS = recargosJson.esquema;

/** LIF rate plus 50%, to the hundredth (art. 21 CFF, first paragraph). */
export function moraDesdeProrroga(prorroga: Decimalish): Rational {
  return q(prorroga).mul(Rational.of(3, 2)).round(2);
}

export interface TasaDelMes {
  /** Base rate set by the LIF (or the SHCP notice), percent; null when typed by the user. */
  readonly lif: Rational | null;
  readonly mora: Rational;
  readonly origen: 'tabla' | 'mensual' | 'manual';
  readonly fuente: TasaRecargosAnual | TasaRecargosMensual | null;
}

/**
 * Monthly mora rate (percent) for a month of mora that starts in `mes`
 * ("YYYY-MM"): the user's rate for that year if given, else the SHCP rate of
 * that month if there is one, else the yearly LIF rate plus 50%. Null when
 * none exists.
 */
export function tasaMoraMensual(
  mes: string,
  tabla: readonly TasaRecargosAnual[] = TASAS_RECARGOS,
  manuales?: Readonly<Record<number, Decimalish>>,
  mensuales: readonly TasaRecargosMensual[] = TASAS_MENSUALES,
): TasaDelMes | null {
  const anio = Number(mes.slice(0, 4));
  const manual = manuales?.[anio];
  if (manual !== undefined && manual !== '') {
    const mora = q(manual);
    if (mora.isNegative()) throw new RangeError('La tasa de recargos no puede ser negativa.');
    return { lif: null, mora, origen: 'manual', fuente: null };
  }
  const monthly = mensuales.find((m) => m.mes === mes);
  if (monthly) return { lif: q(monthly.plazo), mora: q(monthly.mora), origen: 'mensual', fuente: monthly };
  const row = tabla.find((r) => r.anio === anio);
  if (!row || row.prorroga === null) return null;
  return { lif: q(row.prorroga), mora: moraDesdeProrroga(row.prorroga), origen: 'tabla', fuente: row };
}
