import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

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
  plugins: [react()],
  server: { headers: isolation },
  preview: { headers: isolation },
  // Las aperturas (~750 kB sin comprimir, ~90 kB con gzip) van en un archivo aparte que se carga al usarse.
  build: { chunkSizeWarningLimit: 800 },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    exclude: [...configDefaults.exclude, '**/_probe*'],
  },
});
