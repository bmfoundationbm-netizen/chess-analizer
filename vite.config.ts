import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Con estos headers la página queda «cross-origin isolated» y el motor puede
// usar varios hilos (SharedArrayBuffer). Sin ellos funciona igual, con un hilo.
const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

// `base: './'` genera rutas relativas: el mismo build sirve en la raíz de un
// dominio (Cloudflare Pages) y en un subdirectorio (GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      // Se registra a mano (src/pwa.ts) para avisar cuando hay una versión nueva.
      injectRegister: false,
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        id: './',
        name: 'Chess Analizer',
        short_name: 'Chess Analizer',
        description: 'Análisis gratuito de partidas de ajedrez en tu navegador, con Stockfish.',
        lang: 'es',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#15171c',
        theme_color: '#15171c',
        categories: ['games', 'education'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        // Todo lo necesario para analizar sin conexión: app, motor (≈ 3,5 MB),
        // piezas y aperturas.
        globPatterns: ['**/*.{js,css,html,svg,png,wasm,webmanifest}', 'engine/COPYING.txt', 'LICENSE.txt', 'ATTRIBUTIONS.md'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: { headers: isolation },
  preview: { headers: isolation },
  // Las aperturas (~750 kB sin comprimir, ~90 kB con gzip) van en un archivo aparte que se carga al usarse.
  build: { chunkSizeWarningLimit: 800 },
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.0.0'),
    __SOURCE_URL__: JSON.stringify(process.env.VITE_SOURCE_URL ?? 'https://github.com/bmfoundationbm-netizen/chess-analizer'),
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    exclude: [...configDefaults.exclude, '**/_probe*'],
  },
});
