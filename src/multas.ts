/**
 * Fines expressed in UMA or in days of minimum wage, converted to pesos of a
 * given date.
 *
 * Since the Decreto de desindexación del salario mínimo (DOF 27-01-2016, in
 * force on 2016-01-28) federal laws express fines in UMA, and its third
 * transitory article reads every earlier reference to the minimum wage as a
 * unit of account as a reference to the UMA. Before that day, fines were
 * expressed in days of minimum wage (general wage of the area, or of the
 * Distrito Federal).
 *
 * pesos = quantity x daily value in force on the date.
 */
import { DATASET, valueOn, vigenteHasta, type Dataset, type Observation, type SeriesId } from './data/indicadores.ts';
import { parseDate } from './dates.ts';
import { DESINDEXACION } from './legal.ts';
import { money, type Money } from './money.ts';
import { CalculationInputError, notice, type Notice } from './notices.ts';
import { q, type Decimalish } from './rational.ts';

export type UnidadMulta = 'auto' | 'uma' | 'salario-minimo';
export type ZonaSalario = 'general' | 'zlfn' | 'a' | 'b' | 'c';

export const INICIO_UMA = DESINDEXACION.inForce;
/** First day of the minimum wage data (first resolution in nuevos pesos). */
export const INICIO_SALARIO_MINIMO = '1993-01-01';
const UNIFICACION_AB = '2015-10-01';
/**
 * CONASAMI resolution published in the DOF on 2012-11-26: the municipalities
 * of the old area B moved to area A and the old area C was renamed area B.
 */
const REORDEN_AREAS = '2012-11-27';
const INICIO_ZLFN = '2019-01-01';

export interface MultaInput {
  /** Number of UMA or of days of minimum wage. */
  readonly cantidad: Decimalish;
  /** `auto`: UMA from 2016-01-28, minimum wage before. */
  readonly unidad: UnidadMulta;
  /** Date whose value applies ("YYYY-MM-DD"). */
  readonly fecha: string;
  /** Minimum wage zone (default `general`). Ignored for UMA. */
  readonly zona?: ZonaSalario;
  /** Series to use (default: the bundled snapshot of indicadores-mx). */
  readonly datos?: Dataset;
}

export interface MultaResult {
  readonly cantidad: string;
  readonly unidad: 'uma' | 'salario-minimo';
  readonly serie: SeriesId;
  readonly fecha: string;
  readonly valorDiario: Money;
  readonly vigenteDesde: string;
  readonly vigenteHasta: string;
  readonly fuente: Observation;
  readonly pesos: Money;
  readonly avisos: readonly Notice[];
}

function zoneSeries(zona: ZonaSalario, fecha: string, avisos: Notice[]): SeriesId {
  if (fecha < INICIO_SALARIO_MINIMO) {
    throw new CalculationInputError(
      `[BRECHA DE DATO] Los datos de salario mínimo empiezan el ${INICIO_SALARIO_MINIMO} (primera resolución en nuevos pesos).`,
      `[DATA GAP] Minimum wage data starts on ${INICIO_SALARIO_MINIMO} (first resolution in nuevos pesos).`,
    );
  }
  switch (zona) {
    case 'zlfn':
      if (fecha < INICIO_ZLFN) {
        throw new CalculationInputError(
          'La Zona Libre de la Frontera Norte tiene salario mínimo propio desde el 1 de enero de 2019.',
          'The Northern Border Free Zone has its own minimum wage since January 1, 2019.',
        );
      }
      return 'salario-minimo-zlfn';
    case 'general':
      if (fecha >= UNIFICACION_AB) return 'salario-minimo-general';
      avisos.push(
        notice(
          'general-es-area-a',
          'warning',
          '[SUPUESTO] Antes del 1 de octubre de 2015 el salario mínimo variaba por área geográfica; se usa el del área A, que incluía al Distrito Federal ("salario mínimo general vigente en el Distrito Federal"). Si la multa se refería a otra área, elígela.',
          '[ASSUMPTION] Before October 1, 2015 the minimum wage varied by geographic area; area A, which included the Distrito Federal, is used. If the fine referred to another area, choose it.',
        ),
      );
      return 'salario-minimo-area-a';
    case 'a':
    case 'b':
    case 'c': {
      if (fecha >= UNIFICACION_AB) {
        avisos.push(
          notice(
            'areas-unificadas',
            'info',
            'Desde el 1 de octubre de 2015 las áreas A y B se unificaron en un solo salario mínimo general; se usa ese.',
            'Since October 1, 2015 areas A and B were unified into one general minimum wage; that one is used.',
          ),
        );
        return 'salario-minimo-general';
      }
      if (zona === 'c' && fecha >= REORDEN_AREAS) {
        avisos.push(
          notice(
            'area-c-en-b',
            'info',
            'Desde el 27 de noviembre de 2012 la antigua área C pasó a llamarse área B (resolución de la CONASAMI, DOF 26-11-2012); se usa el salario de esa área B.',
            'Since November 27, 2012 the old area C is called area B (CONASAMI resolution, DOF 2012-11-26); the wage of that area B is used.',
          ),
        );
        return 'salario-minimo-area-b';
      }
      return `salario-minimo-area-${zona}`;
    }
  }
}

