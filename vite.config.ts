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

/** `vite preview` sends the headers of vercel.json, so a test on it meets the same policy as the players do. Map files keep their packed form, as there. */
function siteHeaders(): Plugin {
  return { name: 'dd-headers', configurePreviewServer(server) {
    const rules = (JSON.parse(readFileSync('vercel.json', 'utf8')).headers as { source: string; headers: { key: string; value: string }[] }[]).map(r => ({ on: new RegExp(`^${r.source}$`), headers: r.headers }));
    server.middlewares.use((req, res, next) => {
      const path = (req.url ?? '/').split('?')[0], set = new Map(rules.filter(r => r.on.test(path)).flatMap(r => r.headers).map(h => [h.key.toLowerCase(), h] as const)), send = res.writeHead.bind(res) as (code: number, h?: object) => typeof res;
      res.writeHead = ((code: number, a?: object | string, b?: object) => { const packed = path.endsWith('.gz'); if (packed) res.removeHeader('Content-Encoding'); const h = (typeof a === 'object' ? a : b) ?? {}; return send(code, { ...Object.fromEntries(Object.entries(h).filter(([k]) => !set.has(k.toLowerCase()) && !(packed && /^content-encoding$/i.test(k)))), ...Object.fromEntries([...set.values()].map(x => [x.key, x.value])) }); }) as typeof res.writeHead; next();
    });
  } };
}

export default defineConfig({
  base: './',
  plugins: [preact(), serviceWorker(), siteHeaders()],
  resolve: { dedupe: ['three'] },
  // .gz tiles are data. The client inflates them, so no server may add an encoding header.
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:8787' }, ...(process.env.DD_STILL ? { hmr: false, watch: null } : {}) },
  build: { target: 'es2022', chunkSizeWarningLimit: 900, rollupOptions: { input: { main: 'index.html', admin: 'admin/index.html' } } },
  worker: { format: 'es' },
  test: { testTimeout: 30000, hookTimeout: 60000, include: process.env.MISSIONS ? ['tests/missions/*.test.ts'] : ['tests/*.test.ts', 'tests/server/*.test.ts'], environment: 'node' },
} as any);
