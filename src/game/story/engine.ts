import { Store } from '../../core/store';
import type { Beat, Licence, Line, Look, Script, Step, StoryApi, StoryState, StoryView, TestScore, When, Who } from './types';

/** What the story needs from the game. */
export interface Host {
  load(): StoryState | null;
  /** Saves the state together with money, a new home and the first car. */ save(s: StoryState | null, o?: { money?: number; home?: string; car?: boolean; /** the player answered before and answers once more */ again?: boolean; /** id of a beat that ends a month */ month?: string; /** the last beat is done */ end?: boolean; /** AED of a paid shift in money */ shift?: number }): void;
  /** Shows a beat that needs the 3D city or an own screen. phone = calls, chats and choices. */ show(k: 'scene' | 'card' | 'phone' | 'theory' | 'menu', b: Beat | null): Promise<void> | void;
  /** The hands of the player do a step in a room. */ act?(step: string): void;
  /** ride = somebody else drives. */ drive(b: Extract<Beat, { t: 'drive' | 'ride' | 'yard' }>): Promise<void>;
  /** The part after the one on show, so the game loads its room, people and tiles in good time. */ prepare?(next: Beat): void;
  /** Seconds of the recorded voice of a line in the language of the player, 0 where there is none or it is not known yet. */ spoken?(l: Line): number;
}

const score = (): TestScore => ({ tries: 0, best: 0, passed: false });
export const newStory = (script: Script, look: Look): StoryState => ({ v: 1, beat: script.beats[0]?.id ?? '', licence: 'none', look, done: {}, choices: {}, unread: [], tests: { theory: score(), yard: score(), road: score() }, lessons: { km: 0, min: 0 } });
const talk = (b: Beat | null): Line[] => b && 'lines' in b && b.lines ? b.lines : [];
/** Seconds between two lines of a ride or a yard run, and before the first one. */
export const GAP = .6;
/** Seconds a ride lasts: its lines in a row, then the car stops. Never longer than RIDE. */
export const RIDE = 25, rideTime = (lines: Line[]) => Math.min(RIDE, lines.reduce((a, l) => a + GAP + heard(l), GAP + 1));
/** The look ahead that opens the story: seconds until the cut to the airport, seconds of road before the first word, and seconds between two lines. */
export const AHEAD = 55, QUIET = 7, PAUSE = 6;
/** Where a save goes on after the late part. */
const BACK = '@back';
const order: Licence[] = ['none', 'learner', 'full'];

/** Do the answers of the player lead here? */
export const meets = (w: When | undefined, c: Record<string, string>): boolean => !w || !!w.or && meets(w.or, c) || w.is.includes(c[w.choice]) && meets(w.and, c);
/** The part as this player meets it: lines and people that belong to another answer are gone. The same object for the same answers. */
const told = new WeakMap<Beat, Map<string, Beat>>();
export function tell(b: Beat, c: Record<string, string>): Beat {
  const lines = 'lines' in b && b.lines?.some(l => l.when), cast = 'cast' in b && b.cast.some(m => m.when); if (!lines && !cast) return b; const k = JSON.stringify(c), m = told.get(b) ?? told.set(b, new Map()).get(b)!;
  if (!m.has(k)) m.set(k, { ...b, ...(lines ? { lines: b.lines!.filter(l => meets(l.when, c)) } : {}), ...(cast ? { cast: b.cast.filter(q => meets(q.when, c)) } : {}) } as Beat); return m.get(k)!;
}
const at = (L: Beat[], b: Beat) => L.findIndex(q => q.id === b.id);
const fits = (b: Beat, choices: Record<string, string>) => meets(b.when, choices);
/** The part after b: the first one behind b that is on the way of the player and not done. In a save from an older order of the script, parts that moved in front of b are still open: they come first, and parts that are done do not come twice. */
function follows(L: Beat[], b: Beat, s: StoryState): Beat | null {
  const i = at(L, b); let k = i - 1; while (k >= 0 && !s.done[L[k].id]) k--; if (k < 0) k = i;
  // A paid shift that came into the script behind the back of a save does not send the player back to it.
  return L.slice(Math.min(k, i) + 1).find(q => q.id !== b.id && !s.done[q.id] && fits(q, s.choices) && !(q.t === 'yard' && q.job && L.slice(L.indexOf(q) + 1).some(z => s.done[z.id]))) ?? null;
}

