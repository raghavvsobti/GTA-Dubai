// Opens the page and the game under /play/ the way a player does. BASE = a live address, else the build in landing/dist.
import { chromium } from 'playwright';
import { createServer } from 'node:http'; import { readFile, mkdir, writeFile } from 'node:fs/promises'; import { extname, join } from 'node:path';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };
const LIVE = process.env.BASE, BASE = LIVE || 'http://localhost:8124', log = [], say = m => { log.push(m); console.log(m); };
if (!LIVE) {
  const v = JSON.parse(await readFile('landing/vercel.json', 'utf8')), rules = v.headers.map(r => [new RegExp(`^${r.source}$`), r.headers]);
  createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
    if (p === '/play') return r.writeHead(307, { location: '/play/' }).end();
    if (p.startsWith('/api/')) { if (!p.endsWith('/health')) return r.writeHead(503).end('{}'); const a = await fetch('https://drive-dubai.vercel.app' + p); return r.writeHead(a.status, { 'content-type': 'application/json' }).end(await a.text()); }
    const f = p.endsWith('/') ? p + 'index.html' : p, h = { 'content-type': T[extname(f)] ?? 'application/octet-stream' }; for (const [on, hs] of rules) if (on.test(p)) for (const x of hs) h[x.key.toLowerCase()] = x.value;
    try { const b = await readFile(join('landing/dist', f)); r.writeHead(200, h).end(b); } catch { r.writeHead(404).end(); } }).listen(8124);
}
await mkdir('shots', { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const c = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage();
  p.on('console', m => m.type() === 'error' && say('console ' + m.text().slice(0, 300))); p.on('pageerror', e => say('PAGE ERROR ' + e.message)); p.on('response', r => r.status() >= 400 && say(`HTTP ${r.status()} ${r.url()}`));
  await p.goto(BASE + '/'); say('title: ' + await p.title()); say('soon: ' + await p.locator('.soon').count()); say('address in the page: ' + await p.getAttribute('meta[property="og:url"]', 'content').catch(() => 'none'));
  await p.locator('#get').scrollIntoViewIfNeeded(); await p.locator('.acts .btn').first().click(); await p.waitForURL('**/play/**'); say('Play opens: ' + p.url()); await p.waitForTimeout(15000); await p.screenshot({ path: 'shots/play-first.png' }); say('game title: ' + await p.title());
  say('health: ' + JSON.stringify(await p.evaluate(async () => { const r = await fetch('/api/v1/health'); return [r.status, await r.text()]; })));
  const r = await p.goto(BASE + '/play'); say('/play goes to ' + p.url() + ' ' + r.status()); say('policy: ' + (r.headers()['content-security-policy'] ? 'sent' : 'MISSING'));
  await p.goto(BASE + '/play/?test&fresh&q=low&warp=8'); await p.getByRole('button', { name: 'Play now' }).click({ timeout: 180000 }); await p.locator('.front-card button.front-way').first().click(); say('first choice pressed');
  await p.waitForFunction(() => ['explore', 'driving'].includes(window.game?.screen?.value), null, { timeout: 180000 }); await p.screenshot({ path: 'shots/play-choice.png' }); await p.evaluate(() => void game.explore());
  await p.waitForFunction(() => game.screen.value === 'driving', null, { timeout: 240000 }); say('driving: yes'); await p.waitForFunction(() => game.debug.texturesReady, null, { timeout: 60000 }).catch(() => say('textures late'));
  const at = () => p.evaluate(() => { const c = game.debug.drive.car; return [c.x, c.z ?? c.y, game.hud.speed].map(n => Math.round(n * 10) / 10); });
  const from = await at(); await p.keyboard.down('ArrowUp'); await p.waitForTimeout(12000); const to = await at(); await p.keyboard.up('ArrowUp'); say(`car on the up arrow: ${JSON.stringify(from)} > ${JSON.stringify(to)}`); await p.screenshot({ path: 'shots/play-driving.png' });
  say('worker: ' + await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistrations(); return r.map(x => x.scope + ' ' + (x.active?.state ?? 'not active')).join(', ') || 'none'; }));
  await p.goto(BASE + '/play/'); await p.waitForTimeout(6000); await c.setOffline(true); const o = await p.reload().catch(e => e); await p.waitForTimeout(8000); say('offline reload: ' + (o?.status ? o.status() : o)); await p.screenshot({ path: 'shots/play-offline.png' });
} catch (e) { say('STOPPED ' + e.message); } finally { await writeFile('shots/play.txt', log.join('\n') + '\n'); await b.close(); process.exit(0); }
