/**
 * Actualización and recargos of an unpaid federal contribution
 * (Código Fiscal de la Federación, arts. 17-A, 20 and 21).
 *
 * Actualización (art. 17-A, first paragraph): the amount times the factor
 * INPC(month before the most recent month of the period) /
 * INPC(month before the oldest month of the period). For a late payment
 * (art. 21) the period runs from the month the payment was due to the month
 * it is made. No actualización for fractions of a month; a factor below 1 is
 * 1 (fifth paragraph); factors are computed to the ten-thousandth (last
 * paragraph); if the INPC of the month before the most recent one has not
 * been published, the last published index is used (second paragraph).
 *
 * "Published" is read as published in the DOF on or before the payment date.
 * The second paragraph speaks of the index "publicado por el Instituto
 * Nacional de Estadística y Geografía" without saying where; art. 20, second
 * paragraph, says it is published in the Diario Oficial within the first ten
 * days of the next month, and that is the date anyone can check. INEGI may
 * post it on its site earlier: when a payment falls before the DOF note, the
 * result with the newer index is reported in `lecturas`, never applied.
 *
 * Where the law admits another reading that changes the total, `lecturas`
 * carries it. The result itself always follows the default reading.
 *
 * Recargos (art. 21): the actualized amount times the sum of the monthly
 * rates of each month or fraction of a month from the day the payment was due
 * until it is made. Each monthly rate is the rate the Ley de Ingresos de la
 * Federación sets for that year plus 50%, to the hundredth. Recargos accrue
 * for at most five years, except in the cases of art. 67.
 */
import {
  addDays,
  addMonths,
  daysInMonth,
  esInhabilCff,
  monthOf,
  parseDate,
  parseMonth,
  shiftMonth,
  siguienteDiaHabilDePago,
  siguienteHabilCff,
} from './dates.ts';
import { DATASET, inpcOf, lastInpcMonth, publicacionInpc, type Observation, type Series } from './data/indicadores.ts';
import { tasaMoraMensual, type TasaRecargosAnual, type TasaRecargosMensual } from './data/recargos.ts';
import { money, moneyFromCentavos, moneyToRational, type Money } from './money.ts';
import { CalculationInputError, notice, type Notice } from './notices.ts';
import { q, Rational, type Decimalish } from './rational.ts';

export interface ActualizacionInput {
  /** Amount of the contribution in pesos (historical, not yet actualized). */
  readonly monto: Decimalish;
  /** Day the payment was due ("YYYY-MM-DD"). */
  readonly fechaVencimiento: string;
  /** Day the payment is made ("YYYY-MM-DD"). */
  readonly fechaPago: string;
  /** Compute recargos too (default true). */
  readonly recargos?: boolean;
  /**
   * Maximum months of recargos. Default 60 (five years, art. 21 second
   * paragraph). Pass `null` for the cases of art. 67, where recargos accrue
   * while the authority's powers last.
   */
  readonly topeMesesRecargos?: number | null;
  /** INPC series (default: the bundled snapshot of indicadores-mx). */
  readonly inpc?: Series;
  /**
   * Monthly mora rate, in percent, to use for years without a confirmed
   * rate in the data file, e.g. `{ 2027: '1.47' }`.
   */
  readonly tasasManuales?: Readonly<Record<number, Decimalish>>;
  /**
   * Monthly mora rate, in percent, for every year that has neither a rate in
   * the table nor one in `tasasManuales`.
   */
  readonly tasaFaltantes?: Decimalish;
  /** Rates by year (default: the bundled table, `TASAS_RECARGOS`). */
  readonly tablaTasas?: readonly TasaRecargosAnual[];
  /** Monthly rates published by the SHCP, 2003 to 2005 (default: `TASAS_MENSUALES`). */
  readonly tablaMensual?: readonly TasaRecargosMensual[];
}

export interface IndiceUsado {
  /** Month the law calls for ("YYYY-MM"). */
  readonly mesRequerido: string;
  /** Month actually used (differs only when the required INPC is not yet published). */
  readonly mes: string;
  readonly valor: string;
  /** Day the DOF published it; null when the data does not say. */
  readonly publicado: string | null;
  /** DOF note of that publication, when known. */
  readonly urlPublicacion: string | null;
  readonly fuente: Observation;
}

