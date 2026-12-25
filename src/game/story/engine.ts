import { Store } from '../../core/store';
import type { Beat, Licence, Line, Look, Script, Step, StoryApi, StoryState, StoryView, TestScore, Who } from './types';

/** What the story needs from the game. */
export interface Host {
  load(): StoryState | null;
  /** Saves the state together with money, a new home and the first car. */ save(s: StoryState | null, o?: { money?: number; home?: string; car?: boolean; /** the player answered before and answers once more */ again?: boolean; /** id of a beat that ends a month */ month?: string; /** the last beat is done */ end?: boolean }): void;
  /** Shows a beat that needs the 3D city or an own screen. phone = calls, chats and choices. */ show(k: 'scene' | 'card' | 'phone' | 'theory' | 'menu', b: Beat | null): Promise<void> | void;
  /** The hands of the player do a step in a room. */ act?(step: string): void;
  /** ride = somebody else drives. */ drive(b: Extract<Beat, { t: 'drive' | 'ride' | 'yard' }>): Promise<void>;
}

const score = (): TestScore => ({ tries: 0, best: 0, passed: false });
export const newStory = (script: Script, look: Look): StoryState => ({ v: 1, beat: script.beats[0]?.id ?? '', licence: 'none', look, done: {}, choices: {}, unread: [], tests: { theory: score(), yard: score(), road: score() }, lessons: { km: 0, min: 0 } });
/** Beats that follow the last one without a stop. The others wait until the player is ready. */
const FLOWS = new Set<Beat['t']>(['card', 'scene', 'call', 'chat', 'choice', 'task']);
const talk = (b: Beat | null): Line[] => b && 'lines' in b && b.lines ? b.lines : [];

const fits = (b: Beat, choices: Record<string, string>) => !b.when || b.when.is.includes(choices[b.when.choice]);

/** Walks the player through the script. It knows no 3D and no DOM, so tests play the whole story in a moment. */
export class Story implements StoryApi {
  readonly view: Store<StoryView>;
  private at = -1; private ringing = false; private picked: { id: string; reply: Line[] } | null = null; private side: { i: number; left: number } = { i: -1, left: 0 };
  private acted = false; private trip: { id: string; beats: Beat[]; i: number; choices: Record<string, string>; money: number; end: (r: { choices: Record<string, string>; money: number }) => void } | null = null;
  /** the last try of the waiting drive or test did not count */ failed = false;
  constructor(readonly script: Script, private host: Host) { this.view = new Store<StoryView>(this.make()); }

  get state() { return this.host.load(); }
  get beat(): Beat | null { if (this.trip) return this.trip.beats[this.trip.i]; const s = this.state; return s ? this.script.beats.find(b => b.id === s.beat) ?? null : null; }
  get licence(): Licence { return this.state?.licence ?? 'full'; }
  /** Calls after a change of the profile from outside, such as a loaded save. */
  get flows() { const b = this.beat; return !!b && (!!this.trip || FLOWS.has(b.t)); }
  refresh() { this.view.set(this.make()); }
  private make(): StoryView {
    const state = this.state, beat = this.beat, L = this.trip?.beats ?? this.script.beats, i = beat ? L.indexOf(beat) : L.length, driving = this.side.i >= 0, lines = talk(beat);
    const call: StoryView['call'] = driving ? { from: lines[this.side.i].who, ringing: false, line: lines[this.side.i] } : beat?.t === 'call' && (this.ringing || this.at >= 0) ? { from: beat.from, ringing: this.ringing, line: lines[this.at] ?? null } : null;
    return { state, beat, chapter: beat ? this.script.chapters.find(c => c.id === beat.chapter) ?? null : null, progress: L.length ? i / L.length : 1, line: this.at, acted: this.acted, visit: this.trip?.id ?? '', failed: this.failed, call };
  }

  begin(look: Look) { this.trip = null; this.reset(); this.host.save(newStory(this.script, look)); this.refresh(); }
  skip() { this.trip = null; this.reset(); this.host.save(null); this.refresh(); }
  setLook(look: Look) { const s = this.state; if (s) { this.host.save({ ...s, look }); this.refresh(); } }
  private reset() { this.at = -1; this.ringing = false; this.picked = null; this.side = { i: -1, left: 0 }; this.failed = false; this.acted = false; }

  /** An evening out: a few beats beside the story. end runs after the last one, so nobody pays for an evening that did not happen. */
  visit(id: string, beats: Beat[], end: (r: { choices: Record<string, string>; money: number }) => void, choices: Record<string, string> = {}) { const i = beats.findIndex(b => fits(b, choices)); if (i < 0) return; this.said = 0; this.trip = { id, beats, i, choices: { ...choices }, money: 0, end }; return this.play(); }
  /** Home again before the end. Nothing is paid, the story waits where it was. */
  leaveVisit() { if (!this.trip) return; this.trip = null; this.reset(); this.refresh(); }
  step(): Step | null { const b = this.beat; return b?.t === 'task' && this.at >= 0 ? b.steps[this.at] ?? null : null; }
  /** A part of a step, such as fingers-2, reaches the room and does not end the step. */
  act(id: string) { const k = this.step()?.id; if (k && id !== k && id.startsWith(k + '-')) { this.host.act?.(id); return; } if (this.step()?.id !== id || this.acted) return; this.acted = true; this.host.act?.(id); this.refresh(); }

