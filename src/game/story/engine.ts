import { Store } from '../../core/store';
import type { Beat, Licence, Line, Look, Script, StoryApi, StoryState, StoryView, TestScore, Who } from './types';

/** What the story needs from the game. */
export interface Host {
  load(): StoryState | null;
  /** Saves the state together with money, a new home and the first car. */ save(s: StoryState | null, o?: { money?: number; home?: string; car?: boolean }): void;
  /** Shows a beat that needs the 3D city or an own screen. phone = calls, chats and choices. */ show(k: 'scene' | 'card' | 'phone' | 'theory' | 'menu', b: Beat | null): Promise<void> | void;
  /** ride = somebody else drives. */ drive(b: Extract<Beat, { t: 'drive' | 'ride' | 'yard' }>): Promise<void>;
}

const score = (): TestScore => ({ tries: 0, best: 0, passed: false });
export const newStory = (script: Script, look: Look): StoryState => ({ v: 1, beat: script.beats[0]?.id ?? '', licence: 'none', look, done: {}, choices: {}, unread: [], tests: { theory: score(), yard: score(), road: score() }, lessons: { km: 0, min: 0 } });
/** Beats that follow the last one without a stop. The others wait until the player is ready. */
const FLOWS = new Set<Beat['t']>(['card', 'scene', 'call', 'chat', 'choice']);
const talk = (b: Beat | null): Line[] => b && 'lines' in b && b.lines ? b.lines : [];

/** Walks the player through the script. It knows no 3D and no DOM, so tests play the whole story in a moment. */
export class Story implements StoryApi {
  readonly view: Store<StoryView>;
  private at = -1; private ringing = false; private picked: { id: string; reply: Line[] } | null = null; private side: { i: number; left: number } = { i: -1, left: 0 };
  /** the last try of the waiting drive or test did not count */ failed = false;
  constructor(readonly script: Script, private host: Host) { this.view = new Store<StoryView>(this.make()); }

  get state() { return this.host.load(); }
  get beat(): Beat | null { const s = this.state; return s ? this.script.beats.find(b => b.id === s.beat) ?? null : null; }
  get licence(): Licence { return this.state?.licence ?? 'full'; }
  /** Calls after a change of the profile from outside, such as a loaded save. */
  get flows() { const b = this.beat; return !!b && FLOWS.has(b.t); }
  refresh() { this.view.set(this.make()); }
  private make(): StoryView {
    const state = this.state, beat = this.beat, L = this.script.beats, i = beat ? L.indexOf(beat) : L.length, driving = this.side.i >= 0, lines = talk(beat);
    const call: StoryView['call'] = driving ? { from: lines[this.side.i].who, ringing: false, line: lines[this.side.i] } : beat?.t === 'call' && (this.ringing || this.at >= 0) ? { from: beat.from, ringing: this.ringing, line: lines[this.at] ?? null } : null;
    return { state, beat, chapter: beat ? this.script.chapters.find(c => c.id === beat.chapter) ?? null : null, progress: L.length ? i / L.length : 1, line: this.at, failed: this.failed, call };
  }

  begin(look: Look) { this.reset(); this.host.save(newStory(this.script, look)); this.refresh(); }
  skip() { this.reset(); this.host.save(null); this.refresh(); }
  setLook(look: Look) { const s = this.state; if (s) { this.host.save({ ...s, look }); this.refresh(); } }
  private reset() { this.at = -1; this.ringing = false; this.picked = null; this.side = { i: -1, left: 0 }; this.failed = false; }

