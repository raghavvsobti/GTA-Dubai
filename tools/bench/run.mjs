// node tools/bench/run.mjs : builds both pages, reports bundle size and JavaScript cost per frame.
import { createRequire } from 'node:module'; import { readdirSync, readFileSync, writeFileSync } from 'node:fs'; import { gzipSync } from 'node:zlib'; import { build } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright'), out = 'node_modules/.cache/dd-bench', R = [];
for (const n of ['three', 'babylon']) {
  writeFileSync(`tools/bench/${n}.html`, `<canvas></canvas><script type="module" src="./${n}.ts"></script>`);
  await build({ configFile: false, logLevel: 'error', root: '.', publicDir: false, build: { outDir: `${out}/${n}`, emptyOutDir: true, target: 'esnext', rollupOptions: { input: `tools/bench/${n}.html` } } });
  const js = readdirSync(`${out}/${n}/assets`).filter(f => f.endsWith('.js')).map(f => readFileSync(`${out}/${n}/assets/${f}`)); R.push({ n, kb: Math.round(js.reduce((a, b) => a + b.length, 0) / 1024), gz: Math.round(js.reduce((a, b) => a + gzipSync(b).length, 0) / 1024) });
}
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const r of [...R, ...R]) {
  const { createServer } = await import('node:http'), types = { js: 'text/javascript', html: 'text/html' }, srv = createServer((q, s) => { const u = q.url.split('?')[0]; try { s.setHeader('content-type', types[u.split('.').pop()] ?? 'application/octet-stream'); s.end(readFileSync(u.startsWith('/world/') ? 'public' + u : `${out}/${r.n}${u}`)); } catch { s.statusCode = 404; s.end(); } }); await new Promise(o => srv.listen(0, o));
  const p = await b.newPage(); p.on('pageerror', e => console.log(e.message)); await p.goto(`http://localhost:${srv.address().port}/tools/bench/${r.n}.html`); await p.waitForFunction(() => window.result, null, { timeout: 90000 }); console.log(JSON.stringify({ ...(await p.evaluate(() => window.result)), bundleKB: r.kb, gzipKB: r.gz })); await p.screenshot({ path: `${out}/${r.n}.png` }); await p.close(); srv.close();
}
await b.close();
