/**
 * Hallazgos de la segunda revisión (23-12-2026). Cada caso se vio fallar con
 * el commit de6ad46. Los importes por omisión no cambian: se agregan avisos,
 * otras lecturas y rótulos.
 */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  calcularActualizacion,
  calcularInteresLegal,
  CalculationInputError,
  convertirMulta,
  esInhabilCff,
  siguienteDiaHabilDePago,
  type ActualizacionResult,
} from '../src/index.ts';
import { t } from '../web/src/i18n.ts';
import { renderActualizacion } from '../web/src/render.ts';
import { decodeState, empty, encodeState, linkState, pageUrl, parseAmount, parseRate } from '../web/src/state.ts';
import { supuestos } from '../web/src/supuestos.ts';

const act = (monto: string, fechaVencimiento: string, fechaPago: string, o: object = {}): ActualizacionResult =>
  calcularActualizacion({ monto, fechaVencimiento, fechaPago, ...o });
const aviso = (r: { avisos: readonly { code: string; es: string; en: string }[] }, code: string) =>
  r.avisos.find((a) => a.code === code);

/** The few DOM calls render.ts makes, so its text can be read here. */
class Nodo {
  readonly hijos: (Nodo | string)[] = [];
  setAttribute(): void {
    // attributes do not matter for the text
  }
  append(...x: (Nodo | string)[]): void {
    this.hijos.push(...x);
  }
  get texto(): string {
    return this.hijos.map((h) => (typeof h === 'string' ? h : h.texto)).join(' ');
  }
}
const pantalla = (r: ActualizacionResult, locale: 'es' | 'en' = 'es'): string =>
  (renderActualizacion(r, locale) as unknown as Nodo).texto;
beforeAll(() => {
  Object.assign(globalThis, {
    document: { createElement: () => new Nodo(), createTextNode: (s: string) => s, createDocumentFragment: () => new Nodo() },
  });
});

describe('1. interés con base 360 (CCF arts. 2395 y 2117; CCo art. 362)', () => {
  it.each([
    ['civil', '9125.00', '$9,000.00'],
    ['mercantil', '6083.33', '$6,000.00'],
  ] as const)('%s: un año sobre 360 rebasa la tasa anual y se da la cifra sobre 365', (tipo, interes, con365) => {
    const base = { capital: '100000', tipo, desde: '2025-01-15', hasta: '2026-01-15' } as const;
    const r = calcularInteresLegal({ ...base, baseDias: 360 });
    expect(r.interes.amount).toBe(interes);
    expect(aviso(r, 'base-360')?.es).toContain(con365);
    expect(aviso(r, 'base-360')?.en).toContain(con365);
    expect(aviso(r, 'base-360')?.es).toMatch(/SUPUESTO/);
    expect(aviso(calcularInteresLegal(base), 'base-360')).toBeUndefined();
  });
  it('el supuesto en pantalla dice la base elegida', () => {
    expect(supuestos('es', 'int', 360).join(' ')).toMatch(/sobre 360/);
    expect(supuestos('es', 'int', 360).join(' ')).not.toMatch(/sobre 365/);
    expect(supuestos('en', 'int', 360).join(' ')).toMatch(/over 360/);
    expect(supuestos('es', 'int').join(' ')).toMatch(/sobre 365/);
  });
});

describe('2. 1.13% de 2009 a 2011 es [SUPUESTO] (CFF art. 21 antes de 2012)', () => {
  it('$1,000,000 del 2009-01-19 al 2011-12-19: 35 meses, y el total con 1.125%', () => {
    const r = act('1000000', '2009-01-19', '2011-12-19');
    expect(r.recargos?.meses).toBe(35);
    expect(r.recargos?.tasaTotal).toBe('39.55');
    expect(r.total?.amount).toBe('1553749.70');
    // 35 x 1.125 = 39.375%; 1,113,400.00 x 39.375% = 438,401.25
    const l = r.lecturas.find((x) => x.codigo === 'redondeo-2009-2011');
    expect(l?.tasaTotal).toBe('39.375');
    expect(l?.total.amount).toBe('1551801.25');
    expect(l?.es).toMatch(/\[SUPUESTO\]/);
    // 1,553,750 menos 1,551,801, ya ajustados al peso
    expect(pantalla(r)).toContain('$1,949.00 menos que el resultado');
    expect(pantalla(r, 'en')).toContain('$1,949.00 less than the result');
  });
  it('no aparece fuera de esos años', () => {
    expect(act('1000000', '2006-01-19', '2008-12-19').lecturas.map((l) => l.codigo)).not.toContain('redondeo-2009-2011');
    expect(act('1000000', '2012-01-19', '2012-12-19').lecturas.map((l) => l.codigo)).not.toContain('redondeo-2009-2011');
  });
});