/** Another reading of the law that changes the total. Reported, never applied. */
export interface Lectura {
  readonly codigo:
    | 'inpc-inegi'
    | 'inpc-anterior'
    | 'sin-mes-completo'
    | 'vencimiento-habil'
    | 'anio-tasa'
    | 'redondeo-2009-2011'
    | 'mes-sin-dia';
  readonly es: string;
  readonly en: string;
  readonly factor: string;
  /** Months of recargos and their accumulated rate; null when recargos were not requested. */
  readonly meses: number | null;
  readonly tasaTotal: string | null;
  readonly total: Money;
  readonly totalAPagar: Money;
}

export interface MesDeRecargo {
  /** 1 for the first month (or fraction) of mora. */
  readonly numero: number;
  /** First day of this month of mora. */
  readonly desde: string;
  /** Last day of this month of mora (or the payment date, for a fraction). */
  readonly hasta: string;
  /** Year whose Ley de Ingresos sets the rate. */
  readonly anio: number;
  /**
   * Base rate, percent: the LIF rate for prórroga (origen `tabla`), the rate
   * for prórroga of the SHCP notice of that month (`mensual`), or null when
   * the user typed the mora rate (`manual`).
   */
  readonly tasaLif: string | null;
  /** Monthly mora rate applied, percent: LIF rate plus 50% to the hundredth, or the published monthly rate. */
  readonly tasaMora: string;
  readonly origen: 'tabla' | 'mensual' | 'manual';
}

export interface ActualizacionResult {
  readonly monto: Money;
  readonly fechaVencimiento: string;
  readonly fechaPago: string;
  /** Both are null when the payment is due and made in the same month: the factor is 1. */
  readonly indiceReciente: IndiceUsado | null;
  readonly indiceAntiguo: IndiceUsado | null;
  /** INPC ratio before truncation, with 10 decimals for display. */
  readonly factorCalculado: string;
  /** Factor applied: truncated to four decimals, never below 1. */
  readonly factor: string;
  readonly montoActualizado: Money;
  readonly actualizacion: Money;
  readonly recargos: RecargosResult | null;
  /** montoActualizado + recargos (exact centavos); null when a rate is missing. */
  readonly total: Money | null;
  /** Total adjusted to whole pesos for payment (art. 20 CFF); null when a rate is missing. */
  readonly totalAPagar: Money | null;
  /** Other readings of the law that give another total. */
  readonly lecturas: readonly Lectura[];
  readonly avisos: readonly Notice[];
}

export interface RecargosResult {
  /** Months or fractions of a month of mora, before the cap. */
  readonly mesesTranscurridos: number;
  /** Months used, after the five-year cap. */
  readonly meses: number;
  readonly detalle: readonly MesDeRecargo[];
  /** Sum of the monthly rates, percent. */
  readonly tasaTotal: string;
  /** null when a month has no rate (see `faltantes`). */
  readonly importe: Money | null;
  /** Years whose rate is not in the table and was not typed. */
  readonly faltantes: readonly number[];
}

/** Truncates to four decimals (ten-thousandths). */
export function truncarDiezmilesimo(x: Rational): Rational {
  const scaled = x.mul(Rational.of(10000)).floor();
  return Rational.of(scaled, 10000n);
}

/**
 * Factor of art. 17-A: INPC recent / INPC old, truncated to the
 * ten-thousandth, and 1 if the result is below 1.
 */
export function factorDeActualizacion(
  inpcReciente: Decimalish,
  inpcAntiguo: Decimalish,
): { calculado: Rational; factor: Rational } {
  const calculado = q(inpcReciente).div(q(inpcAntiguo));
  const truncado = truncarDiezmilesimo(calculado);
  return { calculado, factor: Rational.max(truncado, Rational.ONE) };
}

/**
 * Months or fractions of a month from the due date to the payment date
 * (art. 21, fifth paragraph). Paying on the same day of a later month closes
 * a whole month; one more day opens a new one.
 */
export function mesesDeMora(fechaVencimiento: string, fechaPago: string): number {
  return contarMeses(fechaVencimiento, fechaPago, 'ultimo-dia');
}

