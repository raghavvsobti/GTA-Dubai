/** A simple body that falls: 13 points and the rods between them. x, y of the map, z up. No renderer, no chance: the same steps give the same fall. */
export const HIP_L = 0, HIP_R = 1, SH_L = 2, SH_R = 3, HEAD = 4, ELB_L = 5, HAND_L = 6, ELB_R = 7, HAND_R = 8, KNEE_L = 9, FOOT_L = 10, KNEE_R = 11, FOOT_R = 12, N = 13;
/** Where the points are in a standing person: metres ahead, to the left and above the ground. */
export const STAND: readonly (readonly [number, number, number])[] = [[0, .1, .92], [0, -.1, .92], [0, .19, 1.43], [0, -.19, 1.43], [0, 0, 1.6], [0, .24, 1.15], [0, .26, .88], [0, -.24, 1.15], [0, -.26, .88], [0, .1, .5], [0, .1, .09], [0, -.1, .5], [0, -.1, .09]];
/** Sits on the ground, legs ahead, and holds the left arm with the right hand. */
export const SIT: typeof STAND = [[-.05, .1, .12], [-.05, -.1, .12], [-.14, .19, .62], [-.14, -.19, .62], [-.12, 0, .8], [.02, .24, .38], [.2, .12, .3], [.02, -.22, .38], [.14, .14, .34], [.36, .12, .36], [.7, .12, .09], [.36, -.12, .36], [.7, -.12, .09]];
/** A start: arms up. */
export const START: typeof STAND = STAND.map((p, i) => i === ELB_L || i === ELB_R ? [.14, p[1] * 1.3, 1.45] as const : i === HAND_L || i === HAND_R ? [.2, p[1] * 1.1, 1.72] as const : p);
const RIGID: [number, number][] = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3], [4, 2], [4, 3], [4, 0], [4, 1], [2, 5], [5, 6], [3, 7], [7, 8], [0, 9], [9, 10], [1, 11], [11, 12]];
/** Nothing folds flat: at least this share of the standing distance. */
const APART: [number, number, number][] = [[2, 6, .45], [3, 8, .45], [0, 10, .55], [1, 12, .55], [9, 2, .6], [11, 3, .6], [10, 12, .5], [9, 11, .5], [5, 0, .35], [7, 1, .35]];
const dist = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const RODS = RIGID.map(([a, b]) => [a, b, dist(STAND[a], STAND[b])] as const), MIN = APART.map(([a, b, k]) => [a, b, dist(STAND[a], STAND[b]) * k] as const);
/** limb from, joint, to, and the side the joint is on: 1 ahead (knees), -1 behind (elbows) */
const BENDS: [number, number, number, 1 | -1][] = [[0, 9, 10, 1], [1, 11, 12, 1], [2, 5, 6, -1], [3, 7, 8, -1]];
const R = .09, G = 9.81, H = 1 / 90;

/** A car as the body feels it: a box from the ground up to `top`, with its speed. */
export interface Box { x: number; y: number; z: number; h: number; len: number; wid: number; top: number; vx: number; vy: number }
export interface Ground { floor(x: number, y: number): number; /** is this point inside a wall or a thing that stands? */ solid(x: number, y: number, z: number): boolean }

