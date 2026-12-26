// Takes the first picture of the game (loading, account and first start) from the game itself, and writes it in the sizes for phones and desktops.
//   NODE_PATH=$(npm root -g) node tools/coverPhoto.mjs [--port 5210] [--only wide,tall] [--tier high] [--try <folder>] [--encode <folder with the PNG files>]
//   … --cars [--only gclass,p911] takes the small picture of each car for the garage: public/assets/cars/<id>.webp
// Run it again when cars, streets or light have changed: nothing else has to be edited.
// --try takes small JPEG pictures of every view in SHOTS and TRIES and writes no game files. --encode makes the game files from PNG files that a run has kept.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 || (process.argv[i + 1] ?? '--').startsWith('--') ? d : process.argv[i + 1]; }, ROOT = resolve(import.meta.dirname, '..'), OUT = join(ROOT, 'public/assets/cover'), KEEP = resolve(arg('encode', arg('keep', join(ROOT, 'art/cover')))), port = +arg('port', 5210), trial = arg('try', ''), only = arg('only', '').split(',').filter(Boolean);

/** aim = what stands behind the car, near = the street to look for, at = places the car exactly instead. The camera stands off degrees beside the line to it, up metres high, dist metres away. x, y = place of the car in the picture. */
const SHOTS = JSON.parse(readFileSync(join(ROOT, 'tools/cover.json'), 'utf8'));
/** Sizes in pixels and the quality for AVIF and WebP. The first one of each form is for phones and slow lines. */
const SIZES = { tall: [[720, 58, 72], [1080, 54, 68], [1440, 50, 64]], wide: [[1280, 56, 72], [1920, 52, 68], [2560, 50, 64]] };

/** KB for pictures up to 1440 pixels wide, so a phone on 4G has the first picture soon. */
const LIMIT = { avif: 250, webp: 300 };

async function encode() {
  const sharp = createRequire(join(ROOT, 'x.js'))('sharp'), info = {}; mkdirSync(OUT, { recursive: true });
  for (const form of ['wide', 'tall']) {
    if (!existsSync(join(KEEP, form + '.png')) || only.length && !only.includes(form)) continue;
    const src = join(KEEP, form + '.png'), { width, height } = await sharp(src).metadata(); info[form] = { w: width, h: height, sizes: [] };
    for (const [w, a, q] of SIZES[form]) { if (w > width) continue; const img = sharp(src).resize(w, null, { kernel: 'lanczos3' }).modulate({ brightness: SHOTS.bright ?? 1 }); for (const [ext, make] of [['avif', (i, l) => i.avif({ quality: a - l, effort: 6 })], ['webp', (i, l) => i.webp({ quality: q - l, effort: 6 })]]) { const f = join(OUT, `${form}-${w}.${ext}`); let kb = 0, less = 0; do { await make(img.clone(), less).toFile(f); kb = statSync(f).size / 1024; less += 4; } while (kb > (w <= 1440 ? LIMIT[ext] : 1e9) && less < 32); console.log(`${form}-${w}.${ext}`, Math.round(kb), 'KB', less > 4 ? `quality lowered by ${less - 4}` : ''); } info[form].sizes.push(w); }
    info[form].tiny = 'data:image/webp;base64,' + (await sharp(src).resize(form === 'wide' ? 32 : 18).blur(.6).webp({ quality: 45 }).toBuffer()).toString('base64');
  }
  const kept = existsSync(join(ROOT, 'src/ui/cover.json')) ? JSON.parse(readFileSync(join(ROOT, 'src/ui/cover.json'), 'utf8')) : {}, data = { ...kept, ...Object.fromEntries(Object.entries(info).map(([k, v]) => [k, { ratio: +(v.w / v.h).toFixed(4), sizes: v.sizes, tiny: v.tiny }])) }; writeFileSync(join(ROOT, 'src/ui/cover.json'), JSON.stringify(data) + '\n');
  // The page shows the small picture and asks for the right size before any code runs.
  const page = join(ROOT, 'index.html'), old = readFileSync(page, 'utf8'), set = f => data[f].sizes.map(w => `./assets/cover/${f}-${w}.avif ${w}w`).join(', '), size = f => f === 'wide' ? 'max(100vw, 177.8vh)' : 'max(100vw, 56.3vh)';
  const block = `<!-- cover: written by tools/coverPhoto.mjs --><link rel="preload" as="image" type="image/avif" media="(orientation: landscape)" imagesrcset="${set('wide')}" imagesizes="${size('wide')}"><link rel="preload" as="image" type="image/avif" media="(orientation: portrait)" imagesrcset="${set('tall')}" imagesizes="${size('tall')}"><style>#ui:empty{background:url(${data.wide.tiny}) center/cover}@media (orientation:portrait){#ui:empty{background-image:url(${data.tall.tiny})}}</style><!-- /cover -->`;
  writeFileSync(page, /<!-- cover:.*?\/cover -->/s.test(old) ? old.replace(/<!-- cover:.*?\/cover -->/s, () => block) : old.replace('</head>', () => '  ' + block + '\n</head>'));
}
if (process.argv.includes('--encode')) { await encode(); process.exit(0); }

