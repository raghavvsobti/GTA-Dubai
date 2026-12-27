type Fetch = typeof fetch;
/** Answers of a server that is busy or slows a visitor down. The same request works a little later. */
const LATER = new Set([403, 429, 502, 503, 504]), PAUSE = [800, 2500, 6000], LONGEST = 30000;

/**
 * A fetch that waits. When the server refuses a file of the map or of the assets, every further file waits for the pause the server asks for (Retry-After, up to 30 seconds),
 * so a short refusal leaves no hole in the city and the game does not press on. Three more tries, then the caller gets the answer as it is. All other requests pass unchanged.
 */
export function patient(real: Fetch, o: { sleep?: (ms: number) => Promise<void>; now?: () => number } = {}): Fetch {
  const now = o.now ?? (() => Date.now()), sleep = o.sleep ?? (ms => new Promise<void>(f => setTimeout(f, ms))); let hold = 0;
  return (async (q: RequestInfo | URL, init?: RequestInit) => {
    const u = typeof q === 'string' ? q : q instanceof URL ? q.href : q.url, get = (init?.method ?? (typeof q === 'object' && 'method' in q ? q.method : 'GET')).toUpperCase() === 'GET';
    if (!get || !/(^|\/)(world|assets)\//.test(u) || /\/api\//.test(u)) return real(q, init);
    const signal = init?.signal ?? (typeof q === 'object' && 'signal' in q ? q.signal : null);
    for (let n = 0; ; n++) {
      for (let w = hold - now(); w > 0; w = hold - now()) { await sleep(Math.min(w, 1000)); signal?.throwIfAborted(); }
      const r = await real(typeof q === 'object' && 'clone' in q ? q.clone() : q, init); if (!LATER.has(r.status) || n >= PAUSE.length) return r;
      const asked = Number(r.headers.get('retry-after')) * 1000; hold = Math.max(hold, now() + Math.min(LONGEST, Math.max(PAUSE[n], asked || 0))); void r.body?.cancel().catch(() => {});
    }
  }) as Fetch;
}
/** For the page and for each worker, once. */
export function bePatient() { const g = globalThis as { fetch: Fetch; ddPatient?: true }; if (g.ddPatient || typeof g.fetch !== 'function') return; g.ddPatient = true; g.fetch = patient(g.fetch.bind(globalThis)); }
