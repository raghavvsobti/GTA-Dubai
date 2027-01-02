/* Takes the place of the game's first worker. Until 0.24.0 the game lay at the root and its worker answered every page here from its store. The game lives under /play/ now and has a worker of its own there.
   This one only lets the line through. It stays, because a game on a home screen still opens the old address without a connection: then it sends the player to /play/. */
const GAME = new URL('play/', self.registration.scope).href;
self.addEventListener('install', () => self.skipWaiting());
/* A page under /play/ that the first worker answered shows an old start page with no files behind it, so it loads once more. A page of the old game goes on by itself: it loads again on its menu, see src/main.ts. The stores stay for it, the worker under /play/ clears them. */
self.addEventListener('activate', e => e.waitUntil(self.clients.matchAll({ type: 'window' }).then(all => { /* not awaited: the page would wait for this worker and this worker for the page */ for (const c of all) if (c.url.startsWith(GAME)) c.navigate(c.url).catch(() => {}); })));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin || r.url.includes('/api/')) return;
  if (r.mode === 'navigate') { if (!r.url.startsWith(GAME)) e.respondWith(fetch(r).catch(() => Response.redirect(GAME + new URL(r.url).search))); return; }
  /* an old game that is still open asks for its own files, and the server may not have them any more */
  e.respondWith(fetch(r).then(a => a.ok ? a : caches.match(r, { ignoreVary: true }).then(c => c ?? a), async x => { const c = await caches.match(r, { ignoreVary: true }); if (c) return c; throw x; }));
});
