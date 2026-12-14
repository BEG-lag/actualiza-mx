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
 * Recargos (art. 21): the actualized amount times the sum of the monthly
 * rates of each month or fraction of a month from the day the payment was due
 * until it is made. Each monthly rate is the rate the Ley de Ingresos de la
 * Federación sets for that year plus 50%, to the hundredth. Recargos accrue
 * for at most five years, except in the cases of art. 67.
 */
import { addDays, addMonths, monthOf, parseDate, shiftMonth } from './dates.ts';
import { DATASET, inpcOf, lastInpcMonth, type Observation, type Series } from './data/indicadores.ts';
import { tasaMoraMensual, type TasaRecargosAnual, type TasaRecargosMensual } from './data/recargos.ts';
import { money, type Money } from './money.ts';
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
  readonly fuente: Observation;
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
  readonly indiceReciente: IndiceUsado;
  readonly indiceAntiguo: IndiceUsado;
  /** INPC ratio before truncation, with 10 decimals for display. */
  readonly factorCalculado: string;
  /** Factor applied: truncated to four decimals, never below 1. */
  readonly factor: string;
  readonly montoActualizado: Money;
  readonly actualizacion: Money;
  readonly recargos: RecargosResult | null;
  /** montoActualizado + recargos (exact centavos). */
  readonly total: Money;
  /** Total adjusted to whole pesos for payment (art. 20 CFF). */
  readonly totalAPagar: Money;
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
  if (fechaPago <= fechaVencimiento) return 0;
  let n = 0;
  while (addMonths(fechaVencimiento, n + 1) < fechaPago) n += 1;
  return n + 1;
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

function indice(series: Series, mesRequerido: string, avisos: Notice[], cual: 'reciente' | 'antiguo'): IndiceUsado {
  const exact = inpcOf(series, mesRequerido);
  if (exact) return { mesRequerido, mes: mesRequerido, valor: exact.value, fuente: exact };
  const last = lastInpcMonth(series);
  if (cual === 'reciente' && last !== '' && mesRequerido > last) {
    const o = inpcOf(series, last);
    if (o) {
      avisos.push(
        notice(
          'inpc-no-publicado',
          'warning',
          `El INPC de ${mesRequerido} aún no se publica o no está en los datos; se usa el último publicado (${last}), como ordena el art. 17-A, segundo párrafo, del CFF. Si pagas después de que se publique, el factor cambiará.`,
          `The INPC for ${mesRequerido} is not published yet or not in the data; the last published one (${last}) is used, as CFF art. 17-A, second paragraph, provides. If you pay after it is published, the factor will change.`,
        ),
      );
      return { mesRequerido, mes: last, valor: o.value, fuente: o };
    }
  }
  const first = series.observations[0]?.date ?? '';
  throw new CalculationInputError(
    `No hay INPC para ${mesRequerido} en los datos (cubren de ${first} a ${last}).`,
    `There is no INPC for ${mesRequerido} in the data (it covers ${first} to ${last}).`,
  );
}