/** Ajuste del art. 20 CFF: 1 to 50 centavos go down to the peso, 51 to 99 go up. */
export function ajustarAlPeso(centavos: bigint): bigint {
  const negative = centavos < 0n;
  const abs = negative ? -centavos : centavos;
  const pesos = abs / 100n;
  const rest = abs % 100n;
  const adjusted = (rest >= 51n ? pesos + 1n : pesos) * 100n;
  return negative ? -adjusted : adjusted;
}

interface Criterio {
  /** Month whose rate applies to each month of mora: the one it starts in (default) or ends in. */
  readonly tasaPor: 'inicio' | 'termino';
  /** Close of a month without the due day: its last day (default) or the next month's first business day. */
  readonly mesSinDia: 'ultimo-dia' | 'art-12';
  /** Rate of 2009 to 2011: 1.13%, or 1.125% as it comes out of adding 50% to 0.75%. */
  readonly redondeo2009a2011: boolean;
}

const POR_OMISION: Criterio = { tasaPor: 'inicio', mesSinDia: 'ultimo-dia', redondeo2009a2011: true };

/** End of the n-th month of mora. */
function cierreDelMes(vencimiento: string, n: number, mesSinDia: Criterio['mesSinDia']): string {
  if (mesSinDia === 'art-12') {
    const month = shiftMonth(monthOf(vencimiento), n);
    if (parseDate(vencimiento).day > daysInMonth(...parseMonth(month))) {
      return siguienteHabilCff(`${shiftMonth(month, 1)}-01`);
    }
  }
  return addMonths(vencimiento, n);
}

/**
 * Years whose LIF rate plus 50% (0.75% x 1.5 = 1.125%) has no rule on how to
 * round: art. 21 has one since 2012, and the Resolución Miscelánea Fiscal set
 * 1.13% from 2006 to 2008 (see docs/fuentes.md).
 */
const SIN_REGLA_DE_REDONDEO: ReadonlySet<number> = new Set([2009, 2010, 2011]);

function contarMeses(vencimiento: string, fechaPago: string, mesSinDia: Criterio['mesSinDia']): number {
  if (fechaPago <= vencimiento) return 0;
  let n = 1;
  while (cierreDelMes(vencimiento, n, mesSinDia) < fechaPago) n += 1;
  return n;
}

function indiceUsado(mesRequerido: string, fuente: Observation): IndiceUsado {
  const p = publicacionInpc(fuente);
  return {
    mesRequerido,
    mes: fuente.date,
    valor: fuente.value,
    publicado: p?.fecha ?? null,
    urlPublicacion: p?.url ?? null,
    fuente,
  };
}

function sinIndice(series: Series, mes: string): CalculationInputError {
  const first = series.observations[0]?.date ?? '';
  const last = lastInpcMonth(series);
  return new CalculationInputError(
    `No hay INPC para ${mes} en los datos (cubren de ${first} a ${last}).`,
    `There is no INPC for ${mes} in the data (it covers ${first} to ${last}).`,
  );
}

function indiceAntiguo(series: Series, mes: string): IndiceUsado {
  const o = inpcOf(series, mes);
  if (!o) throw sinIndice(series, mes);
  return indiceUsado(mes, o);
}

