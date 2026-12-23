import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css';
import './styles.css';

import {
  API_BASE,
  calcularActualizacion,
  calcularInteresLegal,
  CalculationInputError,
  CCF,
  CCO,
  CFF,
  convertirMulta,
  DATASET,
  datasetFromApi,
  DateInputError,
  fechaDeLaCopia,
  lastInpcMonth,
  SERIES_IDS,
  seriesEnVivo,
  todayInMexicoCity,
  type Dataset,
  type Locale,
  type SeriesId,
} from '../../src/index.ts';
import { textoDatos } from './datos.ts';
import { isUiKey, t, type UiKey } from './i18n.ts';
import { renderActualizacion, renderEmpty, renderInteres, renderMulta } from './render.ts';
import {
  decodeLocale,
  decodeState,
  empty,
  encodeState,
  example,
  linkState,
  pageUrl,
  parseAmount,
  parseRate,
  type FormState,
  type Tab,
} from './state.ts';

function $<T extends HTMLElement>(sel: string, type: new () => T): T {
  const el = document.querySelector(sel);
  if (!(el instanceof type)) throw new Error(`missing element ${sel}`);
  return el;
}

const form = $('#form', HTMLFormElement);
const resultBody = $('#result-body', HTMLDivElement);
const exampleNote = $('#example-note', HTMLParagraphElement);
const errorBox = $('#error', HTMLParagraphElement);
const dataStatus = $('#data-status', HTMLParagraphElement);
const live = $('#live', HTMLParagraphElement);

const today = todayInMexicoCity();
const link = linkState(location.hash, location.search);
let locale: Locale = decodeLocale(link);
const fromUrl = decodeState(link, today);
let state: FormState = fromUrl ?? example(today);
let showingExample = fromUrl === null;
let data: Dataset = DATASET;
let estadoDatos: 'consultando' | 'listo' = 'consultando';

let announceTimer: ReturnType<typeof setTimeout> | undefined;
function announce(text: string): void {
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    if (live.textContent !== text) live.textContent = text;
  }, 700);
}

// ------------------------------------------------------------------ i18n

function applyI18n(): void {
  document.documentElement.lang = locale === 'en' ? 'en' : 'es-MX';
  document.title = t(locale, 'meta.title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t(locale, 'meta.description'));
  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
    const key = el.dataset['i18n'] ?? '';
    if (isUiKey(key)) el.textContent = t(locale, key);
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n-attr]')) {
    const [attr, key] = (el.dataset['i18nAttr'] ?? '').split(':');
    if (attr && key && isUiKey(key)) el.setAttribute(attr, t(locale, key));
  }
  renderSources();
  renderDataStatus();
}

function renderSources(): void {
  const items: [UiKey, string, string][] = [
    ['footer.cff', CFF.lastReformDof, CFF.url],
    ['footer.ccf', CCF.lastReformDof, CCF.url],
    ['footer.cco', CCO.lastReformDof, CCO.url],
    ['footer.data', '', 'https://beg-lag.github.io/indicadores-mx/'],
    ['footer.lif', '', 'https://github.com/BEG-lag/actualiza-mx/blob/main/src/data/recargos-lif.json'],
  ];
  $('#sources', HTMLUListElement).replaceChildren(
    ...items.map(([key, date, url]) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = url;
      a.rel = 'noopener';
      a.textContent = date === '' ? t(locale, key) : `${t(locale, key)} ${date}`;
      li.append(a);
      return li;
    }),
  );
}

function renderDataStatus(): void {
  dataStatus.textContent = textoDatos(locale, {
    estado: estadoDatos,
    enVivo: seriesEnVivo(data),
    consultado: today,
    copia: fechaDeLaCopia(),
    inpcHasta: lastInpcMonth(data.inpc),
  });
}

// ------------------------------------------------------------------ form

function input(name: string): HTMLInputElement | HTMLSelectElement {
  const el = form.elements.namedItem(name);
  if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) return el;
  throw new Error(`missing field ${name}`);
}

function radio(name: string, value: string): void {
  for (const el of form.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)) el.checked = el.value === value;
}

