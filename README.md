# Chess Analizer

Análisis de partidas de ajedrez gratis y 100 % en el navegador: sin servidor, sin
cuentas y sin costo. Las partidas se procesan en tu dispositivo con Stockfish
compilado a WebAssembly.

Es una **PWA**: se puede instalar en el celular o la compu y, una vez
cargada, funciona sin conexión (salvo la descarga de partidas de Chess.com y
Lichess).

## Qué hace

- Pegar o subir un PGN, con una o varias partidas (si hay varias, aparece una
  lista con buscador).
- Traer las partidas de un usuario de **Chess.com** o **Lichess**, con filtros
  por ritmo, fecha, resultado y color.
- Pegar un FEN para estudiar una posición: el motor muestra las 3 mejores
  líneas y se puede jugar desde ahí (tocar una línea la juega).
- **Revisión de la partida** con Stockfish 19: tres profundidades (rápido 12,
  normal 18, profundo 24), barra de progreso y botón para cancelar. Lo ya
  calculado queda guardado en el navegador (IndexedDB) y una partida analizada
  vuelve a abrir al instante.
- Clasificación de cada jugada, precisión de los dos jugadores al estilo
  Lichess, conteo por categoría, gráfico de evaluación (se toca o arrastra para
  ir a una jugada), barra de evaluación, jugadas críticas, flecha con la mejor
  jugada y el ícono de la clasificación sobre la casilla.
- Variantes: jugar otra cosa en cualquier punto abre una variante, y el motor la
  analiza en vivo.
- **Temas**: cinco incluidos (Oscuro, Claro, Medianoche, Bosque, Alto
  contraste), editor de colores (interfaz, casillas, resaltados, flechas,
  barra de evaluación y cada clasificación), 8 colores de tablero, 12 sets de
  piezas con licencia abierta, tamaño del tablero, sonidos y idioma. Los temas
  propios se guardan con nombre y se exportan o importan como JSON.
- **Reintentar jugada**: en una imprecisión o un error, volvés a esa posición
  y buscás algo mejor; la app te dice si lo encontraste (y te muestra la
  solución si la pedís).
- **Rating estimado** a partir de la precisión (muy aproximado, ver abajo).
- Navegación con botones o teclado (← → para moverse, ↑ ↓ para ir al
  principio o al final, F para girar el tablero).
- Interfaz en español, con estructura para traducir (`src/i18n/`; el inglés
  está a medias).

## Cómo correrlo

