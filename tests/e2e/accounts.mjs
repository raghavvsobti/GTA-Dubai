// Accounts end to end: our own server with an empty database, and two devices in two browser contexts that share nothing else.
// Usage: npx vite build && node tests/e2e/accounts.mjs [--dist dir] [--out dir] [--only a,b]. With DATABASE_URL the server uses that PostgreSQL database, which has to be empty.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; }, out = arg('--out', 'test-results'), only = arg('--only', '').split(',').filter(Boolean), PORT = +arg('--port', 4392), URL_ = `http://127.0.0.1:${PORT}/`; mkdirSync(out, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'dd-acc-')); let srv;
async function serve() { srv = spawn(process.execPath, ['server/main.ts'], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, DD_PORT: String(PORT), DD_DB: join(tmp, 'test.db'), DD_DIST: arg('--dist', 'dist'), DD_LOG: '0' } }); await new Promise((ok, no) => { srv.stdout.on('data', d => String(d).includes('server on') && ok()); srv.on('exit', c => no(new Error('the server stopped, code ' + c))); }); }
const halt = () => new Promise(ok => { srv.removeAllListeners('exit'); srv.on('exit', ok); srv.kill(); });
process.on('exit', () => { srv?.kill(); rmSync(tmp, { recursive: true, force: true }); });
await serve(); const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), fails = [], T0 = Date.now(), check = (ok, what) => { console.log(ok ? '  ok  ' : '  FAIL', what, `(${Math.round((Date.now() - T0) / 1000)} s)`); if (!ok) fails.push(what); };

const PASS = 'three plain words 7', NEXT = 'another long word 8', button = (p, name) => p.getByRole('button', { name, exact: true });
/** Three pictures a second. Two 3D games on a software renderer leave no time for anything else. */
const slow = p => p.addInitScript(() => { window.pace = 330; window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), window.pace); window.cancelAnimationFrame = clearTimeout; });
/** The device in use gets the machine. The others draw one picture in six seconds, their game and their sync go on. */
const front = async p => { for (const c of browser.contexts()) for (const q of c.pages()) await q.evaluate(n => { window.pace = n; }, q === p ? 330 : 6000).catch(() => {}); };
async function device({ real, ...o } = {}) {
  const c = await browser.newContext({ viewport: { width: 420, height: 800 }, serviceWorkers: 'block', acceptDownloads: true, ...o }), p = await c.newPage(); p.setDefaultTimeout(240000); await front(p); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); await slow(p); await p.goto(URL_ + '?test&q=low'); await at(p, 'onboarding'); if (!real) await flat(p); return p;
}
/** Story screens and story drives without their 3D street, to keep the test short. The story opens with a drive now, so a new profile would load one on every device. The part scene looks at the real ones. */
const flat = p => p.evaluate(() => { game.showStory = async k => game.go(k === 'scene' || k === 'create' ? 'menu' : k); const start = game.start.bind(game); game.start = async o => o.story ? game.go('menu') : start(o); });
const at = (p, ...s) => p.waitForFunction(s => window.game && s.includes(game.screen.value), s, { timeout: 400000 });
const synced = p => p.waitForFunction(() => game.sync.state.value.save === 'saved', null, { timeout: 240000 });
const look = p => p.evaluate(() => { const q = game.profile.value; return { name: q.name, cars: q.cars.length, beat: q.story?.beat ?? null, done: Object.keys(q.story?.done ?? {}).length, money: q.money }; });
/** Finishes the next n steps of the story, as its screens do at the end of a step. The look ahead that opens the story is no step: any end of it counts and it leaves no mark, so it is ended first. */
const play = async (p, n) => { await p.evaluate(() => { while (game.story.beat?.ahead) game.story.finish(false); }); for (let i = 0; i < n; i++) { const was = (await look(p)).beat; await p.evaluate(() => game.story.finish(false)); if ((await look(p)).beat === was) throw new Error('the story stands still at ' + was); } await p.evaluate(() => game.go('menu')); };
async function form(p, user, pass, code) { if (code) await p.getByRole('textbox', { name: 'Recovery code' }).fill(code); await p.locator('input[name=username]').fill(user); await p.locator('.acc-field input[autocomplete$=password]').last().fill(pass); await p.locator('.acc-form button[type=submit]').click(); }
async function takeCode(p) { const code = await p.locator('.acc-code').innerText(); check(/^([0-9A-Z]{5}-){3}[0-9A-Z]{5}$/.test(code), 'a recovery code shows'); check(await button(p, 'Continue').isDisabled(), 'the player confirms before it goes away'); const [f] = await Promise.all([p.waitForEvent('download'), button(p, 'Download').click()]); check(readFileSync(await f.path(), 'utf8').includes(code), 'the file holds the code'); await p.getByRole('checkbox', { name: 'I saved it' }).check(); await button(p, 'Continue').click(); return code; }
async function register(p, user, name) { await button(p, 'Create account').click(); await form(p, user, PASS); const code = await takeCode(p); await p.locator('.front-card input[autocomplete=nickname]').fill(name); await p.locator('.front-card button.front-way').nth(1).click(); await p.waitForFunction(() => game.story.state && game.screen.value !== 'loading', null, { timeout: 240000 }); return code; }
async function signIn(p, user, pass = PASS) { await button(p, 'Sign in').click(); await form(p, user, pass); }
const account = async p => { await p.evaluate(() => game.go('settings')); await p.locator('.tabs [data-id=account]').click(); await p.locator('.acc-panel').waitFor(); };
const logOut = async p => { await account(p); await p.locator('.acc-panel > .acts').getByRole('button', { name: 'Log out' }).click(); await at(p, 'onboarding'); };