/** Drawing was off while the streets loaded, so the light from the sky is made now. wet: 0 is a dry road, 1 is rain. */
const LIGHT = async ({ hour, wet }) => { const S = game.debug.scene; S.renderer.render = window.draw; if (hour) { game.settings.patch({ time: hour }); game.hour = hour; } S.setSky(hour ?? S.hour, S.weather, true); if (wet) { const { env } = await import(performance.getEntriesByType('resource').map(e => e.name).find(n => /render\/materials\.ts/.test(n))); const set = S.setSky.bind(S); env.uWet.value = wet; S.setSky = (...a) => { set(...a); env.uWet.value = wet; }; } };
const { chromium } = createRequire((process.env.NODE_PATH ?? '.').split(':')[0] + '/x.js')('playwright'), up = await fetch(`http://localhost:${port}/index.html`).then(r => r.ok, () => false), vite = up ? null : spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(port), '--strictPort', '--bypass-lock'], { cwd: ROOT, stdio: 'ignore' }), stop = () => { vite?.kill(); }; process.on('exit', stop); for (const q of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(q, () => process.exit(1));
for (let i = 0; !up && i < 150; i++) { if (await fetch(`http://localhost:${port}/index.html`).then(r => r.ok, () => false)) break; await new Promise(q => setTimeout(q, 200)); }
mkdirSync(trial || KEEP, { recursive: true }); const cars = process.argv.includes('--cars') ? JSON.parse(readFileSync(join(ROOT, 'data/vehicles.json'), 'utf8')).models.map(m => m.id).filter(id => !only.length || only.includes(id)) : null;
for (const s of cars ? [SHOTS.card] : [...SHOTS.shots, ...(trial ? SHOTS.tries ?? [] : [])]) {
  if (!cars && only.length && !only.includes(s.name)) continue; const t0 = Date.now(), tall = s.form === 'tall', [W, H] = cars ? [720, 450] : trial ? tall ? [540, 960] : [1280, 720] : tall ? [1440, 2560] : [2560, 1440];
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] }), p = await b.newPage({ viewport: { width: 320, height: 200 }, deviceScaleFactor: 1 }); p.setDefaultTimeout(600000); p.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 200)));
  try {
    await p.goto(`http://localhost:${port}/index.html?test&fresh&q=${arg('tier', 'high')}&free=${s.near}`); await p.waitForFunction(() => window.game?.screen.value === 'driving'); await p.addStyleTag({ content: '#ui{display:none!important}' });
    const at = await p.evaluate(async s => {
      const g = game, S = g.debug.scene, w = S.world, d = g.debug.drive, R = S.renderer; window.draw = R.render; R.render = () => {}; g.settings.patch({ time: s.hour, timeFlow: false, density: s.density ?? 'light', reduceMotion: true, camera: 'chase' }); const [ax, ay] = s.aim, [nx, ny] = s.near.split(',').map(Number);
      const until = async f => { const t = performance.now(); while (!f() && performance.now() - t < 400000) await new Promise(q => setTimeout(q, 300)); }; await until(() => S.ready(nx, ny, 700));
      let best = null; if (s.at) best = { x: s.at[0], y: s.at[1], h: s.at[2] * Math.PI / 180, z: w.terrain(s.at[0], s.at[1]) }; else for (const e of w.edges.values()) { if (e.cls > 7 || e.len < 30 || e.flags & 8) continue; for (const dir of [1, -1]) { if (dir < 0 && !e.lb) continue; const q = w.at(e, dir, e.len / 2, e.hw * .45), k = Math.hypot(q.x - nx, q.y - ny), br = Math.atan2(ay - q.y, ax - q.x), f = Math.abs(Math.atan2(Math.sin(q.h - br), Math.cos(q.h - br))), v = k + Math.abs(f - (s.turn ?? 2.5)) * 120; if (!best || v < best.v) best = { ...q, v, cls: e.cls }; } }
      const c = d.car; await g.putCar(s.car, s.colour); const z = w.surface(best.x, best.y, best.z).z; const hold = () => { c.place(best.x, best.y, best.h + (s.yaw ?? 0) * Math.PI / 180, z); c.steer = s.steer ?? 0; d.lights = 'low'; d.noReverse = true; const l = d.traffic.agents; for (let i = l.length; i--;) if (Math.hypot(l[i].x - best.x, l[i].y - best.y) < (s.clear ?? 60)) l.splice(i, 1); }; hold(); await until(() => S.ready(best.x, best.y, 700)); setInterval(hold, 200); g.carLocked = true;
      const V = S.camera.position.constructor, eye = new V(), tgt = new V(), a = Math.atan2(ay - best.y, ax - best.x) + (s.off ?? 0) * Math.PI / 180, ex = best.x - Math.cos(a) * s.dist, ey = best.y - Math.sin(a) * s.dist;
      g.cam.update = () => { c.vx = 0; const q = S.camera; S.p(ex, ey, Math.max(w.terrain(ex, ey), z) + s.up, eye); S.p(best.x, best.y, z + (s.look ?? .8), tgt); q.position.copy(eye); q.up.set(0, 1, 0); q.lookAt(tgt); q.fov = s.fov; q.updateProjectionMatrix(); const X = q.aspect * 1000; q.setViewOffset(X, 1000, -(s.x - .5) * X, -(s.y - .5) * 1000, X, 1000); q.updateMatrixWorld(); if (g.rig) { g.rig.holder.visible = true; if (g.rig.spot) { const l = g.rig.spot, H = g.rig.holder; H.updateMatrixWorld(); S.p(ex - Math.sin(a) * 2.6, ey + Math.cos(a) * 2.6, z + 3.2, l.position); H.worldToLocal(l.position); l.target.position.set(.3, .35, 0); l.penumbra = 1; l.angle = .5; l.intensity = window.fill ?? s.fill ?? 0; } } };
      return { x: best.x | 0, y: best.y | 0, h: Math.round(best.h * 180 / Math.PI), cls: best.cls };
    }, s);
    let old = -1; for (let i = 0; i < 40; i++) { await p.waitForTimeout(1000); const n = await p.evaluate(() => game.debug.actors.sights.stats.loaded * 1e6 + game.debug.scene.stats.tiles); if (n === old && i > 14) break; old = n; }
    if (cars) {
      const sharp = createRequire(join(ROOT, 'x.js'))('sharp'), dir = join(ROOT, 'public/assets/cars'); mkdirSync(dir, { recursive: true }); await p.setViewportSize({ width: W, height: H });
      for (const [i, id] of cars.entries()) {
        await p.evaluate(async ([id, col]) => { await game.putCar(id, col); await new Promise(q => setTimeout(q, 400)); const S = game.debug.scene; S.renderer.render = window.draw; if (!window.lit) { window.lit = true; S.setSky(S.hour, S.weather, true); } await new Promise(q => { let n = 5; const f = () => n-- ? requestAnimationFrame(f) : q(); f(); }); game.debug.scene.renderer.render = () => {}; }, [id, SHOTS.paint[id] ?? SHOTS.paints[i % SHOTS.paints.length]]);
        const png = await p.screenshot(), out = join(dir, id + '.webp'); await sharp(png).resize(360, 225).webp({ quality: 74, effort: 6 }).toFile(out); console.log(id, Math.round(statSync(out).size / 1024 * 10) / 10, 'KB');
      } await b.close(); continue;
    }
    await p.setViewportSize({ width: W, height: H });
    // More hours give more pictures to choose from. The game takes the one of "hour", the others stay beside it as JPEG.
    for (const [hour, fill] of [...(s.hours ?? []).filter(h => h !== s.hour).map(h => [h]), ...(trial ? s.fills ?? [] : []).map(f => [s.hour, f]), [s.hour]]) {
      await p.evaluate(f => { window.fill = f; }, fill);
      await p.evaluate(LIGHT, { hour, wet: s.wet ?? 0 }); await p.evaluate(n => new Promise(q => { const f = () => n-- ? requestAnimationFrame(f) : q(); f(); }), 4); await p.evaluate(() => { game.debug.scene.renderer.render = () => {}; });
      await p.screenshot(!trial && hour === s.hour ? { path: join(KEEP, s.form + '.png') } : { path: join(trial || KEEP, `${s.name}_${hour}${fill === undefined ? '' : '_' + fill}.jpg`), type: 'jpeg', quality: 88 }); console.log(s.name, hour, JSON.stringify(at), Math.round((Date.now() - t0) / 1000), 's');
    }
  } catch (e) { console.log(s.name, 'FAILED', e.message.split('\n')[0]); process.exitCode = 1; } await b.close();
}
stop(); if (!trial && !cars && !process.exitCode) await encode(); process.exit();
