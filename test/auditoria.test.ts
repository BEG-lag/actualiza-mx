/**
 * Casos de la auditoría del 23-12-2026. Cada prueba falla con el código de la
 * versión 1.0.0 y cita el fundamento del resultado correcto.
 */
import { describe, expect, it } from 'vitest';
import {
  calcularActualizacion,
  calcularInteresLegal,
  convertirMulta,
  DATASET,
  datasetFromApi,
  esInhabilCff,
  publicacionInpc,
  seriesEnVivo,
  siguienteDiaHabilDePago,
  valueOn,
  type Series,
} from '../src/index.ts';

const codigos = (r: { avisos: readonly { code: string }[] }): string[] => r.avisos.map((a) => a.code);

describe('1. INPC publicado en la fecha de pago (CFF arts. 17-A, segundo párrafo, y 20, segundo párrafo)', () => {
  it('$1,000,000 vencido el 2025-03-31 y pagado el 2025-12-05 usa el INPC de octubre', () => {
    // El INPC de noviembre de 2025 (142.645) salió en el DOF el 2025-12-10: el último publicado era octubre.
    // 141.708 / 138.726 = 1.02149... -> 1.0214; 1,021,400.00 x 13.23% (9 x 1.47) = 135,131.22
    const r = calcularActualizacion({ monto: '1000000', fechaVencimiento: '2025-03-31', fechaPago: '2025-12-05' });
    expect(r.indiceReciente).toMatchObject({ mesRequerido: '2025-11', mes: '2025-10', valor: '141.708', publicado: '2025-11-10' });
    expect(r.factor).toBe('1.0214');
    expect(r.recargos?.importe?.amount).toBe('135131.22');
    expect(r.total?.amount).toBe('1156531.22');
    expect(codigos(r)).toContain('inpc-publicado-despues');
    // La otra lectura (basta la publicación del INEGI, si ya la había hecho) se muestra, no se aplica.
    const inegi = r.lecturas.find((l) => l.codigo === 'inpc-inegi');
    expect(inegi?.factor).toBe('1.0282');
    expect(inegi?.total.amount).toBe('1164230.86');
  });

  it('el mismo día de la publicación en el DOF ya usa el índice nuevo', () => {
    const r = calcularActualizacion({ monto: '1000000', fechaVencimiento: '2025-03-31', fechaPago: '2025-12-10' });
    expect(r.indiceReciente).toMatchObject({ mes: '2025-11', publicado: '2025-12-10' });
    expect(codigos(r)).not.toContain('inpc-publicado-despues');
  });

  it('antes de agosto de 2018 usa la fecha de la nota del DOF de cada mes', () => {
    // INPC de febrero de 2018: DOF 2018-03-09.
    const antes = calcularActualizacion({ monto: '1000', fechaVencimiento: '2017-11-17', fechaPago: '2018-03-08' });
    expect(antes.indiceReciente).toMatchObject({ mes: '2018-01', publicado: '2018-02-09' });
    const despues = calcularActualizacion({ monto: '1000', fechaVencimiento: '2017-11-17', fechaPago: '2018-03-09' });
    expect(despues.indiceReciente).toMatchObject({ mes: '2018-02', publicado: '2018-03-09' });
  });

  it('todos los meses incluidos tienen fecha, dentro de los primeros diez días del mes siguiente (art. 20)', () => {
    for (const o of DATASET.inpc.observations) {
      const p = publicacionInpc(o);
      expect(p, o.date).not.toBeNull();
      const [y, m] = o.date.split('-').map(Number) as [number, number];
      const siguiente = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
      expect(p?.fecha.slice(0, 7), o.date).toBe(siguiente);
      expect(Number(p?.fecha.slice(8)), o.date).toBeLessThanOrEqual(10);
    }
  });

  it('sin fecha de publicación avisa y no la inventa', () => {
    const inpc: Series = {
      id: 'inpc',
      observations: [
        { date: '2030-01', value: '170' },
        { date: '2030-02', value: '171' },
        { date: '2030-03', value: '173' },
      ],
    };
    const base = { monto: '1000', fechaVencimiento: '2030-02-18', recargos: false, inpc };
    const r = calcularActualizacion({ ...base, fechaPago: '2030-04-05' });
    expect(r.indiceReciente).toMatchObject({ mes: '2030-03', publicado: null });
    expect(codigos(r)).toContain('inpc-sin-fecha');
    // Con el anterior: 171 / 170 = 1.0058
    expect(r.lecturas.find((l) => l.codigo === 'inpc-anterior')?.factor).toBe('1.0058');
    // Después del día 10 ya debía estar publicado (art. 20).
    expect(codigos(calcularActualizacion({ ...base, fechaPago: '2030-04-11' }))).not.toContain('inpc-sin-fecha');
  });
});

