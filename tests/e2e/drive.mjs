// End to end in Chromium against the production build: first start, a whole mission, crash recovery, offline start.
// Usage: npx vite build && node tests/e2e/drive.mjs [--out dir] [--only a,b]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; }, out = arg('--out', 'test-results'), only = arg('--only', '').split(',').filter(Boolean), PORT = +arg('--port', 4391), URL_ = `http://localhost:${PORT}/index.html`; mkdirSync(out, { recursive: true });
const srv = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: ['ignore', 'pipe', 'inherit'] }); process.on('exit', () => srv.kill());
await new Promise((ok, no) => { setTimeout(() => no(new Error('the preview server gave no address in 60 s')), 60000).unref(); srv.stdout.on('data', d => String(d).includes('Local') && ok()); /* CI output has colour codes inside "Local:" */ srv.on('exit', c => no(new Error('the preview server stopped, code ' + c))); });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), fails = [];
const screen = (p, s, ms = 180000) => p.waitForFunction(s => window.game && s.includes(window.game.screen.value), s, { timeout: ms });
const check = (ok, what) => { console.log(ok ? '  ok  ' : '  FAIL', what); if (!ok) fails.push(what); };
async function page(o = {}) { const c = await browser.newContext({ viewport: { width: 800, height: 450 }, serviceWorkers: 'block', ...o }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); }); return p; }
const tests = {
  async start() {
    const p = await page(); await p.goto(URL_ + '?test'); await screen(p, ['onboarding']); await p.locator('input[type=text], input:not([type])').first().fill('Amal'); for (let i = 0; i < 3; i++) await p.locator('footer button[type=submit]').click(); await screen(p, ['menu']);
    check(await p.evaluate(() => game.profile.value.name) === 'Amal', 'the first start makes a profile'); await p.screenshot({ path: `${out}/menu.png` }); await p.evaluate(() => game.go('map')); await p.locator('input').first().fill('burj khalifa'); await p.waitForTimeout(700);
    check((await p.locator('body').innerText()).includes('Burj Khalifa'), 'search finds the Burj Khalifa'); check(await p.evaluate(() => game.search('برج خليفة')[0]?.name) === 'Burj Khalifa', 'search works in Arabic'); await p.reload(); await screen(p, ['menu']); check(true, 'the profile is there after a reload'); check(!p.errs.length, 'no errors ' + p.errs.slice(0, 2)); await p.context().close();
  },
  async mission() {
    const p = await page(); await p.goto(URL_ + '?test&fresh&auto&q=low&warp=16&m=karama-burj'); await screen(p, ['driving']); const t0 = Date.now(); let n = 0, mem = [], tiles = 0;
    while (Date.now() - t0 < 600000) { await p.waitForTimeout(4000); const s = await p.evaluate(() => ({ s: game.screen.value, left: game.hud.nav?.remaining | 0, road: game.hud.road, score: game.hud.score, tiles: game.debug.scene.world.tiles.size, geo: game.debug.scene.renderer.info.memory.geometries, t: game.debug.drive?.t | 0 })); if (n++ % 4 === 0) { console.log('   ', JSON.stringify(s)); await p.screenshot({ path: `${out}/drive-${n}.png` }); } if (s.s !== 'driving') break; mem.push(s.geo); tiles = Math.max(tiles, s.tiles); }
    const r = await p.evaluate(() => game.result.value && { ...game.result.value, path: game.result.value.path.length }); await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/results.png` }); check(!!r?.completed, 'the car reaches the Burj Khalifa'); check(r?.distance > 7500 && r?.distance < 12000, `distance ${r?.distance} m`); console.log('   ', r?.overall, r?.grade, r?.criticalFail, JSON.stringify(r?.incidents?.map(i => i.rule + ' ' + i.count)));
    check(tiles <= 40, `never more than 40 tiles loaded (${tiles})`); check(Math.max(...mem.slice(-5)) < mem[2] * 3 + 400, `geometry count stays bounded (${mem[2]} to ${mem.at(-1)})`); check(await p.evaluate(() => game.profile.value.history.length) === 1, 'the drive is in the history'); check(!p.errs.length, 'no errors ' + p.errs.slice(0, 2)); await p.context().close();
  },
  async recovery() {
    const p = await page(); await p.goto(URL_ + '?test&auto&q=low&warp=6&m=karama-burj'); await screen(p, ['driving']); await p.waitForFunction(() => game.debug.drive?.t > 45, null, { timeout: 180000 }); const a = await p.evaluate(() => [game.hud.x, game.hud.y]); await p.goto(URL_ + '?test&auto&q=low'); await screen(p, ['paused', 'menu']);
    const b = await p.evaluate(() => [game.screen.value, game.debug.drive?.car.x, game.debug.drive?.car.y]); check(b[0] === 'paused' && Math.hypot(b[1] - a[0], b[2] - a[1]) < 120, `a killed drive comes back where it was (${Math.round(Math.hypot(b[1] - a[0], b[2] - a[1]))} m)`); check(await p.evaluate(() => !!game.activeRoute.value), 'the route comes back too'); await p.context().close();
  },
  async context() {
    const p = await page(); await p.goto(URL_ + '?test&auto&q=medium&warp=6&m=karama-burj'); await screen(p, ['driving']); await p.waitForFunction(() => game.debug.drive?.t > 20, null, { timeout: 180000 });
    const a = await p.evaluate(() => { globalThis.before = 1; history.replaceState(null, '', '?test&auto&q=medium'); const at = [game.hud.x, game.hud.y], x = document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); x.loseContext(); setTimeout(() => x.restoreContext(), 300); return at; });
    await p.waitForFunction(() => !globalThis.before && window.game && ['paused', 'error', 'menu'].includes(game.screen.value), null, { timeout: 180000 });
    const b = await p.evaluate(() => [game.screen.value, game.debug.drive?.car.x, game.debug.drive?.car.y, game.error.value]); check(b[0] === 'paused' && Math.hypot(b[1] - a[0], b[2] - a[1]) < 120, `the drive comes back after a lost graphics context (${b[0]} ${b[3] ?? ''})`); await p.context().close();
  },
  async offline() {
    const p = await page({ serviceWorkers: 'allow' }); await p.goto(URL_ + '?test&q=low'); await screen(p, ['onboarding']); await p.evaluate(() => { game.createProfile('Offline'); return navigator.serviceWorker.ready; }); await p.reload(); await screen(p, ['menu']); await p.waitForTimeout(3000); await p.context().setOffline(true); await p.reload();
    await screen(p, ['menu', 'error']).catch(() => {}); check(await p.evaluate(() => window.game?.screen.value) === 'menu', 'the game starts without a connection'); await p.screenshot({ path: `${out}/offline.png` }); if (p.errs.length) console.log('   ', p.errs.slice(0, 5)); await p.context().close();
  },
};
const run = Object.entries(tests).filter(([k]) => !only.length || only.includes(k)); for (const [k, f] of run) { console.log(k); try { await f(); } catch (e) { check(false, `${k}: ${String(e.message).split('\n')[0]}`); } for (const c of browser.contexts()) await c.close().catch(() => {}); /* a part that failed must not keep a game running */ }
await browser.close(); srv.kill(); console.log(fails.length ? `${fails.length} FAILED` : 'ALL PASSED'); process.exit(fails.length ? 1 : 0);