/** Walks the player through the script. It knows no 3D and no DOM, so tests play the whole story in a moment. */
export class Story implements StoryApi {
  readonly view: Store<StoryView>;
  private at = -1; private ringing = false; private picked: { id: string; reply: Line[] } | null = null; private side: { i: number; left: number } = { i: -1, left: 0 };
  private acted = false; private won: StoryView['won'] = null; private clock = 0; private trip: { id: string; beats: Beat[]; i: number; choices: Record<string, string>; money: number; end: (r: { choices: Record<string, string>; money: number }) => void } | null = null;
  /** the last try of the waiting drive or test did not count */ failed = false;
  constructor(readonly script: Script, private host: Host) { this.view = new Store<StoryView>(this.make()); }

  get state() { return this.host.load(); }
  get beat(): Beat | null { if (this.trip) return this.trip.beats[this.trip.i]; const s = this.state, b = s && this.find(s.beat); return b ? tell(b, s.choices) : null; }
  /** A save from an older script waits at a beat that left it: the story goes on at the part that took its place. */
  private find(id: string): Beat | null { const L = this.script.beats, late = this.script.late?.beat; if (late && id === late.id) return late; for (let k = id, n = 0; k && n < 99; k = this.script.moved?.[k] ?? '', n++) { const b = L.find(q => q.id === k); if (b) return b; } return null; }
  get licence(): Licence { return this.state?.licence ?? 'full'; }
  /** The next part follows without a stop at the menu: every part does, as long as one waits. */
  get flows() { return !!this.beat; }
  /** Calls after a change of the profile from outside, such as a loaded save. */
  refresh() { this.heal(); this.view.set(this.make()); }
  /** Writes the new place of an old save, with the documents of the parts that lie behind it. */
  private heal() {
    this.place(); const s = this.state, late = this.script.late; if (!s || !late || !s.beat || s.done[late.need] || s.beat === late.beat.id) return;
    // The save stands behind a part that everything later speaks of: that part comes first, short, and the save keeps its place.
    const L = this.script.beats, i = L.findIndex(b => b.id === s.beat), now = new Date().toISOString(), new_ = late.fresh.filter(id => !s.done[id] && L.slice(0, i).some(b => b.id === id)); if (!new_.length) return; const done = { ...s.done }, choices = { ...s.choices };
    for (const id of new_) { done[id] = now; if (late.choices[id]) choices[id] ??= late.choices[id]; } if (i <= L.findIndex(b => b.id === late.need)) { this.host.save({ ...s, done, choices }); return; }
    this.host.save({ ...s, beat: late.beat.id, done, choices: { ...choices, [BACK]: s.beat } });
  }
  private place() {
    const s = this.state; if (!s || !s.beat || s.beat === this.script.late?.beat.id || this.script.beats.some(b => b.id === s.beat)) return; const b = this.find(s.beat); if (!b) return;
    const L = this.script.beats, had = L.slice(0, L.indexOf(b)).reduce<Licence>((a, q) => q.gives === 'licence' ? 'full' : q.gives === 'learner' && a === 'none' ? 'learner' : a, 'none');
    this.host.save({ ...s, beat: b.id, licence: order.indexOf(had) > order.indexOf(s.licence) ? had : s.licence });
  }
  private make(): StoryView {
    const state = this.state, beat = this.beat, L = this.trip?.beats ?? this.script.beats, i = beat ? at(L, beat) < 0 ? L.findIndex(b => b.id === state?.choices[BACK]) : at(L, beat) : L.length, driving = this.side.i >= 0, lines = talk(beat);
    const call: StoryView['call'] = driving ? { from: lines[this.side.i].who, ringing: false, line: lines[this.side.i] } : beat?.t === 'call' && (this.ringing || this.at >= 0) ? { from: beat.from, ringing: this.ringing, line: lines[this.at] ?? null } : null;
    return { state, beat, chapter: beat ? this.script.chapters.find(c => c.id === beat.chapter) ?? null : null, progress: L.length ? i / L.length : 1, line: this.at, acted: this.acted, visit: this.trip?.id ?? '', failed: this.failed, call, won: this.won };
  }

