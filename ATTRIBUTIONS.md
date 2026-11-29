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
| Piezas «cburnett» (incluidas en chessground y en `public/pieces/cburnett`) | [Colin M.L. Burnett](https://en.wikipedia.org/wiki/User:Cburnett) | [GPLv2+](https://www.gnu.org/licenses/gpl-2.0.txt) |
| Piezas «merida» | Armando Hernandez Marroquin | GPLv2+ |
| Piezas «chessnut» | [Alexis Luengas](https://github.com/LexLuengas/chessnut-pieces) | Apache-2.0 |
| Piezas «mpchess» | [Maxime Chupin](https://github.com/chupinmaxime) | GPLv3+ |
| Piezas «fantasy», «celtic» y «spatial» | [Maurizio Monge](https://github.com/maurimo/chess-art) | MIT |
| Piezas «rhosgfx» | [RhosGFX](https://rhosgfx.itch.io/) | CC0-1.0 |
| Piezas «shapes» | [flugsio](https://github.com/flugsio/chess_shapes) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Piezas «kiwen-suwi» | [neverRare](https://github.com/neverRare) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Piezas «totoy» | Kosal Sen | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Piezas «papercut» | [Nikolay Anzarov](https://nikoichu.itch.io/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

Los sets de piezas se copiaron sin cambios de
[lila/public/piece](https://github.com/lichess-org/lila/tree/master/public/piece)
(`npm run pieces`); las licencias son las que figuran en
[lila/COPYING.md](https://github.com/lichess-org/lila/blob/master/COPYING.md) y
se repiten en `public/pieces/LICENSES.md`. Solo se incluyeron sets con licencia
compatible con GPL-3.0: ninguno «no comercial» ni AGPL.

Los colores de los temas y de los tableros son propios. Los sonidos se generan
con WebAudio en el momento (no hay archivos de audio).

Los íconos de la interfaz, los de clasificación y el logo son propios de este
proyecto (GPL-3.0-or-later). No se usan íconos, logos ni imágenes de Chess.com.

## Fórmulas

Las fórmulas de win% y de precisión siguen el código abierto de
[Lichess](https://github.com/lichess-org/lila) (AGPL-3.0),
[scalachess](https://github.com/lichess-org/scalachess) y
[scalalib](https://github.com/lichess-org/scalalib) (MIT). Se reimplementaron a
partir de la matemática, sin copiar código.
