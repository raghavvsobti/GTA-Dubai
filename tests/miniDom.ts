import { h, render, type ComponentChildren } from 'preact';
import { afterEach, beforeEach, vi } from 'vitest';
import { Store } from '../src/core/store';
import type { Lang } from '../src/game/api';
import { Ctx, makeText, type UiCtx } from '../src/ui/ctx';

/** The few parts of a page that Preact touches, so the components run without a browser. */
export class El {
  childNodes: El[] = []; parentNode: El | null = null; attrs: Record<string, string> = {}; style: Record<string, unknown> & { setProperty(k: string, v: string): void } = { setProperty(k, v) { this[k] = v; } }; l?: Record<string, unknown>; data = ''; scrollHeight = 0; clientHeight = 0; scrollTop = 0; dataset = {};
  constructor(readonly localName: string, readonly nodeType = 1, readonly namespaceURI = 'http://www.w3.org/1999/xhtml') {}
  get nodeName() { return this.localName; } get ownerDocument() { return doc; } get firstChild() { return this.childNodes[0] ?? null; } get nextSibling(): El | null { const s = this.parentNode?.childNodes ?? []; return s[s.indexOf(this) + 1] ?? null; }
  insertBefore(c: El, ref: El | null) { c.remove(); const i = ref ? this.childNodes.indexOf(ref) : -1; this.childNodes.splice(i < 0 ? this.childNodes.length : i, 0, c); c.parentNode = this; return c; }
  appendChild(c: El) { return this.insertBefore(c, null); } removeChild(c: El) { c.remove(); return c; } remove() { const p = this.parentNode; if (p) { p.childNodes.splice(p.childNodes.indexOf(this), 1); this.parentNode = null; } }
  setAttribute(k: string, v: string) { this.attrs[k] = String(v); } setAttributeNS(_: string, k: string, v: string) { this.attrs[k] = String(v); } removeAttribute(k: string) { delete this.attrs[k]; } contains() { return false; }
  on: Record<string, (e: unknown) => void> = {}; addEventListener(k: string, f: (e: unknown) => void) { this.on[k.toLowerCase()] = f; } removeEventListener(k: string) { delete this.on[k.toLowerCase()]; }
  getContext() { return null; }
  focus() { doc.activeElement = this; } getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  get text(): string { return this.nodeType === 3 ? this.data : this.childNodes.map(c => c.text).join(''); }
  all(f: (e: El) => boolean): El[] { return this.childNodes.flatMap(c => c.nodeType === 1 ? [...f(c) ? [c] : [], ...c.all(f)] : []); }
  cls() { return ` ${this.attrs.class ?? (this as unknown as { className?: string }).className ?? ''} `; }
  /** Like in a browser, a click has a place. */
  click() { let stop = false, at: El | null = this; const e = { type: 'click', target: this, clientX: 0, clientY: 0, stopPropagation() { stop = true; }, preventDefault() {} }; while (at && !stop) { at.on.click?.call(at, e); at = at.parentNode; } }
}
export const doc = { baseURI: 'http://localhost/', activeElement: null as El | null, body: null as unknown as El, createElement: (n: string) => new El(n), createElementNS: (ns: string, n: string) => new El(n, 1, ns), createTextNode: (s: string) => { const e = new El('#text', 3); e.data = String(s); return e; }, addEventListener() {}, removeEventListener() {} };

/** A part of the game that a test wants to see. */
export const extra: { api: object } = { api: {} };
export const ctx = (lang: Lang, still = true): UiCtx => {
  const settings = { lang, reduceMotion: still, touchSwap: false, touchLayout: 'wheel' } as UiCtx['settings'], api = { profile: new Store({ name: 'Meera', story: null }), districtName: (s: string) => s, ...extra.api } as unknown as UiCtx['api'];
  return { api, settings, input: 'touch', hands: 'touch', device: { finger: true, glass: true, pad: false, shakes: true }, tab: '', ...makeText(lang, api), toast() {}, watch() {}, open() {}, back() {} };
};
export const settle = async () => { for (let i = 0; i < 4; i++) await vi.advanceTimersByTimeAsync(20); };
let keys: ((e: unknown) => void)[] = [];
const roots = new Set<El>();
export const put = (node: ComponentChildren, lang: Lang = 'en', still = true, root = new El('div')) => { roots.add(root); render(h(Ctx.Provider, { value: ctx(lang, still) }, node), root as unknown as HTMLElement); return root; };
export const show = async (...a: Parameters<typeof put>) => { const root = put(...a); await settle(); return root; };
export const has = (e: El, c: string) => e.cls().includes(` ${c} `), btn = (r: El, text: string) => { const b = r.all(e => e.localName === 'button' && (e.text.includes(text) || (e.attrs['aria-label'] ?? '').includes(text)))[0]; if (!b) throw new Error(`no button "${text}" in: ${r.text}`); return b; };
beforeEach(() => { vi.useFakeTimers(); keys = []; vi.stubGlobal('document', doc);  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} }); doc.body = new El('body'); doc.activeElement = null; vi.stubGlobal('requestAnimationFrame', (f: (n: number) => void) => setTimeout(() => f(0), 16)); vi.stubGlobal('cancelAnimationFrame', clearTimeout); vi.stubGlobal('addEventListener', (k: string, f: (e: unknown) => void) => { if (k === 'keydown') keys.push(f); }); vi.stubGlobal('removeEventListener', (_: string, f: (e: unknown) => void) => { keys = keys.filter(x => x !== f); }); });
// Preact plans its effects once per round, so every page closes before the clock goes back.
afterEach(async () => { for (const r of roots) render(null, r as unknown as HTMLElement); roots.clear(); await settle(); extra.api = {}; vi.useRealTimers(); vi.unstubAllGlobals(); });
export const press = (key: string, repeat = false) => { for (const f of [...keys]) f({ key, repeat, preventDefault() {} }); };
