import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  base: './',
  plugins: [preact()],
  // .gz tiles are data. The client inflates them, so no server may add an encoding header.
  server: { port: 5173, ...(process.env.DD_STILL ? { hmr: false, watch: null } : {}) },
  build: { target: 'es2022', chunkSizeWarningLimit: 900, rollupOptions: { input: { main: 'index.html' } } },
  worker: { format: 'es' },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
} as any);
