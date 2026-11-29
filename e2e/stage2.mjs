// Prueba de la etapa 2 (motor, clasificación, precisión) en Chrome headless.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const APP = process.argv[2] ?? 'http://localhost:4173/';
const TAG = process.argv[3] ?? 'mt';
const shotsDir = fileURLToPath(new URL('./shots/', import.meta.url));
mkdirSync(shotsDir, { recursive: true });
const shot = (name) => shotsDir + name + '.png';

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const results = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);

const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let step = 'inicio';
page.on('console', (m) => m.type() === 'error' && errors.push(`[${step}] ${m.text()}`));

await page.goto(APP);
const isolated = await page.evaluate(() => crossOriginIsolated);
check(`[${TAG}] cross-origin isolation`, typeof isolated === 'boolean', String(isolated));

await page.getByRole('button', { name: /partida de ejemplo/i }).click();
await page.waitForSelector('cg-board piece');
await page.getByRole('radio', { name: /Rápido/ }).click();
const engineText = await page.locator('.analysis__engine').textContent();
check(`[${TAG}] muestra hilos del motor`, isolated ? /\d+ hilos/.test(engineText) : /1 hilo/.test(engineText), engineText);

const t0 = Date.now();
await page.getByRole('button', { name: 'Analizar partida' }).click();
await page.waitForSelector('.progress', { timeout: 10000 });
await page.screenshot({ path: shot(`${TAG}-s2-1-progreso`) });
await page.waitForSelector('.analysis__status', { timeout: 240000 });
const secs = ((Date.now() - t0) / 1000).toFixed(1);
check(`[${TAG}] análisis rápido completo`, true, `${secs} s`);

step = 'Resumen';
// Resumen
await page.waitForSelector('.summary');
const accs = await page.locator('.summary__acc').allTextContents();
check(`[${TAG}] precisión de ambos`, accs.length === 2 && accs.every((a) => /^\d+\.\d$/.test(a)), accs.join(' / '));
const counts = await page.locator('.summary__table tr').count();
check(`[${TAG}] tabla de 9 clasificaciones`, counts === 9, String(counts));
const brilliantW = await page.locator('.summary__table tr').first().locator('td').first().textContent();
check(`[${TAG}] Morphy tiene brillantes`, Number(brilliantW) >= 1, brilliantW);
const chips = await page.locator('.chip').count();
check(`[${TAG}] jugadas críticas`, chips >= 2, String(chips));
const opening = await page.locator('.summary__opening').textContent().catch(() => '');
check(`[${TAG}] apertura detectada`, /C41/.test(opening ?? ''), opening ?? '');
await page.screenshot({ path: shot(`${TAG}-s2-2-resumen`) });

step = 'Ir a una jugada c';
// Ir a una jugada crítica desde el resumen
await page.locator('.chip').first().click();
await page.waitForSelector('.feedback');
const fb = await page.locator('.feedback__title').textContent();
check(`[${TAG}] comentario de la jugada`, fb.length > 3, fb);
const badge = await page.locator('.cg-custom-svgs g').count();
check(`[${TAG}] ícono sobre la casilla`, badge >= 1, String(badge));
const arrowsN = await page.locator('.cg-shapes g, .cg-shapes line, .cg-shapes path').count();
check(`[${TAG}] flechas del motor`, arrowsN >= 1, String(arrowsN));
await page.screenshot({ path: shot(`${TAG}-s2-3-critica`) });

step = 'Pestaña jugadas';
// Pestaña jugadas con íconos
await page.getByRole('tab', { name: 'Jugadas' }).click();
const icons = await page.locator('.moves .cls-icon').count();
check(`[${TAG}] íconos en la lista de jugadas`, icons === 33, String(icons));

step = 'Gráfico clickeabl';
// Gráfico clickeable
const graph = page.locator('svg.graph');
const gb = await graph.boundingBox();
await page.mouse.click(gb.x + gb.width * 0.5, gb.y + gb.height / 2);
const activePly = await page.locator('.moves__move.is-active').getAttribute('data-ply');
check(`[${TAG}] click en el gráfico navega`, Math.abs(Number(activePly) - 17) <= 1, activePly);

