// Development server for the admin page. Run from the repository root:
//   npx vite -c admin/vite.config.ts --port 5293
// Then open /admin/. API calls go to the local server, so the page needs no CORS entry.
import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

export default defineConfig({
  root: fileURLToPath(new URL('..', import.meta.url)),
  base: './',
  plugins: [preact()],
  cacheDir: 'node_modules/.vite-admin',
  server: { port: 5293, strictPort: true, proxy: { '/api': process.env.DD_API ?? 'http://127.0.0.1:8787' } },
  build: { target: 'es2022', outDir: 'dist-admin', copyPublicDir: false, rollupOptions: { input: { admin: 'admin/index.html' } } },
});
