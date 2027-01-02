// Turns the web build into the folder Capacitor packs: dist-mobile. Run after `vite build`.
import { cpSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const OUT = 'dist-mobile'; rmSync(OUT, { recursive: true, force: true }); cpSync('dist', OUT, { recursive: true }); /* the boxes and the list serve the download of the web game */ for (const f of ['admin', 'sw.js', ...readdirSync(join(OUT, 'assets')).filter(f => /^(box|shelf)-/.test(f)).map(f => 'assets/' + f)]) rmSync(join(OUT, f), { recursive: true, force: true });
let n = 0; const walk = d => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.gz')) { renameSync(p, p.slice(0, -3) + '.pack'); n++; } } }; walk(OUT);
const h = join(OUT, 'index.html'); writeFileSync(h, readFileSync(h, 'utf8').replace('<head>', "<head>\n  <script>globalThis.DD_PACK='.pack'</script>")); console.log(`${OUT}: ${n} packed map files`);
