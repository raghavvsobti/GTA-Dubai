// Builds the website into dist/. No packages needed: node build.mjs
// The game's name and addresses live in site.json and nowhere else.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), at = f => join(here, f), json = f => JSON.parse(readFileSync(at(f), 'utf8'));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const site = json('site.json'), cars = json('cars.json'), places = json('map/places.json');
// Vercel knows the live address, so a new domain needs no edit here.
const url = (site.site || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : '')).replace(/\/$/, '');
const two = n => String(n).padStart(2, '0');
const fill = {
  name: esc(site.name), play: esc(site.play), portfolio: esc(site.portfolio), url: esc(url),
  look: esc(places[2].look),
  places: places.map(p => `<option value="${p.n}"${p.n === 3 ? ' selected' : ''}>${esc(p.name)}</option>`).join(''),
  cars: cars.map((kind, i) => `<li><img src="img/cars/${two(i + 1)}-${[6, 5, 4][i] ?? 6}.webp" data-car="${two(i + 1)}" width="400" height="250" loading="lazy" alt="${esc(kind)}"></li>`).join('\n      '),
};
const html = readFileSync(at('page.html'), 'utf8').replace(/\{\{(\w+)\}\}/g, (all, k) => { if (!(k in fill)) throw Error('page.html asks for ' + all); return fill[k]; });

rmSync(at('dist'), { recursive: true, force: true }); mkdirSync(at('dist'));
for (const f of ['img', 'map', 'app.js', 'style.css', 'icon.svg', 'icon-192.png', 'share.jpg', 'overpass.woff2', 'LICENSE-overpass.txt']) cpSync(at(f), at('dist/' + f), { recursive: true });
writeFileSync(at('dist/index.html'), html);
writeFileSync(at('dist/robots.txt'), 'User-agent: *\nAllow: /\n');
console.log(`${site.name}: dist/ is ready${url ? ' for ' + url : ''}`);
