/**
 * Graba la demostración del README con la app publicada
 * (https://beg-lag.github.io/actualiza-mx/ o la URL de ACTUALIZA_URL), en Chrome sin cabeza.
 * Todas las fechas van fijas, así que la grabación se puede repetir con los mismos resultados.
 *
 *   npm run demo   # graba assets/demo.mp4 y assets/demo.gif (requiere ffmpeg)
 *
 * Usa el Google Chrome instalado a través de playwright-core (no descarga navegadores).
 * CHROME_PATH permite usar otro Chromium.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Page } from 'playwright-core';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'assets');
const URL = process.env.ACTUALIZA_URL ?? 'https://beg-lag.github.io/actualiza-mx/';
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// Caso 1 del README: $10,000 que vencieron el 17-02-2025, pagados el 14-12-2026.
const INICIO = '?c=act&monto=&pago=2026-12-14';
const TOTAL_ACT = '$14,880.00';
// 100 UMA al 10-03-2026.
const TOTAL_MUL = '$11,731.00';

const espera = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function revisa(page: Page, esperado: string): Promise<void> {
  if (!(await page.locator('#error').isHidden())) throw new Error(`La app mostró un error en ${page.url()}`);
  const total = (await page.locator('#total').textContent())?.trim();
  if (total !== esperado) throw new Error(`Total ${String(total)}, se esperaba ${esperado}`);
  const ancho = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (ancho > 0) throw new Error(`Desplazamiento horizontal de ${ancho} px`);
}

async function bajaA(page: Page, selector: string, margen: number): Promise<void> {
  await page.evaluate(
    ([sel, m]) => {
      const el = document.querySelector(sel);
      if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - m);
    },
    [selector, margen] as const,
  );
}

async function demo(): Promise<void> {
  const tmp = join(ROOT, '.cache', 'video');
  const fotos = join(tmp, 'cuadros');
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(fotos, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROME });
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    recordVideo: { dir: tmp, size: { width: 1280, height: 800 } },
  });
  const page = await ctx.newPage();

  // El MP4 sale del video; el GIF, de capturas sin pérdida (el ruido de compresión del video lo inflaría).
  const cuadros: { archivo: string; ms: number }[] = [];
  const foto = async (ms: number): Promise<void> => {
    const archivo = join(fotos, `${String(cuadros.length).padStart(3, '0')}.png`);
    await page.screenshot({ path: archivo });
    cuadros.push({ archivo, ms });
    await espera(ms);
  };
  const escribe = async (texto: string): Promise<void> => {
    for (const c of texto) {
      await page.keyboard.type(c);
      await foto(170);
    }
  };

  await page.goto(URL + INICIO);
  // Espera a que lleguen los datos en vivo de indicadores-mx para que las cifras no cambien a media grabación.
  await page.waitForFunction(() => /vivo|live/i.test(document.querySelector('#data-status')?.textContent ?? ''), null, {
    timeout: 20000,
  });
  await espera(300);
  await foto(1400);

  // 1. Actualización y recargos.
  await page.locator('#monto').click();
  await escribe('10000');
  await page.fill('#venc', '2025-02-17');
  await page.locator('#venc').dispatchEvent('input');
  await espera(300);
  await revisa(page, TOTAL_ACT);
  await foto(2600);
  await bajaA(page, '#result', 16);
  await foto(2400);
  await page.evaluate(() => {
    for (const d of document.querySelectorAll('#result details')) (d as HTMLDetailsElement).open = true;
  });
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => {
      window.scrollBy(0, 220);
    });
    await foto(i === 4 ? 2600 : 650);
  }

  // 2. Multa de 100 UMA convertida a pesos.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await page.locator('#tab-mul').click();
  await espera(200);
  await foto(1000);
  await page.fill('#cantidad', '');
  await page.locator('#cantidad').click();
  await escribe('100');
  await page.fill('#fecha', '2026-03-10');
  await page.locator('#fecha').dispatchEvent('input');
  await espera(300);
  await revisa(page, TOTAL_MUL);
  await foto(1600);
  await bajaA(page, '#result', 16);
  await foto(3600);

  await ctx.close();
  await browser.close();
  const webm = readdirSync(tmp).find((f) => f.endsWith('.webm'));
  if (webm === undefined) throw new Error('No se grabó el video');
  const mp4 = join(OUT, 'demo.mp4');
  const gif = join(OUT, 'demo.gif');
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    join(tmp, webm),
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-crf',
    '28',
    '-movflags',
    '+faststart',
    '-an',
    mp4,
  ]);
  const ultimo = cuadros.at(-1);
  if (ultimo === undefined) throw new Error('No hay cuadros');
  const lista = join(tmp, 'cuadros.txt');
  writeFileSync(
    lista,
    [...cuadros.map((c) => `file '${c.archivo}'\nduration ${(c.ms / 1000).toFixed(2)}`), `file '${ultimo.archivo}'`].join('\n') +
      '\n',
  );
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    lista,
    '-vf',
    'scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
    '-fps_mode',
    'vfr',
    `${gif}.tmp.gif`,
  ]);
  renameSync(`${gif}.tmp.gif`, gif);
  const kb = (f: string): number => Math.round(statSync(f).size / 1024);
  console.log(`Demostración en assets/demo.mp4 (${kb(mp4)} KB) y assets/demo.gif (${kb(gif)} KB, ${cuadros.length} cuadros).`);
}

await demo();
