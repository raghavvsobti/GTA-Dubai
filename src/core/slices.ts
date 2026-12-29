/** Work in small steps, so that no picture has to wait for it. A step ends at each yield. */
export type Steps<T = void> = Generator<void, T, void>;
/** All steps at once. */
export function whole<T>(s: Steps<T>): T { for (;;) { const r = s.next(); if (r.done) return r.value; } }
/** Steps for `ms`, at least one. True when the work is done. */
export function some(s: Steps<unknown>, ms: number, now: () => number = () => performance.now()): boolean { const end = now() + ms; do if (s.next().done) return true; while (now() < end); return false; }
/** The steps in the breaks between pictures, a few ms each time. */
export async function between<T>(s: Steps<T>, ms = 4): Promise<T> {
  const idle = (globalThis as { requestIdleCallback?: (f: () => void, o: { timeout: number }) => void }).requestIdleCallback, pause = () => new Promise<void>(f => { if (idle) idle(() => f(), { timeout: 60 }); else setTimeout(f, 8); });
  for (;;) { const end = performance.now() + ms; do { const r = s.next(); if (r.done) return r.value; } while (performance.now() < end); await pause(); }
}

const QUOTE = 34, BACK = 92, COMMA = 44, OPEN = new Set([91, 123]), SHUT = new Set([93, 125]);
/** JSON.parse of a big object in steps: the lists and objects right below the top are read in parts of about `part` characters. The result is the same. */
export function* parse<T>(text: string, part = 48000): Steps<T> {
  let i = 0; const space = () => { while (/\s/.test(text[i] ?? '')) i++; }; space(); if (text[i] !== '{') { yield; return JSON.parse(text) as T; }
  /** the end of a string that starts at p */ const past = (p: number) => { for (let q = text.indexOf('"', p + 1); ; q = text.indexOf('"', q + 1)) { if (q < 0) throw new SyntaxError('JSON: a string does not end'); let n = 0; while (text.charCodeAt(q - 1 - n) === BACK) n++; if (!(n & 1)) return q + 1; } };
  const all: Record<string, unknown> = {}, put = (o: Record<string, unknown>, k: string, v: unknown) => { Object.defineProperty(o, k, { value: v, enumerable: true, configurable: true, writable: true }); }; i++; space(); if (text[i] === '}') { i++; space(); if (i < text.length) JSON.parse(text); return all as T; }
  for (;;) {
    space(); const a = i; if (text[i] !== '"') return JSON.parse(text) as T; i = past(i); const key = JSON.parse(text.slice(a, i)) as string; space(); if (text[i] !== ':') return JSON.parse(text) as T; i++; space();
    const list = text[i] === '[', object = text[i] === '{', from = i, out: unknown[] | Record<string, unknown> = list ? [] : {}; let deep = 0, at = i + 1, seen = i;
    const take = (end: number) => { const s = text.slice(at, end); if (!s.trim()) { if (at > from + 1) throw new SyntaxError('JSON: a comma too many'); return; } if (list) for (const v of JSON.parse(`[${s}]`) as unknown[]) (out as unknown[]).push(v); else for (const [k, v] of Object.entries(JSON.parse(`{${s}}`) as Record<string, unknown>)) put(out as Record<string, unknown>, k, v); };
    for (; ; i++) {
      const c = text.charCodeAt(i); if (c !== c) throw new SyntaxError('JSON: the text ends too early'); if (c === QUOTE) { i = past(i) - 1; continue; }
      if (OPEN.has(c)) deep++; else if (SHUT.has(c)) { if (!deep) break; /* the end of the top object after a plain value */ if (!--deep) { i++; break; } } else if (c === COMMA) { if (!deep) break; if (deep === 1 && (list || object) && i - at > part) { take(i); at = i + 1; yield; seen = i; } }
      if (i - seen > part) { seen = i; yield; }
    }
    if (list || object) take(i - 1); put(all, key, list || object ? out : JSON.parse(text.slice(from, i))); space(); if (text[i] === ',') { i++; continue; } if (text[i] === '}') { i++; space(); if (i < text.length) throw new SyntaxError('JSON: text after the end'); return all as T; } throw new SyntaxError('JSON: a comma is missing');
  }
}
