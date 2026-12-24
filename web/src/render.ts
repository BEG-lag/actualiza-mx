import {
  formatCentavos,
  type ActualizacionResult,
  type IndiceUsado,
  type InteresResult,
  type Lectura,
  type Locale,
  type Money,
  type MultaResult,
  type Notice,
} from '../../src/index.ts';
import { t } from './i18n.ts';
import type { Tab } from './state.ts';
import { supuestos } from './supuestos.ts';

type Child = Node | string | null | false | undefined;

/** What the marks mean and where to report an error. */
const ISSUES_URL = 'https://github.com/BEG-lag/actualiza-mx/issues/new';

function reviewLine(locale: Locale): HTMLElement {
  return h(
    'p',
    { class: 'review-line' },
    t(locale, 'review.body'),
    h('a', { href: ISSUES_URL, target: '_blank', rel: 'noopener noreferrer' }, t(locale, 'review.link')),
    t(locale, 'review.tail'),
  );
}

/** Minimal DOM builder. Text always goes through text nodes (no innerHTML). */
export function h(tag: string, attrs: Record<string, string> = {}, ...children: Child[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const c of children) {
    if (c === null || c === false || c === undefined) continue;
    el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return el;
}

interface Row {
  readonly label: string;
  readonly formula?: string;
  readonly basis: readonly string[];
  readonly amount: string;
  readonly strong?: boolean;
}

function breakdown(rows: readonly Row[], locale: Locale): HTMLElement {
  return h(
    'div',
    { class: 'table-wrap' },
    h(
      'table',
      { class: 'breakdown' },
      h(
        'thead',
        {},
        h(
          'tr',
          {},
          h('th', { scope: 'col' }, t(locale, 'table.concept')),
          h('th', { scope: 'col' }, t(locale, 'table.basis')),
          h('th', { scope: 'col', class: 'num' }, t(locale, 'table.amount')),
        ),
      ),
      h(
        'tbody',
        {},
        ...rows.map((row) =>
          h(
            'tr',
            { class: row.strong ? 'item subtotal-row' : 'item' },
            h(
              'td',
              { class: 'concept', 'data-label': t(locale, 'table.concept') },
              h('span', { class: 'item-label' }, row.label),
              row.formula !== undefined && h('code', { class: 'formula' }, row.formula),
            ),
            h(
              'td',
              { class: 'basis', 'data-label': t(locale, 'table.basis') },
              row.basis.length > 0 && h('ul', { class: 'cites' }, ...row.basis.map((b) => h('li', {}, b))),
            ),
            h('td', { class: 'num amount', 'data-label': t(locale, 'table.amount') }, row.amount),
          ),
        ),
      ),
    ),
  );
}

/** Short line under the total that says how many warnings follow and leads to them. */
function warningCount(list: readonly Notice[], locale: Locale): HTMLElement | null {
  const n = list.filter((x) => x.level === 'warning').length;
  if (n === 0) return null;
  const text = n === 1 ? t(locale, 'notices.count.one') : t(locale, 'notices.count.many').replace('{n}', String(n));
  return h('button', { type: 'button', class: 'link warning-count', 'data-action': 'notices' }, text);
}

function totalCard(eyebrow: string, total: string, warnings: HTMLElement | null, sub?: string): HTMLElement {
  return h(
    'div',
    { class: 'total-card' },
    h('p', { class: 'eyebrow' }, eyebrow),
    h('p', { class: 'total', id: 'total' }, total),
    warnings,
    sub !== undefined && h('p', { class: 'total-sub muted' }, sub),
  );
}

function facts(pairs: readonly (readonly [string, Child])[]): HTMLElement {
  return h('dl', { class: 'facts' }, ...pairs.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));
}

function notices(list: readonly Notice[], locale: Locale): HTMLElement | null {
  if (list.length === 0) return null;
  return h(
    'section',
    { class: 'notices', 'aria-labelledby': 'notices-title' },
    h('h3', { id: 'notices-title', tabindex: '-1' }, t(locale, 'notices.title')),
    h('ul', {}, ...list.map((n) => h('li', { class: n.level }, locale === 'en' ? n.en : n.es))),
  );
}

