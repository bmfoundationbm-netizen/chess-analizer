// Prueba de la etapa 4 (temas y personalización).
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const APP = process.argv[2] ?? 'http://localhost:4173/';
const TAG = process.argv[3] ?? 'mt';
const shot = (name) => fileURLToPath(new URL(`./shots/${TAG}-s4-${name}.png`, import.meta.url));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const results = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'OK  ' : 'FAIL'} [${TAG}] ${name}${extra ? ' — ' + extra : ''}`);

const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('dialog', (d) => d.accept());
const cssVar = (name) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);

await page.goto(APP);
await page.evaluate(() => localStorage.clear());
await page.reload();

await page.getByRole('button', { name: 'Configuración', exact: true }).click();
await page.waitForSelector('.settings');
const cards = await page.locator('.theme-card').count();
check('5 temas incluidos', cards === 5, String(cards));
await page.screenshot({ path: shot('1-oscuro') });

// Tema claro
await page.locator('.theme-card', { hasText: 'Claro' }).click();
check('tema claro aplica variables', (await cssVar('--bg')) === '#f4f2ee', await cssVar('--bg'));
check('color-scheme claro', (await cssVar('color-scheme')) === 'light');
await page.screenshot({ path: shot('2-claro') });

// Editar un color de un tema incluido → crea copia propia
await page.getByLabel('Acento', { exact: true }).fill('#ff0066');
check('editar crea «Claro (personalizado)»', (await page.locator('.theme-card', { hasText: 'Claro (personalizado)' }).count()) === 1);
check('acento nuevo aplicado', (await cssVar('--accent')) === '#ff0066', await cssVar('--accent'));

// Preset de tablero
await page.locator('.preset', { hasText: 'Laguna' }).click();
check('preset de tablero', (await cssVar('--sq-dark')) === '#5f8f8a', await cssVar('--sq-dark'));

// Color de una clasificación
await page.locator('.color-field', { hasText: 'Error grave' }).locator('input').fill('#00ff00');
check('color de clasificación editable', (await cssVar('--cls-blunder')) === '#00ff00');

// Flecha
await page.getByLabel('Flecha: la mejor').fill('#123456');
const arrowStroke = await page.locator('.settings__preview .cg-shapes [stroke="#123456"], .settings__preview .cg-shapes [fill="#123456"]').count();
check('color de flecha en el tablero', arrowStroke > 0, String(arrowStroke));

// Set de piezas
const pieceReq = page.waitForResponse((r) => r.url().includes('/pieces/merida/') && r.status() === 200, { timeout: 10000 }).then(() => true, () => false);
await page.locator('.piece-card', { hasText: 'Mérida' }).click();
const pieceCss = await page.evaluate(() => document.getElementById('piece-set')?.textContent ?? '');
check('set de piezas Mérida', /pieces\/merida\/wK\.svg/.test(pieceCss));
check('las piezas cargan', await pieceReq);
await page.screenshot({ path: shot('3-personalizado') });

// Tamaño del tablero
await page.locator('input[type="range"]').fill('80');
check('tamaño del tablero', (await cssVar('--board-scale')) === '0.8', await cssVar('--board-scale'));

// Exportar
const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar JSON' }).click()]);
const exported = JSON.parse(readFileSync(await dl.path(), 'utf8'));
check('exportar JSON', exported.app === 'chess-analizer' && exported.theme.ui.accent === '#ff0066', dl.suggestedFilename());

// Importar (pegado)
await page.locator('details.token summary', { hasText: 'Pegar' }).click();
await page.locator('details.token textarea').fill(JSON.stringify(exported));
await page.getByRole('button', { name: 'Importar', exact: true }).click();
check('importar JSON pegado', (await page.locator('.theme-card', { hasText: 'Claro (personalizado) (2)' }).count()) === 1);
await page.locator('details.token textarea').fill('{ roto');
await page.getByRole('button', { name: 'Importar', exact: true }).click();
check('importar JSON inválido avisa', /no es un JSON válido/.test(await page.locator('.toast').textContent()));

// Guardar como tema nuevo con nombre
await page.getByLabel('Nombre del tema nuevo').fill('Mi tema nocturno');
await page.getByRole('button', { name: 'Guardar como tema nuevo' }).click();
check('guardar con nombre', (await page.locator('.theme-card', { hasText: 'Mi tema nocturno' }).count()) === 1);

// Borrar
await page.getByRole('button', { name: 'Borrar este tema' }).click();
check('borrar tema propio', (await page.locator('.theme-card', { hasText: 'Mi tema nocturno' }).count()) === 0);

// Persistencia
await page.locator('.theme-card', { hasText: 'Claro (personalizado)' }).first().click();
await page.reload();
check('persiste el tema al recargar', (await cssVar('--accent')) === '#ff0066');
check('persiste el set de piezas', /merida/.test(await page.evaluate(() => document.getElementById('piece-set')?.textContent ?? '')));

// Sonido: probar no rompe nada
await page.getByRole('button', { name: 'Configuración', exact: true }).click();
await page.getByRole('button', { name: /Captura/ }).click();
await page.getByLabel('Sonidos al mover').uncheck();
check('apagar sonidos', (await page.evaluate(() => JSON.parse(localStorage.getItem('ca.settings')).sound)) === false);

// Idioma
await page.getByLabel('Idioma').selectOption('en');
await page.getByRole('button', { name: 'Settings', exact: true }).click();
check('cambia a inglés', (await page.locator('.card__title').first().textContent()) === 'Load a game');
await page.getByRole('button', { name: 'Settings', exact: true }).click();
await page.getByLabel('Language').selectOption('es');

// Volver al tablero con el tema aplicado
await page.getByRole('button', { name: 'Configuración', exact: true }).click();
await page.getByRole('button', { name: /partida de ejemplo/i }).click();
await page.waitForSelector('cg-board piece');
await page.keyboard.press('End');
await page.screenshot({ path: shot('4-tablero') });
const pieceBg = await page.evaluate(() => getComputedStyle(document.querySelector('cg-board piece')).backgroundImage);
check('el tablero usa el set elegido', /merida/.test(pieceBg), pieceBg.slice(0, 80));

// Celular
await page.setViewportSize({ width: 390, height: 844 });
await page.getByRole('button', { name: 'Configuración', exact: true }).click();
await page.screenshot({ path: shot('5-movil') });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check('celular sin scroll horizontal', overflow <= 0, String(overflow));

check('sin errores en consola', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(results.join('\n'));
