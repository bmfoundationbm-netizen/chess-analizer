// Prueba de humo de la etapa 1 en Chrome headless.
import { chromium } from 'playwright-core';

const APP = process.argv[2] ?? 'http://localhost:4173/';
const OUT = new URL('./shots/', import.meta.url);
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
mkdirSync(fileURLToPath(OUT), { recursive: true });
const shot = (name) => fileURLToPath(new URL(name + '.png', OUT));

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const results = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);

async function squareCenter(page, sq, orientation = 'white') {
  const box = await page.locator('cg-board').boundingBox();
  const file = sq.charCodeAt(0) - 97;
  const rank = Number(sq[1]) - 1;
  const size = box.width / 8;
  const col = orientation === 'white' ? file : 7 - file;
  const row = orientation === 'white' ? 7 - rank : rank;
  return { x: box.x + size * (col + 0.5), y: box.y + size * (row + 0.5) };
}
async function clickMove(page, from, to, orientation) {
  const a = await squareCenter(page, from, orientation);
  const b = await squareCenter(page, to, orientation);
  await page.mouse.click(a.x, a.y);
  await page.waitForTimeout(60);
  await page.mouse.click(b.x, b.y);
  await page.waitForTimeout(300);
}

/**
 * Revisa que cada letra y número del borde caiga dentro del tablero, en su
 * casilla, y con el color contrario al de esa casilla. Devuelve los problemas.
 */
async function coordProblems(page, orientation) {
  return page.evaluate((orientation) => {
    const black = orientation === 'black';
    const box = document.querySelector('.board-col cg-container').getBoundingClientRect();
    const sq = box.width / 8;
    const css = getComputedStyle(document.documentElement);
    const rgb = (hex) => {
      const h = hex.trim().replace('#', '');
      return `rgb(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)})`;
    };
    // Texto oscuro sobre casilla clara y al revés.
    const textFor = (light) => rgb(css.getPropertyValue(light ? '--sq-dark' : '--sq-light'));
    const problems = [];
    const inspect = (sel, expected) => {
      for (const c of document.querySelectorAll(sel)) {
        const range = document.createRange();
        range.selectNodeContents(c);
        const t = range.getBoundingClientRect();
        const col = Math.floor((t.left + t.width / 2 - box.left) / sq);
        const row = Math.floor((t.top + t.height / 2 - box.top) / sq);
        const want = expected(c.textContent);
        const inside = t.left >= box.left - 0.5 && t.right <= box.right + 0.5 && t.top >= box.top - 0.5 && t.bottom <= box.bottom + 0.5;
        if (!inside || col !== want.col || row !== want.row) problems.push(`${c.textContent} fuera de su casilla`);
        else if (getComputedStyle(c).color !== textFor(want.light)) problems.push(`${c.textContent} sin contraste`);
      }
    };
    inspect('.board-col coords.files coord', (text) => {
      const f = text.charCodeAt(0) - 97;
      const r = black ? 7 : 0;
      return { col: black ? 7 - f : f, row: 7, light: (f + r) % 2 === 1 };
    });
    inspect('.board-col coords.ranks coord', (text) => {
      const r = Number(text) - 1;
      const f = black ? 7 : 0;
      return { col: 0, row: black ? r : 7 - r, light: (f + r) % 2 === 1 };
    });
    return problems;
  }, orientation);
}