describe('3. opciones que llegan por una liga', () => {
  it('sin tope: dice cuándo procede y cuánto sería con él (CFF arts. 21 y 67)', () => {
    const r = act('100000', '2015-01-19', '2026-12-15', { topeMesesRecargos: null });
    expect(r.total?.formatted).toBe('$517,586.26');
    const conTope = act('100000', '2015-01-19', '2026-12-15').total?.formatted ?? 'sin total';
    expect(aviso(r, 'sin-tope')?.es).toContain(conTope);
    expect(aviso(r, 'sin-tope')?.es).toMatch(/art\. 67/);
    expect(aviso(act('100000', '2025-01-17', '2026-12-15', { topeMesesRecargos: null }), 'sin-tope')).toBeUndefined();
  });
  it('sin recargos: el total lo dice', () => {
    const r = act('100000', '2025-01-17', '2026-12-15', { recargos: false });
    expect(r.totalAPagar?.formatted).toBe('$107,410.00');
    expect(pantalla(r)).toContain('Total sin recargos');
    expect(pantalla(r)).not.toContain('Total a pagar');
    expect(pantalla(r, 'en')).toContain('Total without surcharges');
    expect(pantalla(act('100000', '2025-01-17', '2026-12-15'))).toContain('Total a pagar');
  });
});

describe('4. días inhábiles antes del 29-06-2006 (CFF art. 12; reforma DOF 28-06-2006, transitorio único)', () => {
  it('5 de febrero, 21 de marzo y 20 de noviembre; los lunes, desde la reforma', () => {
    expect(['2004-02-05', '2006-03-21', '2003-11-20'].map(esInhabilCff)).toEqual([true, true, true]);
    expect(['2005-11-21', '2004-11-15', '2006-02-06'].map(esInhabilCff)).toEqual([false, false, false]);
    expect(['2006-11-20', '2007-02-05', '2007-03-19'].map(esInhabilCff)).toEqual([true, true, true]);
    expect(['2007-03-21', '2008-02-05', '2007-11-20'].map(esInhabilCff)).toEqual([false, false, false]);
  });
  it('la otra lectura usa el día que corresponde', () => {
    // Viernes 2005-11-18: el lunes 21 era hábil.
    expect(siguienteDiaHabilDePago('2005-11-18')).toBe('2005-11-21');
    // Jueves 2004-02-05: pasa al viernes 6.
    const r = act('10000', '2004-02-05', '2004-03-06');
    expect(aviso(r, 'vencimiento-inhabil')?.es).toContain('2004-02-06');
    expect(r.recargos?.meses).toBe(2);
    expect(r.lecturas.find((l) => l.codigo === 'vencimiento-habil')?.meses).toBe(1);
  });
});

describe('5. la zona no aplica a la UMA', () => {
  it('100, automático, frontera, 2026-06-01', () => {
    const r = convertirMulta({ cantidad: '100', unidad: 'auto', zona: 'zlfn', fecha: '2026-06-01' });
    expect(r.pesos.amount).toBe('11731.00');
    expect(aviso(r, 'zona-no-aplica')?.es).toMatch(/un solo valor/);
    expect(aviso(convertirMulta({ cantidad: '100', unidad: 'auto', fecha: '2026-06-01' }), 'zona-no-aplica')).toBeUndefined();
  });
});

describe('6. "1.000" se puede leer de dos formas', () => {
  it('se rechaza en cantidades; en una tasa no hay miles', () => {
    for (const s of ['1.000', '1.500', '37.125', '$1.000']) expect(parseAmount(s), s).toBeNull();
    expect(['0.125', '37.1250', '37.5', '1,000', '1000.125'].map((s) => parseAmount(s))).toEqual([
      '0.125',
      '37.1250',
      '37.5',
      '1000',
      '1000.125',
    ]);
    expect(parseRate('1.125')).toBe('1.125');
    expect(['1,125', '2,07', '-1', '1.47%'].map((s) => parseRate(s))).toEqual([null, null, null, null]);
  });
});

