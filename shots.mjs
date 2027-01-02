import { chromium } from 'playwright';
import { createServer } from 'node:http'; import { readFile, mkdir } from 'node:fs/promises'; import { extname, join } from 'node:path';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' };
createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); try { const b = await readFile(join('landing/dist', p === '/' ? 'index.html' : p)); r.writeHead(200, { 'content-type': T[extname(p === '/' ? '.html' : p)] ?? 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(8123);
await mkdir('shots', { recursive: true }); const b = await chromium.launch(), log = [];
await Promise.all([[1440, 900], [1024, 768], [820, 1180], [390, 844], [320, 640], [1920, 1080]].map(async ([w, h]) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900, deviceScaleFactor: w < 500 ? 2 : 1 }), p = await c.newPage(), say = m => log.push(`${w}: ${m}`);
  p.on('console', m => m.type() === 'error' && say('console ' + m.text())); p.on('pageerror', e => say('ERROR ' + e.message)); p.on('response', r => r.status() >= 400 && say(r.status() + ' ' + r.url()));
  await p.goto('http://localhost:8123/'); await p.waitForTimeout(700); await p.screenshot({ path: `shots/${w}-hero.png` });
  say('overflow ' + await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelectorAll('img').forEach(i => i.loading = 'eager'); });
  for (const id of ['map', 'modes', 'cars', 'sky', 'devices', 'privacy', 'go']) { await p.evaluate(i => document.getElementById(i).scrollIntoView(), id); await p.waitForTimeout(id === 'map' ? 3200 : 500); if (w === 1440 || w === 390) await p.screenshot({ path: `shots/${w}-${id}.png` }); else if (id === 'map') await p.screenshot({ path: `shots/${w}-map.png` }); }
  // the map answers
  await p.evaluate(() => document.getElementById('map').scrollIntoView()); await p.selectOption('#place', '94'); await p.waitForTimeout(3200); await p.screenshot({ path: `shots/${w}-hatta.png` }); say('hatta: ' + await p.textContent('#km') + ' | ' + await p.getAttribute('#shot', 'src'));
  await p.selectOption('#place', '32'); await p.waitForTimeout(3200); if (w === 1440 || w === 390) await p.screenshot({ path: `shots/${w}-gold.png` });
  const before = await p.textContent('#to'); await p.click('#any'); await p.waitForTimeout(400); say(`surprise: ${before} > ${await p.textContent('#to')}`); await p.waitForTimeout(2600);
  // a tap on the light of a place on the canvas
  await p.selectOption('#place', '32'); await p.waitForTimeout(3000); const box = await p.locator('#roads').boundingBox(); const spot = await p.evaluate(() => { const q = places.find(p => p.n === 22), [x, y] = at(view, q.x, q.y); return [x, y]; }); const X = box.x + spot[0], Y = box.y + spot[1]; if (Y > 0 && Y < h) { await (w < 900 ? p.touchscreen.tap(X, Y) : p.mouse.click(X, Y)); await p.waitForTimeout(300); say('tap on Clocktower: ' + await p.textContent('#to')); } else say('spot off screen ' + Y);
  await p.evaluate(() => document.getElementById('cars').scrollIntoView()); await p.locator('input[name=paint][value="5"]').check({ force: true }); await p.waitForTimeout(1500); say('paint: ' + await p.evaluate(() => [...document.querySelectorAll('[data-car]')].filter(i => i.src.endsWith('-5.webp') && i.naturalWidth).length)); if (w === 1440) await p.screenshot({ path: 'shots/1440-blue.png' });
  say('small targets: ' + await p.evaluate(() => [...document.querySelectorAll('a,button,select')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 40 && !e.closest('footer') && !e.classList.contains('skip'); }).map(e => e.textContent.trim().slice(0, 20)).join(',')));
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300); await p.screenshot({ path: `shots/${w}-full.jpg`, fullPage: true, type: 'jpeg', quality: 60 }); await c.close();
}));
await b.close(); await (await import('node:fs/promises')).writeFile('shots/log.txt', log.sort().join('\n')); console.log(log.sort().join('\n')); process.exit();