export class Ragdoll {
  readonly p = new Float32Array(N * 3); private readonly q = new Float32Array(N * 3); private left = 0;
  /** Stands at a place, facing h. */
  stand(x: number, y: number, z: number, h: number, pose = STAND) { for (let i = 0; i < N; i++) this.at(i, x, y, z, h, pose, this.p); this.q.set(this.p); this.left = 0; }
  private at(i: number, x: number, y: number, z: number, h: number, pose: typeof STAND, out: Float32Array) { const [f, l, u] = pose[i], c = Math.cos(h), s = Math.sin(h); out[i * 3] = x + f * c - l * s; out[i * 3 + 1] = y + f * s + l * c; out[i * 3 + 2] = z + u; }
  /** A push in metres a second: `low` for the legs, `high` for the head, in between by height. */
  push(low: readonly [number, number, number], high: readonly [number, number, number]) { for (let i = 0; i < N; i++) { const k = Math.min(1, STAND[i][2] / 1.5); for (let a = 0; a < 3; a++) this.q[i * 3 + a] -= (low[a] + (high[a] - low[a]) * k) * H; } }
  /** Draws the body towards a pose, for sitting up and getting up. */
  towards(x: number, y: number, z: number, h: number, pose: typeof STAND, k: number) { const t = TMP; for (let i = 0; i < N; i++) { this.at(i, x, y, z, h, pose, t); for (let a = 0; a < 3; a++) { const j = i * 3 + a; this.p[j] += (t[j] - this.p[j]) * k; this.q[j] = this.p[j]; } } }
  /** Hands or a seat take a point along: it moves a part k of the way there and keeps the speed this gives it. */
  lead(i: number, x: number, y: number, z: number, k: number) { const p = this.p, j = i * 3; p[j] += (x - p[j]) * k; p[j + 1] += (y - p[j + 1]) * k; p[j + 2] += (z - p[j + 2]) * k; }
  /** Bones have their length again after hands have moved points, without giving it speed. */
  settle(n = 4) { TMP.set(this.p); for (let k = 0; k < n; k++) { for (const [a, b, l] of RODS) this.rod(a * 3, b * 3, l, false); for (const [a, b, l] of MIN) this.rod(a * 3, b * 3, l, true); this.joints(); } for (let i = 0; i < N * 3; i++) this.q[i] += this.p[i] - TMP[i]; }
  /** Who falls is awake: the arms come up before the face and out to the ground, the knees bend. k = how strong, 0 to 1 a step. It takes no speed away. */
  brace(k: number) {
    const p = this.p, lx = p[6] - p[9], ly = p[7] - p[10], l = Math.hypot(lx, ly) || 1, ux = p[6] + p[9] - p[0] - p[3], uy = p[7] + p[10] - p[1] - p[4], uz = p[8] + p[11] - p[2] - p[5], u = Math.hypot(ux, uy, uz) || 1; /* ahead = left x up */ const fx = ly / l * uz / u, fy = -lx / l * uz / u, fz = (lx * uy - ly * ux) / l / u;
    for (const [sh, el, ha, s] of [[SH_L, ELB_L, HAND_L, 1], [SH_R, ELB_R, HAND_R, -1]] as const) { const a = sh * 3; for (const [i, f, o, w] of [[el, .2, .12, .5], [ha, .42, .04, 1]] as const) { const j = i * 3, tx = p[a] + fx * f + lx / l * s * o, ty = p[a + 1] + fy * f + ly / l * s * o, tz = p[a + 2] + fz * f - .06; p[j] += (tx - p[j]) * k * w; p[j + 1] += (ty - p[j + 1]) * k * w; p[j + 2] += (tz - p[j + 2]) * k * w; } }
  }
  /** Moves the whole body, without giving it speed. */
  shift(x: number, y: number) { for (let i = 0; i < N * 3; i += 3) { this.p[i] += x; this.q[i] += x; this.p[i + 1] += y; this.q[i + 1] += y; } }
  /** Fastest point, metres a second. */
  speed(): number { let m = 0; for (let i = 0; i < N * 3; i += 3) m = Math.max(m, Math.hypot(this.p[i] - this.q[i], this.p[i + 1] - this.q[i + 1], this.p[i + 2] - this.q[i + 2])); return m / H; }
  get x() { return (this.p[0] + this.p[3]) / 2; } get y() { return (this.p[1] + this.p[4]) / 2; } get z() { return (this.p[2] + this.p[5]) / 2; }
  step(dt: number, g: Ground, boxes: readonly Box[] = []) { for (this.left = Math.min(.1, this.left + dt); this.left >= H; this.left -= H) this.one(g, boxes); }
  private one(g: Ground, boxes: readonly Box[]) {
    const p = this.p, q = this.q;
    for (let i = 0; i < N * 3; i++) { const v = (p[i] - q[i]) * .997; q[i] = p[i]; p[i] += v - (i % 3 === 2 ? G * H * H : 0); }
    for (let n = 0; n < 6; n++) {
      for (const [a, b, l] of RODS) this.rod(a * 3, b * 3, l, false);
      for (const [a, b, l] of MIN) this.rod(a * 3, b * 3, l, true);
      this.joints();
      for (const b of boxes) this.box(b);
    }
    for (let i = 0; i < N * 3; i += 3) {
      // Never into a wall: back to where it was, and the way along the wall stays.
      if (g.solid(p[i], p[i + 1], p[i + 2])) { if (!g.solid(p[i], q[i + 1], p[i + 2])) p[i + 1] = q[i + 1]; else if (!g.solid(q[i], p[i + 1], p[i + 2])) p[i] = q[i]; else { p[i] = q[i]; p[i + 1] = q[i + 1]; } }
      const f = g.floor(p[i], p[i + 1]) + R; if (p[i + 2] < f) { p[i + 2] = f; q[i] += (p[i] - q[i]) * .09; q[i + 1] += (p[i + 1] - q[i + 1]) * .09; q[i + 2] = f; }
    }
  }
  /** Knees bend only one way and elbows only the other: each stays on its own side of the straight limb, seen from the trunk. */
  private joints() {
    const p = this.p, at = (i: number, a: number) => p[i * 3 + a], lx = at(0, 0) + at(2, 0) - at(1, 0) - at(3, 0), ly = at(0, 1) + at(2, 1) - at(1, 1) - at(3, 1), lz = at(0, 2) + at(2, 2) - at(1, 2) - at(3, 2), ux = at(2, 0) + at(3, 0) - at(0, 0) - at(1, 0), uy = at(2, 1) + at(3, 1) - at(0, 1) - at(1, 1), uz = at(2, 2) + at(3, 2) - at(0, 2) - at(1, 2);
    let fx = ly * uz - lz * uy, fy = lz * ux - lx * uz, fz = lx * uy - ly * ux; const n = Math.hypot(fx, fy, fz) || 1; fx /= n; fy /= n; fz /= n;
    for (const [top, mid, end, way] of BENDS) {
      const a = top * 3, m = mid * 3, b = end * 3, d = way * ((p[m] - (p[a] + p[b]) / 2) * fx + (p[m + 1] - (p[a + 1] + p[b + 1]) / 2) * fy + (p[m + 2] - (p[a + 2] + p[b + 2]) / 2) * fz); if (d >= 0) continue;
      const k = -d * way * .5; p[m] += fx * k; p[m + 1] += fy * k; p[m + 2] += fz * k; for (const e of [a, b]) { p[e] -= fx * k / 2; p[e + 1] -= fy * k / 2; p[e + 2] -= fz * k / 2; }
    }
  }
  private rod(a: number, b: number, l: number, onlyPush: boolean) { const p = this.p, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.hypot(x, y, z) || 1e-6; if (onlyPush && d >= l) return; const k = (d - l) / d / 2; p[a] += x * k; p[a + 1] += y * k; p[a + 2] += z * k; p[b] -= x * k; p[b + 1] -= y * k; p[b + 2] -= z * k; }
  /** Out of a car, by the nearest face, the top too (that is the bonnet), and along with it. */
  private box(b: Box) {
    const p = this.p, q = this.q, c = Math.cos(b.h), s = Math.sin(b.h), hl = b.len / 2 + R, hw = b.wid / 2 + R;
    for (let i = 0; i < N * 3; i += 3) {
      const dx = p[i] - b.x, dy = p[i + 1] - b.y, u = dx * c + dy * s, v = dy * c - dx * s, z = p[i + 2] - b.z; if (Math.abs(u) >= hl || Math.abs(v) >= hw || z >= b.top + R || z < -1) continue;
      const eu = hl - Math.abs(u), ev = hw - Math.abs(v), ez = b.top + R - z; if (ez < eu && ez < ev) p[i + 2] += ez; else if (eu < ev) { const m = eu * Math.sign(u || 1); p[i] += c * m; p[i + 1] += s * m; } else { const m = ev * Math.sign(v || 1); p[i] -= s * m; p[i + 1] += c * m; }
      q[i] = p[i] - b.vx * H; q[i + 1] = p[i + 1] - b.vy * H;
    }
  }
}
const TMP = new Float32Array(N * 3);