  async play() {
    const b = this.beat; if (!b) return this.host.show('menu', null); this.reset();
    if (b.t === 'drive' || b.t === 'ride' || b.t === 'yard') { this.refresh(); return this.host.drive(b); }
    if (b.t === 'call') this.ringing = true; else if (b.t === 'scene' || b.t === 'chat' || b.t === 'task') this.at = 0;
    if (b.t === 'chat' || b.t === 'choice') this.read(b.id);
    this.refresh(); await this.host.show(b.t === 'theory' ? 'theory' : b.t === 'scene' || b.t === 'task' ? 'scene' : b.t === 'card' ? 'card' : 'phone', b);
  }
  next() {
    const b = this.beat; if (!b) return;
    if (b.t === 'card') return this.finish();
    if (b.t === 'choice') { if (this.picked && ++this.at >= this.picked.reply.length) this.finish(); else this.refresh(); return; }
    if (b.t === 'task') { if (this.at < 0) return; this.acted = false; if (++this.at >= b.steps.length) this.finish(); else this.refresh(); return; }
    if (b.t !== 'scene' && b.t !== 'call' && b.t !== 'chat' || this.ringing || this.at < 0) return;
    if (++this.at >= b.lines.length) this.finish(); else this.refresh();
  }
  answer() { if (this.beat?.t === 'call' && this.ringing) { this.ringing = false; this.at = 0; this.refresh(); } }
  skipScene() { if (this.beat?.t === 'scene' || this.beat?.t === 'task') this.finish(); }
  /** The person calls again, nothing is lost. */
  hangUp() { if (this.beat?.t !== 'call') return; this.reset(); this.refresh(); void this.host.show('menu', null); }
  choose(id: string) {
    const b = this.beat, s = this.state; if (b?.t !== 'choice' || this.picked) return; const o = b.options.find(q => q.id === id); if (!o) return;
    if (this.trip) { this.trip.choices[b.id] = id; this.trip.money += o.money ?? 0; } else if (s) { // Paid, then the page closed before the answer: the first choice comes back before the new one counts.
      const was = b.options.find(q => q.id === s.choices[b.id])?.money ?? 0; this.host.save({ ...s, choices: { ...s.choices, [b.id]: id } }, { money: (o.money ?? 0) - was, home: o.home, ...(s.choices[b.id] ? { again: true } : {}) });
    } else return; this.picked = { id, reply: o.reply ?? [] }; this.at = 0; if (!this.picked.reply.length) this.finish(); else this.refresh();
  }
  theory(value: number, passed: boolean) {
    const b = this.beat; if (b?.t !== 'theory') return; if (b.kind === 'practice') return this.finish();
    this.score('theory', value, passed); if (passed) this.finish(); else this.miss();
  }
  read(id: string) { const s = this.state; if (s?.unread.includes(id)) { this.host.save({ ...s, unread: s.unread.filter(q => q !== id) }); this.refresh(); } }

  /** The end of a drive, a ride or a yard run that belongs to the waiting beat. */
  result(r: { completed: boolean; score: number; critical: boolean; km: number; min: number }) {
    const b = this.beat, s = this.state; this.side = { i: -1, left: 0 }; if (!b || !s && !this.trip) return false;
    if (b.t === 'ride') { if (r.completed) this.finish(false); return r.completed; }
    if (b.t !== 'drive' && b.t !== 'yard') return false;
    if (s && !this.trip && s.licence !== 'full') this.host.save({ ...s, lessons: { km: s.lessons.km + r.km, min: s.lessons.min + r.min } });
    const ok = r.completed && !r.critical && r.score >= (b.t === 'drive' ? b.pass : 0); if (b.t === 'yard' && b.test) this.score('yard', r.score, ok); if (b.t === 'drive' && b.exam) this.score('road', r.score, ok);
    if (ok) this.finish(false); else this.miss(); return ok;
  }
  private miss() { this.failed = true; this.refresh(); }
  private score(k: 'theory' | 'yard' | 'road', v: number, ok: boolean) { const s = this.state; if (!s || this.trip) return; const t = s.tests[k]; this.host.save({ ...s, tests: { ...s.tests, [k]: { tries: t.tries + 1, best: Math.max(t.best, Math.round(v)), passed: t.passed || ok } } }); }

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
    const b = this.beat; if (!b) return; if (this.trip) return this.along(this.trip, flow); const s = this.state!, L = this.script.beats, n = L.slice(L.indexOf(b) + 1).find(q => fits(q, s.choices)) ?? null, licence: Licence = b.gives === 'licence' ? 'full' : b.gives === 'learner' ? 'learner' : s.licence;
    this.reset(); this.said = 0; this.host.save({ ...s, beat: n?.id ?? '', licence, done: { ...s.done, [b.id]: new Date().toISOString() }, unread: n && (n.t === 'chat' || n.t === 'choice') ? [...s.unread, n.id] : s.unread }, { money: b.money, car: b.gives === 'car', ...(b.month ? { month: b.id } : {}), ...(n ? {} : { end: true }) }); this.refresh(); this.onward(n, flow);
  }
  private along(t: NonNullable<Story['trip']>, flow: boolean) {
    do t.i++; while (t.i < t.beats.length && !fits(t.beats[t.i], t.choices)); const n = t.beats[t.i] ?? null; this.reset(); this.said = 0; if (!n) { this.trip = null; t.end({ choices: t.choices, money: t.money }); } this.refresh(); this.onward(n, flow);
  }
  private onward(n: Beat | null, flow: boolean) { if (!flow) return; if (n && (this.trip || FLOWS.has(n.t))) void this.play(); else void this.host.show('menu', n); }
}
/** Seconds a line stays on show during a drive: enough to read it twice. */
export const reading = (l: Line) => Math.max(4, Math.min(11, 1.8 + Math.max(...Object.values(l.text).map(t => t.length)) * .075));
export const isWho = (w: string): w is Who => ['hero', 'friend', 'hr', 'agent', 'instructor', 'examiner', 'clerk', 'driver', 'family', 'flatmate', 'guide', 'system'].includes(w);
