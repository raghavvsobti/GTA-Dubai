import type { Job } from '../core/shelf';

/**
 * A phone stops a page that nobody looks at, and its download with it. Chrome, Edge and Samsung Internet on Android can carry a download on by themselves (Background Fetch), with a line among the notifications.
 * Safari and Firefox cannot, there the download waits until the page is back. The browser gives the files to the worker at the end, tools/sw.js puts them into the store and leaves a mark that it is through.
 */
export interface Run { /** bytes that have come */ bytes(): number; /** '' = it runs */ end(): string; /** ends it. What is whole by then is kept. */ abort(): Promise<unknown> }
/** How it ended: everything came, the player called it off, or something went wrong. */
export type Ending = 'success' | 'aborted' | 'failure';
export interface Back {
  /** The worker that takes the files in is there, within so many ms. */ ready(ms: number): Promise<boolean>;
  /** Throws when the browser does not want to. The answer is the name to find it by. */ start(jobs: Job[]): Promise<string>;
  /** Also one that an earlier page began. null = it has ended. */ find(id: string): Promise<Run | null>;
  /** After its end: waits until the worker has put everything away. */ stored(id: string): Promise<Ending>;
}

interface Registration { id: string; downloaded: number; result: '' | 'success' | 'failure'; abort(): Promise<boolean>; addEventListener(t: 'progress', f: () => void): void }
interface Manager { fetch(id: string, urls: string[], o: object): Promise<Registration>; get(id: string): Promise<Registration | undefined> }
/** The worker writes its mark there, and holds the lock while it works. The same names stand in tools/sw.js. */
const META = 'dd-meta', MARK = 'back', LOCK = 'dd-back', /** a worker that has not begun after this does not come */ LATE = 15000, /** the browser may ask the player first, and nobody may be there to answer */ ASKS = 20000;

export function makeBack(root: string, title = 'Drive Dubai'): Back | null {
  if (!/Android/i.test(navigator.userAgent) || !('BackgroundFetchManager' in globalThis)) return null;
  const sw = navigator.serviceWorker, sleep = (ms: number) => new Promise<void>(f => setTimeout(f, ms)), manager = async () => (await sw.ready as unknown as { backgroundFetch: Manager }).backgroundFetch, mark = new URL(MARK, root).href;
  /** A worker of an earlier version would let the files go, so it is asked whether it knows what to do. */
  const knows = (w: ServiceWorker, ms: number) => new Promise<boolean>(f => { const c = new MessageChannel(), id = setTimeout(() => f(false), ms); c.port1.onmessage = () => { clearTimeout(id); f(true); }; w.postMessage({ ask: 'back' }, [c.port2]); });
  return {
    async ready(ms) { const end = performance.now() + ms; for (;;) { const left = end - performance.now(); if (left <= 0) return false; const r = await Promise.race([sw.ready, sleep(left)]); if (!r) return false; const t = performance.now(); if (r.active && await knows(r.active, Math.min(2000, left))) return true; await sleep(Math.max(0, 1000 - (performance.now() - t))); } },
    async start(jobs) {
      const id = `dd-stock-${Date.now()}`; await (await caches.open(META)).delete(mark); let late = false;
      const run = (await manager()).fetch(id, jobs.map(j => `${root}${j.url}?dl=${j.box ? '1' : j.files[0][2]}`), { title, icons: [{ src: `${root}icons/icon-192.png`, sizes: '192x192', type: 'image/png' }], /* more than this ends it, so there is a little room */ downloadTotal: jobs.reduce((a, j) => a + j.bytes, 0) + 1e6 });
      run.then(r => { if (late) void r.abort(); }, () => {}); const r = await Promise.race([run, sleep(ASKS)]); if (!r) { late = true; throw new Error('no answer'); } return id;
    },
    async find(id) { const r = await (await manager()).get(id); if (!r) return null; r.addEventListener('progress', () => {}); return { bytes: () => r.downloaded, end: () => r.result, abort: () => r.abort() }; },
    async stored(id) {
      for (let idle = 0; idle < LATE; idle += 250) {
        const c = await caches.open(META), m = await (await c.match(mark))?.json() as { id: string; end: Ending } | undefined; if (m?.id === id) { await c.delete(mark); return m.end; }
        if ((await navigator.locks?.query())?.held?.some(l => l.name === LOCK)) idle = 0; await sleep(250);
      }
      return 'failure';
    },
  };
}