describe('7. menos de un mes de atraso (CFF art. 17-A, primer párrafo)', () => {
  it('$10,000 del 2025-01-31 al 2025-02-12: 12 días', () => {
    const r = act('10000', '2025-01-31', '2025-02-12');
    expect(r.factor).toBe('1.0028'); // 138.343 / 137.949
    const l = r.lecturas.find((x) => x.codigo === 'sin-mes-completo');
    expect(l?.factor).toBe('1.0000');
    expect(l?.total.amount).toBe('10147.00'); // un mes de recargos al 1.47%
    expect(act('10000', '2025-01-31', '2025-03-12').lecturas.map((x) => x.codigo)).not.toContain('sin-mes-completo');
  });
});

describe('8. tasa mensual de la SHCP, 2003 a 2005', () => {
  it('$10,000 del 2003-11-17 al 2003-12-17: cambia el mes, no el año', () => {
    const l = act('10000', '2003-11-17', '2003-12-17').lecturas.find((x) => x.codigo === 'anio-tasa');
    expect(l?.es).toMatch(/SHCP/);
    expect(l?.es).not.toMatch(/año a otro/);
    expect(l?.en).not.toMatch(/one year/);
    expect(act('10000', '2025-02-17', '2026-12-14').lecturas[0]?.es).toMatch(/año a otro/);
  });
});

describe('9. pagado el día en que el DOF publicó el INPC', () => {
  it('$10,000 del 2026-11-17 al 2026-12-10 cuenta como publicado y muestra la otra lectura', () => {
    const r = act('10000', '2026-11-17', '2026-12-10');
    expect(r.indiceReciente?.mes).toBe('2026-11');
    const l = r.lecturas.find((x) => x.codigo === 'inpc-anterior');
    expect(l?.factor).toBe('1.0000');
    expect(l?.es).toMatch(/\[SUPUESTO\].*2026-12-10|2026-12-10.*\[SUPUESTO\]/);
    expect(act('10000', '2026-11-17', '2026-12-11').lecturas.map((x) => x.codigo)).not.toContain('inpc-anterior');
  });
});

describe('10. la portada no exagera', () => {
  const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
  it('dice de dónde sale el INPC y qué fechas cubre', () => {
    expect(t('es', 'hero.lead')).not.toMatch(/cualquier fecha/);
    expect(t('en', 'hero.lead')).not.toMatch(/any date/);
    expect(t('es', 'hero.lead')).toMatch(/INEGI/);
    expect(t('es', 'hero.lead')).toMatch(/2003/);
    expect(t('es', 'hero.lead')).toMatch(/1993/);
    expect(t('es', 'meta.description')).toMatch(/INEGI/);
    expect(html).toContain(t('es', 'hero.lead'));
    expect(html).not.toMatch(/cualquier fecha/);
  });
});

describe('11. monto fuera de rango', () => {
  it('lo dice en los dos idiomas', () => {
    const error = (f: () => unknown): CalculationInputError => {
      try {
        f();
      } catch (e) {
        if (e instanceof CalculationInputError) return e;
        throw e;
      }
      throw new Error('no falló');
    };
    for (const f of [
      () => act('999999999999999', '2025-02-17', '2026-12-14'),
      () => calcularInteresLegal({ capital: '999999999999999', tipo: 'civil', desde: '2025-01-01', hasta: '2025-02-01' }),
      () => convertirMulta({ cantidad: '999999999999999', unidad: 'uma', fecha: '2026-03-10' }),
    ]) {
      expect(error(f).es).toMatch(/demasiado grande/);
      expect(error(f).en).toMatch(/too large/);
    }
  });
});

describe('12. tasa manual que no se usa', () => {
  it('avisa si todos los años están en la tabla', () => {
    const r = act('10000', '2025-02-17', '2026-12-14', { tasaFaltantes: '1.47' });
    expect(r.recargos?.tasaTotal).toBe('38.94');
    expect(aviso(r, 'tasa-manual-sin-uso')?.es).toContain('1.47%');
    expect(aviso(act('10000', '2027-11-17', '2028-02-14', { tasaFaltantes: '2.07', inpc: { id: 'inpc', observations: [
      { date: '2027-10', value: '150', dofDate: '2027-11-10' },
      { date: '2028-01', value: '151', dofDate: '2028-02-10' },
    ] } }), 'tasa-manual-sin-uso')).toBeUndefined();
  });
});

