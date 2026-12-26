// The drive screen must show the car and the road: no part of it stands in front of the car or between the car and the horizon, and no two parts cover each other.
//   NODE_PATH=$(npm root -g) node tests/e2e/hud.mjs [--port 5230] [--shots <folder>]
// Runs the screen without the 3D city (src/ui/dev) and compares its boxes with the box of the car from src/render/driveFit.ts, for the largest car.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }, ROOT = resolve(import.meta.dirname, '../..'), port = +arg('port', 5230), shots = arg('shots', '');
const need = p => { for (const r of [join(ROOT, 'x.js'), ...(process.env.NODE_PATH ?? '').split(':').filter(Boolean).map(d => d + '/x.js')]) try { return createRequire(r)(p); } catch { /* next place */ } throw new Error(`${p} is missing`); }, { chromium } = need('playwright');
const at = `http://localhost:${port}/`, up = () => fetch(at + 'index.html').then(r => r.ok, () => false), vite = await up() ? null : spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(port), '--strictPort'], { cwd: ROOT, stdio: 'ignore' }); process.on('exit', () => vite?.kill()); for (let i = 0; vite && i < 150 && !await up(); i++) await new Promise(q => setTimeout(q, 200));
const HTML = '<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><style>html,body{height:100%}body{margin:0;background:#5d6a6c}#car{position:fixed;border:2px dashed #ff0;box-sizing:border-box}</style></head><body><div id=world></div><div id=car></div><div id=ui></div><script type=module src=/src/ui/dev/main.tsx></script></body></html>';
const car = JSON.parse(readFileSync(join(ROOT, 'data/vehicles.json'), 'utf8')).models.reduce((a, b) => a.wid * a.h * a.len > b.wid * b.h * b.len ? a : b);
const SIZES = [[740, 360], [800, 450], [1280, 720], [390, 844]];
/** roof: two things to read at once, there the space above the roof of the car is enough. */
const CASES = [
  { name: 'drive', set: "mock.hud.notice = { en: 'Indicate before you move across.', ar: 'استخدم الإشارة قبل أن تنتقل.' }[document.documentElement.lang === 'ar' ? 'ar' : 'en']" },
  { name: 'near the turn', set: 'mock.hud.notice = null; near = true' },
  { name: 'near, note', roof: true, set: 'near = true' },
  { name: 'long note', roof: true, set: "mock.hud.notice = 'Explore mode has no rules. Real roads have. Learn them in the story and the school.'" },
  { name: 'call', set: "mock.story.view.set({ ...mock.story.view.value, call: { from: 'friend', ringing: false, line: { who: 'friend', text: { en: 'Take the second exit and keep right. I wait at the metro station.', ar: 'خذ المخرج الثاني وابق يمينا. أنتظرك عند محطة المترو.', hi: 'दूसरा एग्ज़िट लें और दाएँ रहें।' } } } })" },
  { name: 'photo of a place', set: "Object.defineProperty(mock.hud, 'speed', { configurable: true, get: () => 0, set() {} }); mock.sights.list.set([{ n: 1, x: 0, y: 0, r: 1e9 }])" },
  { name: 'yard', roof: true, set: "mock.hud.yard = { title: 'Garage parking', text: 'Drive forward past the bay, then reverse in slowly between the cones.', tries: 1, score: 92, at: 2, of: 5, left: 74, test: true, note: '', speed: 0, result: null }" },
  { name: 'reverse', roof: true, set: 'mock.hud.rear = { picture: true, zones: [1.2, .6, 2], front: null }' }, { name: 'ride', set: 'mock.hud.ride = true' },
];
const b = await chromium.launch(), p = await (await b.newContext({ serviceWorkers: 'block' })).newPage(); let bad = 0, n = 0; p.setDefaultTimeout(90000); p.on('pageerror', e => { bad++; console.log('PAGE ERROR', e.message); });
await p.routeWebSocket(/.*/, () => {}); await p.route('**/hud.html*', r => r.fulfill({ contentType: 'text/html', body: HTML })); if (shots) mkdirSync(shots, { recursive: true });
for (const input of ['touch', 'keyboard']) for (const [mode, q] of [['en', 'lang=en'], ['ar', 'lang=ar'], ['130 %', 'lang=en&text=1.3']]) {
 await p.setViewportSize({ width: 800, height: 450 }); await p.goto(`${at}hud.html?screen=driving&extra&input=${input}&${q}`); await p.waitForFunction('window.ready');
  // The coach of the workbench speaks now and then, and the next turn is far away: both are set here.
  await p.evaluate(() => { let nav = null; window.near = false; Object.defineProperty(mock.hud, 'coach', { get: () => [], set() {} }); Object.defineProperty(mock.hud, 'nav', { get: () => nav && near ? { ...nav, dist: 350, shift: 1, shiftUrgent: true, after: 'right', ref: '50', toward: ['Al Safa Street', 'Al Sukook Street'], lanes: { count: 5, good: [3, 4], exitOnly: [4], trust: 'estimated' } } : nav, set(v) { nav = v; } }); });
 for (const c of mode === '130 %' ? CASES.slice(0, 4) : CASES) {
  await p.evaluate('near = false; Object.defineProperty(mock.hud, "speed", { configurable: true, writable: true, value: 82 }); Object.assign(mock.hud, { yard: null, rear: null, ride: false }); mock.story.view.set({ ...mock.story.view.value, call: null })'); await p.evaluate(CASES[0].set); if (c.set) await p.evaluate(c.set);
  for (const [w, h] of SIZES) { if (input === 'touch' && w < h) continue; await p.setViewportSize({ width: w, height: h }); await p.waitForFunction("!!document.querySelector('.voice') === !!mock.hud.notice"); await p.waitForTimeout(c.name.startsWith('photo') ? 700 : 200);
    const r = await p.evaluate(async ([car, roof]) => {
      const { chaseBox, liftFor } = await import('/src/render/driveFit.ts'), W = innerWidth, H = innerHeight, B = chaseBox(car, W / H, 0, liftFor(car, W / H, window.floor ?? 1)), top = (roof ? B.top : B.horizon) * H, out = [];
      Object.assign(document.querySelector('#car').style, { left: B.x0 * W + 'px', width: (B.x1 - B.x0) * W + 'px', top: B.top * H + 'px', height: (B.wheels - B.top) * H + 'px' });
      const L = [...document.querySelectorAll('.hud-ahead > *, .cluster, .map-frame, .where, .hud-end > :not(.hud-top), .hud-top > *, .st-callbar, .st-ride, .touch-side, .touch-feet > *, .touch-steer > *')].map(e => [e.className.toString().split(' ')[0], e.getBoundingClientRect()]).filter(q => q[1].width), px = r => `${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)}`;
      L.forEach(([name, a], i) => { if (a.right > B.x0 * W && a.left < B.x1 * W && a.bottom > top + 24 * +roof && a.top < B.wheels * H - 1) out.push(`${name} covers the car or the road, ${px(a)}, free from ${Math.round(top)} to ${Math.round(B.wheels * H)}`); if (a.left < -1 || a.right > W + 1 || a.top < -1 || a.bottom > H + 1) out.push(`${name} is off the screen, ${px(a)}`);
        for (const [other, b] of L.slice(i + 1)) if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`${name} ${px(a)} covers ${other} ${px(b)}`); });
      for (const [k, s] of [['speed', '.speed b'], ['limit', '.limit b'], ['road', '.road-plate b'], ...(document.querySelector('.st-yard, .rear') ? [] : [['next turn', '.nav-dist']])]) if (!document.querySelector(s)?.getBoundingClientRect().width) out.push(`${k} is not on the screen`); return out;
    }, [car, !!c.roof]); if (c.name.startsWith('photo') && !await p.isVisible('.photo-key')) r.push('the photo button is missing'); n++; bad += r.length; for (const x of r) console.log(`${input} ${mode} ${c.name} ${w}x${h}: ${x}`); if (shots) await p.screenshot({ path: join(shots, `${input}-${mode.slice(0, 3)}-${c.name.replace(/\W+/g, '-')}-${w}.png`) }); }
} }
console.log(`${n} screens with the ${car.id}, ${bad} problems`); await b.close(); process.exit(bad ? 1 : 0);
