// Takes the small picture of each of the 99 places from the game itself: public/assets/sights/001.webp to 099.webp, 480 x 300.
// --cams <file> takes free views instead, as PNG in --big: [{"name", "cam": [x, y, height], "look": [x, y, height], "hour", "fov"}].
//   NODE_PATH=$(npm root -g) node tools/sightPhotos.mjs [--port 5209] [--only 1,5,10-20] [--new] [--tier high] [--rows] [--root <game folder>] [--big <folder>]
// --new skips places that have a picture. --rows shows models that are not in the built map yet: it reads data/landmarks.json and data/sights/*.json and takes out the buildings they replace. --big also keeps 1280 x 800 PNG files, --width sets another size.
// The camera stands on a public road with a clear view of the place, with the sun behind it where possible. A row under "views" in data/sights/list.json sets it by hand: {"1": {"cam": [x, y, height], "at": [x, y, height], "hour": 17, "fov": 50}}.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
const load = createRequire((process.env.NODE_PATH ?? '.').split(':')[0] + '/x.js'), { chromium } = load('playwright');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }, flag = k => process.argv.includes('--' + k);
const ROOT = resolve(arg('root', join(import.meta.dirname, '..'))), OUT = resolve(import.meta.dirname, '../public/assets/sights'), port = +arg('port', 5209), big = arg('big', ''), W = +arg('width', big ? 1280 : 960), H = W / 1.6;
const read = f => JSON.parse(readFileSync(join(ROOT, f), 'utf8')), views = read('data/sights/list.json').views ?? {}, name = n => join(OUT, String(n).padStart(3, '0') + '.webp');
const only = arg('only', '').split(',').filter(Boolean).flatMap(q => { const [a, b = a] = q.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });
const cams = arg('cams', '') && JSON.parse(readFileSync(arg('cams', ''), 'utf8')).filter(c => !(flag('new') && existsSync(join(big, c.name + '.png')))); for (const c of cams || []) views[c.name] = { ...c, at: c.look };
const list = cams ? cams.map(c => ({ n: c.name, name: '', x: c.look[0], y: c.look[1], ax: c.look[0], ay: c.look[1], h: 20, r: 60 })) : read('public/world/sights.json').places.filter(s => (!only.length || only.includes(s.n)) && !(flag('new') && existsSync(name(s.n)))); if (!list.length) { console.log('nothing to do'); process.exit(0); }
mkdirSync(OUT, { recursive: true }); if (big) mkdirSync(big, { recursive: true });

const up = await fetch(`http://localhost:${port}/index.html`).then(r => r.ok, () => false), vite = up ? null : spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(port), '--strictPort', '--bypass-lock'], { cwd: ROOT, env: { ...process.env, DD_STILL: '1' }, stdio: 'ignore' }), stop = () => { vite?.kill(); }; process.on('exit', stop); for (const q of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(q, () => process.exit(1));
for (let i = 0; !up && i < 100; i++) { if (await fetch(`http://localhost:${port}/index.html`).then(r => r.ok, () => false)) break; await new Promise(q => setTimeout(q, 200)); }
let b, p, used = 0;
const open = async s => {
  await b?.close().catch(() => {}); used = 0; b = await chromium.launch({ handleSIGTERM: false, handleSIGINT: false, handleSIGHUP: false, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] }); p = await b.newPage({ viewport: { width: 320, height: 200 } }); p.setDefaultTimeout(240000); p.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 300))); await planned?.();
  await p.goto(`http://localhost:${port}/index.html?test&fresh&q=${arg('tier', 'high')}&free=${s.ax},${s.ay}`); await p.waitForFunction(() => window.game?.screen.value === 'driving'); await p.addStyleTag({ content: '#ui { display: none !important }' }); await p.evaluate(() => { game.settings.patch({ timeFlow: false, density: 'light', weather: 'clear' }); });
};
let planned = null;

