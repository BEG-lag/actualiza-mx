/** Service worker, estado de los datos y captura de montos (auditoría del 23-12-2026). */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { DATASET, fechaDeLaCopia } from '../src/index.ts';
import { textoDatos } from '../web/src/datos.ts';
import { supuestos } from '../web/src/supuestos.ts';
import { decodeState, empty, encodeState, parseAmount } from '../web/src/state.ts';

const SW = readFileSync(new URL('../web/public/sw.js', import.meta.url), 'utf8');
type Handler = (e: Record<string, unknown>) => void;

function serviceWorker(cachesPrevias: string[] = []): { fetch: (url: string) => boolean; activate: () => Promise<string[]> } {
  const h: Record<string, Handler> = {};
  const borradas: string[] = [];
  vm.runInNewContext(SW, {
    URL,
    Promise,
    fetch: () => Promise.resolve(new Response('red')),
    caches: {
      open: () => Promise.resolve({ match: () => Promise.resolve(undefined), put: () => undefined, addAll: () => Promise.resolve() }),
      keys: () => Promise.resolve(cachesPrevias),
      delete: (k: string) => Promise.resolve(borradas.push(k)),
    },
    self: {
      addEventListener: (n: string, f: Handler) => (h[n] = f),
      location: { origin: 'https://beg-lag.github.io', href: 'https://beg-lag.github.io/actualiza-mx/sw.js' },
      skipWaiting: () => undefined,
      clients: { claim: () => undefined, matchAll: () => Promise.resolve([]) },
    },
  });
  return {
    fetch: (url) => {
      let atendida = false;
      h['fetch']?.({ request: { url, method: 'GET', mode: 'cors' }, respondWith: () => (atendida = true) });
      return atendida;
    },
    activate: async () => {
      let p: unknown;
      h['activate']?.({ waitUntil: (x: unknown) => (p = x) });
      await p;
      return borradas;
    },
  };
}

describe('4. service worker', () => {
  it('no intercepta la API de indicadores-mx, que vive en el mismo dominio', () => {
    const sw = serviceWorker();
    expect(sw.fetch('https://beg-lag.github.io/indicadores-mx/v1/inpc/all.json')).toBe(false);
    expect(sw.fetch('https://beg-lag.github.io/actualiza-mx/assets/index.js')).toBe(true);
  });

  it('al activarse borra sólo cachés con su prefijo', async () => {
    const sw = serviceWorker(['actualiza-mx-abc', 'plazos-mx-123', 'finiquito-mx-9', 'actualiza-mx-r2-dev']);
    expect(await sw.activate()).toEqual(['actualiza-mx-abc']);
  });
});

describe('4. el estado de los datos dice la verdad', () => {
  const base = { consultado: '2026-12-23', copia: '2026-12-21', inpcHasta: '2026-11' };
  it('en vivo sólo para las series que sí llegaron de la API', () => {
    expect(textoDatos('es', { ...base, estado: 'listo', enVivo: ['inpc', 'uma-diaria'] })).toBe(
      'INPC y UMA: en vivo de indicadores-mx, consulta del 2026-12-23. Salario mínimo: copia incluida, con el DOF hasta el 2026-12-21. INPC hasta 2026-11.',
    );
  });
  it('la fecha de la copia es la de la publicación más reciente que trae', () => {
    expect(fechaDeLaCopia() >= '2026-12-21').toBe(true);
    expect(DATASET['salario-minimo-general'].observations.find((o) => o.date === '2027-01-01')?.dofDate).toBe('2026-12-21');
  });
  it('sin conexión no dice "en vivo"', () => {
    const s = textoDatos('es', { ...base, estado: 'listo', enVivo: [] });
    expect(s).toBe('Sin datos en línea más recientes de indicadores-mx: se usa la copia incluida, con el DOF hasta el 2026-12-21. INPC hasta 2026-11.');
    expect(textoDatos('en', { ...base, estado: 'listo', enVivo: [] })).not.toMatch(/live/i);
    expect(textoDatos('es', { ...base, estado: 'consultando', enVivo: [] })).not.toMatch(/en vivo/i);
  });
});

describe('5 y 8. captura y liga', () => {
  it('la liga conserva el monto escrito con comas, signo o espacios', () => {
    for (const monto of ['10,000', '$10000', '10 000', '10000']) {
      const u = encodeState({ ...empty('2026-12-23'), monto, venc: '2025-02-17', pago: '2026-12-14' }, 'es');
      expect(u, monto).toContain('monto=10000&');
      expect(decodeState(u, '2026-12-23')?.monto, monto).toBe('10000');
    }
    // Ligas ya compartidas con la versión anterior.
    expect(decodeState('?c=int&capital=1%2C250%2C000.50', '2026-12-23')?.capital).toBe('1250000.50');
  });

  it('no interpreta en silencio la coma decimal ni los grupos mal puestos', () => {
    for (const s of ['1.234,56', '10,5', '2,07', '1,23,456', '12,34', '10 5', '1,0000', '1.234.567', '-500', '1e6']) {
      expect(parseAmount(s), s).toBeNull();
    }
    expect(parseAmount('1,234.56')).toBe('1234.56');
    expect(parseAmount('$ 12 345.67')).toBe('12345.67');
    // Tres decimales no son centavos: "1.234" puede querer decir mil doscientos treinta y cuatro.
    expect(parseAmount('1.234', 2)).toBeNull();
    // Tampoco en cantidades: "37.125" puede ser 37 mil (segunda revisión, punto 6).
    expect(parseAmount('37.125', 6)).toBeNull();
    expect(parseAmount('37.1250', 6)).toBe('37.1250');
  });
});

describe('los supuestos están en la pantalla', () => {
  it('cada calculadora trae los suyos, en los dos idiomas', () => {
    for (const tab of ['act', 'int', 'mul'] as const) {
      expect(supuestos('es', tab).length).toBeGreaterThan(1);
      expect(supuestos('en', tab)).toHaveLength(supuestos('es', tab).length);
    }
    expect(supuestos('es', 'act').join(' ')).toMatch(/art\. 12/);
    expect(supuestos('es', 'int').join(' ')).toMatch(/2080/);
  });
});
