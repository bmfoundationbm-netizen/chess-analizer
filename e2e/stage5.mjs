// Prueba de la etapa 5: PWA (service worker, sin conexión), reintentar jugada,
// rating estimado y «Acerca de».
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';

const APP = process.argv[2] ?? 'http://localhost:4173/';
const TAG = process.argv[3] ?? 'mt';
const shot = (name) => fileURLToPath(new URL(`./shots/${TAG}-s5-${name}.png`, import.meta.url));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const results = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'OK  ' : 'FAIL'} [${TAG}] ${name}${extra ? ' — ' + extra : ''}`);

const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED/.test(m.text())) errors.push(m.text());
});

// ---- PWA ----
await page.goto(APP);
const manifest = await page.evaluate(async () => {
  const href = document.querySelector('link[rel="manifest"]')?.getAttribute('href');
  return href ? (await fetch(href)).json() : null;
});
check('manifest con íconos y modo standalone', manifest?.display === 'standalone' && manifest.icons.some((i) => i.purpose === 'maskable'), manifest?.name);
const iconsOk = await page.evaluate(async (icons) => (await Promise.all(icons.map((i) => fetch(i.src).then((r) => r.ok)))).every(Boolean), manifest.icons);
check('los íconos del manifest existen', iconsOk);
const swState = await page.evaluate(async () => {
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 20000))]);
  const sw = reg?.active;
  if (sw && sw.state !== 'activated') {
    await new Promise((r) => {
      sw.addEventListener('statechange', () => sw.state === 'activated' && r());
      setTimeout(r, 30000);
    });
  }
  return sw?.state ?? null;
});
check('service worker activo', swState === 'activated', String(swState));
await page.waitForFunction(async () => (await caches.keys()).length > 0, null, { timeout: 30000 });
const cached = await page.evaluate(async () => {
  const keys = await caches.keys();
  let urls = [];
  for (const k of keys) urls = urls.concat((await (await caches.open(k)).keys()).map((r) => r.url));
  return urls;
});
check('precache con motor, piezas y aperturas', cached.some((u) => u.includes('stockfish-lite-single.wasm')) && cached.some((u) => u.includes('pieces/merida')) && cached.some((u) => /openings-/.test(u)), `${cached.length} archivos`);
const licenseOk = await page.evaluate(async () => (await fetch('LICENSE.txt')).ok && (await fetch('ATTRIBUTIONS.md')).ok);
check('LICENSE y ATTRIBUTIONS publicados', licenseOk);

// ---- Sin conexión: recargar y analizar ----
await ctx.setOffline(true);
await page.reload();
await page.waitForSelector('.import', { timeout: 15000 });
check('abre sin conexión', true);
await page.getByRole('button', { name: /partida de ejemplo/i }).click();
await page.waitForSelector('cg-board piece');
await page.getByRole('radio', { name: /Rápido/ }).click();
const startBtn = page.getByRole('button', { name: /Analizar/ });
if (await startBtn.count()) await startBtn.first().click();
await page.waitForSelector('.analysis__status', { timeout: 180000 });
check('analiza sin conexión (motor desde el caché)', true);
await ctx.setOffline(false);

// ---- Rating estimado ----
await page.getByRole('tab', { name: 'Resumen' }).click();
const ratings = await page.locator('.summary__rating').allTextContents();
check('rating estimado en el resumen', ratings.length === 2 && ratings.every((r) => /Rating estimado ≈ \d+/.test(r)), ratings.join(' / '));
await page.screenshot({ path: shot('1-resumen') });

// ---- Reintentar jugada ----
await page.getByRole('tab', { name: 'Jugadas' }).click();
const target = await page.evaluate(() => {
  const btn = [...document.querySelectorAll('.moves__move')].find((b) => /Imprecisión|Error/.test(b.getAttribute('title') ?? ''));
  return btn ? Number(btn.getAttribute('data-ply')) : null;
});
check('hay una jugada para reintentar', target !== null, String(target));
await page.locator(`.moves__move[data-ply="${target}"]`).click();
const bestText = await page.locator('.feedback__best').textContent();
const bestSan = bestText.match(/La mejor era (\S+?)(?:[+−-]\d|$|\s)/)?.[1] ?? bestText.replace('La mejor era ', '').split(/[+−]/)[0];
await page.getByRole('button', { name: /Reintentar/ }).click();
await page.waitForSelector('.retry');
const activePly = await page.locator('.moves__move.is-active').getAttribute('data-ply');
check('reintentar vuelve a la posición anterior', Number(activePly) === target - 1, `${activePly} (jugada ${target})`);

// Posición antes de la jugada, con chess.js, para saber qué casillas tocar.
const SAMPLE = '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#';
const full = new Chess();
full.loadPgn(SAMPLE);
const history = full.history({ verbose: true });
const played = history[target - 1];
const pos = new Chess(played.before);
const orientation = (await page.locator('.cg-wrap.orientation-black').count()) ? 'black' : 'white';
async function play(from, to) {
  const box = await page.locator('.board-col cg-board').boundingBox();
  const size = box.width / 8;
  const center = (sq) => {
    const f = sq.charCodeAt(0) - 97;
    const r = Number(sq[1]) - 1;
    const col = orientation === 'white' ? f : 7 - f;
    const row = orientation === 'white' ? 7 - r : r;
    return { x: box.x + size * (col + 0.5), y: box.y + size * (row + 0.5) };
  };
  const a = center(from);
  const b = center(to);
  await page.mouse.click(a.x, a.y);
  await page.waitForTimeout(80);
  await page.mouse.click(b.x, b.y);
}
await play(played.from, played.to);
await page.waitForFunction(() => /jugada de la partida/.test(document.querySelector('.retry__message')?.textContent ?? ''), null, { timeout: 10000 });
check('repetir la jugada de la partida avisa', true);
check('el intento no modifica la partida', (await page.locator('.moves__variation').count()) === 0);

// Una jugada mala cualquiera (la primera legal que no sea la mejor ni la jugada)
const best = pos.move(bestSan);
pos.undo();
const bad = pos.moves({ verbose: true }).find((m) => m.san !== best.san && m.san !== played.san && /^[a-h]/.test(m.san));
await play(bad.from, bad.to);
await page.waitForFunction(() => /no mejora|está bien/.test(document.querySelector('.retry__message')?.textContent ?? ''), null, { timeout: 30000 });
check('una jugada peor se juzga con el motor', true, `${bad.san}: ${await page.locator('.retry__message').textContent()}`);

await play(best.from, best.to);
await page.waitForFunction(() => /Eso es!/.test(document.querySelector('.retry__message')?.textContent ?? ''), null, { timeout: 10000 });
check('encontrar la mejor jugada', true, best.san);
const tries = await page.locator('.retry .actions__hint').textContent();
check('cuenta los intentos', /Intentos: 3/.test(tries), tries);
await page.screenshot({ path: shot('2-reintentar') });
await page.getByRole('button', { name: 'Salir' }).click();
check('salir del reintento', (await page.locator('.retry').count()) === 0);

// Mostrar la solución
await page.locator(`.moves__move[data-ply="${target}"]`).click();
await page.getByRole('button', { name: /Reintentar/ }).click();
await page.getByRole('button', { name: 'Mostrar la mejor' }).click();
check('mostrar la solución', /La mejor era/.test(await page.locator('.retry .feedback__best').textContent()));
await page.keyboard.press('ArrowRight');
check('moverse con el teclado cancela el reintento', (await page.locator('.retry').count()) === 0);

// ---- Acerca de ----
await page.getByRole('button', { name: 'Configuración', exact: true }).click();
const about = await page.locator('.about').textContent();
check('sección Acerca de con versión y licencia', /software libre \(GPL-3\.0/.test(about) && /Código fuente/.test(about), about.slice(0, 60));

// Celular
await page.setViewportSize({ width: 390, height: 844 });
await page.getByRole('button', { name: 'Configuración', exact: true }).click();
await page.getByRole('tab', { name: 'Jugadas' }).click();
await page.locator(`.moves__move[data-ply="${target}"]`).click();
await page.getByRole('button', { name: /Reintentar/ }).click();
await page.screenshot({ path: shot('3-movil-reintentar'), fullPage: true });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check('celular sin scroll horizontal', overflow <= 0, String(overflow));

check('sin errores en consola', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(results.join('\n'));
