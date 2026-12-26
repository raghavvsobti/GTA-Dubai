// Drives the game inside an Android WebView over the DevTools protocol. No packages needed.
const port = process.argv[2], wait = ms => new Promise(r => setTimeout(r, ms)), t0 = Date.now(), at = () => `${Math.round((Date.now() - t0) / 1000)} s`;
let t; for (let i = 0; i < 40 && !t; i++) { try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.webSocketDebuggerUrl && /localhost/.test(x.url)); } catch { /* not up yet */ } if (!t) await wait(2000); }
if (!t) throw new Error('no page'); const ws = new WebSocket(t.webSocketDebuggerUrl), open = new Map(); let id = 0; await new Promise((r, e) => { ws.onopen = r; ws.onerror = e; });
ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { open.get(d.id)?.(d.result); open.delete(d.id); } else if (d.method === 'Runtime.consoleAPICalled') { const line = d.params.args.map(a => a.value ?? a.description ?? '').join(' '); console.log('  page:', line.slice(0, 200)); shown = /^DD state (\w+)/.exec(line)?.[1] ?? shown; if (/not drawn|far shape|far terrain/.test(line)) lost.add(line.slice(0, 120)); } else if (d.method === 'Runtime.exceptionThrown') console.log('  page error:', d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method?.startsWith('Inspector.')) console.log(' ', d.method); };
/** The packed app logs each screen change. The game object is there only with ?test. */
let shown;
/** Parts of the city whose files the packed app did not find. */
const lost = new Set();
const send = (method, params = {}, ms = 60000) => Promise.race([wait(ms), new Promise(r => { open.set(++id, r); ws.send(JSON.stringify({ id, method, params })); })]), js = async (e, ms) => (await send('Runtime.evaluate', { expression: e, returnByValue: true }, ms))?.result?.value;
const state = async () => { const s = await js('(()=>{const g=window.game;return g?JSON.stringify({s:g.screen.value,e:g.error.value,t:g.debug.drive?.t??0,v:g.hud.speed,road:g.hud.road,load:g.loading.value}):"{}"})()'); console.log(at(), s ?? 'the page is busy'); return { s: shown, ...JSON.parse(s ?? '{}') }; };
const until = async (ok, ms) => { const end = Date.now() + ms; while (Date.now() < end) { const s = await state(); if (s.s === 'error') return false; if (ok(s)) return true; await wait(5000); } return false; };
await send('Runtime.enable'); await send('Inspector.enable');
if (!await until(s => s.s === 'onboarding' || s.s === 'menu', 480000)) { console.log('SMOKE FAIL android (start screen)'); process.exit(1); } console.log(`SMOKE PASS android (start screen, ${at()})`);
shown = undefined; const base = t.url.split('?')[0].replace(/index\.html$/, ''); await js(`location.href='${base}index.html?test&fresh&auto&q=low&m=karama-burj'`);
const drove = await until(s => s.s === 'driving' && s.t > 3, 600000); console.log(drove ? `SMOKE PASS android (drive, ${at()})` : 'SMOKE FAIL android (drive)'); if (lost.size) console.log('SMOKE FAIL android (missing parts)', [...lost]); process.exit(drove && !lost.size ? 0 : 1);