function radioValue(name: string): string {
  return form.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)?.value ?? '';
}

const TEXT_FIELDS = [
  'monto',
  'venc',
  'pago',
  'manual',
  'capital',
  'desde',
  'hasta',
  'cantidad',
  'fecha',
  'unidad',
  'zona',
] as const;

function writeForm(s: FormState): void {
  for (const key of TEXT_FIELDS) input(key).value = s[key];
  (input('rec') as HTMLInputElement).checked = s.rec;
  (input('tope') as HTMLInputElement).checked = s.tope;
  radio('tipo', s.tipo);
  radio('base', s.base);
  showTab(s.tab);
}

function readForm(): FormState {
  const text = Object.fromEntries(TEXT_FIELDS.map((k) => [k, input(k).value.trim()])) as Record<
    (typeof TEXT_FIELDS)[number],
    string
  >;
  return {
    ...state,
    ...text,
    unidad: text.unidad as FormState['unidad'],
    zona: text.zona as FormState['zona'],
    rec: (input('rec') as HTMLInputElement).checked,
    tope: (input('tope') as HTMLInputElement).checked,
    tipo: radioValue('tipo') === 'mercantil' ? 'mercantil' : 'civil',
    base: radioValue('base') === '360' ? '360' : '365',
  };
}

function showTab(tab: Tab): void {
  for (const b of document.querySelectorAll<HTMLButtonElement>('[role="tab"]')) {
    const on = b.dataset['tab'] === tab;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
  }
  for (const id of ['act', 'int', 'mul'] as const) $(`#form-${id}`, HTMLDivElement).hidden = id !== tab;
}

// ------------------------------------------------------------------ compute

function fail(message: string): void {
  errorBox.textContent = message;
  errorBox.hidden = false;
  resultBody.replaceChildren(renderEmpty(t(locale, 'result.empty')));
}

function update(): void {
  exampleNote.hidden = !showingExample;
  errorBox.hidden = true;
  // The data goes behind "#", which the browser does not send. Links with "?" are rewritten here.
  if (!showingExample) history.replaceState(null, '', pageUrl(location.pathname, encodeState(state, locale)));
  try {
    if (state.tab === 'act') {
      const monto = parseAmount(state.monto, 2);
      if (monto === null) {
        fail(t(locale, 'error.amount'));
        return;
      }
      if (state.venc === '' || state.pago === '') {
        fail(t(locale, 'error.date'));
        return;
      }
      const manual = state.manual === '' ? null : parseRate(state.manual);
      if (state.manual !== '' && manual === null) {
        fail(t(locale, 'error.manual'));
        return;
      }
      const r = calcularActualizacion({
        monto,
        fechaVencimiento: state.venc,
        fechaPago: state.pago,
        recargos: state.rec,
        topeMesesRecargos: state.tope ? 60 : null,
        inpc: data.inpc,
        ...(manual === null ? {} : { tasaFaltantes: manual }),
      });
      resultBody.replaceChildren(renderActualizacion(r, locale));
      announce(r.totalAPagar ? `${t(locale, r.recargos === null ? 'act.totalSinRec' : 'act.total')}: ${r.totalAPagar.formatted}` : t(locale, 'act.noTotal'));
    } else if (state.tab === 'int') {
      const capital = parseAmount(state.capital, 2);
      if (capital === null) {
        fail(t(locale, 'error.amount'));
        return;
      }
      if (state.desde === '' || state.hasta === '') {
        fail(t(locale, 'error.date'));
        return;
      }
      const r = calcularInteresLegal({
        capital,
        tipo: state.tipo,
        desde: state.desde,
        hasta: state.hasta,
        baseDias: state.base === '360' ? 360 : 365,
      });
      resultBody.replaceChildren(renderInteres(r, locale));
      announce(`${t(locale, 'int.total')}: ${r.interes.formatted}`);
    } else {
      const cantidad = parseAmount(state.cantidad);
      if (cantidad === null) {
        fail(t(locale, 'error.quantity'));
        return;
      }
      if (state.fecha === '') {
        fail(t(locale, 'error.date'));
        return;
      }
      const r = convertirMulta({ cantidad, unidad: state.unidad, fecha: state.fecha, zona: state.zona, datos: data });
      resultBody.replaceChildren(renderMulta(r, locale));
      announce(`${t(locale, 'mul.total')}: ${r.pesos.formatted}`);
    }
  } catch (e) {
    if (e instanceof CalculationInputError) {
      fail(locale === 'en' ? e.en : e.es);
      return;
    }
    if (e instanceof RangeError) {
      fail(e instanceof DateInputError ? t(locale, 'error.badDate') : e.message);
      return;
    }
    throw e;
  }
}

