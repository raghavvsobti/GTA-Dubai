/** Pauses before the second, third and fourth try, in ms. */
const PAUSE = [700, 2500, 6000], /** a device without a network waits this long for it, then the try counts as failed */ AWAY = 60000;
/** Some browsers remember for the whole visit that a part of the program did not come. The same file under another address is new to them. One address for each part, so that no part ever runs twice. */
const other = new Map<string, Promise<unknown>>();
export interface AgainOptions { sleep?: (ms: number) => Promise<void>; /** resolves when there is a network */ online?: () => Promise<void>; /** loads a part under another address */ load?: (url: string) => Promise<unknown>; home?: string }
const online = () => typeof navigator === 'undefined' || navigator.onLine !== false ? Promise.resolve() : new Promise<void>(ok => { const end = () => { clearTimeout(t); removeEventListener('online', end); ok(); }, t = setTimeout(end, AWAY); addEventListener('online', end); });

/**
 * A part of the program that is loaded while the game runs: again(() => import('./part')). A line that is cut for a moment costs a pause and not the part.
 * Four tries. The third and the fourth ask under another address too. Then the caller gets the error.
 */
export async function again<T>(get: () => Promise<T>, o: AgainOptions = {}): Promise<T> {
  const sleep = o.sleep ?? (ms => new Promise<void>(f => setTimeout(f, ms))), load = o.load ?? (u => import(/* @vite-ignore */ u));
  for (let n = 0; ; n++) {
    try { return await get(); } catch (e) {
      if (!lost(e)) throw e; console.warn('part of the game did not come, try', n + 1, e instanceof Error ? e.message : e); if (n > 1) { const at = address(get, o.home ?? import.meta.url), u = at?.url ?? ''; if (at) { let p = other.get(u); if (!p) { other.set(u, p = load(`${u}?again=${n}`)); p.catch(() => other.delete(u)); } const m = await p.catch(() => null) as Record<string, unknown> | null; if (m) return (at.part ? m[at.part] : m) as T; } }
      if (n >= PAUSE.length) throw e; await sleep(PAUSE[n]); await (o.online ?? online)();
    }
  }
}
/** The file did not come. A part that came and has a fault gives another error, and a new try would run it twice. */
const lost = (e: unknown) => e instanceof TypeError && /dynamically imported module|importing a module script|failed to fetch|load failed/i.test(e.message);
/** The file that a compiled `() => import('./part-1a2b.js')` asks for, and the name of the part in it when several share a file. Nothing in the source, where the names have no hash. */
export function address(get: () => unknown, home: string): { url: string; part: string } | null {
  const m = /import\(\s*(["'`])(\.{1,2}\/[^"'`]+\.js)\1\s*\)(\s*\.then\(\s*\(?\s*([\w$]+)\s*\)?\s*=>\s*\4\.([\w$]+)\s*\)|\s*\.then)?/.exec(String(get)); return !m || m[3] && !m[5] ? null : { url: new URL(m[2], home).href, part: m[5] ?? '' };
}