/** The index art. 17-A calls for on `fechaPago`, and the one another reading would use. */
function indiceReciente(
  series: Series,
  fechaPago: string,
  avisos: Notice[],
): { usado: IndiceUsado; otro: { codigo: 'inpc-inegi' | 'inpc-anterior'; indice: IndiceUsado } | null } {
  const mes = shiftMonth(monthOf(fechaPago), -1);
  const exacto = inpcOf(series, mes);
  const last = lastInpcMonth(series);
  if (!exacto) {
    const o = last !== '' && mes > last ? inpcOf(series, last) : null;
    if (!o) throw sinIndice(series, mes);
    avisos.push(
      notice(
        'inpc-no-publicado',
        'warning',
        `El INPC de ${mes} aún no se publica o no está en los datos; se usa el último publicado (${last}), como ordena el art. 17-A, segundo párrafo, del CFF. Si pagas después de que se publique, el factor cambiará.`,
        `The INPC for ${mes} is not published yet or not in the data; the last published one (${last}) is used, as CFF art. 17-A, second paragraph, provides. If you pay after it is published, the factor will change.`,
      ),
    );
    return { usado: indiceUsado(mes, o), otro: null };
  }
  const usado = indiceUsado(mes, exacto);
  const previo = inpcOf(series, shiftMonth(mes, -1));
  if (usado.publicado !== null && usado.publicado > fechaPago) {
    if (!previo) throw sinIndice(series, shiftMonth(mes, -1));
    avisos.push(
      notice(
        'inpc-publicado-despues',
        'warning',
        `El INPC de ${mes} se publicó en el DOF el ${usado.publicado}, después de la fecha de pago (${fechaPago}); se usa el de ${previo.date}, último publicado ese día (arts. 17-A, segundo párrafo, y 20, segundo párrafo, del CFF).`,
        `The INPC for ${mes} was published in the DOF on ${usado.publicado}, after the payment date (${fechaPago}); the one for ${previo.date} is used, the last published on that day (CFF arts. 17-A, second paragraph, and 20, second paragraph).`,
      ),
    );
    return { usado: indiceUsado(mes, previo), otro: { codigo: 'inpc-inegi', indice: usado } };
  }
  // The payment is made in the month after `mes`; the DOF has its first ten days to publish (art. 20).
  if (usado.publicado === null && parseDate(fechaPago).day <= 10) {
    avisos.push(
      notice(
        'inpc-sin-fecha',
        'warning',
        `[BRECHA DE DATO] Los datos no dicen qué día se publicó el INPC de ${mes}, y el DOF puede publicarlo hasta el día 10 (art. 20, segundo párrafo, del CFF). Se usa ese índice; confirma que ya estuviera publicado el ${fechaPago}. Si no, corresponde el anterior (art. 17-A, segundo párrafo).`,
        `[DATA GAP] The data does not say which day the INPC for ${mes} was published, and the DOF may publish it as late as the 10th (CFF art. 20, second paragraph). That index is used; confirm it was already published on ${fechaPago}. If not, the previous one applies (art. 17-A, second paragraph).`,
      ),
    );
    return { usado, otro: previo ? { codigo: 'inpc-anterior', indice: indiceUsado(mes, previo) } : null };
  }
  // Published on the payment date itself: it counts as published, and the other reading is reported.
  if (usado.publicado === fechaPago && previo) {
    return { usado, otro: { codigo: 'inpc-anterior', indice: indiceUsado(mes, previo) } };
  }
  return { usado, otro: null };
}

function recargosDe(base: Money, vencimiento: string, input: ActualizacionInput, criterio: Criterio): RecargosResult {
  const transcurridos = contarMeses(vencimiento, input.fechaPago, criterio.mesSinDia);
  const tope = input.topeMesesRecargos === undefined ? 60 : input.topeMesesRecargos;
  const meses = tope === null ? transcurridos : Math.min(transcurridos, tope);
  const detalle: MesDeRecargo[] = [];
  const faltantes = new Set<number>();
  let total = Rational.ZERO;
  for (let i = 1; i <= meses; i += 1) {
    const desde = addDays(i === 1 ? vencimiento : cierreDelMes(vencimiento, i - 1, criterio.mesSinDia), 1);
    const cierre = cierreDelMes(vencimiento, i, criterio.mesSinDia);
    const hasta = cierre < input.fechaPago ? cierre : input.fechaPago;
    const dia = criterio.tasaPor === 'inicio' ? desde : hasta;
    const anio = parseDate(dia).year;
    const mes = monthOf(dia);
    const tasa =
      tasaMoraMensual(mes, input.tablaTasas, input.tasasManuales, input.tablaMensual) ??
      (input.tasaFaltantes === undefined ? null : tasaMoraMensual(mes, [], { [anio]: input.tasaFaltantes }, []));
    if (!tasa) {
      faltantes.add(anio);
      continue;
    }
    const sinRedondear = !criterio.redondeo2009a2011 && tasa.origen === 'tabla' && SIN_REGLA_DE_REDONDEO.has(anio);
    total = total.add(sinRedondear && tasa.lif ? tasa.lif.mul(Rational.of(3, 2)) : tasa.mora);
    detalle.push({
      numero: i,
      desde,
      hasta,
      anio,
      tasaLif: tasa.lif?.toDecimalString(4) ?? null,
      tasaMora: tasa.mora.toFixed(2),
      origen: tasa.origen,
    });
  }
  return {
    mesesTranscurridos: transcurridos,
    meses,
    detalle,
    tasaTotal: total.toFixed(total.sub(total.round(2)).isZero() ? 2 : 3),
    importe: faltantes.size > 0 ? null : money(moneyToRational(base).mul(total).div(Rational.of(100))),
    faltantes: [...faltantes].sort((a, b) => a - b),
  };
}