describe('B. service worker', () => {
  const ORIGIN = 'https://beg-lag.github.io/actualiza-mx/';
  interface Fake {
    ok: boolean;
    body: string;
    clone: () => Fake;
  }
  const response = (body: string, ok = true): Fake => ({ ok, body, clone: () => response(body, ok) });
  const abs = (k: unknown): string => new URL(typeof k === 'string' ? k : (k as { url: string }).url, ORIGIN).href;
  type Handler = (e: Record<string, unknown>) => void;

  function load(online: () => boolean, previas: string[] = [], ok = true, abierta = `${ORIGIN}?c=act&monto=10%2C000`) {
    const store = new Map<string, Map<string, Fake>>(previas.map((k) => [k, new Map()]));
    const get = (n: string): Map<string, Fake> => {
      const c = store.get(n) ?? new Map<string, Fake>();
      store.set(n, c);
      return c;
    };
    const handlers: Record<string, Handler> = {};
    const navigated: string[] = [];
    const fetched: [string, unknown][] = [];
    vm.runInNewContext(readFileSync(new URL('../web/public/sw.js', import.meta.url), 'utf8'), {
      URL,
      Promise,
      caches: {
        keys: () => Promise.resolve([...store.keys()]),
        delete: (k: string) => Promise.resolve(store.delete(k)),
        open: (n: string) =>
          Promise.resolve({
            addAll: (urls: string[]) => {
              for (const u of urls) get(n).set(abs(u), response('guardada'));
              return Promise.resolve();
            },
            match: (k: unknown) => Promise.resolve(get(n).get(abs(k))),
            put: (k: unknown, v: Fake) => Promise.resolve(get(n).set(abs(k), v)),
          }),
      },
      fetch: (k: unknown, init?: { cache?: string }) => {
        fetched.push([abs(k), init?.cache]);
        return online() ? Promise.resolve(response('red', ok)) : Promise.reject(new TypeError('offline'));
      },
      self: {
        location: new URL(`${ORIGIN}sw.js`),
        clients: {
          claim: () => Promise.resolve(),
          matchAll: () =>
            Promise.resolve([{ url: abierta, navigate: (u: string) => (navigated.push(u), Promise.resolve(null)) }]),
        },
        skipWaiting: () => Promise.resolve(),
        addEventListener: (n: string, f: Handler) => (handlers[n] = f),
      },
    });
    const wait = async (n: string): Promise<void> => {
      let p: unknown;
      handlers[n]?.({ waitUntil: (x: unknown) => (p = x) });
      await p;
    };
    const open = async (url: string, mode = 'navigate'): Promise<string | undefined> => {
      let p: unknown;
      handlers['fetch']?.({ request: { method: 'GET', mode, url: abs(url) }, respondWith: (x: unknown) => (p = x) });
      return ((await p) as Fake | undefined)?.body;
    };
    return { wait, open, store, navigated, fetched };
  }

  it('con conexión entrega la página publicada y no manda los datos de una liga vieja', async () => {
    const sw = load(() => true);
    await sw.wait('install');
    expect(await sw.open('./?c=act&monto=10000')).toBe('red');
    expect(sw.fetched).toEqual([[`${ORIGIN}index.html`, 'no-cache']]);
  });

  it('sin conexión, o si el servidor falla, entrega la última copia', async () => {
    let online = true;
    const sw = load(() => online);
    await sw.wait('install');
    online = false;
    expect(await sw.open('./')).toBe('guardada');
    online = true;
    await sw.open('./');
    online = false;
    expect(await sw.open('./#c=act')).toBe('red');
    const caido = load(() => true, [], false);
    await caido.wait('install');
    expect(await caido.open('./')).toBe('guardada');
  });

  it('recarga una sola vez al reemplazar la versión que servía primero la copia', async () => {
    const sw = load(() => true, ['actualiza-mx-0413f5f843', 'plazos-mx-1', 'finiquito-mx-r2-1'], true, `${ORIGIN}?c=act&monto=10%2C000#result`);
    await sw.wait('install');
    await sw.wait('activate');
    // Sin el fragmento: con él sería un salto dentro de la misma página, no una recarga.
    expect(sw.navigated).toEqual([`${ORIGIN}?c=act&monto=10%2C000`]);
    expect([...sw.store.keys()]).toEqual(['plazos-mx-1', 'finiquito-mx-r2-1', 'actualiza-mx-r2-dev']);
    // Una liga nueva abierta con la página vieja conserva lo que va después de #.
    const nueva = load(() => true, ['actualiza-mx-0413f5f843'], true, `${ORIGIN}#c=act&monto=10000`);
    await nueva.wait('activate');
    expect(nueva.navigated).toEqual([`${ORIGIN}?recarga#c=act&monto=10000`]);
    const despues = load(() => true, ['actualiza-mx-r2-0123456789']);
    await despues.wait('install');
    await despues.wait('activate');
    expect(despues.navigated).toEqual([]);
    const primera = load(() => true);
    await primera.wait('install');
    await primera.wait('activate');
    expect(primera.navigated).toEqual([]);
  });

  it('no toca la API ni otras páginas del dominio', async () => {
    const sw = load(() => true);
    for (const u of ['indicadores-mx/v1/inpc/all.json', 'finiquito-mx/', 'actualiza-mx-otra/x.js']) {
      expect(await sw.open(`https://beg-lag.github.io/${u}`, u.endsWith('/') ? 'navigate' : 'cors'), u).toBeUndefined();
    }
    expect(sw.fetched).toEqual([]);
  });
});

