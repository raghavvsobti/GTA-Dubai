// Takes the pictures of the cards on the home screen from the game itself: the story, Gangster and the race.
//   NODE_PATH=$(npm root -g) node tools/cards.mjs [--port 5210] [--only story,gang,race] [--tier high] [--out <folder>]
// Run it again when the hero, the cars, the light or the streets have changed: nothing else has to be edited. The views are in tools/cards.json.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }, ROOT = resolve(import.meta.dirname, '..'), OUT = resolve(arg('out', join(ROOT, 'public/assets/cover'))), port = +arg('port', 5210), only = arg('only', '').split(',').filter(Boolean);
/** near = the street to look for, aim = what stands behind, off = degrees between the line to it and the view, side = metres from the middle of the road, face = degrees the person or car is turned from the view, police = [metres away, metres aside] of cars with their lights on, x, y = place in the picture, look = height the eye looks at. */
const SHOTS = JSON.parse(readFileSync(join(ROOT, 'tools/cards.json'), 'utf8'));
const sharp = createRequire(join(ROOT, 'x.js'))('sharp'), { chromium } = createRequire((process.env.NODE_PATH ?? '.').split(':')[0] + '/x.js')('playwright'), live = () => fetch(`http://localhost:${port}/index.html`).then(r => r.ok, () => false);
const vite = await live() ? null : spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(port), '--strictPort', '--bypass-lock'], { cwd: ROOT, stdio: 'ignore' }); process.on('exit', () => vite?.kill()); for (const q of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(q, () => process.exit(1));
for (let i = 0; i < 150 && !await live(); i++) await new Promise(q => setTimeout(q, 200));
mkdirSync(OUT, { recursive: true });
for (const s of SHOTS) {
  if (only.length && !only.includes(s.name)) continue; const t0 = Date.now(), [W, H] = s.size, say = (...a) => console.log(s.name, Math.round((Date.now() - t0) / 1000) + ' s', ...a);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] }), p = await b.newPage({ viewport: { width: 320, height: 200 } }); p.setDefaultTimeout(380000); p.on('pageerror', e => say('PAGE ERROR', e.message.slice(0, 200)));
  try {
    await p.goto(`http://localhost:${port}/index.html?test&fresh&q=${arg('tier', 'high')}` + (s.car ? `&free=${s.near}` : '')); await p.waitForFunction(() => window.game?.up);
    if (!s.car) await p.evaluate(() => { game.gang.grown(); void game.gang.play(); }); await p.waitForFunction(() => game.screen.value === 'driving'); if (!s.car) await p.waitForFunction(() => game.foot.figure);
    await p.addStyleTag({ content: '#ui{display:none!important}' }); say('in the city');
    const at = await p.evaluate(async s => {
      const g = game, D = g.debug, S = D.scene, w = S.world, d = D.drive, deg = Math.PI / 180, [ax, ay] = s.aim, [nx, ny] = s.near.split(',').map(Number), R = S.renderer; window.draw = R.render; R.render = () => {};
      g.settings.patch({ time: s.hour, timeFlow: false, weather: 'clear', density: 'light', reduceMotion: true }); const until = async f => { const t = performance.now(); while (!f() && performance.now() - t < 120000) await new Promise(q => setTimeout(q, 250)); };
      if (!s.car) { const q = g.foot.person; q.x = nx; q.y = ny; } await until(() => S.ready(nx, ny, 500));
      let best = null; for (const e of w.edges.values()) { if (e.cls > (s.cls?.[1] ?? 7) || e.cls < (s.cls?.[0] ?? 0) || e.len < 30 || e.flags & 8) continue; for (const dir of [1, -1]) { if (dir < 0 && !e.lb) continue; const q = w.at(e, dir, e.len / 2, e.hw * .45 + (s.side ?? 0)), k = Math.hypot(q.x - nx, q.y - ny), br = Math.atan2(ay - q.y, ax - q.x), f = Math.abs(Math.atan2(Math.sin(q.h - br), Math.cos(q.h - br))), v = k + Math.abs(f - (s.turn ?? 0)) * 120; if (!best || v < best.v) best = { ...q, v, cls: e.cls }; } }
      const a = Math.atan2(ay - best.y, ax - best.x) + s.off * deg, h = a + s.face * deg; let z = w.surface(best.x, best.y, best.z).z; const ex = best.x - Math.cos(a) * s.dist, ey = best.y - Math.sin(a) * s.dist;
      if (s.car) { await g.putCar(s.car, s.colour); g.carLocked = true; }
      const hold = () => {
        z = w.surface(best.x, best.y, best.z).z; const l = d.traffic.agents; for (let i = l.length; i--;) if (Math.hypot(l[i].x - best.x, l[i].y - best.y) < (s.clear ?? 45)) l.splice(i, 1); if (s.alone) d.traffic.peds.length = 0;
        if (s.car) { d.car.place(best.x, best.y, h, z); d.car.steer = s.steer ?? 0; d.lights = 'low'; d.noReverse = true; } else { const q = g.foot.person; q.x = best.x; q.y = best.y; q.z = z; q.h = h; }
      }; hold(); setInterval(hold, 200); await until(() => S.ready(best.x, best.y, 700));
      if (s.pose) { await new Promise(q => setTimeout(q, 2500)); const f = g.foot.figure.f; f.mover = null; f.setPose(s.pose); }
      if (s.police) { const L = D.law.view3, up = L.update.bind(L); L.update = (v, ...r) => up({ ...v, units: s.police.map(([m, y], i) => { const x0 = best.x + Math.cos(a) * m - Math.sin(a) * y, y0 = best.y + Math.sin(a) * m + Math.cos(a) * y; return { id: 9000 + i, kind: i % 2 ? 'suv' : 'saloon', x: x0, y: y0, z: w.surface(x0, y0, z).z, h: a + Math.PI + (i % 2 ? .5 : -.3), v: 0, steer: 0, sees: false, siren: true, damage: 0 }; }) }, ...r); }
      const V = S.camera.position.constructor, eye = new V(), to = new V(), c = S.camera, set = () => { S.p(ex, ey, Math.max(w.terrain(ex, ey), z) + s.up, eye); S.p(best.x, best.y, z + s.look, to); c.position.copy(eye); c.up.set(0, 1, 0); c.lookAt(to); c.fov = s.fov; c.updateProjectionMatrix(); const X = c.aspect * 1000; c.setViewOffset(X, 1000, -(s.x - .5) * X, -(s.y - .5) * 1000, X, 1000); c.updateMatrixWorld(true); };
      window.show = () => { R.render = (o, e) => { if (e === c) { set(); window.drawn = (window.drawn ?? 0) + 1; } return window.draw.call(R, o, e); }; if (s.car) D.cam.update = set; }; window.quiet = () => { R.render = () => {}; }; return { x: best.x | 0, y: best.y | 0, cls: best.cls };
    }, s); say(JSON.stringify(at));
    let old = -1; for (let i = 0; i < 25; i++) { await p.waitForTimeout(1000); const n = await p.evaluate(() => game.debug.actors.sights.stats.loaded * 1e6 + game.debug.scene.stats.tiles); if (n === old && i > 8) break; old = n; }
    await p.setViewportSize({ width: W, height: H }); await p.evaluate(({ hour, wet }) => { const S = game.debug.scene; window.show(); setInterval(() => { game.hour = hour; }, 50); game.hour = hour; const set = S.setSky.bind(S); S.setSky = (h, n, w, f) => set(hour, n, wet, f); /* a mission may keep an hour of its own */ S.setSky(hour, S.now, wet, true); }, { hour: s.hour, wet: s.wet ?? 0 });
    /* pictures that were really drawn count: the game leaves some out while shaders are built */ await p.evaluate(() => { window.drawn = 0; }); await p.waitForFunction(() => window.drawn >= 8); await p.evaluate(() => new Promise(q => requestAnimationFrame(() => requestAnimationFrame(q)))); await p.evaluate(() => window.quiet()); const png = await p.screenshot(), flat = (await sharp(png).stats()).channels.every(q => q.stdev < 4); if (flat) throw new Error('the picture is empty, run it again'); const file = join(OUT, s.file ?? s.name + '.webp');
    /* floor = height of the file: the street runs out into the dark behind the words */ const base = s.floor ? await sharp(await sharp(png).composite([{ input: Buffer.from(`<svg width="${W}" height="${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset=".8" stop-color="#15161a" stop-opacity="0"/><stop offset="1" stop-color="#15161a"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`) }]).png().toBuffer()).extend({ bottom: s.floor - H, background: '#15161a' }).png().toBuffer() : png;
    await sharp(base).modulate({ brightness: s.bright ?? 1 }).webp({ quality: 80, effort: 6 }).toFile(file); say(file);
  } catch (e) { say('FAILED', e.message.split('\n')[0]); process.exitCode = 1; } await b.close();
}
process.exit();