describe('2. Vigencia de la UMA y del salario mínimo', () => {
  it('100 días de salario mínimo al 2027-01-05: 100 x $348.12 = $34,812.00 (DOF 21-12-2026)', () => {
    const r = convertirMulta({ cantidad: '100', unidad: 'salario-minimo', fecha: '2027-01-05' });
    expect(r.valorDiario.amount).toBe('348.12');
    expect(r.pesos.amount).toBe('34812.00');
    expect(r.vigenteHasta).toBe('2027-12-31');
    const z = convertirMulta({ cantidad: '100', unidad: 'salario-minimo', zona: 'zlfn', fecha: '2027-01-05' });
    expect(z.pesos.amount).toBe('46291.00'); // 100 x 462.91
    expect(convertirMulta({ cantidad: '1', unidad: 'salario-minimo', fecha: '2026-12-31' }).valorDiario.amount).toBe('315.04');
  });

  it('la UMA de 2026 termina el 2027-01-31 (Ley de la UMA, art. 5): después es brecha de dato', () => {
    expect(convertirMulta({ cantidad: '1', unidad: 'uma', fecha: '2027-01-31' }).vigenteHasta).toBe('2027-01-31');
    expect(() => convertirMulta({ cantidad: '100', unidad: 'uma', fecha: '2027-02-10' })).toThrow(/BRECHA DE DATO.*2027-01-31/);
    expect(() => convertirMulta({ cantidad: '100', unidad: 'salario-minimo', fecha: '2028-01-01' })).toThrow(/BRECHA DE DATO/);
  });

  it('una serie en vivo sin fin de vigencia tampoco se extiende para siempre', () => {
    const vivo = datasetFromApi({
      'uma-diaria': {
        series: 'uma-diaria',
        observations: DATASET['uma-diaria'].observations.map((o) => ({ date: o.date, value: Number(o.value) })),
      },
    });
    expect(seriesEnVivo(vivo)).toEqual(['uma-diaria']);
    expect(valueOn(vivo['uma-diaria'], '2027-01-31')?.value).toBe('117.31');
    expect(valueOn(vivo['uma-diaria'], '2027-02-01')).toBeNull();
  });

  it('la API que aún no trae 2027 no sustituye a la copia que sí lo trae, y la serie no se mezcla', () => {
    const sm = DATASET['salario-minimo-general'].observations;
    const api = (obs: readonly { date: string; value: string }[], extra: { date: string; value: number }[] = []): unknown => ({
      series: 'salario-minimo-general',
      observations: [...obs.map((o) => ({ date: o.date, value: Number(o.value) })), ...extra],
    });
    // Mismo número de datos pero más vieja: gana la copia completa.
    const vieja = datasetFromApi({ 'salario-minimo-general': api(sm.slice(0, -1), [{ date: '2015-01-01', value: 70.1 }]) });
    expect(vieja['salario-minimo-general']).toBe(DATASET['salario-minimo-general']);
    expect(seriesEnVivo(vieja)).toEqual([]);
    const nueva = datasetFromApi({ 'salario-minimo-general': api(sm, [{ date: '2028-01-01', value: 380 }]) });
    expect(seriesEnVivo(nueva)).toEqual(['salario-minimo-general']);
    expect(valueOn(nueva['salario-minimo-general'], '2028-05-01')?.value).toBe('380');
  });
});

describe('3. Vencimiento en viernes o en día inhábil (CFF art. 12, quinto párrafo)', () => {
  it('$100,000 vencido el viernes 2025-01-17 y pagado el lunes 2025-01-20: avisa que el pago sería oportuno', () => {
    const r = calcularActualizacion({ monto: '100000', fechaVencimiento: '2025-01-17', fechaPago: '2025-01-20' });
    expect(r.fechaVencimiento).toBe('2025-01-17'); // no mueve la fecha
    expect(r.recargos?.importe?.amount).toBe('1470.00');
    expect(codigos(r)).toContain('vencimiento-viernes');
    const l = r.lecturas.find((x) => x.codigo === 'vencimiento-habil');
    expect(l?.meses).toBe(0);
    expect(l?.total.amount).toBe('100000.00');
  });

  it('pagado el 2025-02-20: dos meses con el viernes 17, uno con el lunes 20', () => {
    const r = calcularActualizacion({ monto: '100000', fechaVencimiento: '2025-01-17', fechaPago: '2025-02-20' });
    expect(r.recargos?.meses).toBe(2);
    expect(r.totalAPagar?.amount).toBe('103228.00');
    const l = r.lecturas.find((x) => x.codigo === 'vencimiento-habil');
    expect(l?.meses).toBe(1);
    expect(l?.totalAPagar.amount).toBe('101754.00');
  });

  it('avisa en sábado, domingo y día inhábil del art. 12; no en un lunes hábil', () => {
    const aviso = (v: string): string[] =>
      codigos(calcularActualizacion({ monto: '1', fechaVencimiento: v, fechaPago: '2026-12-15' })).filter((c) => c.startsWith('venc'));
    expect(aviso('2026-01-17')).toEqual(['vencimiento-inhabil']); // sábado
    expect(aviso('2026-05-17')).toEqual(['vencimiento-inhabil']); // domingo
    expect(aviso('2025-03-17')).toEqual(['vencimiento-inhabil']); // tercer lunes de marzo
    expect(aviso('2025-02-17')).toEqual([]);
  });

  it('siguiente día hábil según el art. 12', () => {
    expect(siguienteDiaHabilDePago('2025-01-17')).toBe('2025-01-20');
    expect(siguienteDiaHabilDePago('2026-10-17')).toBe('2026-10-19');
    expect(siguienteDiaHabilDePago('2025-02-01')).toBe('2025-02-04'); // el lunes 3 es inhábil
    expect(siguienteDiaHabilDePago('2025-02-17')).toBe('2025-02-17');
    expect(['2025-01-01', '2025-05-01', '2025-05-05', '2025-09-16', '2025-11-17', '2018-12-01', '2025-12-25'].every(esInhabilCff)).toBe(true);
    expect(esInhabilCff('2024-12-02')).toBe(false);
  });
});

