import { cutter } from '../core/packs';
import { bitOf, hashOf, LIST, LIST_ID, placeOf, plan, STOCK, typeOf, wanted, weigh, type Item, type Job, type Level, type Shelf } from '../core/shelf';
import { Store } from '../core/store';
import { makeBack, type Back } from './back';

/**
 * ask: the size is on the screen, the player starts the download. get: it runs. wait: there is no network, it goes on by itself. space: the device has no room for it.
 * save: the browser has it all and the worker puts it into the store. hold: the browser carries the download and nothing has come for a while, it may be paused among the notifications. stop: the files of this version are gone from the server or cannot be stored. done: everything is here. off: this browser keeps nothing, files come while you drive, as before.
 */
export type StockPhase = 'off' | 'ask' | 'get' | 'wait' | 'hold' | 'save' | 'space' | 'stop' | 'done';
export interface StockView { phase: StockPhase; /** bytes that are here, and of all that this device needs */ got: number; of: number; /** bytes that still come over the line, known before the start */ left: number; /** bytes in a second, 0 = not known yet */ rate: number; /** only what a new version has changed */ update: boolean; /** bytes that the device lacks */ short: number; /** it goes on when the page is left, see back.ts */ back: boolean }
export interface Device { level: Level; phone: boolean; lang: string }
/** What was whole the last time: the version, and for which device. */
interface Note { id: string; bit: number; lang: string }

export interface StockDeps {
  /** folder of the game */ root: string; list: string; id: string; store: CacheStorage; fetch: typeof fetch; keep: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>; sleep(ms: number): Promise<void>; online(): boolean; now(): number; /** somebody looks at the page */ seen(): boolean;
  /** bytes that the browser still gives this page, null = it does not say */ room(): Promise<number | null>; /** asks the browser not to clear the files when it needs space */ persist(): Promise<void>; /** the worker that hands out the files has the page */ control(): Promise<void>; /** starts the page again, once for each version */ renew(): boolean; /** null = the browser cannot download without the page */ back: Back | null;
}

/** Requests side by side, pauses between tries, silence on the line that counts as cut, all in ms. The speed is that of the last WINDOW, known after FIRST. */
const WINDOW = 20000, FIRST = 3000, LINES = 4, PAUSE = [600, 1500, 4000, 10000], SILENT = 25000, NOTE = 'dd.stock', YES = 'dd.stock.yes', BACK = 'dd.stock.back';
/** Less than this comes with the page, without a line among the notifications. Silence of a download in the background that the player is told about, in ms. */
const BIG = 8e6, STILL = 60000;
/** Stores from before this one. Their files move over, then they go. */
const OLD = /^dd-(seen|world)-|^dd-voice$/;
class Gone extends Error {} class Full extends Error {}

/** The speed of the line. A break says nothing about it: after one it is measured afresh. */
class Speed {
  private marks: [number, number][] = [];
  /** came = all bytes until now. The answer is in bytes a second, 0 = not known yet. */
  add(t: number, came: number, off = false): number { const m = this.marks; if (off || t - (m.at(-1)?.[0] ?? t) > 5000) m.length = 0; while (m.length > 1 && t - m[0][0] > WINDOW) m.shift(); if (off) return 0; m.push([t, came]); const ms = t - m[0][0]; return ms >= FIRST ? (came - m[0][1]) / ms * 1000 : 0; }
}

export class Stock {
  readonly view = new Store<StockView>({ phase: 'off', got: 0, of: 0, left: 0, rate: 0, update: false, short: 0, back: false });
  private go: (() => void) | null = null; private halt: AbortController | null = null; private lists: Shelf[] | null = null;
  constructor(private d: StockDeps | null) {}