function avisosDeRecargos(r: RecargosResult, avisos: Notice[]): void {
  if (r.meses < r.mesesTranscurridos) {
    avisos.push(
      notice(
        'tope-cinco-anios',
        'info',
        `Transcurrieron ${r.mesesTranscurridos} meses de mora; los recargos se limitan a ${r.meses} (cinco años, art. 21, segundo párrafo, del CFF). Si el caso está en el art. 67 del CFF, quita el tope.`,
        `${r.mesesTranscurridos} months of mora elapsed; recargos are limited to ${r.meses} (five years, CFF art. 21, second paragraph). If the case falls under CFF art. 67, remove the cap.`,
      ),
    );
  }
  if (r.faltantes.length > 0) {
    const anios = r.faltantes.join(', ');
    avisos.push(
      notice(
        'tasa-faltante',
        'warning',
        `[BRECHA DE DATO] No hay tasa de recargos confirmada para ${anios}, así que no se muestra un total. Escribe la tasa mensual de mora de la Ley de Ingresos de ese año para calcular los recargos.`,
        `[DATA GAP] There is no confirmed surcharge rate for ${anios}, so no total is shown. Enter the monthly mora rate from that year's Ley de Ingresos to compute the recargos.`,
      ),
    );
  }
}

interface Totales {
  readonly factor: Rational;
  readonly actualizado: Money;
  readonly recargos: RecargosResult | null;
  readonly total: Money | null;
  readonly totalAPagar: Money | null;
}

/** The whole computation for one factor, one due date and one reading of the law. */
function totales(
  monto: Rational,
  factor: Rational,
  vencimiento: string,
  input: ActualizacionInput,
  criterio: Criterio = POR_OMISION,
): Totales {
  const actualizado = money(monto.mul(factor));
  const recargos = input.recargos === false ? null : recargosDe(actualizado, vencimiento, input, criterio);
  if (recargos?.importe === null) return { factor, actualizado, recargos, total: null, totalAPagar: null };
  const centavos = BigInt(actualizado.centavos) + BigInt(recargos?.importe.centavos ?? 0);
  return {
    factor,
    actualizado,
    recargos,
    total: moneyFromCentavos(centavos),
    totalAPagar: moneyFromCentavos(ajustarAlPeso(centavos)),
  };
}

/** Warns that the due date moves (art. 12) and returns the business day, or null if it does not move. */
function vencimientoHabil(vencimiento: string, avisos: Notice[]): string | null {
  const habil = siguienteDiaHabilDePago(vencimiento);
  if (habil === vencimiento) return null;
  avisos.push(
    esInhabilCff(vencimiento)
      ? notice(
          'vencimiento-inhabil',
          'warning',
          `El ${vencimiento} es día inhábil: el plazo se prorroga al siguiente día hábil, ${habil} (art. 12, quinto párrafo, del CFF). La calculadora no movió la fecha; si es tu caso, captura el ${habil} como fecha en que debió pagarse.`,
          `${vencimiento} is a non-business day: the term extends to the next business day, ${habil} (CFF art. 12, fifth paragraph). The calculator did not move the date; if this is your case, enter ${habil} as the due date.`,
        )
      : notice(
          'vencimiento-viernes',
          'warning',
          `El ${vencimiento} es viernes: si la contribución se pagaba en una institución de crédito autorizada, el plazo se prorroga al siguiente día hábil, ${habil} (art. 12, quinto párrafo, del CFF). La calculadora no movió la fecha; si es tu caso, captura el ${habil} como fecha en que debió pagarse.`,
          `${vencimiento} is a Friday: if the contribution was payable at an authorized bank, the term extends to the next business day, ${habil} (CFF art. 12, fifth paragraph). The calculator did not move the date; if this is your case, enter ${habil} as the due date.`,
        ),
  );
  return habil;
}