/** ", $1,949.00 less than the result", or nothing if both round to the same peso. */
function difference(a: Money, result: Money | null, locale: Locale): string {
  const d = BigInt(a.centavos) - BigInt(result?.centavos ?? a.centavos);
  if (d === 0n) return '';
  return `, ${formatCentavos(d < 0n ? -d : d)} ${t(locale, d < 0n ? 'readings.less' : 'readings.more')}`;
}

/** Other readings of the law and the total each one gives. */
function readings(r: ActualizacionResult, totalLabel: string, locale: Locale): HTMLElement | null {
  const list: readonly Lectura[] = r.lecturas;
  if (list.length === 0) return null;
  const months = locale === 'en' ? 'months' : 'meses';
  return h(
    'section',
    { class: 'notices', 'aria-labelledby': 'readings-title' },
    h('h3', { id: 'readings-title' }, t(locale, 'readings.title')),
    h(
      'ul',
      {},
      ...list.map((l) =>
        h(
          'li',
          {},
          `${locale === 'en' ? l.en : l.es} `,
          h('strong', {}, `${totalLabel}: ${l.totalAPagar.formatted}`),
          difference(l.totalAPagar, r.totalAPagar, locale),
          ` (${[`factor ${l.factor}`, l.meses === null ? null : `${l.meses} ${months}, ${l.tasaTotal ?? ''}%`].filter((x) => x !== null).join('; ')}).`,
        ),
      ),
    ),
    h('p', { class: 'hint' }, t(locale, 'readings.note')),
  );
}

function assumptions(tab: Tab, locale: Locale, baseDias?: 365 | 360): HTMLElement {
  return h(
    'details',
    { class: 'tax' },
    h('summary', {}, t(locale, 'assumptions.title')),
    h('div', { class: 'notices' }, h('ul', {}, ...supuestos(locale, tab, baseDias).map((s) => h('li', {}, s)))),
  );
}

/** "2026-11: 148.176 (DOF 2026-12-10)", linked to the note that published it. */
function indexFact(i: IndiceUsado | null, locale: Locale): Child {
  if (!i) return t(locale, 'act.sameMonth');
  const published = i.publicado === null ? t(locale, 'act.publishedNA') : `${t(locale, 'act.published')} ${i.publicado}`;
  return link(i.urlPublicacion ?? i.fuente.url, `${i.mes}: ${i.valor} (${published})`);
}

function tail(tab: Tab, locale: Locale, baseDias?: 365 | 360): HTMLElement[] {
  return [
    assumptions(tab, locale, baseDias),
    h(
      'div',
      { class: 'actions' },
      h('button', { type: 'button', class: 'btn primary', 'data-action': 'copy' }, t(locale, 'actions.copy')),
      h('button', { type: 'button', class: 'btn', 'data-action': 'print' }, t(locale, 'actions.print')),
    ),
    h('aside', { class: 'disclaimer' }, h('strong', {}, `${t(locale, 'disclaimer.title')}. `), t(locale, 'disclaimer.body'), reviewLine(locale)),
  ];
}

function link(url: string | undefined, text: string): Child {
  return url ? h('a', { href: url, rel: 'noopener' }, text) : text;
}

function fragment(parts: readonly Child[]): DocumentFragment {
  const frag = document.createDocumentFragment();
  for (const p of parts) if (p) frag.append(p);
  return frag;
}