step = 'Un error:';
// Un error: buscar 6...Cf6 y ver la flecha verde de la mejor
await page.locator('.moves__move[data-ply="12"]').click();
const fb2 = await page.locator('.feedback__title').textContent();
const best2 = await page.locator('.feedback__best').textContent().catch(() => '');
check(`[${TAG}] 6...Cf6 marcada con la mejor`, /Nf6/.test(fb2) && /La mejor era/.test(best2 ?? ''), `${fb2} | ${best2}`);
await page.screenshot({ path: shot(`${TAG}-s2-4-error`) });

step = 'Variante con moto';
// Variante con motor en vivo
await page.keyboard.press('Home');
const sq = async (s) => {
  const box = await page.locator('cg-board').boundingBox();
  const f = s.charCodeAt(0) - 97, r = Number(s[1]) - 1, size = box.width / 8;
  return { x: box.x + size * (f + 0.5), y: box.y + size * (7 - r + 0.5) };
};
const a = await sq('d2'), b = await sq('d4');
await page.mouse.click(a.x, a.y);
await page.mouse.click(b.x, b.y);
await page.waitForSelector('.lines__line', { timeout: 30000 });
await page.waitForFunction(() => /profundidad (1[0-9]|[2-9][0-9])/.test(document.querySelector('.lines__depth')?.textContent ?? ''), null, { timeout: 60000 });
const nLines = await page.locator('.lines__line').count();
check(`[${TAG}] motor en vivo en una variante (3 líneas)`, nLines === 3, String(nLines));
await page.screenshot({ path: shot(`${TAG}-s2-5-vivo`) });

step = 'Caché:';
// Caché: recargar y abrir la misma partida → análisis al instante
await page.reload();
await page.getByRole('button', { name: /partida de ejemplo/i }).click();
await page.waitForSelector('.analysis__status', { timeout: 5000 }).then(
  () => check(`[${TAG}] caché: reabre analizada al instante`, true),
  () => check(`[${TAG}] caché: reabre analizada al instante`, false),
);

step = 'Cancelar un análi';
// Cancelar un análisis profundo
await page.getByRole('radio', { name: /Profundo/ }).click();
await page.getByRole('button', { name: /Analizar a profundidad 24/ }).click();
await page.waitForSelector('.progress');
await page.waitForTimeout(1500);
await page.getByRole('button', { name: 'Cancelar' }).click();
await page.waitForSelector('.analysis__note', { timeout: 20000 });
check(`[${TAG}] cancelar el análisis`, true);
await page.getByRole('radio', { name: /Rápido/ }).click();

step = 'Modo posición';
// Modo posición (FEN) con 3 líneas
await page.getByRole('button', { name: /Nueva partida/ }).click();
await page.getByRole('tab', { name: /FEN/ }).click();
await page.locator('input.input--mono').fill('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4');
await page.getByRole('button', { name: 'Analizar posición' }).click();
await page.waitForSelector('.lines__line', { timeout: 30000 });
await page.waitForFunction(() => /M1/.test(document.querySelector('.lines__score')?.textContent ?? ''), null, { timeout: 30000 });
const first = await page.locator('.lines__pv').first().textContent();
check(`[${TAG}] FEN: encuentra Dxf7#`, /Qxf7#/.test(first), first);
await page.locator('.lines__line').first().click();
const status = await page.locator('.status').textContent();
check(`[${TAG}] jugar la línea del motor con un click`, /Jaque mate/.test(status), status);
await page.screenshot({ path: shot(`${TAG}-s2-6-fen`) });

step = 'Celular';
// Celular
await page.setViewportSize({ width: 390, height: 844 });
await page.getByRole('button', { name: /Nueva partida/ }).click();
await page.getByRole('tab', { name: 'PGN' }).click();
await page.getByRole('button', { name: /partida de ejemplo/i }).click();
await page.waitForSelector('.analysis__status', { timeout: 5000 }).catch(() => {});
await page.keyboard.press('ArrowRight');
await page.screenshot({ path: shot(`${TAG}-s2-7-movil`), fullPage: true });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check(`[${TAG}] celular sin scroll horizontal`, overflow <= 0, String(overflow));

check(`[${TAG}] sin errores en consola`, errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(results.join('\n'));
