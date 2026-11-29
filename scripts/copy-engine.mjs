// Copia los motores de Stockfish (paquete npm `stockfish`, GPL-3.0) a public/engine/
// para que Vite los sirva tal cual. Se corre solo antes de `dev` y `build`.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve('stockfish/package.json'));
const { version } = require('stockfish/package.json');
const major = version.split('.')[0];
const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'engine');
mkdirSync(outDir, { recursive: true });

// lite-single: cualquier hosting. lite: multi-hilo, necesita cross-origin isolation.
const flavors = ['lite-single', 'lite'];
for (const flavor of flavors) {
  for (const ext of ['js', 'wasm']) {
    const from = join(pkgDir, 'bin', `stockfish-${major}-${flavor}.${ext}`);
    const to = join(outDir, `stockfish-${flavor}.${ext}`);
    if (!existsSync(from)) throw new Error(`No encuentro ${from}`);
    copyFileSync(from, to);
  }
}
copyFileSync(join(pkgDir, 'Copying.txt'), join(outDir, 'COPYING.txt'));

// La licencia y las atribuciones también se publican junto a la app.
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
copyFileSync(join(root, 'LICENSE'), join(root, 'public', 'LICENSE.txt'));
copyFileSync(join(root, 'ATTRIBUTIONS.md'), join(root, 'public', 'ATTRIBUTIONS.md'));
console.log(`Stockfish ${version} copiado a public/engine/`);