export function renderActualizacion(r: ActualizacionResult, locale: Locale): DocumentFragment {
  const rec = r.recargos;
  const totalLabel = t(locale, rec === null ? 'act.totalSinRec' : 'act.total');
  const recAmount = rec === null ? null : (rec.importe?.formatted ?? `[${t(locale, 'act.recNA')}]`);
  const old = r.indiceAntiguo;
  const recent = r.indiceReciente;
  const rows: Row[] = [
    { label: t(locale, 'act.rowMonto'), basis: [], amount: r.monto.formatted },
    {
      label: t(locale, 'act.rowAct'),
      formula:
        recent && old
          ? `INPC ${recent.mes} ${recent.valor} ÷ INPC ${old.mes} ${old.valor} = ${r.factorCalculado.slice(0, 10)} → ${r.factor}`
          : t(locale, 'act.sameMonth'),
      basis: ['CFF, art. 17-A', 'CFF, art. 21'],
      amount: r.actualizacion.formatted,
    },
    {
      label: t(locale, 'act.rowActualizado'),
      formula: `${r.monto.formatted} × ${r.factor}`,
      basis: ['CFF, art. 17-A'],
      amount: r.montoActualizado.formatted,
      strong: true,
    },
  ];
  if (rec !== null && recAmount !== null) {
    rows.push({
      label: t(locale, 'act.rowRec'),
      formula: `${r.montoActualizado.formatted} × ${rec.tasaTotal}% (${rec.meses} × ${locale === 'en' ? 'monthly rate' : 'tasa mensual'}${rec.importe ? '' : `, ${t(locale, 'act.partialRate')}`})`,
      basis: [
        'CFF, art. 21',
        locale === 'en' ? 'Ley de Ingresos de la Federación of each year' : 'Ley de Ingresos de la Federación de cada año',
      ],
      amount: recAmount,
    });
  }
  rows.push(
    { label: t(locale, 'act.rowTotal'), basis: [], amount: r.total?.formatted ?? t(locale, 'act.noTotal'), strong: true },
    {
      label: t(locale, 'act.rowPagar'),
      basis: [locale === 'en' ? 'CFF, art. 20, tenth paragraph' : 'CFF, art. 20, décimo párrafo'],
      amount: r.totalAPagar?.formatted ?? t(locale, 'act.noTotal'),
    },
  );

  const detail =
    rec !== null && rec.detalle.length > 0
      ? h(
          'details',
          { class: 'tax' },
          h('summary', {}, t(locale, 'act.detail')),
          h(
            'div',
            { class: 'table-scroll', role: 'region', 'aria-label': t(locale, 'act.detail'), tabindex: '0' },
            h(
              'table',
              { class: 'tax-table' },
              h(
                'thead',
                {},
                h(
                  'tr',
                  {},
                  h('th', { scope: 'col' }, t(locale, 'act.colN')),
                  h('th', { scope: 'col' }, t(locale, 'act.colFrom')),
                  h('th', { scope: 'col' }, t(locale, 'act.colTo')),
                  h('th', { scope: 'col' }, t(locale, 'act.colYear')),
                  h('th', { scope: 'col', class: 'num' }, t(locale, 'act.colRate')),
                ),
              ),
              h(
                'tbody',
                {},
                ...rec.detalle.map((m) =>
                  h(
                    'tr',
                    {},
                    h('td', {}, String(m.numero)),
                    h('td', {}, m.desde),
                    h('td', {}, m.hasta),
                    h(
                      'td',
                      {},
                      m.origen === 'manual'
                        ? `${m.anio} (${t(locale, 'act.manualTag')})`
                        : m.origen === 'mensual'
                          ? `SHCP ${m.desde.slice(0, 7)}`
                          : `${m.anio}: ${m.tasaLif ?? ''}%`,
                    ),
                    h('td', { class: 'num' }, `${m.tasaMora}%`),
                  ),
                ),
              ),
              h(
                'tfoot',
                {},
                h(
                  'tr',
                  {},
                  h('th', { scope: 'row', colspan: '4' }, t(locale, 'act.rate')),
                  h('td', { class: 'num' }, `${rec.tasaTotal}%`),
                ),
              ),
            ),
          ),
        )
      : null;

  return fragment([
    r.total && r.totalAPagar
      ? totalCard(
          totalLabel,
          r.totalAPagar.formatted,
          warningCount(r.avisos, locale),
          `${t(locale, 'act.totalExact')}: ${r.total.formatted}${rec === null ? `. ${t(locale, 'act.sinRecSub')}` : ''}`,
        )
      : totalCard(
          t(locale, 'act.total'),
          t(locale, 'act.noTotal'),
          warningCount(r.avisos, locale),
          `${t(locale, 'act.noTotalSub')} ${(rec?.faltantes ?? []).join(', ')}. ${t(locale, 'act.rowActualizado')}: ${r.montoActualizado.formatted}.`,
        ),
    facts(
      [
        [t(locale, 'act.factor'), r.factor],
        [t(locale, 'act.inpcOld'), indexFact(old, locale)],
        [t(locale, 'act.inpcNew'), indexFact(recent, locale)],
        rec !== null ? [t(locale, 'act.months'), `${rec.meses} · ${rec.tasaTotal}%${rec.importe ? '' : ` (${t(locale, 'act.partialRate')})`}`] : null,
      ].filter((x): x is [string, Child] => x !== null),
    ),
    breakdown(rows, locale),
    detail,
    notices(r.avisos, locale),
    readings(r, totalLabel, locale),
    ...tail('act', locale),
  ]);
}