describe('C. los datos van después de #', () => {
  it('la dirección no lleva nada en la parte que viaja al servidor', () => {
    const url = new URL(pageUrl('/actualiza-mx/', encodeState({ ...empty('2026-12-23'), monto: '10,000', venc: '2025-02-17' }, 'es')), 'https://x.test');
    expect(url.search).toBe('');
    expect(url.hash).toContain('monto=10000&');
    expect(decodeState(linkState(url.hash, url.search), '2026-12-23')?.monto).toBe('10000');
  });
  it('las ligas viejas con ? se siguen leyendo; si hay #, manda', () => {
    const vieja = '?c=act&monto=10000&venc=2025-02-17&pago=2026-12-14';
    expect(decodeState(linkState('', vieja), '2026-12-23')?.venc).toBe('2025-02-17');
    expect(decodeState(linkState('#result', vieja), '2026-12-23')?.monto).toBe('10000');
    expect(decodeState(linkState('#c=int&capital=5', vieja), '2026-12-23')?.capital).toBe('5');
  });
  it('un monto que no se entiende no se pierde al recargar', () => {
    const s = { ...empty('2026-12-23'), monto: '1.234,56' };
    expect(decodeState(encodeState(s, 'es'), '2026-12-23')?.monto).toBe('1.234,56');
    expect(parseAmount('1.234,56')).toBeNull();
    expect(decodeState('?c=act&monto=<b>', '2026-12-23')?.monto).toBe('');
  });
  it('la página dice lo que pasa con los datos', () => {
    expect(t('es', 'footer.privacy')).toMatch(/después de #/);
    expect(t('en', 'footer.privacy')).toMatch(/after #/);
  });
});

describe('hallazgos en el navegador', () => {
  it('lo que la página oculta no se ve, aunque su clase fije otro display', () => {
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
    expect(css).toMatch(/^\[hidden\] \{\s*display: none !important;/m);
  });
  it('el total dice cuántas advertencias hay abajo', () => {
    const sinTope = act('100000', '2015-01-19', '2026-12-15', { topeMesesRecargos: null });
    const n = sinTope.avisos.filter((a) => a.level === 'warning').length;
    expect(n).toBeGreaterThan(0);
    expect(pantalla(sinTope, 'es')).toMatch(/advertencias? abajo: revísalas?/);
    expect(pantalla(sinTope, 'en')).toMatch(/warnings? below/);
    const limpio = act('10000', '2025-02-17', '2026-12-14');
    if (limpio.avisos.every((a) => a.level !== 'warning')) expect(pantalla(limpio, 'es')).not.toContain('abajo: revísa');
  });
});
