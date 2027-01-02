// Builds the website into dist/. No packages needed: node build.mjs
// With --game it also builds the game of this commit into dist/play/. That needs the packages of the main folder.
// The name, the addresses and the downloads live in site.json and nowhere else.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), at = f => join(here, f), json = f => JSON.parse(readFileSync(at(f), 'utf8'));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const site = json('site.json'), cars = json('cars.json'), places = json('map/places.json');
// Vercel knows the live address, so a new domain needs no edit here.
const url = (site.site || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : '')).replace(/\/$/, '');
/** Each app: its button once site.json holds an address, 'Coming soon' until then. */
const APPS = [
  ['android', 'Android', 'Android 8 or later.', 'Your phone asks you to allow installs from your browser.'],
  ['windows', 'Windows', 'Windows 10 or later.', 'Windows does not know the app yet. Choose More info, then Run anyway.'],
  ['mac', 'Mac', 'macOS 13 or later.', 'The Mac stops it once. Open Privacy &amp; Security in System Settings and choose Open Anyway.'],
];
const apps = APPS.map(([id, label, needs, first]) => { const { url, size } = site.downloads[id];
  return `<div><dt>${label}</dt><dd>${url ? `${needs} ${esc(size)}, with the whole game inside. ${first}` : `${needs} The whole game on your device, playable with no connection.`}</dd>${url ? `<a class="btn" href="${esc(url)}">Download for ${label}</a>` : '<span class="soon">Coming soon</span>'}</div>`; }).join('\n      ');
const ready = Object.values(site.downloads).some(d => d.url);
const two = n => String(n).padStart(2, '0');
const fill = {
  name: esc(site.name), play: esc(site.play), portfolio: esc(site.portfolio), url: esc(url),
  apps, second: ready ? '<a class="btn glass" href="#get">Download the app</a>' : '<a class="btn glass" href="#map">See the map</a>',
  look: esc(places[2].look),
  places: places.map(p => `<option value="${p.n}"${p.n === 3 ? ' selected' : ''}>${esc(p.name)}</option>`).join(''),
  cars: cars.map((kind, i) => `<li><img src="img/cars/${two(i + 1)}-${[6, 5, 4][i] ?? 6}.webp" data-car="${two(i + 1)}" width="400" height="250" loading="lazy" alt="${esc(kind)}"></li>`).join('\n      '),
};
const html = readFileSync(at('page.html'), 'utf8').replace(/\{\{(\w+)\}\}/g, (all, k) => { if (!(k in fill)) throw Error('page.html asks for ' + all); return fill[k]; });

rmSync(at('dist'), { recursive: true, force: true }); mkdirSync(at('dist'));
for (const f of ['img', 'map', 'app.js', 'style.css', 'icon.svg', 'icon-192.png', 'share.jpg', 'overpass.woff2', 'LICENSE-overpass.txt']) cpSync(at(f), at('dist/' + f), { recursive: true });
writeFileSync(at('dist/index.html'), html);
writeFileSync(at('dist/robots.txt'), 'User-agent: *\nAllow: /\n');
if (process.argv.includes('--game')) {
  const root = join(here, '..'), rule = file => JSON.parse(readFileSync(file, 'utf8')).headers.flatMap(r => r.headers).find(h => h.key === 'Content-Security-Policy').value;
  // The page rules of the game stand in two files. A difference would break /play/ without a sound.
  if (rule(join(root, 'vercel.json')) !== rule(at('vercel.json'))) throw Error('The Content-Security-Policy in landing/vercel.json differs from the one of the game');
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', 'landing/dist/play', '--emptyOutDir'], { cwd: root, stdio: 'inherit' });
  // The map desk belongs to the game's own address.
  rmSync(at('dist/play/admin'), { recursive: true, force: true });
}
console.log(`${site.name}: dist/ is ready${url ? ' for ' + url : ''}`);
