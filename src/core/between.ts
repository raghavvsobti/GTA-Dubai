/** The simulation moves in fixed steps, the screen draws at its own pace. A picture drawn from the last step alone jumps: some pictures hold one step, some two, some none.
    So every picture shows things at the place between the last two steps that fits its moment. The simulation itself never sees these places. */
type Thing = { x: number; y: number; z: number; h?: number; heading?: number; phase?: number; steer?: number; pitch?: number; roll?: number };
/** A thing that moves further than this in one step was put there, it did not drive there. */ const JUMP = 4;
const KEYS = ['x', 'y', 'z', 'h', 'heading', 'phase', 'steer', 'pitch', 'roll'] as const, N = KEYS.length, TAU = Math.PI * 2;
const turn = (d: number) => d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d;

export class Between {
  /** per thing: place before the last step, true place, place shown */ private of = new WeakMap<object, Float64Array>(); private out: Thing[] = []; private n = 0;
  constructor(private keys: readonly (typeof KEYS)[number][]) {}
  /** Right before a step: where they stand. */
  before(l: readonly Thing[]) {
    for (let i = 0; i < l.length; i++) { const t = l[i]; let r = this.of.get(t); if (!r) this.of.set(t, r = new Float64Array(3 * N)); for (const k of this.keys) r[KEYS.indexOf(k)] = t[k] ?? 0; }
  }
  /** For the picture: k of the last step. 0 to 1 lies in it, up to 2 goes on the same way as in the last step, for things that step seldom. Put them back before the next step. */
  show(l: readonly Thing[], k: number) {
    k = Math.max(0, Math.min(2, k));
    for (let i = 0; i < l.length; i++) {
      const t = l[i], r = this.of.get(t); if (!r || Math.abs(t.x - r[0]) > JUMP || Math.abs(t.y - r[1]) > JUMP) continue;
      for (const q of this.keys) { const j = KEYS.indexOf(q), v = t[q] ?? 0, d = v - r[j]; r[N + j] = v; const s = v - (q === 'h' || q === 'heading' ? turn(d) : d) * (1 - k); if (t[q] !== undefined) t[q] = s; r[2 * N + j] = s; }
      this.out[this.n++] = t;
    }
  }
  /** The true places again. What somebody has moved since then keeps its new place. */
  back() {
    for (let i = 0; i < this.n; i++) { const t = this.out[i], r = this.of.get(t)!; for (const q of this.keys) { const j = KEYS.indexOf(q); if (t[q] === r[2 * N + j]) t[q] = r[N + j]; } }
    this.n = 0; this.out.length = Math.min(this.out.length, 400);
  }
}
