// Packs the API into api/_server.mjs for a serverless host: npx vite build -c server/vite.config.ts
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)), publicDir: false,
  ssr: { noExternal: true, external: ['pg-native', 'pg-cloudflare'], target: 'node' },
  build: { ssr: 'vercel.ts', outDir: '../api', emptyOutDir: false, target: 'node22', minify: false, rollupOptions: { output: { entryFileNames: '_server.mjs', codeSplitting: false } } },
});