  get on() { return !!this.d; }
  private note(): Note | null { try { return JSON.parse(this.d!.keep.getItem(NOTE) ?? 'null') as Note | null; } catch { return null; } }
  private put(v: Partial<StockView>) { this.view.patch(v); }
  private async read(): Promise<Shelf[]> { if (this.lists) return this.lists; const r = await this.d!.fetch(this.d!.root + this.d!.list); if (!r.ok) throw new Error(`${r.status} list`); return this.lists = await r.json() as Shelf[]; }
  private async have(): Promise<Set<string>> { const c = await this.d!.store.open(STOCK); return new Set((await c.keys()).map(r => r.url.slice(r.url.lastIndexOf('/') + 1))); }

  /** Before the game loads anything. Comes back when the whole game is on the device, or at once when it is, or when this browser cannot keep it. */
  async open(now: () => Device): Promise<void> {
    const d = this.d; if (!d) return;
    try {
      const was = this.note();
      if (was?.id === d.id && await d.store.has(STOCK)) { this.put({ phase: 'done' }); await d.control(); return; }
      let list: Shelf[]; try { list = await this.read(); } catch (e) { console.warn('list of the files', e); return; }
      void d.control().catch(() => {}); /* the worker has the program itself to fetch, so it starts now */
      /* a new version brings what the device had, better pictures follow later */ const want = (): Note => { if (was) return { ...was, id: d.id }; const q = now(); return { id: d.id, bit: bitOf(q.level, q.phone), lang: q.lang }; };
      const got = await this.fill(list, want, !!was); d.keep.setItem(NOTE, JSON.stringify(got));
      await this.tidy(list); await d.control(); this.put({ phase: 'done', rate: 0 });
    } catch (e) { if (e instanceof Away) { this.put({ phase: 'off' }); return; } console.warn('download', e); this.put({ phase: 'off' }); }
  }
  /** The player says yes to the size on the screen, or tries again. */
  start() { this.go?.(); }
  /** Only where the files have no room: play without them. */
  without() { if (this.view.value.phase === 'space' || this.view.value.phase === 'stop') { this.away = true; this.go?.(); } } private away = false;

  /** The level of the graphics or the language has changed since the download. What is missing comes while the game runs, one file at a time. Without it those files come when they are needed. */
  async more(dev: Device): Promise<void> {
    const d = this.d, was = d && this.view.value.phase === 'done' ? this.note() : null; if (!d || !was || this.halt) return; const bit = bitOf(dev.level, dev.phone); if (bit === was.bit && dev.lang === was.lang) return;
    this.halt = new AbortController(); try { const jobs = plan(wanted(await this.read(), bit, dev.lang), await this.have()); if (jobs.length && (await d.room() ?? Infinity) < jobs.reduce((a, j) => a + j.bytes, 0) * 1.1) return; for (const j of jobs) await this.fetch(j, () => {}, this.halt.signal); d.keep.setItem(NOTE, JSON.stringify({ ...was, bit, lang: dev.lang } satisfies Note)); } catch (e) { console.warn('more files', e); } finally { this.halt = null; }
  }
  /** Gives the space back. The next start asks again. */
  async clear(): Promise<void> { const d = this.d; if (!d) return; this.halt?.abort(); d.keep.removeItem(NOTE); d.keep.removeItem(YES); await d.store.delete(STOCK); this.put({ phase: 'off', got: 0, of: 0 }); }
  /** What lies on the device, in bytes. */
  async size(): Promise<number> { const d = this.d; if (!d || !await d.store.has(STOCK)) return 0; try { const have = await this.have(); return weigh((await this.read()).flatMap(s => s.files).filter(f => have.delete(f[2]))); } catch { return 0; } }

