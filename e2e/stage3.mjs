// Prueba de la etapa 3. Chess.com: API pública real (pocas requests).
// Lichess: interceptado con page.route y datos simulados — no se le manda
// ninguna request (Lichess rechaza navegadores automatizados y eso se respeta).
import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';

const APP = process.argv[2] ?? 'http://localhost:4173/';
const TAG = process.argv[3] ?? 'mt';
const shot = (name) => fileURLToPath(new URL(`./shots/${TAG}-s3-${name}.png`, import.meta.url));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const results = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'OK  ' : 'FAIL'} [${TAG}] ${name}${extra ? ' — ' + extra : ''}`);

const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error' && !/status of (404|401)/.test(m.text())) errors.push(m.text());
});

// ---- Lichess simulado ----
const PGNS = [
  '[Event "Rated blitz game"]\n[White "thibault"]\n[Black "rival1"]\n[Result "1-0"]\n[WhiteElo "1749"]\n[BlackElo "1700"]\n[TimeControl "300+3"]\n\n1. e4 { [%clk 0:05:00] } 1... e5 { [%clk 0:05:00] } 2. Qh5 { [%clk 0:04:58] } 2... Nc6 { [%clk 0:04:55] } 3. Bc4 { [%clk 0:04:50] } 3... Nf6 { [%clk 0:04:40] } 4. Qxf7# { [%clk 0:04:45] } 1-0',
  '[Event "Rated rapid game"]\n[White "rival2"]\n[Black "thibault"]\n[Result "0-1"]\n[TimeControl "600+0"]\n\n1. f3 e5 2. g4 Qh4# 0-1',
  '[Event "Rated blitz game"]\n[White "rival3"]\n[Black "thibault"]\n[Result "1/2-1/2"]\n\n1. d4 d5 2. c4 e6 1/2-1/2',
];
const liGames = PGNS.map((pgn, i) => ({
  id: `game000${i}`,
  rated: true,
  variant: 'standard',
  speed: i === 1 ? 'rapid' : 'blitz',
  createdAt: 1795900000000 - i * 86400000,
  lastMoveAt: 1795900000000 - i * 86400000,
  status: i === 2 ? 'draw' : 'mate',
  players: {
    white: { user: { name: i === 0 ? 'thibault' : `rival${i + 1}`, id: i === 0 ? 'thibault' : `rival${i + 1}` }, rating: 1700 },
    black: { user: { name: i === 0 ? 'rival1' : 'thibault', id: i === 0 ? 'rival1' : 'thibault' }, rating: 1750 },
  },
  winner: i === 0 ? 'white' : i === 1 ? 'black' : undefined,
  pgn,
}));
liGames.push({ ...liGames[0], id: 'variant1', variant: 'atomic' });
const liCalls = [];
await page.route('https://lichess.org/**', async (route) => {
  const req = route.request();
  const url = new URL(req.url());
  liCalls.push({ path: url.pathname, params: Object.fromEntries(url.searchParams), auth: req.headers()['authorization'], method: req.method() });
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'Authorization' } });
  const cors = { 'access-control-allow-origin': '*' };
  if (req.headers()['authorization'] === 'Bearer lip_tokeninvalido123') return route.fulfill({ status: 401, headers: cors, contentType: 'application/json', body: '{"error":"No such token"}' });
  if (url.pathname === '/api/games/user/thibault') {
    const body = liGames.map((g) => JSON.stringify(g)).join('\n') + '\n';
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/x-ndjson', body });
  }
  if (url.pathname === '/api/games/user/bloqueado') return route.fulfill({ status: 404, headers: cors, contentType: 'application/json', body: '{"error":"Not found"}' });
  if (url.pathname === '/api/user/bloqueado') return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"id":"bloqueado"}' });
  return route.fulfill({ status: 404, headers: cors, contentType: 'application/json', body: '{"error":"Not found"}' });
});

// Registro de requests reales a Chess.com para comprobar que van de a una.
const spans = [];
page.on('request', (r) => {
  if (r.url().includes('api.chess.com')) spans.push({ url: r.url(), start: Date.now(), end: null, req: r });
});
const finish = (r) => {
  const s = spans.find((x) => x.req === r && x.end === null);
  if (s) s.end = Date.now();
};
page.on('requestfinished', finish);
page.on('requestfailed', finish);

await page.goto(APP);

// ---- Chess.com (real) ----
await page.getByRole('tab', { name: 'Chess.com' }).click();
await page.getByLabel('Usuario de Chess.com').fill('erik');
await page.getByLabel('Período').selectOption('3');
await page.getByRole('button', { name: 'Buscar partidas' }).click();
await page.waitForSelector('.online-row', { timeout: 60000 });
const ccRows = await page.locator('.online-row').count();
check('Chess.com: lista de partidas (CORS real desde el navegador)', ccRows > 0, `${ccRows} filas`);
const title = await page.locator('.list__head .card__title').textContent();
check('Chess.com: título', /erik/.test(title) && /Chess\.com/.test(title), title);
const overlaps = spans.some((a, i) => spans.some((b, j) => i < j && b.start < (a.end ?? Infinity) && a.start < (b.end ?? Infinity)));
check('Chess.com: requests de a una', !overlaps && spans.length >= 2, `${spans.length} requests`);
await page.screenshot({ path: shot('1-chesscom-lista') });

const before = await page.locator('.online-row').count();
const chipNames = await page.locator('.filters .chip').allTextContents();
if (chipNames.length > 2) {
  await page.locator('.filters .chip').nth(1).click();
  const after = await page.locator('.online-row').count();
  check('filtro por ritmo', after <= before && after > 0, `${chipNames[1]}: ${after}/${before}`);
  await page.locator('.filters .chip').first().click();
}
await page.getByLabel('Resultado').selectOption('win');
const nonWins = await page.locator('.outcome--loss, .outcome--draw').count();
check('filtro por resultado', nonWins === 0);
await page.getByLabel('Resultado').selectOption('all');
await page.getByLabel('Color').selectOption('b');
const youText = await page.locator('.online-row').first().textContent();
check('filtro por color', /Jugaste con Negras/.test(youText), youText.slice(0, 60));
await page.getByLabel('Desde').fill('2099-01-01');
check('filtro por fecha', (await page.locator('.online-row').count()) === 0);
await page.getByLabel('Desde').fill('');
await page.locator('.online-row').first().click();
await page.waitForSelector('cg-board piece');
check('abre con el tablero del lado del usuario', (await page.locator('.cg-wrap.orientation-black').count()) === 1);
check('partida de Chess.com cargada', (await page.locator('.moves__move').count()) > 0);
await page.screenshot({ path: shot('2-chesscom-partida') });
await page.getByRole('button', { name: 'Volver' }).click();
check('Volver regresa a la lista', (await page.locator('.online-row').count()) > 0);

// ---- Lichess (simulado) ----
await page.getByRole('button', { name: /Nueva partida/ }).click();
await page.getByRole('tab', { name: 'Lichess' }).click();
await page.getByLabel('Usuario de Lichess').fill('thibault');
await page.getByLabel('Cantidad máxima').selectOption('20');
await page.getByLabel('Blitz').check();
await page.getByLabel('Rápida').check();
await page.getByLabel('Desde (opcional)').fill('2026-01-01');
await page.getByRole('button', { name: 'Buscar partidas' }).click();
await page.waitForSelector('.online-row', { timeout: 30000 });
const liRows = await page.locator('.online-row').count();
check('Lichess: lista (variante descartada)', liRows === 3, String(liRows));
const call = liCalls.find((c) => c.path === '/api/games/user/thibault' && c.method === 'GET');
check(
  'Lichess: parámetros max, since, perfType, pgnInJson',
  call?.params.max === '20' && call?.params.perfType === 'blitz,rapid' && call?.params.pgnInJson === 'true' && Number(call?.params.since) > 1.7e12,
  JSON.stringify(call?.params),
);
check('Lichess: sin token no manda Authorization', call && !call.auth);
const stats = await page.locator('.list__head .panel__sub').textContent();
check('Lichess: estadísticas G/P/T del usuario', /2 ganadas, 0 perdidas, 1 tablas/.test(stats), stats);
await page.screenshot({ path: shot('3-lichess-lista') });
await page.locator('.online-row').nth(1).click();
await page.waitForSelector('cg-board piece');
check('Lichess: abre girado si jugó con negras', (await page.locator('.cg-wrap.orientation-black').count()) === 1);

await page.getByRole('button', { name: /Nueva partida/ }).click();
await page.getByRole('tab', { name: 'Lichess' }).click();
await page.locator('details.token summary').click();
await page.getByLabel('Token de Lichess').fill('lip_tokeninvalido123');
await page.getByRole('button', { name: 'Buscar partidas' }).click();
await page.waitForSelector('.error', { timeout: 30000 });
check('Lichess: token inválido', /token de Lichess no es válido/.test(await page.locator('.error').textContent()));
check('token guardado solo en localStorage', (await page.evaluate(() => localStorage.getItem('ca.lichessToken'))) === 'lip_tokeninvalido123');
const authCall = liCalls.filter((c) => c.auth).at(-1);
check('el token viaja como Bearer', authCall?.auth === 'Bearer lip_tokeninvalido123');
await page.getByRole('button', { name: 'Olvidar el token guardado' }).click();
check('olvidar el token', (await page.evaluate(() => localStorage.getItem('ca.lichessToken'))) === null);

await page.getByLabel('Usuario de Lichess').fill('zzzznoexiste');
await page.getByRole('button', { name: 'Buscar partidas' }).click();
await page.waitForFunction(() => /No existe el usuario/.test(document.querySelector('.error')?.textContent ?? ''), null, { timeout: 30000 });
check('Lichess: usuario inexistente', true);
await page.getByLabel('Usuario de Lichess').fill('bloqueado');
await page.getByRole('button', { name: 'Buscar partidas' }).click();
await page.waitForFunction(() => /rechazó el pedido/.test(document.querySelector('.error')?.textContent ?? ''), null, { timeout: 30000 });
check('Lichess: 404 de un usuario que existe → mensaje de rechazo', true);

// ---- Errores y cancelación en Chess.com (real) ----
await page.getByRole('tab', { name: 'Chess.com' }).click();
await page.getByLabel('Usuario de Chess.com').fill('zzzznoexiste123456789');
await page.getByRole('button', { name: 'Buscar partidas' }).click();
await page.waitForSelector('.error', { timeout: 30000 });
check('Chess.com: usuario inexistente', /No existe el usuario/.test(await page.locator('.error').textContent()));

await page.getByLabel('Usuario de Chess.com').fill('erik');
await page.getByLabel('Período').selectOption('12');
await page.getByRole('button', { name: 'Buscar partidas' }).click();
await page.waitForFunction(() => /mes [2-9]/.test(document.querySelector('.fetching__text')?.textContent ?? ''), null, { timeout: 30000 });
await page.getByRole('button', { name: 'Cancelar' }).click();
await page.waitForSelector('.fetching', { state: 'detached', timeout: 15000 });
check('cancelar la descarga', (await page.locator('.online-row').count()) === 0);

await page.setViewportSize({ width: 390, height: 844 });
await page.getByLabel('Período').selectOption('1');
await page.getByRole('button', { name: 'Buscar partidas' }).click();
await page.waitForSelector('.online-row', { timeout: 60000 });
await page.screenshot({ path: shot('4-movil') });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check('celular sin scroll horizontal', overflow <= 0, String(overflow));

check('ninguna request salió a lichess.org (todo simulado)', liCalls.length > 0);
check('sin errores en consola', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(results.join('\n'));