export function convertirMulta(input: MultaInput): MultaResult {
  parseDate(input.fecha);
  const cantidad = q(input.cantidad);
  if (cantidad.isNegative()) {
    throw new CalculationInputError('La cantidad no puede ser negativa.', 'The quantity cannot be negative.');
  }
  const datos = input.datos ?? DATASET;
  const avisos: Notice[] = [];
  const unidad: 'uma' | 'salario-minimo' =
    input.unidad === 'auto' ? (input.fecha >= INICIO_UMA ? 'uma' : 'salario-minimo') : input.unidad;

  let serie: SeriesId;
  if (unidad === 'uma') {
    if (input.fecha < INICIO_UMA) {
      throw new CalculationInputError(
        `La UMA existe desde el ${INICIO_UMA} (Decreto de desindexación, DOF 27-01-2016). Para una fecha anterior usa días de salario mínimo.`,
        `The UMA exists since ${INICIO_UMA} (desindexation decree, DOF 2016-01-27). For an earlier date use days of minimum wage.`,
      );
    }
    serie = 'uma-diaria';
    if (input.zona !== undefined && input.zona !== 'general') {
      avisos.push(
        notice(
          'zona-no-aplica',
          'info',
          'La zona elegida no se usó: la UMA tiene un solo valor en todo el país. Las zonas son sólo del salario mínimo.',
          'The zone you chose was not used: the UMA has a single value nationwide. Zones apply only to the minimum wage.',
        ),
      );
    }
  } else {
    serie = zoneSeries(input.zona ?? 'general', input.fecha, avisos);
    if (input.fecha >= INICIO_UMA) {
      avisos.push(
        notice(
          'desindexacion',
          'warning',
          'Desde el 28 de enero de 2016 las referencias al salario mínimo como unidad de cuenta, índice, base, medida o referencia en las leyes se entienden hechas a la UMA (Decreto de desindexación, artículo tercero transitorio). Usa salario mínimo sólo si la norma o el acto lo exige como salario, no como unidad de cuenta.',
          'Since January 28, 2016 references in the law to the minimum wage as a unit of account, index, base or measure are read as references to the UMA (desindexation decree, third transitory article). Use the minimum wage only when the rule or act requires it as a wage, not as a unit of account.',
        ),
      );
    }
  }

  const obs = valueOn(datos[serie], input.fecha);
  const ultimo = datos[serie].observations.at(-1);
  if (!obs && ultimo && ultimo.date < input.fecha) {
    const fin = vigenteHasta(datos[serie], ultimo);
    throw new CalculationInputError(
      `[BRECHA DE DATO] No hay valor de ${serie} vigente el ${input.fecha}: el último en los datos ($${q(ultimo.value).toFixed(2)}) rige hasta el ${fin}. Falta el que publique el DOF para esa fecha.`,
      `[DATA GAP] There is no ${serie} value in force on ${input.fecha}: the last one in the data ($${q(ultimo.value).toFixed(2)}) is in force until ${fin}. The one the DOF publishes for that date is missing.`,
    );
  }
  if (!obs) {
    throw new CalculationInputError(
      `[BRECHA DE DATO] No hay valor de ${serie} vigente el ${input.fecha} en los datos.`,
      `[DATA GAP] There is no ${serie} value in force on ${input.fecha} in the data.`,
    );
  }
  const valor = q(obs.value);
  if (unidad === 'salario-minimo' && input.zona === 'b' && input.fecha >= REORDEN_AREAS && input.fecha < UNIFICACION_AB) {
    const a = valueOn(datos['salario-minimo-area-a'], input.fecha);
    const conA = a ? money(cantidad.mul(q(a.value))).formatted : null;
    avisos.push(
      notice(
        'area-b-paso-a-a',
        'warning',
        `Desde el 27 de noviembre de 2012 "área B" es la antigua área C. Los municipios de la antigua área B (Guadalajara y Monterrey, entre otros) pasaron al área A (resolución de la CONASAMI, DOF 26-11-2012). Si el tuyo es uno de ellos, elige el área A${conA === null ? '' : `: serían ${conA}`}.`,
        `Since November 27, 2012 "area B" is the old area C. The municipalities of the old area B (Guadalajara and Monterrey, among others) moved to area A (CONASAMI resolution, DOF 2012-11-26). If yours is one of them, choose area A${conA === null ? '' : `: it would be ${conA}`}.`,
      ),
    );
  }
  return {
    cantidad: cantidad.toDecimalString(6),
    unidad,
    serie,
    fecha: input.fecha,
    valorDiario: money(valor),
    vigenteDesde: obs.date,
    vigenteHasta: vigenteHasta(datos[serie], obs),
    fuente: obs,
    pesos: money(cantidad.mul(valor)),
    avisos,
  };
}
