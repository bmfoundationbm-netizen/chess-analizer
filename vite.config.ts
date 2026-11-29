import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// `base: './'` genera rutas relativas: el mismo build sirve en la raíz de un
// dominio (Cloudflare Pages) y en un subdirectorio (GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