if (flag('rows')) {
  const rows = read('data/landmarks.json').landmarks; for (const f of readdirSync(join(ROOT, 'data/sights'))) if (f.endsWith('.json')) for (const m of read('data/sights/' + f).landmarks ?? []) rows.push({ ...m, group: f.slice(0, -5) });
  const near = [], poly = []; for (const m of rows) { const r = m.clear ?? 30; if (r > 0) for (const q of [[m.x, m.y], ...(m.clear_at ?? [])]) near.push([...q, r]); poly.push(...(m.clear_poly ?? [])); }
  const within = (x, y, g) => { let c = false; for (let i = 0, j = g.length - 1; i < g.length; j = i++) { const [x1, y1] = g[i], [x2, y2] = g[j]; if (y1 > y !== y2 > y && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) c = !c; } return c; };
  const gone = (r, ox, oy) => { let x = 0, y = 0, A = 0, X = 0, Y = 0; const q = []; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; q.push([x / 10, y / 10]); } q.forEach(([a, c], i) => { const [d, e] = q[(i + 1) % q.length], k = a * e - d * c; A += k; X += (a + d) * k; Y += (c + e) * k; }); if (!A) return false; const cx = X / 3 / A + ox, cy = Y / 3 / A + oy; return near.some(c => Math.hypot(c[0] - cx, c[1] - cy) < c[2]) || poly.some(g => within(cx, cy, g)); };
  planned = async () => {
  await p.route('**/world/landmarks.json', r => r.fulfill({ json: { landmarks: rows, added: [] } }));
  await p.route(/world\/t\/-?\d+_-?\d+\.json\.gz/, r => { const [, i, j] = /t\/(-?\d+)_(-?\d+)/.exec(r.request().url()), f = join(ROOT, `public/world/t/${i}_${j}.json.gz`); if (!existsSync(f)) return r.fulfill({ status: 404, body: '' }); const d = JSON.parse(gunzipSync(readFileSync(f))); for (const k of ['b', 'bp']) d[k] = d[k].filter(q => !gone(q[5], i * 1000, j * 1000)); return r.fulfill({ body: gzipSync(JSON.stringify(d), { level: 1 }), contentType: 'application/octet-stream' }); });
  };
}