// ------------------------------------------------------------------ live data

/**
 * Newer values from the indicadores-mx API, asked for on every visit without
 * the browser's cache; the bundled copy stays if anything fails.
 */
async function loadLive(): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, 8000);
  try {
    const entries = await Promise.all(
      SERIES_IDS.map(async (id): Promise<[SeriesId, unknown]> => {
        const res = await fetch(`${API_BASE}/${id}/all.json`, { signal: controller.signal, cache: 'no-cache' });
        if (!res.ok) throw new Error(`${id}: ${res.status}`);
        return [id, await res.json()];
      }),
    );
    data = datasetFromApi(Object.fromEntries(entries));
    update();
  } catch {
    // Offline or the API changed: keep the bundled snapshot.
  } finally {
    clearTimeout(timer);
    estadoDatos = 'listo';
    renderDataStatus();
  }
}

// ------------------------------------------------------------------ events

form.addEventListener('input', () => {
  state = readForm();
  showingExample = false;
  update();
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
});

const tabs = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
for (const b of tabs) {
  b.addEventListener('click', () => {
    state = { ...readForm(), tab: (b.dataset['tab'] ?? 'act') as Tab };
    showTab(state.tab);
    update();
  });
  b.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = tabs.indexOf(b);
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    next?.focus();
    next?.click();
  });
}

$('#reset', HTMLButtonElement).addEventListener('click', () => {
  state = { ...empty(today), tab: state.tab };
  showingExample = false;
  writeForm(state);
  update();
});

$('#lang', HTMLButtonElement).addEventListener('click', () => {
  locale = locale === 'es' ? 'en' : 'es';
  applyI18n();
  update();
});

resultBody.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
  if (!target) return;
  if (target.dataset['action'] === 'print') window.print();
  if (target.dataset['action'] === 'notices') {
    // A button and not a "#" link: the address holds the calculation.
    const title = $('#notices-title', HTMLHeadingElement);
    title.focus({ preventScroll: true });
    title.scrollIntoView();
  }
  if (target.dataset['action'] === 'copy') {
    const url = `${location.origin}${pageUrl(location.pathname, encodeState(state, locale))}`;
    const done = (): void => {
      target.textContent = t(locale, 'actions.copied');
      setTimeout(() => (target.textContent = t(locale, 'actions.copy')), 2000);
    };
    navigator.clipboard.writeText(url).then(done, () => {
      window.prompt(t(locale, 'actions.copy'), url);
    });
  }
});

let openedForPrint: HTMLDetailsElement[] = [];
window.addEventListener('beforeprint', () => {
  openedForPrint = [...resultBody.querySelectorAll<HTMLDetailsElement>('details:not([open])')];
  for (const d of openedForPrint) d.open = true;
});
window.addEventListener('afterprint', () => {
  for (const d of openedForPrint) d.open = false;
  openedForPrint = [];
});

// A link pasted into the open page only changes what follows "#", so the browser does not reload it.
window.addEventListener('hashchange', () => {
  const s = decodeState(linkState(location.hash, ''), today);
  if (s === null) {
    // Another anchor of the page ("Skip to the result"): put the data back in the address.
    update();
    return;
  }
  state = s;
  showingExample = false;
  locale = decodeLocale(linkState(location.hash, ''));
  writeForm(state);
  applyI18n();
  update();
});

// ------------------------------------------------------------------ boot

writeForm(state);
applyI18n();
update();
void loadLive();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
