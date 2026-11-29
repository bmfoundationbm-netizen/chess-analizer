# Atribuciones

Chess Analizer se distribuye bajo GPL-3.0-or-later y usa estos componentes de
terceros. Gracias a sus autores.

## Código

| Componente | Autor | Licencia |
| --- | --- | --- |
| [Stockfish](https://stockfishchess.org) 19 (motor) | Los desarrolladores de Stockfish | GPL-3.0 |
| [stockfish.js](https://github.com/nmrugg/stockfish.js) (compilación a WebAssembly, paquete npm `stockfish`) | Nathan Rugg y colaboradores; red *lite* de sscg13 | GPL-3.0 |
| [chessground](https://github.com/lichess-org/chessground) (tablero) | Thibault Duplessis y colaboradores de Lichess | GPL-3.0-or-later |
| [chess.js](https://github.com/jhlywa/chess.js) (reglas, PGN, FEN) | Jeff Hlywa | BSD-2-Clause |
| [React](https://react.dev) | Meta Platforms, Inc. y colaboradores | MIT |
| [zustand](https://github.com/pmndrs/zustand) | Paul Henschel y colaboradores | MIT |
| [idb](https://github.com/jakearchibald/idb) | Jake Archibald | ISC |

El texto de la licencia de Stockfish se copia junto al motor
(`engine/COPYING.txt`).

## Datos

| Recurso | Autor | Licencia |
| --- | --- | --- |
| [chess-openings](https://github.com/lichess-org/chess-openings) (nombres y líneas de aperturas, `src/data/openings.json`) | Colaboradores de Lichess | CC0-1.0 |

## Imágenes

| Recurso | Autor | Licencia |
| --- | --- | --- |
| Piezas «cburnett» (incluidas en chessground) | [Colin M.L. Burnett](https://en.wikipedia.org/wiki/User:Cburnett) | [GPLv2+](https://www.gnu.org/licenses/gpl-2.0.txt) |

Los íconos de la interfaz, los de clasificación y el logo son propios de este
proyecto (GPL-3.0-or-later). No se usan íconos, logos ni imágenes de Chess.com.

## Fórmulas

Las fórmulas de win% y de precisión siguen el código abierto de
[Lichess](https://github.com/lichess-org/lila) (AGPL-3.0),
[scalachess](https://github.com/lichess-org/scalachess) y
[scalalib](https://github.com/lichess-org/scalalib) (MIT). Se reimplementaron a
partir de la matemática, sin copiar código.