  async play() {
    const b = this.beat; if (!b) return this.host.show('menu', null); this.reset();
    if (b.t === 'drive' || b.t === 'ride' || b.t === 'yard') { this.refresh(); return this.host.drive(b); }
    if (b.t === 'call') this.ringing = true; else if (b.t === 'scene' || b.t === 'chat') this.at = 0;
    if (b.t === 'chat' || b.t === 'choice') this.read(b.id);
    this.refresh(); await this.host.show(b.t === 'theory' ? 'theory' : b.t === 'scene' ? 'scene' : b.t === 'card' ? 'card' : 'phone', b);
  }
  next() {
    const b = this.beat; if (!b) return;
    if (b.t === 'card') return this.finish();
    if (b.t === 'choice') { if (this.picked && ++this.at >= this.picked.reply.length) this.finish(); else this.refresh(); return; }
    if (b.t !== 'scene' && b.t !== 'call' && b.t !== 'chat' || this.ringing || this.at < 0) return;
    if (++this.at >= b.lines.length) this.finish(); else this.refresh();
  }
  answer() { if (this.beat?.t === 'call' && this.ringing) { this.ringing = false; this.at = 0; this.refresh(); } }
  /** The person calls again, nothing is lost. */
  skipScene() { if (this.beat?.t === 'scene') this.finish(); }
  hangUp() { if (this.beat?.t !== 'call') return; this.reset(); this.refresh(); void this.host.show('menu', null); }
  choose(id: string) {
    const b = this.beat, s = this.state; if (!s || b?.t !== 'choice' || this.picked) return; const o = b.options.find(q => q.id === id); if (!o) return;
    this.host.save({ ...s, choices: { ...s.choices, [b.id]: id } }, { money: o.money, home: o.home }); this.picked = { id, reply: o.reply ?? [] }; this.at = 0; if (!this.picked.reply.length) this.finish(); else this.refresh();
  }
  theory(value: number, passed: boolean) {
    const b = this.beat; if (b?.t !== 'theory') return; if (b.kind === 'practice') return this.finish();
    this.score('theory', value, passed); if (passed) this.finish(); else this.miss();
  }
  read(id: string) { const s = this.state; if (s?.unread.includes(id)) { this.host.save({ ...s, unread: s.unread.filter(q => q !== id) }); this.refresh(); } }

  /** The end of a drive, a ride or a yard run that belongs to the waiting beat. */
  result(r: { completed: boolean; score: number; critical: boolean; km: number; min: number }) {
    const b = this.beat, s = this.state; this.side = { i: -1, left: 0 }; if (!b || !s) return false;
    if (b.t === 'ride') { if (r.completed) this.finish(false); return r.completed; }
    if (b.t !== 'drive' && b.t !== 'yard') return false;
    if (s.licence !== 'full') this.host.save({ ...s, lessons: { km: s.lessons.km + r.km, min: s.lessons.min + r.min } });
    const ok = r.completed && !r.critical && r.score >= (b.t === 'drive' ? b.pass : 0); if (b.t === 'yard' && b.test) this.score('yard', r.score, ok); if (b.t === 'drive' && b.exam) this.score('road', r.score, ok);
    if (ok) this.finish(false); else this.miss(); return ok;
  }
  private miss() { this.failed = true; this.refresh(); }
  private score(k: 'theory' | 'yard' | 'road', v: number, ok: boolean) { const s = this.state!, t = s.tests[k]; this.host.save({ ...s, tests: { ...s.tests, [k]: { tries: t.tries + 1, best: Math.max(t.best, Math.round(v)), passed: t.passed || ok } } }); }

  /** Lines during a drive or ride. part = share of the way that lies behind the car. */
  tick(dt: number, part: number) {
    const b = this.beat, lines = b?.t === 'drive' || b?.t === 'ride' ? talk(b) : []; if (!lines.length) return; const d = this.side;
    if (d.i >= 0) { d.left -= dt; if (d.left > 0) return; this.said = d.i + 1; d.i = -1; this.refresh(); return; }
    const i = this.said; if (i < lines.length && (part >= i / (lines.length + .5) * .92 + .01)) { d.i = i; d.left = reading(lines[i]); this.refresh(); }
  }
  /** Where a new drive starts to talk. */
  rewind() { this.said = 0; this.side = { i: -1, left: 0 }; } private said = 0;

  /** Ends the waiting beat, pays, hands over documents and moves on. */
  private finish(flow = true) {
    const b = this.beat, s = this.state!; if (!b) return; const L = this.script.beats, n = L[L.indexOf(b) + 1] ?? null, licence: Licence = b.gives === 'licence' ? 'full' : b.gives === 'learner' ? 'learner' : s.licence;
    this.reset(); this.said = 0; this.host.save({ ...s, beat: n?.id ?? '', licence, done: { ...s.done, [b.id]: new Date().toISOString() }, unread: n && (n.t === 'chat' || n.t === 'choice') ? [...s.unread, n.id] : s.unread }, { money: b.money, car: b.gives === 'car' }); this.refresh();
    if (flow) { if (n && FLOWS.has(n.t)) void this.play(); else void this.host.show('menu', n); }
  }
}
/** Seconds a line stays on show during a drive: enough to read it twice. */
export const reading = (l: Line) => Math.max(4, Math.min(11, 1.8 + Math.max(...Object.values(l.text).map(t => t.length)) * .075));
export const isWho = (w: string): w is Who => ['hero', 'friend', 'hr', 'agent', 'instructor', 'examiner', 'clerk', 'driver', 'family', 'system'].includes(w);
