// Takes the small studio pictures of the cars for the garage, the showroom and the Explore screen: public/assets/cars/<id>-<number of the paint>.webp, clear ground.
//   NODE_PATH=$(npm root -g) node tools/carPhotos.mjs [--port 5210] [--only gclass,p911] [--paints 0,2] [--try <folder>] [--side]
// --side: the row of the car hall, public/assets/cars/side/<id>-<paint>.webp: from the side, every car in one scale, the motorbikes too.
// One command for all cars: same angle, same light, no city to load. Run it again when a car model has changed, it replaces the files.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }, ROOT = resolve(import.meta.dirname, '..'), port = +arg('port', 5210), only = arg('only', '').split(',').filter(Boolean), SIDE = process.argv.includes('--side'), OUT = arg('try', join(ROOT, SIDE ? 'public/assets/cars/side' : 'public/assets/cars')), W = SIDE ? 360 : 400, H = SIDE ? 130 : 250;
const sharp = createRequire(join(ROOT, 'x.js'))('sharp'), { chromium } = createRequire((process.env.NODE_PATH ?? '.').split(':')[0] + '/x.js')('playwright'), at = `http://localhost:${port}/`, up = () => fetch(at + 'index.html').then(r => r.ok, () => false);
const ids = JSON.parse(readFileSync(join(ROOT, 'data/vehicles.json'), 'utf8')).models.map(m => m.id).concat(SIDE ? ['bike_sport', 'bike_tour', 'bike_scooter'] : []).filter(id => !only.length || only.includes(id));
const vite = await up() ? null : spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(port), '--strictPort'], { cwd: ROOT, stdio: 'ignore' }); process.on('exit', () => vite?.kill()); for (let i = 0; vite && i < 150 && !await up(); i++) await new Promise(q => setTimeout(q, 200));
const PAGE = '<!doctype html><body style="margin:0"><script type="module" src="/src/render/models/studio.ts"></script></body>';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.setDefaultTimeout(180000); p.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200))); p.on('console', m => /models\]/.test(m.text()) && console.log(m.text().slice(0, 160)));
await p.route('**/studio.html', r => r.fulfill({ contentType: 'text/html', body: PAGE })); await p.goto(at + 'studio.html'); await p.waitForFunction('window.ready'); mkdirSync(OUT, { recursive: true });
const paints = arg('paints') ? arg('paints').split(',').map(Number) : Array.from({ length: await p.evaluate('paints') }, (_, i) => i); let all = 0, bad = 0;
for (const id of ids) { let kb = 0; for (const n of paints) { const png = Buffer.from((await p.evaluate(([i, k, s]) => s ? side(i, k) : shoot(i, k), [id, n, SIDE])).split(',')[1], 'base64'), { channels } = await sharp(png).stats(); if (channels[3].mean < (SIDE ? 12 : 40)) { console.log(id, n, 'EMPTY'); bad++; continue; } const f = join(OUT, `${id}-${n}.webp`); await sharp(png).resize(W, H, { kernel: 'lanczos3' }).webp({ quality: SIDE ? 70 : 76, alphaQuality: 80, effort: 6 }).toFile(f); kb += statSync(f).size / 1024; } all += kb; console.log(id, Math.round(kb), 'KB'); }
console.log(ids.length, 'cars', Math.round(all), 'KB', bad ? `${bad} FAILED` : ''); await b.close(); process.exit(bad ? 1 : 0);
