import type { ActualizacionResult, InteresResult, Locale, MultaResult, Notice } from '../../src/index.ts';
import { t } from './i18n.ts';

type Child = Node | string | null | false | undefined;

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

function totalCard(eyebrow: string, total: string, sub?: string): HTMLElement {
  return h(
    'div',
    { class: 'total-card' },
    h('p', { class: 'eyebrow' }, eyebrow),
    h('p', { class: 'total', id: 'total' }, total),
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
    h('h3', { id: 'notices-title' }, t(locale, 'notices.title')),
    h('ul', {}, ...list.map((n) => h('li', { class: n.level }, locale === 'en' ? n.en : n.es))),
  );
}

function tail(locale: Locale): HTMLElement[] {
  return [
    h(
      'div',
      { class: 'actions' },
      h('button', { type: 'button', class: 'btn primary', 'data-action': 'copy' }, t(locale, 'actions.copy')),
      h('button', { type: 'button', class: 'btn', 'data-action': 'print' }, t(locale, 'actions.print')),
    ),
    h('aside', { class: 'disclaimer' }, h('strong', {}, `${t(locale, 'disclaimer.title')}. `), t(locale, 'disclaimer.body')),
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
  const recAmount = rec === null ? null : (rec.importe?.formatted ?? `[${t(locale, 'act.recNA')}]`);
  const old = r.indiceAntiguo;
  const recent = r.indiceReciente;
  const rows: Row[] = [
    { label: t(locale, 'act.rowMonto'), basis: [], amount: r.monto.formatted },
    {
      label: t(locale, 'act.rowAct'),
      formula: `INPC ${recent.mes} ${recent.valor} ÷ INPC ${old.mes} ${old.valor} = ${r.factorCalculado.slice(0, 10)} → ${r.factor}`,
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
      formula: `${r.montoActualizado.formatted} × ${rec.tasaTotal}% (${rec.meses} × ${locale === 'en' ? 'monthly rate' : 'tasa mensual'})`,
      basis: [
        'CFF, art. 21',
        locale === 'en' ? 'Ley de Ingresos de la Federación of each year' : 'Ley de Ingresos de la Federación de cada año',
      ],
      amount: recAmount,
    });
  }
  rows.push(
    { label: t(locale, 'act.rowTotal'), basis: [], amount: r.total.formatted, strong: true },
    { label: t(locale, 'act.rowPagar'), basis: ['CFF, art. 20'], amount: r.totalAPagar.formatted },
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
                          : `${m.anio} · ${m.tasaLif ?? ''}% × 1.5`,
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
    totalCard(t(locale, 'act.total'), r.totalAPagar.formatted, `${t(locale, 'act.totalExact')}: ${r.total.formatted}`),
    facts(
      [
        [t(locale, 'act.factor'), r.factor],
        [t(locale, 'act.inpcOld'), link(old.fuente.url, `${old.mes}: ${old.valor}`)],
        [t(locale, 'act.inpcNew'), link(recent.fuente.url, `${recent.mes}: ${recent.valor}`)],
        rec !== null ? [t(locale, 'act.months'), `${rec.meses} · ${rec.tasaTotal}%`] : null,
      ].filter((x): x is [string, Child] => x !== null),
    ),
    breakdown(rows, locale),
    detail,
    notices(r.avisos, locale),
    ...tail(locale),
  ]);
}

export function renderInteres(r: InteresResult, locale: Locale): DocumentFragment {
  const basis = locale === 'en' ? r.fundamentoEn : r.fundamento;
  return fragment([
    totalCard(t(locale, 'int.total'), r.interes.formatted, `${t(locale, 'int.rowTotal')}: ${r.total.formatted}`),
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
    ...tail(locale),
  ]);
}

export function renderMulta(r: MultaResult, locale: Locale): DocumentFragment {
  const unit = r.unidad === 'uma' ? t(locale, 'mul.unitUma') : t(locale, 'mul.unitSm');
  const valid = `${t(locale, 'mul.from')} ${r.vigenteDesde} ${t(locale, 'mul.to')} ${r.vigenteHasta ?? t(locale, 'mul.open')}`;
  const basis =
    r.unidad === 'uma'
      ? [locale === 'en' ? 'CPEUM, art. 26, section B' : 'CPEUM, art. 26, apartado B', 'Ley para Determinar el Valor de la UMA']
      : [locale === 'en' ? 'CONASAMI resolution of that period' : 'Resolución de la CONASAMI del periodo'];
  return fragment([
    totalCard(t(locale, 'mul.total'), r.pesos.formatted, `${r.cantidad} ${unit} × ${r.valorDiario.formatted}`),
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
    ...tail(locale),
  ]);
}

export function renderEmpty(message: string): DocumentFragment {
  return fragment([h('p', { class: 'empty' }, message)]);
}
