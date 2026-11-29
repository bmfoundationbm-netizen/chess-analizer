// Descarga sets de piezas con licencia compatible con GPL-3.0 desde el
// repositorio de Lichess (lila/public/piece) a public/pieces/<set>/.
// Las licencias están en lila/COPYING.md; acá se repiten en LICENSES.md.
//
//   node scripts/fetch-pieces.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PIECE_SETS = [
  { id: 'cburnett', author: 'Colin M.L. Burnett', license: 'GPLv2+', url: 'https://en.wikipedia.org/wiki/User:Cburnett' },
  { id: 'merida', author: 'Armando Hernandez Marroquin', license: 'GPLv2+', url: 'https://github.com/lichess-org/lila/blob/master/COPYING.md' },
  { id: 'chessnut', author: 'Alexis Luengas', license: 'Apache-2.0', url: 'https://github.com/LexLuengas/chessnut-pieces' },
  { id: 'mpchess', author: 'Maxime Chupin', license: 'GPLv3+', url: 'https://github.com/chupinmaxime' },
  { id: 'fantasy', author: 'Maurizio Monge', license: 'MIT', url: 'https://github.com/maurimo/chess-art' },
  { id: 'celtic', author: 'Maurizio Monge', license: 'MIT', url: 'https://github.com/maurimo/chess-art' },
  { id: 'spatial', author: 'Maurizio Monge', license: 'MIT', url: 'https://github.com/maurimo/chess-art' },
  { id: 'rhosgfx', author: 'RhosGFX', license: 'CC0-1.0', url: 'https://rhosgfx.itch.io/' },
  { id: 'shapes', author: 'flugsio', license: 'CC BY-SA 4.0', url: 'https://github.com/flugsio/chess_shapes' },
  { id: 'kiwen-suwi', author: 'neverRare', license: 'CC BY 4.0', url: 'https://github.com/neverRare' },
  { id: 'totoy', author: 'Kosal Sen', license: 'CC BY 4.0', url: 'https://github.com/lichess-org/lila' },
  { id: 'papercut', author: 'Nikolay Anzarov', license: 'CC BY 4.0', url: 'https://nikoichu.itch.io/' },
];

const PIECES = ['K', 'Q', 'R', 'B', 'N', 'P'].flatMap((p) => [`w${p}`, `b${p}`]);
const BASE = 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/';

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'pieces');
  let bytes = 0;
  for (const set of PIECE_SETS) {
    mkdirSync(join(root, set.id), { recursive: true });
    for (const piece of PIECES) {
      const res = await fetch(`${BASE}${set.id}/${piece}.svg`);
      if (!res.ok) throw new Error(`${set.id}/${piece}: HTTP ${res.status}`);
      const svg = await res.text();
      if (!svg.includes('<svg')) throw new Error(`${set.id}/${piece}: no es SVG`);
      writeFileSync(join(root, set.id, `${piece}.svg`), svg);
      bytes += svg.length;
    }
    console.log(`${set.id} ✓`);
  }
  const lines = [
    '# Licencias de los sets de piezas',
    '',
    'Copiados de [lila/public/piece](https://github.com/lichess-org/lila/tree/master/public/piece).',
    'Licencias según [lila/COPYING.md](https://github.com/lichess-org/lila/blob/master/COPYING.md).',
    '',
    '| Set | Autor | Licencia |',
    '| --- | --- | --- |',
    ...PIECE_SETS.map((s) => `| ${s.id} | [${s.author}](${s.url}) | ${s.license} |`),
    '',
  ];
  writeFileSync(join(root, 'LICENSES.md'), lines.join('\n'));
  console.log(`Total: ${(bytes / 1024).toFixed(0)} KB`);
}