function recargosDe(base: Money, input: ActualizacionInput, avisos: Notice[]): RecargosResult {
  const transcurridos = mesesDeMora(input.fechaVencimiento, input.fechaPago);
  const tope = input.topeMesesRecargos === undefined ? 60 : input.topeMesesRecargos;
  const meses = tope === null ? transcurridos : Math.min(transcurridos, tope);
  if (tope !== null && transcurridos > tope) {
    avisos.push(
      notice(
        'tope-cinco-anios',
        'info',
        `Transcurrieron ${transcurridos} meses de mora; los recargos se limitan a ${tope} (cinco años, art. 21, segundo párrafo, del CFF). Si el caso está en el art. 67 del CFF, quita el tope.`,
        `${transcurridos} months of mora elapsed; recargos are limited to ${tope} (five years, CFF art. 21, second paragraph). If the case falls under CFF art. 67, remove the cap.`,
      ),
    );
  }
  const detalle: MesDeRecargo[] = [];
  const faltantes = new Set<number>();
  let total = Rational.ZERO;
  for (let i = 1; i <= meses; i += 1) {
    const desde = addDays(addMonths(input.fechaVencimiento, i - 1), 1);
    const finDelMes = addMonths(input.fechaVencimiento, i);
    const hasta = finDelMes < input.fechaPago ? finDelMes : input.fechaPago;
    const anio = parseDate(desde).year;
    const mes = desde.slice(0, 7);
    const tasa =
      tasaMoraMensual(mes, input.tablaTasas, input.tasasManuales, input.tablaMensual) ??
      (input.tasaFaltantes === undefined ? null : tasaMoraMensual(mes, [], { [anio]: input.tasaFaltantes }, []));
    if (!tasa) {
      faltantes.add(anio);
      continue;
    }
    total = total.add(tasa.mora);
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
  const missing = [...faltantes].sort((a, b) => a - b);
  if (missing.length > 0) {
    avisos.push(
      notice(
        'tasa-faltante',
        'warning',
        `[BRECHA DE DATO] No hay tasa de recargos confirmada para ${missing.join(', ')}. Escribe la tasa mensual de mora de la Ley de Ingresos de ese año para calcular los recargos.`,
        `[DATA GAP] There is no confirmed surcharge rate for ${missing.join(', ')}. Enter the monthly mora rate from that year's Ley de Ingresos to compute the recargos.`,
      ),
    );
  }
  const baseExact = Rational.of(BigInt(base.centavos), 100n);
  const importe = missing.length > 0 ? null : money(baseExact.mul(total).div(Rational.of(100)));
  return {
    mesesTranscurridos: transcurridos,
    meses,
    detalle,
    tasaTotal: total.toFixed(2),
    importe,
    faltantes: missing,
  };
}

export function calcularActualizacion(input: ActualizacionInput): ActualizacionResult {
  parseDate(input.fechaVencimiento);
  parseDate(input.fechaPago);
  const monto = q(input.monto);
  if (monto.isNegative()) {
    throw new CalculationInputError('El monto no puede ser negativo.', 'The amount cannot be negative.');
  }
  if (input.fechaPago < input.fechaVencimiento) {
    throw new CalculationInputError(
      'La fecha de pago es anterior a la de vencimiento: no hay actualización ni recargos.',
      'The payment date is before the due date: there is no actualización and no recargos.',
    );
  }
  const series = input.inpc ?? DATASET.inpc;
  const avisos: Notice[] = [];

  const mesAntiguo = shiftMonth(monthOf(input.fechaVencimiento), -1);
  const mesReciente = shiftMonth(monthOf(input.fechaPago), -1);
  const antiguo = indice(series, mesAntiguo, avisos, 'antiguo');
  const reciente = indice(series, mesReciente, avisos, 'reciente');
  const { calculado, factor } = factorDeActualizacion(reciente.valor, antiguo.valor);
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
  if (antiguo.fuente.dofDate === undefined || reciente.fuente.dofDate === undefined) {
    avisos.push(
      notice(
        'inpc-reexpresado',
        'info',
        'Algún INPC usado es anterior a agosto de 2018 y viene de la serie que el INEGI reexpresó en base 2018 (datos abiertos), no del número impreso entonces en el DOF con otra base. El cociente es el mismo salvo redondeo, pero el factor de cuatro decimales puede diferir en el último dígito del que publicó el SAT en su momento.',
        'An INPC used is older than August 2018 and comes from the series INEGI re-expressed on the 2018 base (open data), not the number printed in the DOF at the time on another base. The ratio is the same up to rounding, but the four-decimal factor may differ in its last digit from the one the SAT published then.',
      ),
    );
  }

  const montoRounded = money(monto);
  const actualizado = money(monto.mul(factor));
  const actualizacion = money(Rational.of(BigInt(actualizado.centavos - montoRounded.centavos), 100n));

  const recargos = input.recargos === false ? null : recargosDe(actualizado, input, avisos);
  const totalCentavos = BigInt(actualizado.centavos) + BigInt(recargos?.importe?.centavos ?? 0);
  const total = money(Rational.of(totalCentavos, 100n));
  const totalAPagar = money(Rational.of(ajustarAlPeso(totalCentavos), 100n));

  return {
    monto: montoRounded,
    fechaVencimiento: input.fechaVencimiento,
    fechaPago: input.fechaPago,
    indiceReciente: reciente,
    indiceAntiguo: antiguo,
    factorCalculado: calculado.toFixed(10),
    factor: factor.toFixed(4),
    montoActualizado: actualizado,
    actualizacion,
    recargos,
    total,
    totalAPagar,
    avisos,
  };
}
