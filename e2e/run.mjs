// Corre las pruebas en navegador de las 5 etapas contra una app ya servida.
//
//   npm run build && npm run preview      (en otra terminal)
//   npm run e2e                           (o: node e2e/run.mjs http://localhost:4173/)
//
// Usa Chrome instalado (CHROME_PATH para cambiar la ruta). La etapa 3 hace
// unas pocas requests reales a la API pública de Chess.com; Lichess se simula
// (no se le manda nada: rechaza navegadores automatizados).
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const url = process.argv[2] ?? 'http://localhost:4173/';
const dir = fileURLToPath(new URL('.', import.meta.url));
let failed = 0;
for (const stage of ['stage1', 'stage2', 'stage3', 'stage4', 'stage5']) {
  const run = spawnSync(process.execPath, [`${dir}${stage}.mjs`, url, 'e2e'], { encoding: 'utf8', timeout: 600_000 });
  const out = (run.stdout ?? '') + (run.stderr ?? '');
  const ok = (out.match(/^OK/gm) ?? []).length;
  const fail = (out.match(/^FAIL/gm) ?? []).length + (run.status === 0 ? 0 : 1);
  failed += fail;
  console.log(`${stage}: ${ok} OK, ${fail} con problemas`);
  if (fail) console.log(out.split('\n').filter((l) => /^FAIL|Error/.test(l)).slice(0, 8).join('\n'));
}
process.exit(failed ? 1 : 0);