  private async fill(list: Shelf[], want: () => Note, update: boolean): Promise<Note> {
    const d = this.d!; await this.adopt(list.flatMap(s => s.files)); let alone = !d.back, again = false;
    for (;;) {
      /* the language may have been chosen on the screen with the size */ const note = want(), need = wanted(list, note.bit, note.lang), once = new Set<string>(), files = need.flatMap(s => s.files).filter(f => !once.has(f[2]) && once.add(f[2])) /* some have the same content */, of = weigh(files);
      const have = await this.have(), jobs = plan(need, have), left = jobs.reduce((a, j) => a + j.bytes, 0), here = of - weigh(files.filter(f => !have.has(f[2]))); this.put({ got: here, of, left, update, rate: 0, short: 0, back: !alone });
      /* one that runs, or has run while no page was there */ const id = d.back && d.keep.getItem(BACK); if (id) { const end = await this.follow(id, here, of); d.keep.removeItem(BACK); if (end === 'aborted') again = true; else if (end !== 'success') alone = true; continue; }
      if (!jobs.length) return note;
      const room = await d.room(), short = room === null ? 0 : Math.max(0, left * 1.05 - room);
      if (short) { this.put({ phase: 'space', short }); await this.word(); continue; }
      // The first time the player sees the size and says yes: it may be a phone on a paid line. After a break, and for an update, it goes on by itself.
      if (again || !update && d.keep.getItem(YES) === null) { this.put({ phase: 'ask' }); await this.word(); again = false; d.keep.setItem(YES, '1'); void d.persist().catch(() => {}); continue; }
      // The browser takes it over as soon as the worker is there. It needs the room twice, for a moment. Until then, and where it does not want to, the files come with this page.
      let swap = false, over = false; if (!alone && (left < BIG || room !== null && room < left * 2.1)) alone = true;
      if (!alone) { this.put({ phase: 'get' }); if (await d.back!.ready(1500)) { try { d.keep.setItem(BACK, await d.back!.start(jobs)); } catch (e) { console.warn('in the background', e); alone = true; } continue; } void d.back!.ready(300000).then(ok => { if (ok && !over) { swap = true; this.halt?.abort(); } }); }
      try { this.put({ back: false }); await this.all(jobs, here); over = true; return note; } catch (e) { over = true;
        if (swap) continue; if (e instanceof Full) { this.put({ phase: 'space', short: left }); await this.word(); } else if (e instanceof Gone) { if (d.renew()) await new Promise(() => { /* the page goes away */ }); this.put({ phase: 'stop' }); await this.word(); } else throw e;
      }
    }
  }
  private async word(): Promise<void> { await new Promise<void>(f => { this.go = f; }); this.go = null; if (this.away) { this.away = false; throw new Away(); } }

