import { chromium, devices } from 'playwright'; import { createHash } from 'node:crypto'; import { createReadStream, mkdirSync } from 'node:fs';
mkdirSync('shots', { recursive: true }); const b = await chromium.launch(), t0 = Date.now(), say = m => console.log(`${Math.round((Date.now() - t0) / 1000)}s ${m}`);
const SUM = { android: 'e7aff723', mac: '522d6315', windows: '9b8f9802' };
for (const [n, o] of [['pc', { viewport: { width: 1440, height: 900 } }], ['phone', devices['Pixel 7']]]) {
  const c = await b.newContext({ ...o, acceptDownloads: true }), p = await c.newPage(); p.on('pageerror', e => say('ERROR ' + e.message));
  await p.goto('https://drive-dubai.vercel.app/'); say(`${n} title ${await p.title()} soon ${await p.getByText('Coming soon').count()}`);
  await p.click('text=Download the app'); await p.waitForTimeout(1200); await p.screenshot({ path: `shots/live-${n}.png` });
  for (const k of ['Android', 'Windows', 'Mac']) { const w = p.waitForEvent('download', { timeout: 30000 }); await p.click(`text=Download for ${k}`); const d = await w; let m = d.suggestedFilename();
    if (n === 'pc') { const h = createHash('sha256'); for await (const x of createReadStream(await d.path())) h.update(x); const s = h.digest('hex'); m += ' whole file ' + (s.startsWith(SUM[k.toLowerCase()]) ? 'right' : 'WRONG ' + s); } else await d.cancel(); say(`${n} ${k}: ${m}`); }
  await c.close(); }
const p = await b.newPage(); const r = await p.goto('https://drive-dubai.vercel.app/play/'); await p.waitForTimeout(4000); say(`play ${r.status()} ${await p.title()}`); process.exit();
