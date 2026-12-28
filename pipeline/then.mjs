// The twelve pictures of 1994 for the story (src/game/story/pictures.ts). Every one is the game itself, seen from the place where the player stands, with the
// buildings that came later taken away, and developed like an old print. Nothing here is a photo of the real 1994, and the game says so under every picture.
// How far a place was built up is an estimate for the look of the picture. What the texts say about it is checked in docs/STORY.md.
// usage: node pipeline/then.mjs <folder for the raw pictures> [cache folder] [numbers ...]      then: python3 pipeline/then_print.py <folder>
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'; import { gunzipSync, gzipSync } from 'node:zlib'; import { resolve } from 'node:path';
import { createRequire } from 'node:module'; import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright'); // may be installed for the whole machine
const [out0, cache, ...nums] = process.argv.slice(2), out = resolve(out0 ?? 'then_raw'), port = 4900 + process.pid % 90; mkdirSync(out, { recursive: true });
/** Models of places that stood in 1994. The piers of the water taxis were built anew later, so the old picture shows the bare quay. */
const STOOD = new Set(['dwtc', 'deira_clocktower', 'al_fahidi_mosque', 'al_fahidi_west', 'al_fahidi_south', 'al_fahidi_north', 'al_fahidi_mid', 'grand_mosque', 'al_fahidi_fort', 'textile_souk', 'gold_souk', 'spice_souk', 'dhow_wharf', 'jumeirah_mosque', 'iranian_mosque', 'shindagha_saeed', 'creek_park_gate', 'hatta_heritage']);
/** Around each place: the tallest building that stays, the share of buildings and palms that stay, and whether there are roads. */
const AREAS = [[1, 2644, 1574, 38, .8, .3, 1], [2, -290, 2360, 24, .8, .2, 1], [3, 15, 2230, 16, .9, .3, 1], [4, -278, 1968, 18, .9, .3, 1], [5, -907, -1593, 9, .12, .1, 0], [6, -3527, -1190, 9, .6, .5, 1], [7, -10741, -10739, 6, .06, .1, 0], [8, -3182, -1625, 10, .7, .4, 1], [9, 2630, -1062, 26, .4, .15, 1], [10, -16996, -18750, 0, 0, 0, 0], [11, 31667, -21800, 0, 0, 0, 0], [12, 82697, -49434, 8, .6, .6, 1]];
const near = (x, y) => AREAS.reduce((a, b) => Math.hypot(a[1] - x, a[2] - y) < Math.hypot(b[1] - x, b[2] - y) ? a : b), chance = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const thin = j => {
  const [tx, ty] = j.t, A = near(tx * 1000 + 500, ty * 1000 + 500), [, , , tall, share, palms, roads] = A; j.b = j.b.filter(b => b[0] / 10 <= tall && chance(b[4] % 9973, b[0]) < share); j.bp = []; if (j.p.p) j.p.p = j.p.p.filter((p, i) => chance(p[0] + i, p[1]) < palms); j.rl = [];
  if (!roads) { j.jf = []; j.sw = []; j.md = []; j.g = j.g.filter(g => g[0] > 6); delete j.p.l; delete j.p.b; j.sg = []; j.ds = []; j.sx = []; j.cx = []; j.st = []; j.e = []; } return j;
};
const srv = await createServer({ root: process.cwd(), ...(cache ? { cacheDir: resolve(cache) } : {}), logLevel: 'error', server: { port, strictPort: true, hmr: false, watch: null } }); await srv.listen();
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 768, height: 512 }, serviceWorkers: 'block' })).newPage(), t0 = Date.now(); let last = ''; const say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0), ...a);
p.on('pageerror', e => say('error', String(e).slice(0, 200))); p.on('crash', () => say('the page crashed', last));
const change = (glob, f) => p.route(glob, async r => { const a = await r.fetch(); if (!a.ok()) return r.fulfill({ response: a }); let q = await a.body(); const zip = q[0] === 31 && q[1] === 139; if (zip) q = gunzipSync(q); const o = Buffer.from(JSON.stringify(f(JSON.parse(q.toString())))); await r.fulfill({ status: 200, contentType: 'application/octet-stream', body: zip ? gzipSync(o) : o }); });
await change('**/world/t/*.json.gz', thin); await change('**/world/landmarks.json', j => ({ ...j, landmarks: j.landmarks.filter(l => STOOD.has(l.id)) })); await change('**/world/skyline.json.gz', () => []); await change('**/world/rail.json.gz', j => ({ ...j, stations: [], runs: [], decks: [], piers: [], foot: [] }));
await p.route('**/world/shops/**', r => r.abort()); await p.route('**/world/city/**', r => r.abort());
try {
  await p.goto(`http://localhost:${port}/?test&fresh&q=low&auto`, { timeout: 120000 }); await p.waitForFunction(() => window.game?.up, null, { timeout: 240000 }); say('city is up');
  for (const n of nums.length ? nums.map(Number) : AREAS.map(a => a[0])) { const file = `${out}/${String(n).padStart(2, '0')}.png`; if (!nums.length && existsSync(file)) continue;
    try {
      await p.evaluate(async n => {
        const { PICTURES } = await import('/src/game/story/pictures.ts'), { blueVan } = await import('/src/render/outings/karak.ts'), { toy } = await import('/src/game/story/toys.ts'), q = PICTURES[n - 1]; game.closeStage(); await game.openLive({ id: q.beat, live: 'then', t: 'task', hour: q.hour, at: q, cast: [], steps: [] }, undefined);
        game.screen.set('scene'); document.querySelector('.dd')?.style.setProperty('visibility', 'hidden'); Object.assign(toy.line, { frame: null, snap: true }); game.scene.traffic.max = 0; game.scene.traffic.agents.length = 0; game.scene.traffic.people = n < 5 ? 14 : 3; game.s3.world.parked.keepClear(q.x, q.y, 700); q.drift = undefined;
        window.oldVan?.dispose(); window.oldVan = null; const side = n % 2 ? 3.4 : -3.4, at = q.van ?? (/* in front of the eye lies water */ [2, 3, 7].includes(n) ? null : { x: q.x + Math.cos(q.h) * 14 + Math.sin(q.h) * side, y: q.y + Math.sin(q.h) * 14 - Math.cos(q.h) * side, h: q.h - Math.PI / 2 + .35 }); if (at) { const v = window.oldVan = await blueVan({ level: 5, old: true }), z = game.s3.world.surface(at.x, at.y, game.s3.world.terrain(at.x, at.y)).z; game.s3.p(at.x, at.y, z, v.root.position); v.root.rotation.y = at.h; game.s3.scene.add(v.root); }
      }, n);
      for (let i = 0; i < 44; i++) { await p.waitForTimeout(500); if (i > 7 && await p.evaluate(() => game.debug.texturesReady)) break; } await p.waitForTimeout(2500); writeFileSync(file, await p.screenshot({ type: 'png' })); last = await p.evaluate(() => { const i = game.s3.renderer.info; return `tier ${game.debug.tier}, heap ${Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576)} MB, ${i.memory.geometries} geometries, ${i.memory.textures} textures, ${i.render.calls} calls, ${i.render.triangles} triangles, ${game.s3.world.tiles.size} tiles`; }).catch(() => ''); say('picture', n, last);
    } catch (e) { say('picture', n, 'failed', e.message.slice(0, 200)); }
  }
} catch (e) { say('failed', e.message.slice(0, 300)); }
await b.close(); await srv.close(); process.exit(0);
