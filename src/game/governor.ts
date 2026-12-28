/** Holds the frame rate. It watches the frames and moves three things, in this order on the way down: the resolution in small steps, on a phone then the far objects,
 *  then a whole tier. On the way up it gives the sharp picture back first and then tries the next tier, up to ultra. What a device could hold is remembered. No DOM in here.
 *  A new tier or a new distance stops the picture for a moment: new targets, new shadow maps, large pictures. While somebody drives, only the resolution moves. The other steps
 *  wait as a wish until rest() is called, behind a menu, the map or a loading screen. */
import { SCALES } from '../render/resolution';

export type TierName = 'low' | 'medium' | 'high' | 'ultra';
export const TIER_ORDER: readonly TierName[] = ['low', 'medium', 'high', 'ultra'];
export interface Gfx { tier: TierName; /** share of the wanted pixels in each direction */ scale: number; /** phones: fewer far objects */ lean: boolean }
/** What is kept for the next start. top = the best tier this device held, or the one below a tier it could not hold. */
export interface GfxMemo { v: 1; gpu: string; tier: TierName; scale: number; lean: boolean; top: TierName }
export interface GovernorOptions { phone: boolean; /** may change the tier */ tiers: boolean; /** may change the resolution */ scales: boolean; /** never above this tier */ top?: TierName }

/** Every tier but the lowest keeps two thirds of its pixels in each direction: sharpness first. Only the low tier goes down to half. */
const FLOOR = 3, LAST = SCALES.length - 1;
/** Seconds: a new state settles, bad frames before a step down, good frames before a step up in resolution or tier, first wait after a step up that failed. */
const SETTLE = 3, BAD = 3, WORSE = 2, GOOD = 6, GOOD_TIER = 20, WAIT = 60, WAIT_MAX = 900;
/** A stop is a frame of more than STOP seconds and four times the usual one. So many in STOPS_IN seconds end a trial, or ask for a lower tier: the median does not see them. */
const STOP = .15, STOPS_TRIAL = 3, STOPS = 8, STOPS_IN = 20;

export class Governor {
  state: Gfx; top: TierName; private o: GovernorOptions;
  private t = 0; private n = 0; private dts: number[] = []; private settle = SETTLE; private bad = 0; private worse = 0; private good = 0;
  /** A step up on trial: where to go back to, seconds it has held. */ private trial: { back: Gfx; held: number; tier: boolean } | null = null; private wait = 0; private nextWait = WAIT;
  /** A step down under watch: did it bring frames? back = the state before it, fps = the rate before it. */ private probe: { back: Gfx; fps: number; pixels: boolean } | null = null;
  /** Fewer pixels brought nothing: the processor or the screen sets the pace, so the picture stays sharp. */ private noScale = false;
  /** Nothing brought frames: the screen or a power saving mode holds this rate. It is the target from then on. */ private limit = 1e9;
  /** A step of the tier or of the far objects that waits for rest(). up = try more, down = give up some, back = a trial that failed. fps = the rate at that time. */
  private later: { kind: 'up' | 'down' | 'back'; to?: Gfx; fps: number } | null = null; get wish() { return this.later?.kind ?? null; }
  /** Seconds far below the target with nothing left to give up on the road. */ private low = 0; get slow() { return this.low > 10 && this.later?.kind === 'down'; }
  private clock = 0; private usual = 1 / 60; private stops: number[] = []; /** How often a state was tried and did not hold. After two times it is left alone for this session. */ private failed = new Map<string, number>();
  /** fps of the last full second, for the overlay and the tests */ fps = 0;
  constructor(start: Gfx, o: GovernorOptions) { this.o = o; this.top = o.top ?? 'ultra'; this.state = { ...start, scale: SCALES.includes(start.scale as never) ? start.scale : 1 }; }
  set(o: Partial<GovernorOptions>) { this.o = { ...this.o, ...o }; if (o.top) this.top = o.top; if (!this.o.tiers) this.later = null; }
  /** The player or the game chose a state. Counting starts again. */
  reset(s: Partial<Gfx>) { this.state = { ...this.state, ...s }; this.trial = this.probe = this.later = null; this.noScale = false; this.failed.clear(); this.clear(); }
  private clear() { this.settle = SETTLE; this.bad = this.worse = this.good = 0; this.t = 0; this.n = 0; this.dts.length = 0; this.stops.length = 0; }

