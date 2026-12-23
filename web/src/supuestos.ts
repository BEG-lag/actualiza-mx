/**
 * Default readings of the law behind each calculator, shown next to the
 * result. The README explains them at length.
 */
import type { Locale } from '../../src/index.ts';
import type { Tab } from './state.ts';

const TEXTOS: Readonly<Record<Tab, readonly { es: string; en: string }[]>> = {
  act: [
    {
      es: 'INPC publicado: se toma el que el DOF ya había publicado el día del pago, incluido ese día (arts. 17-A y 20, segundo párrafo, del CFF).',
      en: 'Published INPC: the one the DOF had already published on the payment date, that day included (CFF arts. 17-A and 20, second paragraph).',
    },
    {
      es: 'La actualización se aplica al cambiar el mes de calendario entre vencimiento y pago, aunque haya pasado menos de un mes. Otra lectura: no, porque no se actualiza por fracciones de mes (art. 17-A, primer párrafo, del CFF).',
      en: 'The adjustment applies once the calendar month changes between due date and payment, even if less than a month went by. Another reading: it does not, because there is no adjustment for fractions of a month (CFF art. 17-A, first paragraph).',
    },
    {
      es: 'El factor se trunca al diezmilésimo, no se redondea (art. 17-A, último párrafo, del CFF).',
      en: 'The factor is truncated to the ten-thousandth, not rounded (CFF art. 17-A, last paragraph).',
    },
    {
      es: 'Cada mes de mora se cierra el mismo día del mes siguiente; si ese día no existe, el último del mes. Otra lectura: el primer día hábil del siguiente (art. 12, cuarto párrafo, del CFF).',
      en: 'Each month of mora closes on the same day of the next month; if that day does not exist, on the last one. Another reading: the first business day of the following month (CFF art. 12, fourth paragraph).',
    },
    {
      es: 'Cada mes de mora toma la tasa vigente el día en que empieza: la de la Ley de Ingresos de ese año o, de 2003 a 2005, la que la SHCP publicó para ese mes.',
      en: 'Each month of mora takes the rate in force on the day it starts: that of the Ley de Ingresos of that year or, from 2003 to 2005, the one the SHCP published for that month.',
    },
    {
      es: '[SUPUESTO] De 2009 a 2011 la mora es 1.13% (0.75% más 50%, redondeado): no se encontró la disposición que fije ese redondeo para esos años.',
      en: '[ASSUMPTION] From 2009 to 2011 the mora rate is 1.13% (0.75% plus 50%, rounded): no rule setting that rounding for those years was found.',
    },
    {
      es: 'El vencimiento no se mueve solo. Por viernes o día inhábil (art. 12, quinto párrafo, del CFF) la calculadora avisa; no conoce los días en que cierran los bancos o las oficinas por otra causa.',
      en: 'The due date is never moved for you. The calculator warns about Fridays and non-business days (CFF art. 12, fifth paragraph); it does not know the days banks or offices close for other reasons.',
    },
    {
      es: 'Fuera de alcance: pago a plazos y prórroga (art. 66 del CFF), multas, reducciones y contribuciones locales.',
      en: 'Out of scope: installments and extensions (CFF art. 66), fines, reductions and local taxes.',
    },
  ],
  int: [
    {
      es: 'Interés simple, sin capitalizar (art. 363 del Código de Comercio y art. 2397 del Código Civil Federal).',
      en: 'Simple interest, not compounded (Commercial Code art. 363 and Federal Civil Code art. 2397).',
    },
    {
      es: 'Se cuentan todos los días naturales desde el siguiente al vencimiento, sobre 365. En un periodo con 29 de febrero el resultado rebasa un poco la tasa anual.',
      en: 'Every calendar day counts from the day after the due date, over 365. In a period with a February 29 the result slightly exceeds the annual rate.',
    },
    {
      es: 'Deuda civil sin plazo pactado: la obligación de dar se exige 30 días después de la interpelación, y desde ahí corre el interés (arts. 2080 y 2105 del Código Civil Federal). Captura esa fecha como vencimiento.',
      en: 'Civil debt with no agreed term: an obligation to give falls due 30 days after formal demand, and interest runs from then (Federal Civil Code arts. 2080 and 2105). Enter that date as the due date.',
    },
    {
      es: 'Sólo la tasa legal federal. No revisa intereses pactados, usura ni códigos civiles de los estados.',
      en: 'Federal legal rate only. It does not review agreed interest, usury or state civil codes.',
    },
  ],
  mul: [
    {
      es: 'La fecha del valor la eliges tú: si es la de la infracción, la resolución o el pago depende de la norma de cada multa.',
      en: 'You choose the date of the value: whether it is that of the infraction, the ruling or the payment depends on the rule behind each fine.',
    },
    {
      es: 'En automático, UMA desde el 28 de enero de 2016 (decreto de desindexación, DOF 27-01-2016) y salario mínimo antes.',
      en: 'On automatic, UMA from January 28, 2016 (desindexation decree, DOF 2016-01-27) and minimum wage before.',
    },
    {
      es: 'Antes de octubre de 2015, "general" es el salario del área A, la del Distrito Federal.',
      en: 'Before October 2015, "general" is the wage of area A, the Distrito Federal\'s.',
    },
    {
      es: 'Cada valor se usa sólo en su vigencia: la UMA hasta el 31 de enero siguiente y el salario mínimo hasta el 31 de diciembre. No calcula mínimos, máximos ni la actualización de la multa.',
      en: 'Each value is used only while in force: the UMA until the following January 31 and the minimum wage until December 31. It does not compute minimums, maximums or the adjustment of the fine.',
    },
  ],
};

const BASE_360 = {
  es: 'Se cuentan todos los días naturales desde el siguiente al vencimiento, sobre 360, la base que elegiste. Un año completo rebasa la tasa anual.',
  en: 'Every calendar day counts from the day after the due date, over 360, the base you chose. A full year exceeds the annual rate.',
};

export function supuestos(locale: Locale, tab: Tab, baseDias: 365 | 360 = 365): string[] {
  return TEXTOS[tab].map((x) => (baseDias === 360 && x.es.includes('sobre 365') ? BASE_360[locale] : x[locale]));
}
