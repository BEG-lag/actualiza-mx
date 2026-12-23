/**
 * One line that says where the values on screen come from. Pure: tested in
 * test/web-datos.test.ts.
 */
import type { Locale, SeriesId } from '../../src/index.ts';

export interface EstadoDatos {
  /** `consultando` until the API answers or fails. */
  readonly estado: 'consultando' | 'listo';
  /** Series in use that came from the API in this visit. */
  readonly enVivo: readonly SeriesId[];
  /** Day of that download ("YYYY-MM-DD"). */
  readonly consultado: string;
  /** Latest DOF publication in the bundled copy. */
  readonly copia: string;
  readonly inpcHasta: string;
}

const GRUPOS: readonly { es: string; en: string; series: readonly SeriesId[] }[] = [
  { es: 'INPC', en: 'INPC', series: ['inpc'] },
  { es: 'UMA', en: 'UMA', series: ['uma-diaria'] },
  {
    es: 'salario mínimo',
    en: 'minimum wage',
    series: [
      'salario-minimo-general',
      'salario-minimo-zlfn',
      'salario-minimo-area-a',
      'salario-minimo-area-b',
      'salario-minimo-area-c',
    ],
  },
];

function lista(names: readonly string[], y: string): string {
  const s = names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${y} ${names.at(-1) ?? ''}`;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function textoDatos(locale: Locale, d: EstadoDatos): string {
  const es = locale === 'es';
  const inpc = es ? `INPC hasta ${d.inpcHasta}.` : `INPC through ${d.inpcHasta}.`;
  const copia = es ? `copia incluida, con el DOF hasta el ${d.copia}` : `bundled copy, with the DOF through ${d.copia}`;
  if (d.estado === 'consultando') {
    return es
      ? `Consultando indicadores-mx; mientras tanto, ${copia}. ${inpc}`
      : `Checking indicadores-mx; meanwhile, ${copia}. ${inpc}`;
  }
  const vivo = GRUPOS.filter((g) => g.series.every((id) => d.enVivo.includes(id)));
  const resto = GRUPOS.filter((g) => !vivo.includes(g));
  if (vivo.length === 0) {
    return es
      ? `Sin datos en línea más recientes de indicadores-mx: se usa la ${copia}. ${inpc}`
      : `No newer online data from indicadores-mx: using the ${copia}. ${inpc}`;
  }
  const nombres = (gs: typeof GRUPOS): string => lista(gs.map((g) => (es ? g.es : g.en)), es ? 'y' : 'and');
  const partes = [
    es ? `${nombres(vivo)}: en vivo de indicadores-mx, consulta del ${d.consultado}.` : `${nombres(vivo)}: live from indicadores-mx, fetched ${d.consultado}.`,
  ];
  if (resto.length > 0) partes.push(`${nombres(resto)}: ${copia}.`);
  return [...partes, inpc].join(' ');
}
