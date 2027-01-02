/* Yalla Drift service worker. vite.config.ts fills in VERSION and SHELL at build time. */
const VERSION = '__VERSION__', SHELL = __SHELL__, APP = 'dd-app-' + VERSION, SEEN_MAX = 500, VOICE_MAX = 1500;
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('dd-app-') && n !== APP).map(n => caches.delete(n)))).then(() => self.clients.claim())));
/* The whole game lies in one store, each file under the hash of its content (src/core/shelf.ts). The list of this version says which content a name has, so an update needs no new copy of what stayed the same. */
const LIST = SHELL.find(f => f.includes('assets/shelf-')), STOCK = 'dd-stock';
let shelf = null;
const listed = () => shelf ??= LIST ? caches.open(APP).then(async c => new Map((await (await c.match(LIST, { ignoreVary: true }) ?? await fetch(LIST)).json()).flatMap(s => s.files.map(f => [f[0], f])))).catch(() => { shelf = null; return new Map(); }) : Promise.resolve(new Map());
const place = h => new URL('stock/' + h, self.registration.scope).href;
/** A file that came over the line while somebody plays is kept too, when its content is the one of the list. */
async function keep(f, r) { const b = await r.arrayBuffer(); if (b.byteLength !== f[1]) return; const d = new Uint8Array(await crypto.subtle.digest('SHA-256', b)); if ([...d.subarray(0, f[2].length / 2)].map(x => x.toString(16).padStart(2, '0')).join('') !== f[2]) return; await (await caches.open(STOCK)).put(place(f[2]), new Response(b, { headers: { 'content-type': r.headers.get('content-type') ?? 'application/octet-stream' } })); }
/** The store first. Without a line, what an earlier version kept under the same name is better than nothing. */
async function stock(req, p, old) {
  const f = (await listed()).get(p); if (!f) return old(req); const hit = await (await caches.open(STOCK)).match(place(f[2]), { ignoreVary: true }); if (hit) return hit;
  let r; try { r = await fetch(req); } catch { return old(req); } if (r.ok && r.status === 200) void keep(f, r.clone()).catch(() => {}); return r;
}
/* A download that the browser carried on without the page (src/game/back.ts). It gives all files at once, and only during this event. Each one goes to the store when its content is one of the list, so a box that is missing or wrong costs only itself. The page waits for the lock and reads the mark. */
const TYPES = { json: 'application/json', js: 'text/javascript', wasm: 'application/wasm', webp: 'image/webp', avif: 'image/avif', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', mp3: 'audio/mpeg', glb: 'model/gltf-binary' };
/** The files of a box, see pack() in src/core/packs.ts. */
function cut(b) { const n = new DataView(b).getUint32(0, true); if (!n || n > 1 << 20 || n + 4 > b.byteLength) return []; let at = 4 + n; return JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))).map(([name, size]) => [name, b.slice(at, at += size)]); }
async function store(run) {
  const good = new Set([...(await listed()).values()].map(f => f[2])), to = await caches.open(STOCK), root = new URL(self.registration.scope).pathname, all = [...await run.matchAll()]; let i = 0, full = false;
  /* after a stop, one that never came may leave its promise open, so all of them together get three seconds */ const late = new Promise(f => { if (run.result !== 'success') setTimeout(f, 3000); }), here = all.map(r => r.responseReady.catch(() => null)), line = async () => { while (i < all.length && !full) { const k = i++, r = all[k];
    try {
      const a = await Promise.race([here[k], late]); if (!a?.ok || /html/.test(a.headers.get('content-type') ?? '')) continue;
      const p = new URL(r.request.url).pathname.slice(root.length), b = await a.arrayBuffer();
      await Promise.all((/assets\/box-/.test(p) ? cut(b) : [[p, b]]).map(async ([name, data]) => { const d = new Uint8Array(await crypto.subtle.digest('SHA-256', data)), h = [...d.subarray(0, 8)].map(x => x.toString(16).padStart(2, '0')).join(''); if (good.has(h)) await to.put(place(h), new Response(data, { headers: { 'content-type': TYPES[name.slice(name.lastIndexOf('.') + 1)] ?? 'application/octet-stream', 'content-length': String(data.byteLength) } })); }));
    } catch (e) { if (e?.name === 'QuotaExceededError') full = true; }
  } };
  /* the store of a phone is slow with many small files one after another */ await Promise.all(Array.from({ length: 4 }, line));
}
const ended = end => e => e.waitUntil((async () => {
  const run = e.registration, work = async () => { try { await store(run); } catch (x) { console.warn('files from the background', x); } await (await caches.open('dd-meta')).put(new URL('back', self.registration.scope).href, new Response(JSON.stringify({ id: run.id, end }))); };
  await (self.navigator?.locks ? self.navigator.locks.request('dd-back', work) : work());
})());
self.addEventListener('backgroundfetchsuccess', ended('success')); self.addEventListener('backgroundfetchfail', ended('failure')); self.addEventListener('backgroundfetchabort', ended('aborted'));
self.addEventListener('backgroundfetchclick', e => e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l[0] ? l[0].focus() : self.clients.openWindow(self.registration.scope))));
self.addEventListener('message', e => { if (e.data?.ask === 'back') e.ports[0]?.postMessage(true); });
let map = null;
const mapVersion = async () => map ?? (map = await (await caches.open('dd-meta')).match('map').then(r => r ? r.text() : ''));
/** Newest manifest when online, last known one when offline. The map version picks the tile caches. */
async function manifest(req) {
  const meta = await caches.open('dd-meta');
  try {
    const r = await fetch(req); if (!r.ok) throw 0; const v = (await r.clone().json()).map_version, old = await mapVersion();
    if (v !== old) { map = v; await meta.put('map', new Response(v)); if (old) await caches.delete('dd-seen-' + old); }
    await (await caches.open('dd-seen-' + v)).put(req.url, r.clone()); return r;
  } catch { for (const n of [`dd-seen-${await mapVersion()}`, `dd-world-${await mapVersion()}`]) { const r = await (await caches.open(n)).match(req.url, { ignoreVary: true }); if (r) return r; } return Response.error(); }
}
/** Downloaded area first, then tiles you passed before, then the network. The page adds the name of the build to an address (?v=, src/core/packs.ts). It is for the cache of the browser, the copies here go without it. */
async function world(req) {
  const key = req.url.split('?')[0], v = await mapVersion(), full = await (await caches.open('dd-world-' + v)).match(key, { ignoreVary: true }); if (full) return full;
  const seen = await caches.open('dd-seen-' + v), hit = await seen.match(key, { ignoreVary: true }); if (hit) return hit;
  const r = await fetch(req); if (r.ok && r.status === 200) { const c = r.clone(); void seen.put(key, c).then(async () => { const k = await seen.keys(); if (k.length > SEEN_MAX) for (const q of k.filter(q => q.url.includes('/t/')).slice(0, k.length - SEEN_MAX)) await seen.delete(q); }).catch(() => {}); } return r;
}
async function app(req) { const c = await caches.open(APP), hit = await c.match(req, { ignoreSearch: req.mode === 'navigate', ignoreVary: true }) ?? (req.mode === 'navigate' ? await c.match('./index.html', { ignoreVary: true }) : null); if (hit) return hit; const kept = await (await caches.open('dd-world-' + await mapVersion())).match(req.url, { ignoreVary: true }); if (kept) return kept; const r = await fetch(req); if (r.ok && r.status === 200) void c.put(req.url, r.clone()).catch(() => {}); return r; }
/** A recorded voice clip is named after its content, so a clip that was heard once stays, also after an update. Only clips that were played or downloaded with the offline pack are kept, which means the chosen language only. */
async function voice(req) {
  const c = await caches.open('dd-voice'), hit = await c.match(req.url, { ignoreVary: true }) ?? await (await caches.open('dd-world-' + await mapVersion())).match(req.url, { ignoreVary: true }); if (hit) return hit;
  const r = await fetch(req); if (r.ok && r.status === 200) void c.put(req.url, r.clone()).then(async () => { const k = await c.keys(); for (const q of k.slice(0, Math.max(0, k.length - VOICE_MAX))) await c.delete(q); }).catch(() => {}); return r;
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== self.location.origin || u.pathname.includes('/api/') || u.pathname.includes('/admin')) return;
  if (/[?&]dl=/.test(u.search)) return; /* the download itself, see src/game/stock.ts */
  const scope = new URL(self.registration.scope).pathname, p = u.pathname.slice(scope.length); e.respondWith(stock(e.request, p, p === 'world/manifest.json' ? manifest : p.startsWith('world/') ? world : p.startsWith('assets/voice/') ? voice : app));
});
