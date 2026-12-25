import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';

/** Writes sw.js with the exact list of files this build needs to start without a connection. */
function serviceWorker(): Plugin {
  return { name: 'dd-sw', apply: 'build', generateBundle(_, bundle) {
    const files = Object.keys(bundle).filter(f => !f.startsWith('admin/') && !f.includes('admin') && !f.endsWith('.map')).sort(), version = createHash('sha256').update(files.join()).digest('hex').slice(0, 10);
    const shell = ['./index.html', './app.webmanifest', './icons/icon-192.png', ...files.filter(f => f !== 'index.html').map(f => './' + f)];
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync('tools/sw.js', 'utf8').replace('__VERSION__', version).replace('__SHELL__', JSON.stringify(shell)) });
  } };
}

export default defineConfig({
  base: './',
  plugins: [preact(), serviceWorker()],
  resolve: { dedupe: ['three'] },
  // .gz tiles are data. The client inflates them, so no server may add an encoding header.
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:8787' }, ...(process.env.DD_STILL ? { hmr: false, watch: null } : {}) },
  build: { target: 'es2022', chunkSizeWarningLimit: 900, rollupOptions: { input: { main: 'index.html', admin: 'admin/index.html' } } },
  worker: { format: 'es' },
  test: { testTimeout: 30000, hookTimeout: 60000, include: process.env.MISSIONS ? ['tests/missions/*.test.ts'] : ['tests/*.test.ts', 'tests/server/*.test.ts'], environment: 'node' },
} as any);