for (const vp of [
  { name: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: false },
  { name: 'desktop', width: 1366, height: 820 },
]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto(APP);
  await page.waitForSelector('.import');
  await page.screenshot({ path: shot(`${vp.name}-1-import`) });

  // Partida de ejemplo
  await page.getByRole('button', { name: /partida de ejemplo/i }).click();
  await page.waitForSelector('cg-board piece');
  const pieces = await page.locator('cg-board piece').count();
  check(`${vp.name}: tablero con 32 piezas`, pieces === 32, String(pieces));
  const moveCount = await page.locator('.moves__move').count();
  check(`${vp.name}: 33 jugadas en la lista`, moveCount === 33, String(moveCount));

  // Teclado
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  let active = await page.locator('.moves__move.is-active').textContent();
  check(`${vp.name}: flecha derecha avanza`, active === 'e5', active);
  await page.keyboard.press('End');
  active = await page.locator('.moves__move.is-active').textContent();
  check(`${vp.name}: End va al final`, active === 'Rd8#', active);
  const status = await page.locator('.status').textContent();
  check(`${vp.name}: detecta el mate`, /Jaque mate/.test(status), status);
  await page.screenshot({ path: shot(`${vp.name}-2-final`) });

  // Variante: ir a la jugada 2 de blancas y jugar Bc4 en vez de Nf3
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await clickMove(page, 'f1', 'c4');
  const varMoves = await page.locator('.moves__variation .moves__move').allTextContents();
  check(`${vp.name}: crea variante al jugar otra cosa`, varMoves.join(',') === 'Bc4', varMoves.join(','));
  await page.screenshot({ path: shot(`${vp.name}-3-variante`) });
  await page.getByRole('button', { name: 'Volver a la partida' }).first().click();
  check(`${vp.name}: sale de la variante`, (await page.locator('.moves__variation').count()) === 0);

  // Girar
  await page.keyboard.press('f');
  const flipped = await page.locator('.cg-wrap.orientation-black').count();
  check(`${vp.name}: F gira el tablero`, flipped === 1);
  await page.waitForTimeout(250);
  const coordsBlack = await coordProblems(page, 'black');
  check(`${vp.name}: coordenadas en su casilla y legibles (negras abajo)`, coordsBlack.length === 0, coordsBlack.join(', '));
  await page.keyboard.press('f');
  await page.waitForTimeout(250);
  const coordsWhite = await coordProblems(page, 'white');
  check(`${vp.name}: coordenadas en su casilla y legibles (blancas abajo)`, coordsWhite.length === 0, coordsWhite.join(', '));

  // FEN con coronación
  await page.getByRole('button', { name: /Nueva partida/ }).click();
  await page.getByRole('tab', { name: /FEN/ }).click();
  await page.locator('input.input--mono').fill('8/P7/8/8/8/8/7k/K7');
  await page.getByRole('button', { name: 'Analizar posición' }).click();
  await page.waitForSelector('cg-board piece');
  await clickMove(page, 'a7', 'a8');
  const dialog = await page.locator('.promotion').count();
  check(`${vp.name}: abre selector de coronación`, dialog === 1);
  await page.screenshot({ path: shot(`${vp.name}-4-coronacion`) });
  await page.getByRole('button', { name: 'Caballo' }).click();
  const promoted = await page.locator('.moves__move').allTextContents();
  check(`${vp.name}: corona a caballo`, promoted.join(',') === 'a8=N', promoted.join(','));

  // FEN inválido
  await page.getByRole('button', { name: /Nueva partida/ }).click();
  await page.getByRole('tab', { name: /FEN/ }).click();
  await page.locator('input.input--mono').fill('8/8/8/8/8/8/8/8');
  await page.getByRole('button', { name: 'Analizar posición' }).click();
  const fenErr = await page.locator('.error').textContent();
  check(`${vp.name}: error de FEN legible`, /un rey de cada color/.test(fenErr), fenErr);

  // Varias partidas
  await page.getByRole('tab', { name: 'PGN' }).click();
  const multi = `[White "Ana"]\n[Black "Beto"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0\n\n[White "Caro"]\n[Black "Dani"]\n[Result "*"]\n\n1. d4 d5 2. Ke3 *\n`;
  await page.locator('textarea').fill(multi);
  await page.getByRole('button', { name: 'Cargar PGN' }).click();
  await page.waitForSelector('.game-row');
  check(`${vp.name}: lista con 2 partidas`, (await page.locator('.game-row').count()) === 2);
  await page.screenshot({ path: shot(`${vp.name}-5-lista`) });
  await page.locator('.game-row').nth(1).click();
  const listErr = await page.locator('.list .error').textContent();
  check(`${vp.name}: error de jugada ilegal en la lista`, /ilegal/.test(listErr), listErr);
  await page.locator('.game-row').nth(0).click();
  await page.waitForSelector('cg-board piece');
  await page.getByRole('button', { name: /Volver/ }).click();
  check(`${vp.name}: botón volver a la lista`, (await page.locator('.game-row').count()) === 2);

  // Sin desborde horizontal
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${vp.name}: sin scroll horizontal`, overflow <= 0, String(overflow));

  check(`${vp.name}: sin errores en consola`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}

await browser.close();
console.log(results.join('\n'));