  begin(look: Look) { this.trip = null; this.won = null; this.reset(); this.host.save(newStory(this.script, look)); this.refresh(); }
  skip() { this.trip = null; this.won = null; this.reset(); this.host.save(null); this.refresh(); }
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
    const b = this.beat; if (!b) return this.host.show('menu', null); this.reset(); const next = this.after(b), after = next && this.state ? tell(next, this.state.choices) : next; if (after) this.host.prepare?.(after);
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
  skipTalk() { const t = this.beat?.t; if (t === 'scene' || t === 'task' || t === 'call' || t === 'chat' || t === 'card') this.finish(); }
  /** The part that follows b on the way the player chose. */
  private after(b: Beat): Beat | null { if (this.trip) { const t = this.trip; return t.beats.slice(t.beats.indexOf(b) + 1).find(q => fits(q, t.choices)) ?? null; } const s = this.state; return s ? this.then(b, s) : null; }
  private then(b: Beat, s: StoryState) { return b.id === this.script.late?.beat.id ? this.find(s.choices[BACK] ?? '') : follows(this.script.beats, b, s); }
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
  result(r: { completed: boolean; score: number; critical: boolean; km: number; min: number; /** AED of a paid shift */ pay?: number }) {
    const b = this.beat, s = this.state; this.side = { i: -1, left: 0 }; if (!b || !s && !this.trip) return false;
    // A ride and a look ahead have nothing to pass: every end counts, also the skip.
    if (b.t === 'ride' || b.t === 'drive' && b.ahead) { this.finish(false); return true; }
    if (b.t !== 'drive' && b.t !== 'yard') return false;
    if (s && !this.trip && s.licence !== 'full') this.host.save({ ...s, lessons: { km: s.lessons.km + r.km, min: s.lessons.min + r.min } });
    const ok = r.completed && !r.critical && r.score >= (b.t === 'drive' ? b.pass : 0); if (b.t === 'yard' && b.test) this.score('yard', r.score, ok); if (b.t === 'drive' && b.exam) this.score('road', r.score, ok);
    if (ok) this.finish(false, r.pay); else this.miss(); return ok;
  }
  private miss() { this.failed = true; this.refresh(); }
  private score(k: 'theory' | 'yard' | 'road', v: number, ok: boolean) { const s = this.state; if (!s || this.trip) return; const t = s.tests[k]; this.host.save({ ...s, tests: { ...s.tests, [k]: { tries: t.tries + 1, best: Math.max(t.best, Math.round(v)), passed: t.passed || ok } } }); }

