/** The stops of the picture, for the ?debug overlay: how long, and what ran in them. Off in normal play. Nothing leaves the device: the list goes to the clipboard when the player asks for it. */
export interface Stop { /** seconds since the start */ at: number; ms: number; cause: string; state: string }
interface Script { invoker?: string; sourceFunctionName?: string; sourceURL?: string; sourceCharPosition?: number; duration: number }
/** A frame that takes longer than this is a stop, in ms. */ export const LONG = 50;
const KEEP = 10;

export class Stops {
  on = false; readonly list: Stop[] = []; /** all since the start */ count = 0; private parts = new Map<string, number>(); private t = 0; private bare = 0; private late: { from: number; to: number; what: string }[] = [];
  constructor(private now = () => performance.now()) {}
  /** Starts to look. */
  start() { this.on = true; try { new PerformanceObserver(l => { for (const e of l.getEntries() as (PerformanceEntry & { scripts?: Script[]; renderStart?: number })[]) this.script(e.startTime, e.duration, e.scripts ?? []); }).observe({ type: 'long-animation-frame', buffered: false } as PerformanceObserverInit); } catch { /* another browser: the parts of our own frame have to do */ } }
  /** The browser names its long scripts a little later than the frame. */
  script(from: number, ms: number, l: Script[]) {
    const what = l.filter(s => s.duration > 15).sort((a, b) => b.duration - a.duration).slice(0, 2).map(s => `${s.invoker ?? '?'} ${s.sourceFunctionName ?? ''} ${(s.sourceURL ?? '').split('/').pop()}:${s.sourceCharPosition ?? ''} ${Math.round(s.duration)}`).join(', '); if (!what) return;
    this.late.push({ from, to: from + ms, what }); if (this.late.length > 20) this.late.shift(); for (const s of this.list) { const a = s.at * 1000; if (a >= from && a - s.ms <= from + ms && !s.cause.includes('{')) s.cause += ` {${what}}`; }
  }
  /** What ran since the last call belongs to this name. */
  part(name: string) { if (!this.on) return; const t = this.now(), d = t - this.t; this.t = t; if (d > 1) this.parts.set(name, (this.parts.get(name) ?? 0) + d); }
  /** At the start of a frame. gap = ms since the last one. What our own parts do not explain ran between two frames: messages, pictures, clean-up, or the graphics card. */
  frame(gap: number, state: () => string, asleep = false) {
    if (!this.on) return; const t = this.now(); if (gap > LONG && !asleep) {
      const p = [...this.parts].sort((a, b) => b[1] - a[1]), own = p.reduce((a, q) => a + q[1], 0), rest = gap - own, l = p.filter(q => q[1] > gap * .1).map(q => `${q[0]} ${Math.round(q[1])}`); if (rest > gap * .1) l.push(`between frames ${Math.round(rest)}`);
      const s: Stop = { at: t / 1000, ms: gap, cause: l.join(', '), state: state() }, more = this.late.find(q => t >= q.from && t - gap <= q.to); if (more) s.cause += ` {${more.what}}`; this.list.push(s); this.count++; if (this.list.length > KEEP) this.list.shift();
    }
    this.parts.clear(); this.t = t;
  }
  /** The real road under the car is not there yet: the car drives on over a plain one. One line for each such time. */
  ground(there: boolean, state: () => string) {
    if (!this.on) return; const t = this.now(); if (!there) { this.bare ||= t; return; } if (!this.bare) return; const ms = t - this.bare; this.bare = 0; if (ms <= LONG) return;
    this.list.push({ at: t / 1000, ms, cause: 'no ground yet: the road was late, a plain one stood in', state: state() }); this.count++; if (this.list.length > KEEP) this.list.shift();
  }
  text(head: string) { return [head, `${this.count} stops over ${LONG} ms, the last ${this.list.length}:`, ...this.list.map(s => `${s.at.toFixed(1)} s  ${Math.round(s.ms)} ms  ${s.state}  ${s.cause}`)].join('\n'); }
}

/** One log for the page: the parts of a frame report to it from anywhere. */
export const stops = new Stops();

/** The box on the screen. KeyO or a press on it copies the list. */
export function stopsBox(head: () => string) {
  const o = document.createElement('pre'); o.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;max-width:70vw;margin:0;padding:8px;font:11px/1.35 ui-monospace,monospace;color:#fff;background:rgba(0,0,0,.72);white-space:pre-wrap;cursor:copy'; document.body.append(o); let said = '';
  const show = () => { o.textContent = `${stops.text(head())}\n${said || 'O or a click copies this list'}`; }, copy = () => { void navigator.clipboard?.writeText(stops.text(head())).then(() => { said = 'copied'; }, () => { said = 'the browser did not allow the copy'; }).then(() => { show(); setTimeout(() => { said = ''; }, 2000); }); };
  o.addEventListener('click', copy); window.addEventListener('keydown', (e: KeyboardEvent) => { if (e.code === 'KeyO' && !e.repeat && !/INPUT|TEXTAREA/.test((e.target as Element)?.tagName ?? '')) copy(); }); show(); setInterval(show, 1000);
}
