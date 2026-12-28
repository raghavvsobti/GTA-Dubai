// The drive screen must show the car and the road: no part of it stands in front of the car or between the car and the horizon, and no two parts cover each other.
//   NODE_PATH=$(npm root -g) node tests/e2e/hud.mjs [--port 5230] [--shots <folder>]
// Runs the screen without the 3D city (src/ui/dev) and compares its boxes with the box of the car from src/render/driveFit.ts, for the largest car.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }, ROOT = resolve(import.meta.dirname, '../..'), port = +arg('port', 5230), shots = arg('shots', ''), only = arg('only', '') /* --only clean: the phone screen alone */;
const need = p => { for (const r of [join(ROOT, 'x.js'), ...(process.env.NODE_PATH ?? '').split(':').filter(Boolean).map(d => d + '/x.js')]) try { return createRequire(r)(p); } catch { /* next place */ } throw new Error(`${p} is missing`); }, { chromium } = need('playwright');
const at = `http://localhost:${port}/`, up = () => fetch(at + 'index.html').then(r => r.ok, () => false), vite = await up() ? null : spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(port), '--strictPort'], { cwd: ROOT, stdio: 'ignore' }); process.on('exit', () => vite?.kill()); for (let i = 0; vite && i < 150 && !await up(); i++) await new Promise(q => setTimeout(q, 200));
const HTML = '<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><style>html,body{height:100%}body{margin:0;background:#5d6a6c}#car{position:fixed;border:2px dashed #ff0;box-sizing:border-box}</style></head><body><div id=world></div><div id=car></div><div id=ui></div><script type=module src=/src/ui/dev/main.tsx></script></body></html>';
const car = JSON.parse(readFileSync(join(ROOT, 'data/vehicles.json'), 'utf8')).models.reduce((a, b) => a.wid * a.h * a.len > b.wid * b.h * b.len ? a : b);
const SIZES = [[740, 360], [800, 450], [960, 540], [1280, 720], [768, 1024], [390, 844]];
/** roof: two things to read at once, there the space above the roof of the car is enough. */
const CASES = [
  { name: 'drive', set: "mock.hud.notice = { en: 'Indicate before you move across.', ar: 'استخدم الإشارة قبل أن تنتقل.' }[document.documentElement.lang === 'ar' ? 'ar' : 'en']" },
  { name: 'near the turn', set: 'mock.hud.notice = null; near = true' },
  { name: 'near, note', roof: true, set: 'near = true' },
  { name: 'long note', roof: true, set: "mock.hud.notice = 'All of Dubai is open. Drive anywhere, get out, walk, take photos.'" },
  { name: 'note and goal', roof: true, set: "mock.hud.notice = 'Parcel handed in. Leena has one worry less today.'; mock.hud.objective = 'Drive to Noor Freight, Business Bay'" },
  { name: 'two lines and goal', roof: true, set: "mock.hud.notice = 'The car is driving itself. Press any pedal to take over.'; mock.hud.objective = 'Drive to Desert near Al Lahbab'" },
  { name: 'call', set: "mock.story.view.set({ ...mock.story.view.value, call: { from: 'friend', ringing: false, line: { who: 'friend', text: { en: 'Take the second exit and keep right. I wait at the metro station.', ar: 'خذ المخرج الثاني وابق يمينا. أنتظرك عند محطة المترو.', hi: 'दूसरा एग्ज़िट लें और दाएँ रहें।' } } } })" },
  { name: 'photo of a place', set: "Object.defineProperty(mock.hud, 'speed', { configurable: true, get: () => 0, set() {} }); mock.sights.list.set([{ n: 1, x: 0, y: 0, r: 1e9 }])" },
  { name: 'yard', roof: true, set: "mock.hud.yard = { title: 'Garage parking', text: 'Drive forward past the bay, then reverse in slowly between the cones.', tries: 1, score: 92, at: 2, of: 5, left: 74, test: true, note: '', speed: 0, result: null }" },
  { name: 'reverse', roof: true, set: 'mock.hud.rear = { picture: true, zones: [1.2, .6, 2], front: null }' }, { name: 'ride', set: 'mock.hud.ride = true' },
];
const b = await chromium.launch(), p = await (await b.newContext({ serviceWorkers: 'block' })).newPage(); let bad = 0, n = 0; p.setDefaultTimeout(90000); p.on('pageerror', e => { bad++; console.log('PAGE ERROR', e.message); });
await p.routeWebSocket(/.*/, () => {}); await p.route('**/hud.html*', r => r.fulfill({ contentType: 'text/html', body: HTML })); if (shots) mkdirSync(shots, { recursive: true });
for (const input of only ? [] : ['touch', 'keyboard']) for (const [mode, q] of [['en', 'lang=en'], ['ar', 'lang=ar'], ['130 %', 'lang=en&text=1.3']]) {
 await p.setViewportSize({ width: 800, height: 450 }); await p.goto(`${at}hud.html?screen=driving&extra&input=${input}&${q}`); await p.waitForFunction('window.ready'); await p.evaluate("mock.settings.patch({ touchScreen: 'all' })");
  // The coach of the workbench speaks now and then, and the next turn is far away: both are set here.
  await p.evaluate(() => { let nav = null; window.near = false; Object.defineProperty(mock.hud, 'coach', { get: () => [], set() {} }); Object.defineProperty(mock.hud, 'nav', { get: () => nav && near ? { ...nav, dist: 350, shift: 1, shiftUrgent: true, after: 'right', ref: '50', toward: ['Al Safa Street', 'Al Sukook Street'], lanes: { count: 5, good: [3, 4], exitOnly: [4], trust: 'estimated' } } : nav, set(v) { nav = v; } }); });
 for (const c of mode === '130 %' ? CASES.slice(0, 6) : CASES) {
  await p.evaluate('near = false; Object.defineProperty(mock.hud, "speed", { configurable: true, writable: true, value: 82 }); Object.assign(mock.hud, { yard: null, rear: null, ride: false }); mock.story.view.set({ ...mock.story.view.value, call: null })'); await p.evaluate("mock.hud.objective = 'Change lanes three times'"); await p.evaluate(CASES[0].set); if (c.set) await p.evaluate(c.set);
  for (const [w, h] of SIZES) { if (input === 'touch' && w < h) continue; await p.setViewportSize({ width: w, height: h }); await p.waitForFunction("!!document.querySelector('.voice') === !!mock.hud.notice"); await p.waitForTimeout(c.name.startsWith('photo') ? 700 : 200);
    const r = await p.evaluate(async ([car, roof]) => {
      const { chaseBox, liftFor } = await import('/src/render/driveFit.ts'), W = innerWidth, H = innerHeight, B = chaseBox(car, W / H, 0, liftFor(car, W / H, window.floor ?? 1)), top = (roof ? B.top : B.horizon) * H, out = [];
      Object.assign(document.querySelector('#car').style, { left: B.x0 * W + 'px', width: (B.x1 - B.x0) * W + 'px', top: B.top * H + 'px', height: (B.wheels - B.top) * H + 'px' });
      const L = [...document.querySelectorAll('.hud-ahead > *, .cluster, .map-frame, .where, .hud-zoom, .hud-end > :not(.hud-top), .hud-top > *, .st-callbar, .st-ride, .touch-side, .touch-feet > *, .touch-steer > *')].map(e => [e.className.toString().split(' ')[0], e.getBoundingClientRect()]).filter(q => q[1].width), px = r => `${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)}`;
      L.forEach(([name, a], i) => { if (a.right > B.x0 * W && a.left < B.x1 * W && a.bottom > top + 24 * +roof && a.top < B.wheels * H - 1) out.push(`${name} covers the car or the road, ${px(a)}, free from ${Math.round(top)} to ${Math.round(B.wheels * H)}`); if (a.left < -1 || a.right > W + 1 || a.top < -1 || a.bottom > H + 1) out.push(`${name} is off the screen, ${px(a)}`);
        for (const [other, b] of L.slice(i + 1)) if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`${name} ${px(a)} covers ${other} ${px(b)}`); });
      for (const [k, s] of [['speed', '.speed b'], ['limit', '.limit b'], ['road', '.road-plate b'], ...(document.querySelector('.st-yard, .rear') ? [] : [['next turn', '.nav-dist']])]) if (!document.querySelector(s)?.getBoundingClientRect().width) out.push(`${k} is not on the screen`); return out;
    }, [car, !!c.roof]); if (c.name.startsWith('photo') && !await p.isVisible('.photo-key')) r.push('the photo button is missing'); n++; bad += r.length; for (const x of r) console.log(`${input} ${mode} ${c.name} ${w}x${h}: ${x}`); if (shots) await p.screenshot({ path: join(shots, `${input}-${mode.slice(0, 3)}-${c.name.replace(/\W+/g, '-')}-${w}.png`) }); }
} }
// The clean screen of a phone, by tilting, with the wheel and with the two arrows. The motion sensor is played by the page. Controls cover under 12 % of the screen, 18 % with something to steer on the glass, the areas under the thumbs are invisible.
const phone = await (await b.newContext({ serviceWorkers: 'block', hasTouch: true, isMobile: true, viewport: { width: 915, height: 412 } })).newPage(); phone.setDefaultTimeout(90000); phone.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 300))); phone.on('pageerror', e => { bad++; console.log('PAGE ERROR', e.message); });
await phone.routeWebSocket(/.*/, () => {}); await phone.route('**/hud.html*', r => r.fulfill({ contentType: 'text/html', body: HTML }));
const PHONES = [[740, 360], [800, 450], [915, 412], [412, 915]];
const CLEAN = [
  { name: 'drive', set: '' }, { name: 'near the turn', set: 'near = true' }, { name: 'note', set: "mock.hud.notice = 'Indicate before you move across.'" },
  { name: 'standstill', set: 'speed = 0' }, { name: 'more', set: '', more: true }, { name: 'explore', set: 'mock.hud.explore = {}; speed = 0; mock.hud.foot = { can: true }' },
  { name: 'stuck', set: "mock.hud.explore = {}; speed = 0; mock.hud.foot = { can: true }; mock.hud.stuck = 'You are against a car. Let go of the gas and hold the brake to back out.'" },
  { name: 'belt and handbrake', set: 'mock.hud.seatbelt = false; mock.hud.handbrake = true; speed = 0' },
];
for (const by of ['tilt', 'wheel', 'buttons']) for (const [mode, q] of by === 'tilt' ? [['en', 'lang=en'], ['ar', 'lang=ar']] : [['en', 'lang=en']]) for (const [w, h] of PHONES) {
  await phone.setViewportSize({ width: w, height: h });
  await phone.goto(`${at}hud.html?screen=driving&input=touch&${q}`); await phone.waitForFunction('window.ready');
  await phone.evaluate(() => { setInterval(() => dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 0, gamma: -60 })), 50); window.near = false; window.speed = 82; let nav = null; Object.defineProperty(mock.hud, 'coach', { get: () => [], set() {} }); Object.defineProperty(mock.hud, 'speed', { get: () => speed, set() {} }); Object.defineProperty(mock.hud, 'nav', { get: () => nav && near ? { ...nav, dist: 180, shift: 1, shiftUrgent: true } : nav, set(v) { nav = v; } }); mock.hud.notice = null; mock.hud.explore = null; mock.hud.seatbelt = true; mock.hud.handbrake = false; mock.settings.patch({ touchLayout: 'tilt', touchScreen: 'clean' }); }); await phone.evaluate(`mock.settings.patch({ touchLayout: '${by}' })`);
  await phone.waitForSelector('.hud-clean'); await phone.waitForTimeout(3600); /* the plate of the road is gone again */
  for (const c of CLEAN) {
    await phone.evaluate("near = false; speed = 82; mock.hud.notice = null; mock.hud.explore = null; mock.hud.foot = null; mock.hud.stuck = null; mock.hud.seatbelt = true; mock.hud.handbrake = false"); if (c.set) await phone.evaluate(c.set); if (c.more) { await phone.click('.cl-more'); await phone.waitForSelector('.cl-panel'); } await phone.waitForTimeout(350);
    const r = await phone.evaluate(async ([car, more, by]) => {
      const { chaseBox, liftFor } = await import('/src/render/driveFit.ts'), W = innerWidth, H = innerHeight, B = chaseBox(car, W / H, 0, liftFor(car, W / H, window.floor ?? 1)), out = [];
      Object.assign(document.querySelector('#car').style, { left: B.x0 * W + 'px', width: (B.x1 - B.x0) * W + 'px', top: B.top * H + 'px', height: (B.wheels - B.top) * H + 'px' });
      const boxes = sel => [...document.querySelectorAll(sel)].map(e => [e.className.toString().split(' ')[0] || e.tagName, e.getBoundingClientRect()]).filter(q => q[1].width);
      const controls = boxes('.cl-round, .cl-map > .signal, .cl-top > *, .cl-low > *, .cl-sign, .cl-keys > *, .cl-steer > *'), L = [...controls, ...boxes('.hud-ahead > *, .cl-panel > *')], px = r => `${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)}`;
      L.forEach(([name, a], i) => { if (!(more && a.width < 80) && a.right > B.x0 * W && a.left < B.x1 * W && a.bottom > B.horizon * H && a.top < B.wheels * H - 1) out.push(`${name} covers the car or the road, ${px(a)}, the car ${Math.round(B.x0 * W)} to ${Math.round(B.x1 * W)}, ${Math.round(B.horizon * H)} to ${Math.round(B.wheels * H)}`); if (a.left < -1 || a.right > W + 1 || a.top < -1 || a.bottom > H + 1) out.push(`${name} is off the screen, ${px(a)}`);
        for (const [other, b] of L.slice(i + 1)) if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`${name} ${px(a)} covers ${other} ${px(b)}`); });
      for (const [k, s] of [['speed', '.cl-speed'], ['the brake', '.cl-brake'], ['the gas', '.cl-throttle'], ['pause', '.cl-top [data-back]'], ['the map', '.cl-round'], ['the limit', '.cl-low .limit'], ...(by === 'tilt' ? [] : [['what steers', '.cl-steer']])]) if (!document.querySelector(s)?.getBoundingClientRect().width) out.push(`${k} is not on the screen`);
      for (const s of ['.cluster', '.hud-map', '.score', '.touch-side']) if (document.querySelector(s)) out.push(`${s} is on the clean screen`);
      const share = controls.reduce((n, [, a]) => n + a.width * a.height, 0) / (W * H) * 100; if (share >= (by === 'tilt' ? 12 : 18)) out.push(`controls cover ${share.toFixed(1)} %`); return { out, share };
    }, [car, !!c.more, by]); n++; bad += r.out.length; for (const x of r.out) console.log(`clean ${by} ${mode} ${c.name} ${w}x${h}: ${x}`); if (mode === 'en') console.log(`clean ${by} ${c.name} ${w}x${h}: controls cover ${r.share.toFixed(1)} %`); if (shots) await phone.screenshot({ path: join(shots, `clean-${by}-${mode}-${c.name.replace(/\W+/g, '-')}-${w}.png`) }); if (c.more) await phone.click('.cl-more'); }
}
// The result of a drive with five pieces of news: grade, stars and news have their own places, and the news takes two rows at most.
for (const [mode, q] of only ? [] : [['en', 'lang=en'], ['ar', 'lang=ar'], ['hi', 'lang=hi'], ['130 %', 'lang=en&text=1.3']]) for (const [w, h] of [...SIZES, [360, 640]]) {
  await p.setViewportSize({ width: w, height: h }); await p.goto(`${at}hud.html?screen=menu&still&${q}`); await p.waitForFunction('window.ready');
  await p.evaluate(() => { const r = mock.result.value, own = mock.missions.filter(m => m.id !== r.mission?.id).slice(0, 2).map(m => m.level = mock.profile.value.level); mock.result.set({ ...r, id: 'news', levelUp: !!own.length, completed: true, grade: 'A', overall: 100, criticalFail: null, story: null, incidents: [], practice: [], achievements: ['First journey', 'Night driver'], best: { was: 80, saved: true } }); mock.screen.set('results'); }); await p.waitForSelector('.win-new li'); await p.evaluate(() => document.fonts.ready.then(() => 0)); /* the wide letters of a late font make a third row */ await p.waitForTimeout(250);
  const r = await p.evaluate(large => { const out = [], box = e => e.getBoundingClientRect(), L = [...document.querySelectorAll('.win-grade, .win-text h1, .win-text > p, .win-new > li, .win-acts > *')].map(e => [e.className || e.tagName, box(e), e.closest('.win-acts') ? 1 : 0]);
    L.forEach(([n, a, s], i) => { if (a.left < -1 || a.right > innerWidth + 1) out.push(`${n} is off the screen`); for (const [m, b, t] of L.slice(i + 1)) if (s === t && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`${n} covers ${m}`); });
    const chips = [...document.querySelectorAll('.win-new > li')], rows = new Set(chips.map(c => Math.round(box(c).bottom))).size, more = document.querySelector('.win-rest'); if (rows > 2) out.push(`the news takes ${rows} rows`); if (!more && chips.length < 5) out.push('news is missing without a word'); if (more && !new RegExp(String(6 - (chips.length - 1))).test(more.textContent)) out.push(`the button says ${more.textContent} for ${chips.length - 1} of 6`);
    if (innerHeight >= 450 && !(large && innerWidth < 390)) { const w = document.querySelector('.win'); if (w.scrollHeight > w.clientHeight + 1) out.push('the result has to be scrolled'); } return out; }, mode === '130 %');
  n++; bad += r.length; for (const x of r) console.log(`result ${mode} ${w}x${h}: ${x}`); if (shots) await p.screenshot({ path: join(shots, `result-${mode.slice(0, 3)}-${w}.png`) });
}
console.log(`${n} screens with the ${car.id}, ${bad} problems`); await b.close(); process.exit(bad ? 1 : 0);