  /** A line by the clock stays as long as it takes to hear it: the rule of thumb, or its recorded voice with a breath behind it where that is longer. Never cut, never over 9 seconds. */
  private hear(l: Line) { return Math.min(9, Math.max(heard(l), (this.host.spoken?.(l) ?? 0) + .4)); }
  /** Lines during a drive, a ride or a yard run. part = share of the way that lies behind the car. On a drive the lines follow the way, on a ride and in the yard the clock. True = the ride is over, the game stops the car. */
  tick(dt: number, part: number): boolean {
    const b = this.beat; if (b?.t !== 'drive' && b?.t !== 'ride' && b?.t !== 'yard') return false; const lines = talk(b), d = this.side, ahead = b.t === 'drive' && !!b.ahead, timed = b.t !== 'drive' || ahead; this.clock += dt;
    if (ahead && this.clock >= AHEAD) return true; if (ahead && !this.said && d.i < 0 && this.clock < QUIET) return false; // first the road, the dusk and the radio, then the phone
    if (d.i >= 0) { d.left -= dt; if (d.left > 0) return false; this.said = d.i + 1; d.i = -1; this.wait = ahead ? PAUSE : GAP; this.refresh(); return false; }
    if (b.t === 'ride' && this.clock >= RIDE) return true; const i = this.said; if (i >= lines.length) return b.t === 'ride' && !!lines.length && (this.wait -= dt) <= -1;
    if (timed ? (this.wait -= dt) <= 0 : part >= i / (lines.length + .5) * .92 + .01) { d.i = i; d.left = timed ? this.hear(lines[i]) : reading(lines[i]); this.refresh(); } return false;
  }
  /** Where a new drive starts to talk. */
  rewind() { this.said = 0; this.clock = 0; this.wait = GAP; this.side = { i: -1, left: 0 }; } private said = 0; private wait = GAP;

  /** Ends the waiting beat, pays, hands over documents and moves on. A look ahead leaves no mark in done: it is not the past of the hero. */
  private finish(flow = true, shift = 0) {
    const b = this.beat; if (!b) return; if (this.trip) return this.along(this.trip, flow); const s = this.state!, n = this.then(b, s), licence: Licence = b.gives === 'licence' ? 'full' : b.gives === 'learner' ? 'learner' : s.licence;
    const paid = (b.money ?? 0) + shift + (b.t === 'choice' ? b.options.find(o => o.id === s.choices[b.id])?.money ?? 0 : 0); this.won = { beat: b.id, money: paid, ...(b.gives ? { gives: b.gives } : {}), opens: b.opens ?? null };
    this.reset(); this.rewind(); this.host.save({ ...s, beat: n?.id ?? '', licence, done: b.t === 'drive' && b.ahead ? s.done : { ...s.done, [b.id]: new Date().toISOString() }, unread: n && (n.t === 'chat' || n.t === 'choice') ? [...s.unread, n.id] : s.unread }, { money: (b.money ?? 0) + shift || b.money, ...(shift ? { shift } : {}), car: b.gives === 'car', ...(b.month ? { month: b.month === true ? b.id : b.month } : {}), ...(n ? {} : { end: true }) }); this.refresh(); this.onward(n, flow);
  }
  private along(t: NonNullable<Story['trip']>, flow: boolean) {
    do t.i++; while (t.i < t.beats.length && !fits(t.beats[t.i], t.choices)); const n = t.beats[t.i] ?? null; this.reset(); this.rewind(); if (!n) { this.trip = null; t.end({ choices: t.choices, money: t.money }); } this.refresh(); this.onward(n, flow);
  }
  /** No stop at the menu between two parts: a talk leads straight into the drive it speaks of. */
  private onward(n: Beat | null, flow: boolean) { if (!flow) return; if (n) void this.play(); else void this.host.show('menu', null); }
}
/** Seconds a line of a ride or a yard run stays: time to hear it once. */
export const heard = (l: Line) => Math.max(3, Math.min(8, 1.2 + Math.max(...Object.values(l.text).map(t => t.length)) * .055));
/** Seconds a line stays on show during a drive: enough to read it twice. */
export const reading = (l: Line) => Math.max(4, Math.min(11, 1.8 + Math.max(...Object.values(l.text).map(t => t.length)) * .075));
export const isWho = (w: string): w is Who => ['hero', 'friend', 'hr', 'agent', 'instructor', 'examiner', 'clerk', 'driver', 'family', 'flatmate', 'guide', 'rival', 'elder', 'auntie', 'system'].includes(w);