// Neighbours follow each other, so the streets around them load once. A new browser every 12 places and after a crash keeps the memory low.
const order = [list.shift()]; while (list.length) { const l = order.at(-1); let k = 0; list.forEach((q, i) => { if (Math.hypot(q.x - l.x, q.y - l.y) < Math.hypot(list[k].x - l.x, list[k].y - l.y)) k = i; }); order.push(list.splice(k, 1)[0]); }
const tries = new Map();
for (const s of order) {
  const t0 = Date.now(), v = views[s.n] ?? {};
  try {
    if (!b || used++ >= 12) await open(s);
    // Nothing is drawn while the streets and models load.
    await p.evaluate(() => { const R = game.debug.scene.renderer; window.draw ??= R.render; R.render = function (a, c) { if (c !== game.debug.scene.camera) window.draw.call(R, a, c); }; }); await p.setViewportSize({ width: 320, height: 200 });
    await p.evaluate(([s, v]) => { const k = game.debug.drive.car, [x, y] = v.cam ?? [s.x, s.y]; k.place(x, y, 0, 0); k.vx = k.vy = 0; game.settings.patch({ time: v.hour ?? 16 }); game.cam.update = () => {}; game.photo = null; }, [s, v]); await p.waitForTimeout(700);
    await p.waitForFunction(([x, y]) => game.debug.scene.ready(x, y, 700), v.cam ?? [s.x, s.y]);
    const t1 = Date.now(), shot = await p.evaluate(async ([s, v]) => {
      const S = game.debug.scene, w = S.world, { clearView, Blocks, ArcCamera } = await import('/src/game/sights.ts'), marks = await (await fetch('/world/landmarks.json')).json(), g = new Blocks(marks.landmarks).ground(w, s, 1600), T = 1280 / 800, tall = s.h > s.r * .8, flat = s.h < 14 && s.r > 60;
      // The place fills about three quarters of the picture at 42 degrees.
      const fit = Math.max(28, Math.max(s.h * .72 / Math.tan(21 * Math.PI / 180), s.r * 1.25 / (Math.tan(21 * Math.PI / 180) * T))), sun = S.sunDir, all = []; let best = null;
      if (v.cam) best = { x: v.cam[0], y: v.cam[1], up: v.cam[2] }; else for (const e of w.edges.values()) {
        if (e.cls > 8 || e.flags & (8 | 32)) continue; for (let q = 6; q < e.len; q += 14) {
          const a = w.at(e, 1, q, 0), d = Math.hypot(a.x - s.x, a.y - s.y); if (d < fit * .55 || d > Math.min(1500, fit * 2.4) || d < s.r + 8) continue; const up = (flat ? 9 : 4.5) + a.o, z = w.terrain(a.x, a.y) + up;
          const front = ((a.x - s.x) * sun.x - (a.y - s.y) * sun.z) / d; all.push({ x: a.x, y: a.y, up, z, d, score: Math.abs(Math.log(d / fit)) * 1.4 - front * .5 - (e.flags & 4 ? .15 : 0) - (e.cls <= 5 ? .15 : e.cls >= 7 ? -.3 : 0) });
        }
      }
      // Cheap marks first, then rays to the top, the lower part and both sides of the place, best points first.
      all.sort((a, b) => a.score - b.score); for (const c of all.slice(0, 1500)) {
        if (best && c.score >= best.score) break; const o = c.score; if (!clearView(g, c.x, c.y, c.z, s, .8)) c.score += 3; if (!best || c.score < best.score) { c.score += (clearView(g, c.x, c.y, c.z, s, .35) ? 0 : 2) + [-.7, .7].reduce((n, k) => n + (clearView(g, c.x, c.y, c.z, { x: s.x - (c.y - s.y) / c.d * s.r * k, y: s.y + (c.x - s.x) / c.d * s.r * k, h: s.h, r: s.r * .3 }, .5) ? 0 : 1), 0); c.score += [-.3, .3].reduce((n, k) => n + (clearView(g, c.x, c.y, c.z, { x: s.x - (c.y - s.y) * k, y: s.y + (c.x - s.x) * k, h: s.h, r: c.d * .4 }, .3) ? 0 : .4), 0); } c.lost = c.score - o - .8; if (!best || c.score < best.score) best = c;
      }
      // No full view from a road, or a place too flat to show from there: the raised camera of the 3D view.
      if (!v.cam && (!best || best.lost > .1 || flat)) { const c = new ArcCamera(s); c.aim(g, T, 42); const q = c.step(0, w, true); best = { x: q.x, y: q.y, up: q.z - w.terrain(q.x, q.y), score: 0, air: true }; }
      const k = game.debug.drive.car; k.place(best.x, best.y, Math.atan2(s.y - best.y, s.x - best.x), w.terrain(best.x, best.y)); return { ...best, fit };
    }, [s, v]);
    const t2 = Date.now(); await p.waitForFunction(([x, y]) => game.debug.scene.ready(x, y, 400), [shot.x, shot.y]); const t3 = Date.now();
    await p.evaluate(([s, v, c]) => {
      const S = game.debug.scene, w = S.world, V = S.camera.position.constructor, A = new V(), B = new V(), d = Math.hypot(s.x - c.x, s.y - c.y), half = Math.max(s.h * .62 / d, s.r * 1.1 / d / 1.6), fov = (v.fov ?? (v.at ? 50 : 0)) || Math.max(16, Math.min(62, 2 * Math.atan(half) * 180 / Math.PI * 1.12));
      game.cam.update = () => { game.debug.drive.car.vx = 0; S.p(c.x, c.y, w.terrain(c.x, c.y) + c.up, A); const [X, Y, Z] = v.at ?? [s.x, s.y, s.h * .47]; S.p(X, Y, w.terrain(X, Y) + Z, B); const q = S.camera; q.position.copy(A); q.up.set(0, 1, 0); q.lookAt(B); if (q.fov !== fov) { q.fov = fov; q.updateProjectionMatrix(); } q.updateMatrixWorld(); if (game.rig) game.rig.holder.visible = false; };
    }, [s, v, shot]);
    // The models near the camera load in the background. The picture waits for the last of them.
    let old = -1; for (let i = 0; i < 20; i++) { await p.waitForTimeout(800); const n = await p.evaluate(() => game.debug.actors.sights.stats.loaded * 1e6 + game.debug.scene.stats.tiles); if (n === old && i > 2 && await p.evaluate(([x, y]) => game.debug.scene.boards?.idle(x, y) ?? true, [shot.x, shot.y])) break; old = n; }
    const t4 = Date.now(); await p.setViewportSize({ width: W, height: H }); await p.evaluate(() => { game.debug.scene.renderer.render = window.draw; }); await p.evaluate(() => new Promise(q => { let n = 2; const f = () => n-- ? requestAnimationFrame(f) : q(); f(); }));
    await p.evaluate(() => { game.debug.scene.renderer.render = () => {}; }); const png = await p.screenshot(); if (big) writeFileSync(join(big, String(s.n).padStart(3, '0') + '.png'), png);
    if (cams) { console.log(s.n, `${Math.round((Date.now() - t0) / 1000)} s`); continue; }
    const webp = await p.evaluate(async u => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = 480; c.height = 300; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 480, 300); return c.toDataURL('image/webp', .74).split(',')[1]; }, 'data:image/png;base64,' + png.toString('base64'));
    writeFileSync(name(s.n), Buffer.from(webp, 'base64')); console.log(s.n, s.name, `${Math.round(webp.length * .75 / 1024)} KB`, `from ${Math.round(shot.x)}, ${Math.round(shot.y)}`, shot.air ? 'raised camera' : '', `${[t1 - t0, t2 - t1, t3 - t2, t4 - t3, Date.now() - t4].map(q => Math.round(q / 1000)).join('+')} s`);
  } catch (e) { console.log(s.n, s.name, 'FAILED', e.message.split('\n')[0]); await b?.close().catch(() => {}); b = null; const k = (tries.get(s.n) ?? 0) + 1; tries.set(s.n, k); if (k < 3) order.push(s); }
}
await b?.close(); stop(); process.exit(0);