  /** Looks on while the browser downloads, and comes back when the worker has put the files away. A release or a closed page in between changes nothing: the plan is made again from what is there. */
  private async follow(id: string, here: number, of: number): Promise<'success' | 'aborted' | 'failure'> {
    const d = this.d!, b = d.back!, run = await b.find(id).catch(() => null), speed = new Speed(); let top = 0, last = -1, still = 0, was = d.now(), mine = false; this.put({ phase: 'get', back: true });
    if (run) { this.go = () => { if (this.view.value.phase === 'hold') { mine = true; void run.abort(); } };
      while (!run.end() && !mine) {
        const t = d.now(), n = run.bytes(), off = !d.online(); top = Math.max(top, n); if (n !== last || off) still = 0; /* only the time that the player has seen */ else if (d.seen()) still += Math.min(1000, t - was); last = n; was = t;
        const rate = speed.add(t, top, off); this.put({ phase: off ? 'wait' : still >= STILL ? 'hold' : 'get', got: Math.min(of, here + top), rate: still >= STILL ? 0 : rate }); await d.sleep(500);
      }
      this.go = null; }
    this.put({ phase: 'save', rate: 0 });
    const end = await b.stored(id).catch(() => 'failure' as const); return mine ? 'failure' : end;
  }
  /** Four requests side by side until nothing is missing. A cut line never ends it: it waits and asks again for the file it was at. */
  private async all(jobs: Job[], here: number): Promise<void> {
    const d = this.d!, stop = this.halt = new AbortController(), on = new Map<Job, number>(), speed = new Speed(); let i = 0, done = 0, stuck = 0, told = 0, came = 0;
    const show = (force = false) => { const t = d.now(); if (!force && t - told < 200) return; told = t; const run = [...on.values()].reduce((a, n) => a + n, 0), off = stuck >= Math.min(LINES, on.size) && stuck > 0 || !d.online();
      this.put({ phase: off ? 'wait' : 'get', got: here + done + run, rate: speed.add(t, came, off) }); };
    const line = async () => {
      while (i < jobs.length) {
        const j = jobs[i++], share = weigh(j.files) / j.bytes; on.set(j, 0); let held = false;
        for (let n = 0, lost = 0; ; n++) {
          try { stop.signal.throwIfAborted(); await this.fetch(j, b => { if (held) { held = false; stuck--; } const now = b * share; came += Math.max(0, now - (on.get(j) ?? 0)); on.set(j, now); show(); }, stop.signal); break; } catch (e) {
            if (stop.signal.aborted || e instanceof Full) throw e; /* an answer that is no file of this version: a release came in between */ if (e instanceof Gone && ++lost > 2) throw e; on.set(j, 0); if (!held && !(e instanceof Gone)) { held = true; stuck++; } show(true); await this.pause(PAUSE[Math.min(n, PAUSE.length - 1)], stop.signal);
          }
        }
        if (held) { held = false; stuck--; } on.delete(j); done += weigh(j.files); show(true);
      }
    };
    try { await Promise.all(Array.from({ length: LINES }, line)); } catch (e) { stop.abort(); throw e; } finally { this.halt = null; }
  }
  /** A pause that ends early when the network comes back. */
  private async pause(ms: number, stop: AbortSignal) { const d = this.d!, end = d.now() + ms, off = !d.online(); while (!stop.aborted && (d.now() < end || !d.online())) { await d.sleep(250); if (off && d.online()) return; } }

  /** One request. Each file goes to the store the moment it is whole and has the right content, so a box that was cut leaves what had arrived. */
  private async fetch(j: Job, got: (bytes: number) => void, signal: AbortSignal): Promise<void> {
    const d = this.d!, store = await d.store.open(STOCK), want = new Map(j.files.map(f => [f[0], f])), work: Promise<void>[] = [], cut = new AbortController(), end = () => cut.abort(); signal.addEventListener('abort', end); let quiet = setTimeout(end, SILENT), n = 0; const alive = () => { clearTimeout(quiet); quiet = setTimeout(end, SILENT); };
    const keep = async (f: Item, b: ArrayBuffer) => {
      if (b.byteLength !== f[1] || await hashOf(b) !== f[2]) throw new Gone(f[0]);
      try { await store.put(placeOf(d.root, f[2]), new Response(b, { headers: { 'content-type': typeOf(f[0]), 'content-length': String(b.byteLength) } })); } catch (e) { throw (e as Error).name === 'QuotaExceededError' ? new Full() : e; } want.delete(f[0]);
    };
    try {
      /* the mark keeps the worker out of it, see tools/sw.js, and old copies of the browser and the network too */ const r = await d.fetch(`${d.root}${j.url}?dl=${j.box ? '1' : j.files[0][2]}`, { signal: cut.signal, cache: 'no-store' });
      if (r.status === 404 || r.ok && /html/.test(r.headers.get('content-type') ?? '')) throw new Gone(j.url); if (!r.ok || !r.body) throw new Error(`${r.status} ${j.url}`);
      const c = j.box ? cutter((name, b) => { const f = want.get(name); if (f) { const p = keep(f, b); p.catch(() => {}); work.push(p); } }) : null, part: Uint8Array[] = [], rd = r.body.getReader();
      for (;;) { const { done, value } = await rd.read(); if (done) break; alive(); n += value.length; if (c) c.add(value); else part.push(value); got(n); /* the disk sets the pace when the line is faster */ if (work.length > 60) await Promise.all(work.splice(0)); }
      if (!c) { const b = new Uint8Array(n); let at = 0; for (const p of part) { b.set(p, at); at += p.length; } await keep(j.files[0], b.buffer); } await Promise.all(work); if (want.size) throw new Error(`cut off ${j.url}`);
    } finally { clearTimeout(quiet); signal.removeEventListener('abort', end); await Promise.allSettled(work); }
  }