const tests = {
  /** The real 3D street of a story scene, under the Content-Security-Policy of the server. */
  async scene() {
    // The story opens with a drive one year later, then the hero gets a face in a room, then the first parts follow.
    const p = await device({ real: true }); await p.locator('.front-play').click(); await p.evaluate(() => game.createProfile('Asha', true)); await at(p, 'driving'); check(await p.evaluate(() => !!game.story.beat?.ahead && game.hud.explore === true), 'the 3D street of the first part of the story, a drive, loads'); await p.screenshot({ path: `${out}/scene-drive.png` });
    await p.evaluate(() => game.endDrive()); await at(p, 'create'); check(await p.evaluate(() => game.story.beat?.id === 'earlier' && !Object.keys(game.story.state.done).length), 'the room behind the screen for the look of the hero loads, and the look ahead left no mark'); await p.screenshot({ path: `${out}/scene-create.png` });
    await p.evaluate(async () => { while (game.story.beat.t !== 'scene') game.story.finish(false); await game.story.play(); }); await at(p, 'scene'); await p.waitForTimeout(3000); check(await p.evaluate(() => !!game.scene), 'a story scene opens with its people'); await p.screenshot({ path: `${out}/scene.png` }); check(!p.errs.length, 'no errors ' + p.errs.slice(0, 2));
  },
  async story() {
    const a = await device(); await a.screenshot({ path: `${out}/account-first.png` }); const code = await register(a, 'asha', 'Asha'); { const o = await a.evaluate(() => ({ ahead: !!game.story.beat?.ahead, first: game.story.script.beats[0].id, beat: game.story.beat?.id })); check(o.ahead && o.beat === o.first, `a new account starts at the look ahead (${o.beat})`); }
    await play(a, 3); const s = await look(a); check(s.done === 3, `device A played three steps and stands at ${s.beat}`); await synced(a);
    const b = await device(); await signIn(b, 'asha'); await at(b, 'menu'); const t = await look(b); check(JSON.stringify(t) === JSON.stringify(s), `device B stands at the same step ${t.beat} with the same money`); check(await b.evaluate(() => game.story.beat.id) === s.beat, 'the story engine of device B goes on there');
    await play(b, 1); await synced(b); await a.evaluate(() => game.sync.now()); check((await look(a)).beat === (await look(b)).beat, 'device A follows device B'); await front(a); await a.reload(); await at(a, 'menu'); check((await look(a)).done === 4, 'device A keeps it after a reload');
    await a.evaluate(() => game.profile.patch({ money: game.profile.value.money + 250, updated: new Date().toISOString() })); await b.evaluate(() => game.profile.patch({ properties: [...game.profile.value.properties, 'marina'], updated: new Date().toISOString() })); await synced(a); await synced(b); await a.evaluate(() => game.sync.now()); await b.evaluate(() => game.sync.now()); await a.evaluate(() => game.sync.now());
    const [x, y] = await Promise.all([a, b].map(p => p.evaluate(() => [game.profile.value.money, game.profile.value.properties.includes('marina')]))); check(x[0] === y[0] && x[1] && y[1] && x[0] === (await look(b)).money, `both devices at once lose nothing (${x})`);
    await front(a); await logOut(a); check(await a.evaluate(() => Object.keys(localStorage).filter(k => k !== 'dd.settings').length) === 0, 'after the log out only the settings stay on device A'); check(await button(a, 'Create account').isVisible(), 'the account screen is back'); await signIn(a, 'asha', 'wrong words 123'); check(await a.getByRole('alert').innerText() === 'The username or the password is wrong.', 'a wrong password gets one plain answer');
    await button(a, 'Forgot password').click(); await form(a, 'asha', NEXT, code); const again = await takeCode(a); check(again !== code, 'recovery gives a new code'); await at(a, 'menu'); { const r = await look(a); check(r.done === 4 && r.cars === 0, 'recovery brings the story back, still without a car'); }
    await front(b); await play(b, 1); await b.waitForFunction(() => game.sync.state.value.save === 'expired', null, { timeout: 240000 }); const e = await look(b); check(e.done === 5, 'the signed-out device keeps its progress'); await account(b); await b.screenshot({ path: `${out}/account-expired.png` }); await form(b, 'asha', NEXT); await synced(b); await a.evaluate(() => game.sync.now()); check((await look(a)).done === 5, 'after the new sign in that progress is in the account'); check(![...a.errs, ...b.errs].length, 'no errors ' + [...a.errs, ...b.errs].slice(0, 2));
  },
  /** No menu stands between two parts. What a part brought is saved the moment it ends, also when the player closes the game in the middle of the next part. */
  async flow() {
    const a = await device(); await register(a, 'kiran', 'Kiran'); await play(a, 1); const was = await look(a);
    await a.evaluate(() => game.story.finish()); const s = await look(a); check(s.done === was.done + 1 && s.beat !== was.beat && await a.evaluate(() => game.story.flows), `a part ends and the next one starts by itself (${was.beat} to ${s.beat})`);
    await a.reload(); await at(a, 'menu', 'paused'); check(JSON.stringify(await look(a)) === JSON.stringify(s), 'a reload in the middle of the next part keeps the step and the money'); await synced(a);
    const b = await device(); await signIn(b, 'kiran'); await at(b, 'menu'); check(JSON.stringify(await look(b)) === JSON.stringify(s), `a second device goes on at the same step ${s.beat}`);
    // The look ahead alone: a player who only saw the opening drive goes on behind it on every device.
    const c = await device(); await register(c, 'noor', 'Noor'); await c.evaluate(() => game.story.result({ completed: false, score: 0, critical: false, km: 0, min: 0 })); const o = await look(c); check(o.done === 0 && o.beat === 'earlier', `any end of the look ahead moves the story on, without a mark (${o.beat})`); await synced(c);
    await front(b); await logOut(b); await signIn(b, 'noor'); await at(b, 'menu', 'create'); check((await look(b)).beat === 'earlier', 'the account knows that the look ahead is over'); check(![...a.errs, ...b.errs, ...c.errs].length, 'no errors ' + [...a.errs, ...b.errs, ...c.errs].slice(0, 2));
  },
  async guest() {
    const a = await device(); await register(a, 'ravi', 'Ravi'); await play(a, 2); await synced(a);
    const g = await device(); await g.locator('.front-play').click(); await g.evaluate(() => game.createProfile('Guest', true)); await play(g, 1); await account(g); check((await g.locator('.acc-mark').innerText()).includes('this device only'), 'a guest reads where the progress is'); await form(g, 'ravi', PASS);
    await g.getByRole('dialog').waitFor(); await g.screenshot({ path: `${out}/account-ask.png` }); check(await button(g, 'Continue').isDisabled(), 'nothing is picked for the player'); check((await look(g)).name === 'Guest', 'nothing changes before the answer'); await g.getByRole('radio', { name: /Keep the account/ }).click(); await button(g, 'Continue').click(); await g.waitForFunction(() => game.profile.value.name === 'Ravi'); check((await look(g)).done === 2, 'the story of the account replaces the guest'); check(!g.errs.length, 'no errors ' + g.errs.slice(0, 2));
    await g.evaluate(() => game.wipe()); await at(g, 'onboarding'); await a.evaluate(() => game.sync.now()); check((await look(a)).name === 'Ravi', 'deleting the progress on one device leaves the account alone');
  },
  async offline() {
    const a = await device(); await register(a, 'meera', 'Meera'); await play(a, 1); await synced(a); await a.context().setOffline(true); await play(a, 2); await a.waitForFunction(() => game.sync.state.value.save === 'offline', null, { timeout: 240000 }); check(true, 'without a connection the game says that the progress stays on the device');
    await account(a); await a.locator('.acc-mark', { hasText: 'Kept on this device' }).waitFor(); check(true, 'the settings say so'); await a.locator('.acc-panel > .acts').getByRole('button', { name: 'Log out' }).click(); await button(a, 'Log out and lose it').waitFor(); await a.screenshot({ path: `${out}/account-offline.png` }); check((await look(a)).done === 3, 'the log out warns and keeps everything'); await button(a, 'Cancel').click();
    await a.context().setOffline(false); await synced(a); const b = await device(); await signIn(b, 'meera'); await at(b, 'menu'); check((await look(b)).done === 3, 'when the connection returns the account gets the rest by itself'); check(!a.errs.length, 'no errors ' + a.errs.slice(0, 2));
  },
  async down() {
    await halt(); const c = await browser.newContext({ viewport: { width: 420, height: 800 }, serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(240000); await slow(p); await serve(); await p.route('**/api/**', r => r.abort()); await p.goto(URL_ + '?test&q=low'); await at(p, 'onboarding'); await p.getByText('The account server does not answer.').waitFor(); await p.screenshot({ path: `${out}/account-down.png` }); check(true, 'a missing server is named');
    await p.locator('.front-play').click(); check(await p.locator('.front-card input[autocomplete=nickname]').isVisible(), 'the game goes on without it'); await p.unroute('**/api/**');
  },
};
for (const [k, f] of Object.entries(tests).filter(([k]) => !only.length || only.includes(k))) { console.log(k); try { await f(); } catch (e) { check(false, `${k}: ${String(e.message).split('\n').slice(0, 3).join(' ')}`); let i = 0; for (const c of browser.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${out}/fail-${k}-${i++}.png` }).catch(() => {}); } for (const c of browser.contexts()) await c.close().catch(() => {}); }
await browser.close(); await halt(); console.log(fails.length ? `${fails.length} FAILED` : 'ALL PASSED'); process.exit(fails.length ? 1 : 0);
