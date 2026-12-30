import { statSync } from 'node:fs';
// Drives the game inside an Android WebView over the DevTools protocol. No packages needed.
const port = process.argv[2], wait = ms => new Promise(r => setTimeout(r, ms)), t0 = Date.now(), at = () => `${Math.round((Date.now() - t0) / 1000)} s`;
let t, ws, id = 0; const open = new Map();
/** A socket opened in the first seconds of the app sometimes stays dead for good, while the page loads. So a page that does not answer gets a new socket. */
const connect = async (tries = 1) => {
  let f; for (let i = 0; i < tries && !f; i++) { try { f = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.webSocketDebuggerUrl && /localhost/.test(x.url)); } catch { /* not up yet */ } if (!f && i < tries - 1) await wait(1000); }
  if (!f) return false; ws?.close(); open.clear(); t = f; ws = new WebSocket(t.webSocketDebuggerUrl); ws.onmessage = heard;
  if (!await Promise.race([wait(20000), new Promise(r => { ws.onopen = () => r(true); ws.onerror = () => r(false); })])) return false;
  const up = !!await send('Runtime.enable', {}, 20000); if (up) await send('Inspector.enable', {}, 20000); return up;
};
const heard = m => { const d = JSON.parse(m.data); if (d.id) { open.get(d.id)?.(d.result); open.delete(d.id); } else if (d.method === 'Runtime.consoleAPICalled') { const line = d.params.args.map(a => a.value ?? a.description ?? '').join(' '); console.log('  page:', line.slice(0, 200)); shown = /^DD state (\w+)/.exec(line)?.[1] ?? shown; if (/not drawn|far shape|far terrain/.test(line)) lost.add(line.slice(0, 120)); } else if (d.method === 'Runtime.exceptionThrown') console.log('  page error:', d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method?.startsWith('Inspector.')) console.log(' ', d.method); };
/** The packed app logs each screen change. The game object is there only with ?test. */
let shown;
/** Parts of the city whose files the packed app did not find. */
const lost = new Set();
const send = (method, params = {}, ms = 60000) => Promise.race([wait(ms), new Promise(r => { open.set(++id, r); try { ws.send(JSON.stringify({ id, method, params })); } catch { /* the socket is gone: the time runs out */ } })]), js = async (e, ms) => (await send('Runtime.evaluate', { expression: e, returnByValue: true }, ms))?.result?.value;
const state = async () => { const s = await js('(()=>{const g=window.game;return g?JSON.stringify({s:g.screen.value,e:g.error.value,t:g.debug.drive?.t??0,v:g.hud.speed,road:g.hud.road,load:g.loading.value}):"{}"})()'); console.log(at(), s ?? 'the page is busy'); if (!s) console.log(at(), await connect() ? 'a new socket answers' : 'no answer on a new socket'); return { s: shown, ...JSON.parse(s ?? '{}') }; };
const until = async (ok, ms) => { const end = Date.now() + ms; while (Date.now() < end) { const s = await state(); if (s.s === 'error') return false; if (ok(s)) return true; await wait(5000); } return false; };
let up = false; for (let i = 0; i < 4 && !up; i++) up = await connect(40); if (!t) throw new Error('no page'); console.log(at(), up ? 'connected' : 'no answer yet');
if (!await until(s => s.s === 'onboarding' || s.s === 'menu', 480000)) { console.log('SMOKE FAIL android (start screen)'); process.exit(1); } console.log(`SMOKE PASS android (start screen, ${at()})`);
// In a Play split install, prove the actual Capacitor WebView can fetch both install-time
// asset types. A fallback silhouette or placeholder texture cannot satisfy these checks.
if (process.env.DD_CHECK_PLAY_PACK === '1') {
  const specs = [
    { path: 'assets/models/camry.glb', magic: [0x67, 0x6c, 0x54, 0x46] },
    { path: 'assets/textures/museum_script.ktx2', magic: [0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a] },
  ].map(s => ({ ...s, expected: statSync('android/ddmedia/src/main/assets/public/' + s.path).size }));
  const expression = `(async()=>Promise.all(${JSON.stringify(specs)}.map(async s=>{
    const r=await fetch(new URL(s.path,location.href),{cache:'no-store'});
    const bytes=new Uint8Array(await r.arrayBuffer());
    return {path:s.path,status:r.status,size:bytes.length,expected:s.expected,magic:s.magic.every((v,i)=>bytes[i]===v)};
  })))()`;
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, 60000);
  const values = result?.result?.value;
  console.log('Play pack WebView asset probes:', JSON.stringify(values ?? result?.exceptionDetails ?? 'no response'));
  if (!Array.isArray(values) || values.length !== specs.length || values.some(v => v.status !== 200 || v.size !== v.expected || !v.magic)) {
    console.log('SMOKE FAIL android (Play asset pack fetch/size/magic)');
    process.exit(1);
  }
  console.log('SMOKE PASS android (real Play model and texture bytes)');
}
shown = undefined; const base = t.url.split('?')[0].replace(/index\.html$/, ''); await js(`location.href='${base}index.html?test&fresh&auto&q=low&m=karama-burj'`);
const drove = await until(s => s.s === 'driving' && s.t > 3, 900000 /* the emulator draws without a graphics chip. The cloud needed 390 to 610 s for this */); console.log(drove ? `SMOKE PASS android (drive, ${at()})` : 'SMOKE FAIL android (drive)'); if (lost.size) console.log('SMOKE FAIL android (missing parts)', [...lost]); process.exit(drove && !lost.size ? 0 : 1);