  /** Files that earlier versions kept under their address: map pieces that were driven through, downloaded districts, voices that were heard. */
  private async adopt(files: Item[]): Promise<void> {
    const d = this.d!; try {
      const names = (await d.store.keys()).filter(n => OLD.test(n)); if (!names.length) return; const have = await this.have(), by = new Map(files.filter(f => !have.has(f[2])).map(f => [d.root + f[0], f])), to = await d.store.open(STOCK);
      for (const n of names) { const c = await d.store.open(n); for (const q of await c.keys()) { const f = by.get(q.url.split('?')[0]); if (!f) continue; const r = await c.match(q, { ignoreVary: true }), b = await r?.arrayBuffer(); if (b && b.byteLength === f[1] && await hashOf(b) === f[2]) { await to.put(placeOf(d.root, f[2]), new Response(b, { headers: { 'content-type': typeOf(f[0]) } })); by.delete(d.root + f[0]); } } }
    } catch (e) { console.warn('older files', e); }
  }
  /** What no device needs any more in this version, and the stores from before. */
  private async tidy(list: Shelf[]): Promise<void> {
    const d = this.d!; try { const use = new Set(list.flatMap(s => s.files.map(f => f[2]))), c = await d.store.open(STOCK); for (const q of await c.keys()) if (!use.has(q.url.slice(q.url.lastIndexOf('/') + 1))) await c.delete(q); for (const n of await d.store.keys()) if (OLD.test(n)) await d.store.delete(n); } catch (e) { console.warn('old files', e); }
  }
}
class Away extends Error {}

/** The stock of this page. null inside: a packed app has its files already, and a browser without a worker or a store cannot hand them out. */
export function makeStock(skip = false): Stock {
  const ok = !skip && !!LIST && !(globalThis as { DD_PACK?: string }).DD_PACK && typeof caches !== 'undefined' && typeof navigator !== 'undefined' && 'serviceWorker' in navigator && !!globalThis.crypto?.subtle && location.protocol.startsWith('http'); if (!ok) return new Stock(null);
  const root = new URL('./', document.baseURI).href, sw = navigator.serviceWorker, mem = new Map<string, string>(), safe = <T>(f: () => T, no: T) => { try { return f(); } catch { return no; } };
  return new Stock({
    root, list: LIST, id: LIST_ID, store: caches, fetch: (u, o) => fetch(u, o), sleep: ms => new Promise(f => setTimeout(f, ms)), online: () => navigator.onLine !== false, now: () => performance.now(), seen: () => document.visibilityState === 'visible', back: makeBack(root),
    keep: { getItem: k => safe(() => localStorage.getItem(k), null) ?? mem.get(k) ?? null, setItem: (k, v) => { mem.set(k, v); safe(() => localStorage.setItem(k, v), undefined); }, removeItem: k => { mem.delete(k); safe(() => localStorage.removeItem(k), undefined); } },
    room: async () => { const e = await navigator.storage?.estimate?.().catch(() => null); return e?.quota ? e.quota - (e.usage ?? 0) : null; },
    persist: async () => { await navigator.storage?.persist?.(); },
    control: async () => { if (sw.controller) return; const has = new Promise<void>(f => sw.addEventListener('controllerchange', () => f(), { once: true })); await sw.register('./sw.js'); if (!sw.controller) await Promise.race([has, new Promise(f => setTimeout(f, 30000))]); },
    renew: () => { const k = 'dd.stock.again'; if (safe(() => sessionStorage.getItem(k), LIST_ID) === LIST_ID) return false; safe(() => sessionStorage.setItem(k, LIST_ID), undefined); location.reload(); return true; },
  });
}