Hace falta [Node.js](https://nodejs.org) 22.12 o más nuevo.

```bash
npm install
npm run dev        # servidor de desarrollo en http://localhost:5173
npm test           # tests unitarios (Vitest)
npm run build      # compila a dist/ (chequea tipos antes)
npm run preview    # sirve dist/ en http://localhost:4173, con el service worker
```

`npm run dev`, `build` y `preview` copian primero el motor desde
`node_modules/stockfish` a `public/engine/`, y la licencia y las atribuciones
a `public/` (esas copias no se versionan). El service worker solo existe en el
build: para probar la PWA o el modo sin conexión, usá `npm run build` y
`npm run preview`.

Para probarlo en el celular en la misma red: `npm run dev -- --host` y entrá a
la IP de la compu, puerto 5173.

Otros scripts: `npm run openings` regenera las aperturas y `npm run pieces`
vuelve a bajar los sets de piezas.

## Publicarlo gratis

El resultado de `npm run build` (la carpeta `dist/`) es un sitio estático: se
puede subir a cualquier hosting. Las rutas son relativas, así que funciona
tanto en la raíz de un dominio como en una subcarpeta.

> **Licencia:** si publicás la app, la GPL te pide ofrecer el código fuente.
> La pantalla de configuración tiene un enlace «Código fuente» que apunta a la
> variable `VITE_SOURCE_URL` (por defecto, este repositorio). Si el repo es
> privado, hacelo público o cambiá esa URL por una donde se pueda bajar el código.

### Cloudflare Pages (recomendado)

Es gratis también con repos privados y respeta el archivo `public/_headers`,
que activa el **motor multi-hilo** (2 a 4 veces más rápido).

1. En [dash.cloudflare.com](https://dash.cloudflare.com) → *Workers & Pages* →
   *Create* → *Pages* → *Connect to Git* y elegí el repositorio.
2. *Framework preset*: ninguno. *Build command*: `npm run build`.
   *Build output directory*: `dist`.
3. En *Environment variables* agregá `NODE_VERSION` = `24` (y, si querés,
   `VITE_SOURCE_URL` con la URL pública del código).
4. *Save and Deploy*. Cada push a `main` vuelve a publicar.

Para comprobarlo: abrí una partida en la app publicada y mirá el panel de
análisis; tiene que decir «Stockfish 19 lite · N hilos» (con un hilo dice
«1 hilo»).

### GitHub Pages

Es gratis en repos **públicos** (en privados necesita un plan pago). GitHub
Pages no deja configurar headers, así que el motor corre con un hilo.

1. *Settings* → *Pages* → *Source*: **GitHub Actions**.
2. *Actions* → **Deploy a GitHub Pages** → *Run workflow*
   (`.github/workflows/deploy-pages.yml`).
3. La app queda en `https://<usuario>.github.io/<repo>/`.

### Integración continua

`.github/workflows/ci.yml` corre los tests y el build en cada push a `main` y
en cada pull request (en repos privados usa minutos del plan gratuito de
GitHub Actions; tarda 1 a 2 minutos).

## El motor

Se usa el paquete npm [`stockfish`](https://github.com/nmrugg/stockfish.js)
(Stockfish 19, GPL-3.0), en su versión *lite* (≈ 1,8 MB), dentro de un Web
Worker: la interfaz nunca se bloquea.

- **Un hilo** (`stockfish-lite-single`): funciona en cualquier hosting.
- **Varios hilos** (`stockfish-lite`): se usa solo si la página está
  *cross-origin isolated* (`crossOriginIsolated === true`), que requiere que el
  servidor mande `Cross-Origin-Opener-Policy: same-origin` y
  `Cross-Origin-Embedder-Policy: require-corp`. El servidor de desarrollo, el
  de `preview` y Cloudflare Pages (archivo `public/_headers`) los mandan.
  GitHub Pages no deja configurar headers, así que ahí corre con un hilo.

Cada modo tiene, además de la profundidad, un tope de tiempo por posición
(1,5 s, 4 s y 15 s): en una PC casi nunca corta antes de llegar a la
profundidad, pero en un celular evita esperas de varios minutos. Se cambia en
`src/analysis/config.ts` (`timeCapsMs`, 0 = sin tope).

## Temas y personalización

Todo está en la pantalla de configuración (el engranaje de arriba a la
derecha) y se guarda en `localStorage` del navegador.

- Los colores son **variables CSS** (`--bg`, `--accent`, `--sq-light`,
  `--cls-blunder`, …) que se escriben en `<html>`; ver `src/theme/apply.ts`.
- Al cambiar un color de un tema incluido se crea una copia propia
  («Oscuro (personalizado)») y se edita esa: los incluidos no se pisan.
- **Exportar/importar**: un tema es un JSON como este (los colores que falten
  se completan con el tema base y todo lo que no sea un color `#rrggbb` se
  ignora):

  ```json
  {
    "app": "chess-analizer",
    "version": 1,
    "theme": {
      "name": "Mi tema",
      "ui": { "scheme": "dark", "bg": "#15171c", "accent": "#e3a33b", "…": "…" },
      "board": { "light": "#dcd3c1", "dark": "#8b7660", "lastMove": "#e3a33b", "…": "…" },
      "arrows": { "best": "#3fae5d", "engine": "#3d7fd6" },
      "eval": { "white": "#f1eee6", "black": "#2e3038" },
      "classes": { "brilliant": "#1fb5c4", "blunder": "#e0473b", "…": "…" }
    }
  }
  ```
- Los sets de piezas están en `public/pieces/` (se bajan con
  `npm run pieces`); sus licencias, en `ATTRIBUTIONS.md`.

## Chess.com y Lichess

Las dos APIs se llaman directo desde el navegador (las dos responden con
`Access-Control-Allow-Origin: *`, verificado). Todas las requests de la app
pasan por una cola única: **nunca hay dos a la vez**. Ante errores de red o
5xx se reintenta con espera creciente (1 s, 2 s, 4 s); ante un **429** se
espera lo que diga `Retry-After` o, como mínimo, 5 s en Chess.com y **60 s en
Lichess** (lo que pide su documentación), mostrando la cuenta en pantalla.

- **Chess.com** (API pública, sin clave):
  `GET https://api.chess.com/pub/player/{usuario}/games/archives` y después
  cada mes `…/games/{AAAA}/{MM}`, del más nuevo al más viejo, hasta los meses
  elegidos. No hay límite si las requests van de a una. Solo se listan
  partidas de ajedrez clásico (no 960 ni otras variantes).
- **Lichess**:
  `GET https://lichess.org/api/games/user/{usuario}` con
  `Accept: application/x-ndjson`, `max`, `since`, `perfType`,
  `pgnInJson=true` y `clocks=true`. La respuesta se lee como stream: la lista
  se va llenando mientras llega. Sin token baja unas 20–25 partidas por
  segundo.
  - **Token opcional** (para partidas privadas y bajar más rápido): se crea en
    `lichess.org/account/oauth/token` sin permisos especiales y se guarda
    **solo en `localStorage`** de ese navegador; hay un botón para olvidarlo.
  - Lichess responde 404 a lo que parece un robot (por ejemplo un navegador
    automatizado). Si pasa, la app consulta `/api/user/{usuario}` y, si el
    usuario existe, lo explica en vez de decir que no existe.

Los clientes están en `src/api/` y se prueban con respuestas simuladas
(`src/api/api.test.ts`): 404, 401, 429 con espera, errores de red, NDJSON que
llega cortado en pedazos y que nunca haya dos requests en paralelo.

## Tests

`npm test` corre más de 130 tests unitarios con Vitest:

- **Clasificación** (`src/analysis/classify.test.ts`): cada umbral, mate como
  extremo, libro, Genial, Brillante (incluidos los sacrificios de Morphy), y una
  revisión completa con evaluaciones simuladas.
- **Precisión** (`src/analysis/accuracy.test.ts`): los mismos casos de prueba
  que usa Lichess.
- **PGN y FEN** (`src/chess/*.test.ts`): varias partidas, comentarios,
  variantes, relojes, coronaciones, posiciones imposibles.
- **Motor** (`src/engine/engine.test.ts`): protocolo UCI, cola, cancelación,
  caché y una integración con el Stockfish WASM real corriendo en Node.
- **APIs** (`src/api/api.test.ts`): Chess.com y Lichess con respuestas simuladas.
- **Temas, sonidos, reintentar y rating** (`src/theme`, `src/analysis`).

Además hay pruebas en un navegador real (`e2e/`, con Playwright y el Chrome
instalado; `CHROME_PATH` cambia la ruta), una por etapa: carga de PGN/FEN,
análisis con el motor, Chess.com y Lichess, temas, PWA sin conexión y
reintentar jugada.

```bash
npm run build && npm run preview   # en una terminal
npm run e2e                        # en otra
```

La etapa 3 hace unas pocas requests reales a la API pública de Chess.com. A
Lichess no se le manda nada: sus respuestas se simulan en el navegador, porque
Lichess rechaza a los navegadores automatizados y eso se respeta.

## PWA y modo sin conexión

- `vite-plugin-pwa` genera el manifest y un service worker que deja en caché
  todo lo necesario para analizar sin conexión: la app, los dos motores
  (≈ 3,5 MB), las piezas y las aperturas (≈ 5 MB en total).
- Cuando hay una versión nueva aparece un aviso con «Actualizar».
- El botón «Instalar» aparece en los navegadores que lo permiten (Chrome,
  Edge, Android). En iPhone o iPad: botón Compartir → «Agregar a inicio».
- Los íconos son propios (`public/icons/`, fuente en SVG).

## Cómo se clasifican las jugadas

Todos los parámetros están en [`src/analysis/config.ts`](src/analysis/config.ts).
No va a coincidir 100 % con Chess.com (su método no es público), y está bien.

### Win% y pérdida

Para cada posición el motor calcula las 2 mejores jugadas (MultiPV 2). La
evaluación se pasa a probabilidad de ganar con la curva de Lichess:

```
win% = 50 + 50 · (2 / (1 + e^(−0.00368208 · cp)) − 1)      cp limitado a ±1000
```

Para **clasificar**, el mate cuenta como extremo (100 % o 0 %): perder un mate
forzado se castiga aunque la posición siga ganada.

La **pérdida** de una jugada es el win% de la mejor jugada menos el win% de la
jugada hecha, siempre desde el punto de vista de quien mueve. Si la jugada
estaba entre las líneas del motor se usa la evaluación de esa línea (misma
búsqueda, más coherente); si no, la de la posición siguiente.

| Categoría | Pérdida de win% |
| --- | --- |
| Mejor | es la jugada del motor (o pierde ≤ 0,2, ruido de profundidad) |
| Excelente | ≤ 2 |
| Buena | ≤ 5 |
| Imprecisión | ≤ 10 |
| Error | ≤ 20 |
| Error grave | > 20 |

Una jugada con una sola opción legal es «Mejor» y nada más.

### Libro

Las jugadas seguidas desde la posición inicial que llegan a posiciones de la
base [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings)
(CC0) son «Libro». Se toman todas las posiciones intermedias de las ~3900
líneas con nombre. El archivo se genera con `npm run openings`.

### Genial

La jugada tiene que ser la mejor y además cumplir una de estas condiciones:

- **Única buena:** la segunda mejor pierde al menos 15 puntos de win% y no
  deja la posición ganada (≤ 67 %).
- **Cambia el resultado:** con la segunda mejor la posición pasaba a otra
  categoría peor (perdida < 33 %, igualada, ganada > 67 %): es la jugada que
  pasa de perdida a igualada o de igualada a ganada. Diferencia mínima: 8.

No cuentan las recapturas obvias (capturar en la casilla donde el rival
acaba de capturar), las posiciones con menos de 3 jugadas legales, dar mate
en una, ni si después de la jugada quien mueve queda por debajo de 30 %.

### Brillante

- La jugada es la mejor o pierde como mucho 2 puntos.
- Hay un **sacrificio real de pieza**, detectado de dos maneras:
  1. Siguiendo la línea del motor (hasta 8 medias jugadas): el rival captura
     una pieza (no un peón), quien movió llega a estar 2 peones o más abajo
     respecto de antes de mover, y después de su respuesta sigue al menos 1
     peón abajo (si lo recupera todo, fue un cambio). Así entra también
     «caballo por dos peones».
  2. Pieza ofrecida: la pieza que se movió queda colgada según un intercambio
     estático (SEE) aunque la línea del motor no la tome.
- **No estaba ya ganada:** si la mejor alternativa (sin el sacrificio) ya daba
  90 % o más, no cuenta.
- **No queda perdida:** después de la jugada quien mueve tiene al menos 50 %.

En la partida de la ópera de Morphy salen brillantes 10. Cxb5, 13. Txd7 y
16. Db8+.

### Reintentar jugada

Se ofrece en imprecisiones, errores y errores graves. Cada intento se juzga
primero con las 2 líneas que el motor ya calculó para esa posición; si la
jugada no estaba entre ellas, el motor la evalúa con una búsqueda corta
(profundidad 14 como máximo). «La mejor» si no pierde nada, «está bien» si
pierde hasta 5 puntos de win%, y si no, «no mejora». Los intentos no
modifican la partida.

### Rating estimado

Una tabla aproximada de precisión → Elo (en `config.ts`, `ratingEstimate`),
armada con promedios públicos de precisión por rating, con interpolación
lineal. No se calcula con menos de 10 jugadas propias. **Es una estimación
gruesa:** una sola partida dice poco del nivel real y no se compara con
ningún rating oficial.

### Precisión

Igual que Lichess (verificado contra `AccuracyPercent.scala` de lila y
`WinPercent` de scalachess, y con sus mismos casos de prueba en
`src/analysis/accuracy.test.ts`):

- Por jugada: `103.1668 · e^(−0.04354 · (winAntes − winDespués)) − 3.1669`,
  **más 1 punto** («bonus de incertidumbre» de Lichess, configurable), limitado
  a 0–100. Si la jugada no pierde nada, 100. Acá el mate cuenta como ±1000 cp,
  como en Lichess.
- Por partida: promedio entre la media ponderada por volatilidad (el peso de
  cada jugada es el desvío estándar del win% en una ventana de entre 2 y 8
  posiciones, limitado a 0,5–12) y la media armónica de las precisiones.

## Estructura

```
src/
  analysis/     win%, precisión, clasificación, sacrificios, aperturas, config
  api/          clientes de Chess.com y Lichess, cola de requests, filtros
  theme/        temas, variables CSS, importar/exportar, sets de piezas
  sound/        sonidos sintetizados con WebAudio
  engine/       Stockfish: protocolo UCI, cola, caché IndexedDB, análisis de partidas
  chess/        reglas, PGN y FEN (sobre chess.js), sin React
  state/        estado global (zustand): partida, análisis, motor en vivo, descargas
  components/   interfaz: tablero (chessground), gráfico, resumen, etc.
  i18n/         textos en español (es.ts) y en inglés (en.ts)
  data/         aperturas generadas (openings.json)
scripts/        copiar el motor, generar las aperturas, bajar los sets de piezas
public/         piezas, íconos, _headers (Cloudflare)
.github/        CI y deploy a GitHub Pages
```

## Licencia

Chess Analizer es software libre bajo la **GNU General Public License v3.0 o
posterior** (ver [LICENSE](LICENSE)). Usa Stockfish y chessground, que son
GPL-3.0, así que cualquier versión que distribuyas tiene que seguir siendo GPL
y publicar su código.

Las atribuciones de terceros están en [ATTRIBUTIONS.md](ATTRIBUTIONS.md).
Chess Analizer no está afiliado a Chess.com ni a Lichess.
