// Genera src/data/openings.json a partir de lichess-org/chess-openings (CC0-1.0).
//
//   node scripts/build-openings.mjs            (descarga los TSV de GitHub)
//   node scripts/build-openings.mjs carpeta/   (usa a.tsv … e.tsv de una carpeta)
//
// Salida: { names: [[eco, nombre], …], positions: { "<FEN sin contadores>": índice | -1 } }
// Cada posición de cada línea con nombre es «libro»; si la posición tiene nombre
// propio se guarda el índice del nombre, si no, -1.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Chess } from 'chess.js';

const FILES = ['a', 'b', 'c', 'd', 'e'];
const BASE = 'https://raw.githubusercontent.com/lichess-org/chess-openings/master/';
const dir = process.argv[2];

async function load(name) {
  if (dir) return readFileSync(join(dir, `${name}.tsv`), 'utf8');
  const res = await fetch(BASE + `${name}.tsv`);
  if (!res.ok) throw new Error(`${name}.tsv: HTTP ${res.status}`);
  return res.text();
}

const key = (fen) => fen.split(' ').slice(0, 4).join(' ');
const names = [];
const positions = {};
let lines = 0;

for (const file of FILES) {
  const text = await load(file);
  for (const row of text.split('\n').slice(1)) {
    if (!row.trim()) continue;
    const [eco, name, pgn] = row.split('\t');
    const chess = new Chess();
    chess.loadPgn(pgn);
    const history = chess.history({ verbose: true });
    history.forEach((m, i) => {
      const k = key(m.after);
      if (i === history.length - 1) {
        // La posición final de la línea lleva el nombre (el primero que aparece gana).
        if (positions[k] === undefined || positions[k] === -1) {
          names.push([eco, name]);
          positions[k] = names.length - 1;
        }
      } else if (positions[k] === undefined) {
        positions[k] = -1;
      }
    });
    lines++;
  }
}

const out = new URL('../src/data/openings.json', import.meta.url);
writeFileSync(out, JSON.stringify({ source: 'lichess-org/chess-openings (CC0-1.0)', names, positions }));
console.log(`${lines} líneas, ${names.length} nombres, ${Object.keys(positions).length} posiciones`);