describe('6. Área B después del 27-11-2012 (resolución de la CONASAMI, DOF 26-11-2012)', () => {
  it('avisa que la antigua área B (Guadalajara) pasó al área A: 100 x $67.29 = $6,729.00', () => {
    const r = convertirMulta({ cantidad: '100', unidad: 'auto', zona: 'b', fecha: '2014-06-10' });
    expect(r.pesos.amount).toBe('6377.00');
    expect(codigos(r)).toEqual(['area-b-paso-a-a']);
    expect(r.avisos[0]?.level).toBe('warning');
    expect(r.avisos[0]?.es).toContain('$6,729.00');
    expect(codigos(convertirMulta({ cantidad: '1', unidad: 'auto', zona: 'b', fecha: '2012-11-26' }))).toEqual([]);
  });

  it('no dice que el área C se integró a la B: pasó a llamarse B', () => {
    const r = convertirMulta({ cantidad: '1', unidad: 'auto', zona: 'c', fecha: '2014-06-10' });
    expect(r.avisos[0]?.es).not.toMatch(/se integró/);
    expect(r.avisos[0]?.es).toMatch(/pasó a llamarse área B/);
  });
});

describe('7. Sin tasa no hay total (CFF art. 21; la LIF 2028 aún no existe)', () => {
  it('$10,000 del 2025-02-17 al 2028-03-10 no da un total sin recargos', () => {
    const r = calcularActualizacion({ monto: '10000', fechaVencimiento: '2025-02-17', fechaPago: '2028-03-10' });
    expect(r.recargos?.faltantes).toEqual([2028]);
    expect(r.recargos?.importe).toBeNull();
    expect(r.total).toBeNull();
    expect(r.totalAPagar).toBeNull();
    expect(r.montoActualizado.amount).toBe('10710.00');
  });
});

describe('9. Vence y se paga en el mismo mes: el factor es 1 sin necesidad del INPC (CFF art. 17-A, primer párrafo)', () => {
  it('2027-01-18 a 2027-01-28', () => {
    const r = calcularActualizacion({ monto: '10000', fechaVencimiento: '2027-01-18', fechaPago: '2027-01-28' });
    expect(r.factor).toBe('1.0000');
    expect(r.recargos?.meses).toBe(1);
    expect(r.recargos?.importe?.amount).toBe('207.00'); // 1.38 x 1.5 = 2.07%, LIF 2027 art. 11
    expect(codigos(r)).toEqual(['mismo-mes']);
  });
});

describe('Lecturas que la ley no resuelve: se muestran, no cambian el resultado', () => {
  it('año de la tasa: 38.94% por el inicio de cada mes, 39.54% por su término', () => {
    const r = calcularActualizacion({ monto: '10000', fechaVencimiento: '2025-02-17', fechaPago: '2026-12-14' });
    expect(r.recargos?.tasaTotal).toBe('38.94');
    expect(r.lecturas.map((l) => [l.codigo, l.tasaTotal])).toEqual([['anio-tasa', '39.54']]);
    // 10,710.00 x 39.54% = 4,234.734 -> 14,944.73
    expect(r.lecturas[0]?.total.amount).toBe('14944.73');
  });

  it('mes sin el mismo día: del 2025-01-31 al 2025-03-01 son dos meses, o uno con el art. 12, cuarto párrafo', () => {
    const r = calcularActualizacion({ monto: '100000', fechaVencimiento: '2025-01-31', fechaPago: '2025-03-01' });
    expect(r.recargos?.meses).toBe(2);
    expect(r.lecturas.find((l) => l.codigo === 'mes-sin-dia')?.meses).toBe(1);
  });

  it('interés con 29 de febrero: avisa la diferencia contra un año exacto (CCF art. 2395)', () => {
    const r = calcularInteresLegal({ capital: '100000', tipo: 'civil', desde: '2024-01-01', hasta: '2025-01-01' });
    expect(r.interes.amount).toBe('9024.66'); // 366 / 365
    expect(codigos(r)).toContain('anio-bisiesto');
    expect(r.avisos.find((a) => a.code === 'anio-bisiesto')?.es).toContain('$9,000.00');
  });
});