  /** One drawn frame. dt in seconds, target = the frame rate to hold: 60, or the cap of the player. seen = somebody drives and looks: only the resolution may move. Returns the new state when it changed. */
  frame(dt: number, target = 60, seen = false): Gfx | null {
    if (!(dt > 0)) return null; this.clock += dt; if (dt > STOP && dt > this.usual * 4) { if (this.settle <= 0) this.stops.push(this.clock); this.good = 0; } if (dt > 1) return null; this.t += dt; this.n++; this.dts.push(dt); if (this.t < 1) return null;
    // The median leaves out the single long frame of a street that arrives.
    const m = this.dts.sort((a, b) => a - b)[this.dts.length >> 1], fps = Math.max(this.n / this.t, 1 / m), sec = this.t; this.fps = fps; this.usual = m; this.t = 0; this.n = 0; this.dts.length = 0;
    if (this.settle > 0) { this.settle -= sec; return null; }
    if (this.wait > 0) this.wait -= sec;
    if (fps > this.limit * 1.15) this.limit = 1e9; const r = fps / Math.min(target, this.limit * 1.03);
    if (this.probe) { const p = this.probe; this.probe = null; if (fps < p.fps * 1.06 && r < .95) { if (p.pixels) this.noScale = true; else this.limit = Math.max(fps, p.fps); return this.big(p.back) && seen ? this.keepBack(fps, p.back) : this.go(p.back); } if (!p.pixels) this.noScale = false; }
    this.bad = r < .82 ? this.bad + sec : 0; this.worse = r < .6 ? this.worse + sec : 0; this.good = r > .95 ? this.good + sec : 0;
    { const i = SCALES.indexOf(this.state.scale as never); this.low = r < .7 && (i === LAST || this.noScale || !this.o.scales) ? this.low + sec : 0; }
    while (this.stops.length && this.stops[0] < this.clock - STOPS_IN) this.stops.shift();
    if (this.trial) {
      this.trial.held += sec;
      if (this.bad >= 2 || this.worse >= 1 || this.trial.tier && this.stops.length >= STOPS_TRIAL) { const b = this.trial, k = this.key(this.state); this.trial = null; this.failed.set(k, (this.failed.get(k) ?? 0) + 1); if (b.tier) this.top = b.back.tier; this.wait = this.nextWait; this.nextWait = Math.min(WAIT_MAX, this.nextWait * 2); return this.big(b.back) && seen ? this.keepBack(fps, b.back) : this.go(b.back); }
      if (this.trial.held >= (this.trial.tier ? 30 : 10)) { this.trial = null; this.nextWait = WAIT; }
    }
    if (this.later?.kind === 'up' && this.bad >= 1 || this.later?.kind === 'down' && this.good >= GOOD && this.state.scale >= SCALES[1]) this.later = null;
    if (this.stops.length >= STOPS && this.o.tiers && this.state.tier !== 'low') { this.stops.length = 0; if (seen) { if (this.later?.kind !== 'back') this.later = { kind: 'down', fps }; } else { this.wait = Math.max(this.wait, WAIT); return this.go(this.less()!); } }
    if (seen && (this.bad >= BAD || this.worse >= WORSE)) {
      const s = this.state, d = this.down(r); if (d && this.big(d) && !this.later) this.later = { kind: 'down', fps }; const i = SCALES.indexOf(s.scale as never);
      /* the tier has to wait, so the pixels go on down */ const to = d && !this.big(d) ? d : this.o.scales && !this.noScale && i < LAST ? { ...s, scale: SCALES[i + 1] } : null; if (!to) { this.bad = this.worse = 0; return null; }
      this.wait = Math.max(this.wait, WAIT); this.probe = { back: { ...s }, fps, pixels: true }; return this.go(to);
    }
    if (this.bad >= BAD || this.worse >= WORSE) { const d = this.down(r); if (d) { this.wait = Math.max(this.wait, WAIT); this.probe = { back: { ...this.state }, fps, pixels: d.tier === this.state.tier && d.lean === this.state.lean }; return this.go(d); } this.bad = this.worse = 0; return null; }
    if (this.good >= GOOD && this.wait <= 0 && !this.trial) { const u = this.up(); /* under a rate the screen holds there is no way to see room for a higher tier */ if (u && (!u.tier || (this.good >= GOOD_TIER && this.limit > 1e8))) { if (seen && this.big(u.to)) { this.later ??= { kind: 'up', fps }; return null; } this.trial = { back: { ...this.state }, held: 0, tier: u.tier }; return this.go(u.to); } }
    return null;
  }
  /** Would this step stop the picture? */ private big(s: Gfx) { return s.tier !== this.state.tier || s.lean !== this.state.lean; }
  private keepBack(fps: number, to: Gfx) { this.later = { kind: 'back', fps, to: { ...to } }; this.clear(); return null; }
  /** The next lower state, with the pixels as they are now. */
  private less(): Gfx | null { const s = this.state, t = TIER_ORDER.indexOf(s.tier); return this.o.phone && this.o.scales && !s.lean ? { ...s, lean: true } : this.o.tiers && t > 0 ? { ...s, tier: TIER_ORDER[t - 1], lean: false } : null; }
  /** Nobody sees the street now. Takes the step that waited, if there is one, and returns the new state. */
  rest(): Gfx | null {
    this.before = { state: this.state, later: this.later, trial: this.trial, probe: this.probe, wait: this.wait }; const l = this.later; this.later = null; this.low = 0; if (!l) return null; if (l.kind === 'back') return this.go(l.to!);
    if (l.kind === 'down') { const d = this.less(); if (!d) return null; this.wait = Math.max(this.wait, WAIT); this.probe = { back: { ...this.state }, fps: l.fps, pixels: false }; return this.go(d); }
    const u = this.up(); if (!u || !this.big(u.to)) return null; this.trial = { back: { ...this.state }, held: 0, tier: u.tier }; return this.go(u.to);
  }
  private before: Record<string, unknown> | null = null;
  /** The step of the last rest() could not be made ready before somebody drove on: all as it was, and it waits for the next rest. */
  undo(): Gfx { if (this.before) Object.assign(this, this.before); this.before = null; this.clear(); return { ...this.state }; }
  private go(s: Gfx) { this.state = { ...s }; this.clear(); return { ...s }; }
  /** r = frame rate as a share of the target. Far below it the step is as large as the missing frames ask for: pixels cost about what they count. */
  private down(r: number): Gfx | null {
    const s = this.state, i = SCALES.indexOf(s.scale as never), t = TIER_ORDER.indexOf(s.tier), lowest = t === 0 || !this.o.tiers, floor = lowest ? LAST : FLOOR;
    if (this.o.scales && !this.noScale) {
      // A phone gives up far objects before it goes below three quarters of its pixels.
      if (this.o.phone && !s.lean && i >= FLOOR - 1) return { ...s, lean: true };
      if (i < floor) { const want = s.scale * Math.sqrt(Math.min(1, r / .9)); const stop = this.o.phone && !s.lean ? Math.min(floor, FLOOR - 1) : floor; let j = i + 1; while (j < stop && SCALES[j] > want) j++; return { ...s, scale: SCALES[j] }; }
    }
    if (this.o.tiers && t > 0) return { tier: TIER_ORDER[t - 1], scale: this.o.scales ? SCALES[Math.min(i, 1)] : s.scale, lean: false };
    return null;
  }
  private key(s: Gfx) { return `${s.tier} ${s.scale} ${s.lean}`; }
  private up(): { to: Gfx; tier: boolean } | null { const u = this.higher(); return u && (this.failed.get(this.key(u.to)) ?? 0) < 2 ? u : null; }
  private higher(): { to: Gfx; tier: boolean } | null {
    const s = this.state, i = SCALES.indexOf(s.scale as never), t = TIER_ORDER.indexOf(s.tier);
    if (this.o.scales && i > 0) return { to: { ...s, scale: SCALES[i - 1] }, tier: false };
    if (s.lean) return { to: { ...s, lean: false }, tier: false };
    if (this.o.tiers && t < TIER_ORDER.indexOf(this.top) && t < TIER_ORDER.length - 1) return { to: { ...s, tier: TIER_ORDER[t + 1] }, tier: true };
    return null;
  }
  /** A higher tier is on trial: its large textures can wait until it has held. */
  get trying() { return !!this.trial?.tier; }
  memo(gpu: string): GfxMemo { const l = this.later, b = l && l.kind !== 'up' ? l.to ?? this.less() ?? this.state : this.trial?.back ?? this.state; return { v: 1, gpu, tier: b.tier, scale: b.scale, lean: b.lean, top: this.top }; }
}

/** The name of the graphics chip says where to start. Unknown names start one tier higher than a careful guess: the frames decide within seconds. */
export function firstTier(gpu: string, phone: boolean): TierName {
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return 'low';
  if (phone) return /Adreno \(TM\) [2-5]\d\d|Mali-(T|4|G[35]\d\b)|PowerVR (SGX|Rogue G[6E])/i.test(gpu) ? 'low' : 'medium';
  return /Intel.*(HD|UHD) Graphics|Mesa.*Intel|GeForce (GT |MX|[1-9]\d{2}M?\b)|Radeon (R[579]|HD)\b/i.test(gpu) ? 'medium' : 'high';
}
/** The stored state fits when it was measured on the same chip. */
export function fromMemo(m: unknown, gpu: string): GfxMemo | null {
  const o = m as GfxMemo | null; if (!o || o.v !== 1 || o.gpu !== gpu || !TIER_ORDER.includes(o.tier) || !TIER_ORDER.includes(o.top) || !SCALES.includes(o.scale as never)) return null;
  return { v: 1, gpu, tier: o.tier, scale: o.scale, lean: !!o.lean, top: o.top };
}
