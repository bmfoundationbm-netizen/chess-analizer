# Chess Analizer

Análisis de partidas de ajedrez gratis y 100 % en el navegador: sin servidor, sin
cuentas y sin costo. Las partidas se procesan en tu dispositivo.

> Estado: **etapa 1 de 5** (base, tablero, PGN y FEN). El motor, las APIs de
> Chess.com y Lichess, los temas y la PWA llegan en las etapas siguientes.

## Qué hace hoy

- Pegar o subir un PGN, con una o varias partidas. Si hay varias, aparece una
  lista con buscador para elegir una.
- Pegar un FEN para estudiar una posición y jugar movimientos desde ahí.
- Navegar con botones o con el teclado (← → para moverse, ↑ ↓ para ir al
  principio o al final, F para girar el tablero).
- Jugar otra jugada en cualquier punto de una partida abre una variante; se sale
  con «Volver a la partida».
- Relojes de la partida si el PGN trae marcas `[%clk]` (Chess.com y Lichess las
  incluyen).
- Copiar el FEN o el PGN de lo que se está viendo.

## Cómo correrlo

Hace falta Node.js 20 o más nuevo.

```bash
npm install
npm run dev        # servidor de desarrollo en http://localhost:5173
npm test           # tests unitarios (Vitest)
npm run build      # compila a dist/
npm run preview    # sirve dist/ en http://localhost:4173
```

## Estructura

```
src/
  chess/        reglas, PGN y FEN (sobre chess.js), sin React
  state/        estado global (zustand): partida, jugada actual, variante
  components/   interfaz: tablero (chessground), lista de jugadas, carga
  i18n/         textos en español (es.ts) y en inglés (en.ts)
  styles/       CSS con variables, mobile first
```

## Licencia

Chess Analizer es software libre bajo la **GNU General Public License v3.0 o
posterior** (ver [LICENSE](LICENSE)). Usa Stockfish y chessground, que son
GPL-3.0, así que cualquier versión que distribuyas tiene que seguir siendo GPL
y publicar su código.

Las atribuciones de terceros están en [ATTRIBUTIONS.md](ATTRIBUTIONS.md).
Chess Analizer no está afiliado a Chess.com ni a Lichess.