export function calcularActualizacion(input: ActualizacionInput): ActualizacionResult {
  const { fechaVencimiento, fechaPago } = input;
  parseDate(fechaVencimiento);
  parseDate(fechaPago);
  const monto = q(input.monto);
  if (monto.isNegative()) {
    throw new CalculationInputError('El monto no puede ser negativo.', 'The amount cannot be negative.');
  }
  if (fechaPago < fechaVencimiento) {
    throw new CalculationInputError(
      'La fecha de pago es anterior a la de vencimiento: no hay actualización ni recargos.',
      'The payment date is before the due date: there is no actualización and no recargos.',
    );
  }
  const series = input.inpc ?? DATASET.inpc;
  const avisos: Notice[] = [];
  const habil = fechaPago > fechaVencimiento ? vencimientoHabil(fechaVencimiento, avisos) : null;

  const mismoMes = monthOf(fechaVencimiento) === monthOf(fechaPago);
  const antiguo = mismoMes ? null : indiceAntiguo(series, shiftMonth(monthOf(fechaVencimiento), -1));
  const reciente = mismoMes ? null : indiceReciente(series, fechaPago, avisos);
  const { calculado, factor } =
    antiguo && reciente
      ? factorDeActualizacion(reciente.usado.valor, antiguo.valor)
      : { calculado: Rational.ONE, factor: Rational.ONE };
  if (mismoMes) {
    avisos.push(
      notice(
        'mismo-mes',
        'info',
        'La fecha en que debió pagarse y la de pago están en el mismo mes: el factor es 1, porque el INPC del mes anterior es el mismo en los dos extremos y no hay actualización por fracciones de mes (art. 17-A, primer párrafo, del CFF).',
        'The due date and the payment date are in the same month: the factor is 1, because the INPC of the previous month is the same at both ends and there is no adjustment for fractions of a month (CFF art. 17-A, first paragraph).',
      ),
    );
  }
  if (calculado.lt(Rational.ONE)) {
    avisos.push(
      notice(
        'factor-menor-a-uno',
        'info',
        `El cociente de los INPC (${calculado.toFixed(4)}) es menor a 1; el factor es 1 (art. 17-A, quinto párrafo, del CFF).`,
        `The INPC ratio (${calculado.toFixed(4)}) is below 1; the factor is 1 (CFF art. 17-A, fifth paragraph).`,
      ),
    );
  }
  if (antiguo && reciente && (antiguo.fuente.dofDate === undefined || reciente.usado.fuente.dofDate === undefined)) {
    avisos.push(
      notice(
        'inpc-reexpresado',
        'info',
        'Algún INPC usado es anterior a agosto de 2018 y viene de la serie que el INEGI reexpresó en base 2018 (datos abiertos), no del número impreso entonces en el DOF con otra base. El cociente es el mismo salvo redondeo, pero el factor de cuatro decimales puede diferir en el último dígito del que publicó el SAT en su momento.',
        'An INPC used is older than August 2018 and comes from the series INEGI re-expressed on the 2018 base (open data), not the number printed in the DOF at the time on another base. The ratio is the same up to rounding, but the four-decimal factor may differ in its last digit from the one the SAT published then.',
      ),
    );
  }

  const r = totales(monto, factor, fechaVencimiento, input);
  if (r.recargos) {
    avisosDeRecargos(r.recargos, avisos);
    if (input.topeMesesRecargos === null && r.recargos.mesesTranscurridos > 60) {
      const conTope = totales(monto, factor, fechaVencimiento, { ...input, topeMesesRecargos: 60 }).total?.formatted;
      avisos.push(
        notice(
          'sin-tope',
          'warning',
          `Se quitó el tope de cinco años y se cuentan ${r.recargos.meses} meses de recargos. Eso sólo procede en los casos del art. 67 del CFF y mientras no se extingan las facultades de la autoridad (art. 21, segundo párrafo). ${conTope === undefined ? '' : `Con el tope, el total sería ${conTope}. `}Valida si tu caso es uno de ellos.`,
          `The five-year cap was removed and ${r.recargos.meses} months of surcharges are counted. That applies only in the cases of CFF art. 67 and while the authority's powers have not lapsed (art. 21, second paragraph). ${conTope === undefined ? '' : `With the cap, the total would be ${conTope}. `}Check whether your case is one of them.`,
        ),
      );
    }
    if (input.tasaFaltantes !== undefined && !r.recargos.detalle.some((m) => m.origen === 'manual')) {
      const tasa = `${q(input.tasaFaltantes).toDecimalString(4)}%`;
      avisos.push(
        notice(
          'tasa-manual-sin-uso',
          'info',
          `La tasa manual (${tasa}) no se usó: todos los meses del periodo tienen tasa oficial en la tabla, y ésa manda.`,
          `The manual rate (${tasa}) was not used: every month of the period has an official rate in the table, and that one governs.`,
        ),
      );
    }
  }

  const lecturas: Lectura[] = [];
  /** Keeps a reading only if it can be computed and changes the total. */
  const lectura = (codigo: Lectura['codigo'], x: Totales, es: string, en: string): void => {
    if (!x.total || !x.totalAPagar || !r.total || x.total.centavos === r.total.centavos) return;
    lecturas.push({
      codigo,
      es,
      en,
      factor: x.factor.toFixed(4),
      meses: x.recargos?.meses ?? null,
      tasaTotal: x.recargos?.tasaTotal ?? null,
      total: x.total,
      totalAPagar: x.totalAPagar,
    });
  };
  if (antiguo && reciente?.otro) {
    const { codigo, indice } = reciente.otro;
    const otro = totales(monto, factorDeActualizacion(indice.valor, antiguo.valor).factor, fechaVencimiento, input);
    if (codigo === 'inpc-inegi') {
      lectura(
        codigo,
        otro,
        `Con el INPC de ${indice.mes}, si el INEGI ya lo había difundido en su sitio el día del pago y se considera que eso basta: el art. 17-A dice "publicado por" el INEGI, sin mencionar el DOF. Los datos no traen la fecha de esa difusión [BRECHA DE DATO].`,
        `With the INPC for ${indice.mes}, if INEGI had already posted it on its site on the payment date and that is held to be enough: art. 17-A says "published by" INEGI and does not mention the DOF. The data does not include the date of that posting [DATA GAP].`,
      );
    } else if (reciente.usado.publicado !== null) {
      lectura(
        codigo,
        otro,
        `Con el INPC de ${indice.mes}, si se exige que el índice se hubiera publicado antes del día del pago. El de ${reciente.usado.mes} salió en el DOF ese mismo día (${fechaPago}) y se cuenta como publicado [SUPUESTO] (art. 17-A, segundo párrafo, del CFF).`,
        `With the INPC for ${indice.mes}, if the index had to be published before the payment date. The one for ${reciente.usado.mes} came out in the DOF that same day (${fechaPago}) and counts as published [ASSUMPTION] (CFF art. 17-A, second paragraph).`,
      );
    } else {
      lectura(
        codigo,
        otro,
        `Con el INPC de ${indice.mes}, si el del mes siguiente aún no se publicaba el día del pago (art. 17-A, segundo párrafo, del CFF).`,
        `With the INPC for ${indice.mes}, if the next month's was not yet published on the payment date (CFF art. 17-A, second paragraph).`,
      );
    }
  }
  if (!mismoMes && fechaPago < addMonths(fechaVencimiento, 1)) {
    lectura(
      'sin-mes-completo',
      totales(monto, Rational.ONE, fechaVencimiento, input),
      'Sin actualización, porque entre el vencimiento y el pago no pasó un mes completo: el art. 17-A, primer párrafo, del CFF dice que las contribuciones "no se actualizarán por fracciones de mes". La calculadora actualiza porque el art. 21 cuenta desde el mes en que debió pagarse y el mes de calendario cambió.',
      'With no adjustment, because less than a full month went by between the due date and the payment: CFF art. 17-A, first paragraph, says contributions are not adjusted for fractions of a month. The calculator adjusts because art. 21 counts from the month the payment was due and the calendar month changed.',
    );
  }
  if (habil !== null) {
    const enPlazo = fechaPago <= habil;
    const cambiaMes = !enPlazo && reciente !== null && monthOf(habil) !== monthOf(fechaPago);
    const base = cambiaMes ? inpcOf(series, shiftMonth(monthOf(habil), -1)) : null;
    const f = base && reciente ? factorDeActualizacion(reciente.usado.valor, base.value).factor : Rational.ONE;
    if (!cambiaMes || base) {
      lectura(
        'vencimiento-habil',
        totales(monto, f, habil, input),
        enPlazo
          ? `Si el plazo se prorrogó al ${habil} (art. 12, quinto párrafo, del CFF), el pago fue oportuno: sin actualización ni recargos.`
          : `Si el plazo se prorrogó al ${habil} (art. 12, quinto párrafo, del CFF).`,
        enPlazo
          ? `If the term was extended to ${habil} (CFF art. 12, fifth paragraph), the payment was on time: no adjustment and no surcharges.`
          : `If the term was extended to ${habil} (CFF art. 12, fifth paragraph).`,
      );
    }
  }
  // From 2003 to 2005 the SHCP published a rate for each calendar month; since then the rate changes with the year.
  const mensual = r.recargos?.detalle.some((m) => m.origen === 'mensual') ?? false;
  lectura(
    'anio-tasa',
    totales(monto, factor, fechaVencimiento, input, { ...POR_OMISION, tasaPor: 'termino' }),
    `Si cada mes de mora toma la tasa vigente cuando termina, no cuando empieza. ${mensual ? 'De 2003 a 2005 la SHCP publicó una tasa para cada mes de calendario, y ni la ley ni los avisos dicen cuál rige en un mes de mora que toca dos.' : 'El art. 21 del CFF no dice cuál rige en un mes que cruza de un año a otro.'}`,
    `If each month of mora takes the rate in force when it ends, not when it starts. ${mensual ? 'From 2003 to 2005 the SHCP published a rate for each calendar month, and neither the law nor the notices say which one governs a month of mora that touches two.' : 'CFF art. 21 does not say which one governs a month that runs from one year into the next.'}`,
  );
  lectura(
    'redondeo-2009-2011',
    totales(monto, factor, fechaVencimiento, input, { ...POR_OMISION, redondeo2009a2011: false }),
    'Con 1.125% en los meses de 2009 a 2011. El 1.13% que se usa es [SUPUESTO]: resulta de redondear 0.75% más 50%, pero la regla de redondeo entró al art. 21 del CFF en 2012 y no se encontró disposición que lo fijara para esos años.',
    'With 1.125% in the months of 2009 to 2011. The 1.13% used is an [ASSUMPTION]: it comes from rounding 0.75% plus 50%, but the rounding rule entered CFF art. 21 in 2012 and no rule setting it for those years was found.',
  );
  lectura(
    'mes-sin-dia',
    totales(monto, factor, fechaVencimiento, input, { ...POR_OMISION, mesSinDia: 'art-12' }),
    'Si en los meses que no tienen el día del vencimiento el mes de mora se cierra el primer día hábil del siguiente (art. 12, cuarto párrafo, del CFF), no el último día del mes.',
    'If, in months without the due day, the month of mora closes on the first business day of the next one (CFF art. 12, fourth paragraph), not on the last day of the month.',
  );

  const montoRounded = money(monto);
  return {
    monto: montoRounded,
    fechaVencimiento,
    fechaPago,
    indiceReciente: reciente?.usado ?? null,
    indiceAntiguo: antiguo,
    factorCalculado: calculado.toFixed(10),
    factor: factor.toFixed(4),
    montoActualizado: r.actualizado,
    actualizacion: moneyFromCentavos(BigInt(r.actualizado.centavos - montoRounded.centavos)),
    recargos: r.recargos,
    total: r.total,
    totalAPagar: r.totalAPagar,
    lecturas,
    avisos,
  };
}