export function renderInteres(r: InteresResult, locale: Locale): DocumentFragment {
  const basis = locale === 'en' ? r.fundamentoEn : r.fundamento;
  return fragment([
    totalCard(t(locale, 'int.total'), r.interes.formatted, warningCount(r.avisos, locale), `${t(locale, 'int.rowTotal')}: ${r.total.formatted}`),
    facts([
      [t(locale, 'int.days'), `${r.dias} (${r.desde} → ${r.hasta})`],
      [t(locale, 'int.rate'), `${r.tasaAnual}%`],
      [t(locale, 'int.daily'), `${r.tasaDiaria}% (${r.tasaAnual}% ÷ ${r.baseDias})`],
    ]),
    breakdown(
      [
        { label: t(locale, 'int.rowCapital'), basis: [], amount: r.capital.formatted },
        {
          label: t(locale, 'int.rowInteres'),
          formula: `${r.capital.formatted} × ${r.tasaAnual}% × ${r.dias} ÷ ${r.baseDias}`,
          basis: [basis],
          amount: r.interes.formatted,
        },
        { label: t(locale, 'int.rowTotal'), basis: [], amount: r.total.formatted, strong: true },
      ],
      locale,
    ),
    notices(r.avisos, locale),
    ...tail('int', locale, r.baseDias),
  ]);
}

export function renderMulta(r: MultaResult, locale: Locale): DocumentFragment {
  const unit = r.unidad === 'uma' ? t(locale, 'mul.unitUma') : t(locale, 'mul.unitSm');
  const valid = `${t(locale, 'mul.from')} ${r.vigenteDesde} ${t(locale, 'mul.to')} ${r.vigenteHasta}`;
  const basis =
    r.unidad === 'uma'
      ? [locale === 'en' ? 'CPEUM, art. 26, section B' : 'CPEUM, art. 26, apartado B', 'Ley para Determinar el Valor de la UMA']
      : [locale === 'en' ? 'CONASAMI resolution of that period' : 'Resolución de la CONASAMI del periodo'];
  return fragment([
    totalCard(t(locale, 'mul.total'), r.pesos.formatted, warningCount(r.avisos, locale), `${r.cantidad} ${unit} × ${r.valorDiario.formatted}`),
    facts([
      [t(locale, 'mul.value'), r.valorDiario.formatted],
      [t(locale, 'mul.valid'), valid],
      [t(locale, 'mul.source'), link(r.fuente.url, r.fuente.dofDate ?? r.serie)],
    ]),
    breakdown(
      [
        {
          label: `${r.cantidad} ${unit}`,
          formula: `${r.cantidad} × ${r.valorDiario.formatted} (${r.serie}, ${r.fecha})`,
          basis,
          amount: r.pesos.formatted,
          strong: true,
        },
      ],
      locale,
    ),
    notices(r.avisos, locale),
    ...tail('mul', locale),
  ]);
}

export function renderEmpty(message: string): DocumentFragment {
  return fragment([h('p', { class: 'empty' }, message)]);
}
