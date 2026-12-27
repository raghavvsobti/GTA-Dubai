import * as THREE from 'three';
import type { Figure } from '../cast';
import { readClips } from '../outings/clips';

/** What the figure needs from the person: place in map metres, heading, speed and turn. */
export interface Mover { x: number; y: number; z: number; h: number; v: number; turn: number }
interface Gait { act: THREE.AnimationAction; way: number; w: number }
const V = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), P = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v, soft = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/** m/s of the three recordings: below the first the stand is mixed in. */
const SPEED = { a: [1.36, 2.98, 5.74], b: [1.15, 2.98, 5.08] } as const;

/** Clips for walking and running, with the metres of one double step. The file is read once. */
let file: Promise<{ clips: ReturnType<typeof readClips>; way: Record<'a' | 'b', Record<string, number>> }> | null = null;
export const footClips = (url: string) => file ??= fetch(url).then(async r => { if (!r.ok) throw new Error('foot_clips.bin ' + r.status); const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), way = { a: {}, b: {} } as Record<'a' | 'b', Record<string, number>>; for (const c of (JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as { clips: { name: string; body: 'a' | 'b'; way: number }[] }).clips) way[c.body][c.name] = c.way; return { clips: readClips(b), way }; }).catch(e => { file = null; throw e; });
type Clips = Awaited<ReturnType<typeof footClips>>;

/** Moves the player's figure on foot. The steps follow the metres, so no foot slides, and both legs reach for the ground that is drawn under each foot. */
export class FootFigure {
  private mix: THREE.AnimationMixer; private stand: THREE.AnimationAction; private g: Gait[]; private turns: [THREE.AnimationAction, THREE.AnimationAction]; private bone: Record<string, THREE.Object3D> = {}; private kept: [THREE.Object3D, THREE.Quaternion][] = [];
  /** part of a double step, 0 = the left foot is in front */ phase = 0; /** called when a foot comes down */ onStep: ((left: boolean, v: number) => void) | null = null;
  private dark: THREE.MeshBasicMaterial; private body: THREE.Mesh; private t = 0; private v = 0; private spin = 0; private spinW = 0; private y = NaN; private hip = 0; private lift = { L: 0, R: 0 }; private tilt = { L: 0, R: 0 }; private lean = 0; private hipAt = new THREE.Vector3(); private under = { L: 0, R: 0 };
  /** ground = height of what is drawn at a place near height z */
  constructor(readonly f: Figure, c: Clips, private place: (x: number, y: number, z: number, out: THREE.Vector3) => void, private ground: (x: number, y: number, z: number) => number) {
    const b = f.p.body, own = c.clips[b]; this.mix = new THREE.AnimationMixer(f.root); f.root.traverse(o => { const n = o.name; if (n.endsWith('_' + b)) this.bone[n.slice(0, -2)] = o; });
    const act = (n: string) => { const a = this.mix.clipAction(own.get(n)!); a.play(); a.setEffectiveWeight(0); return a; };
    this.g = ['walk', 'run', 'sprint'].map(n => ({ act: act(n), way: c.way[b][n] * (f.p.tall ?? 1), w: 0 })); this.turns = [act('turnL'), act('turnR')]; this.stand = this.mix.clipAction(this.idle()!); this.stand.play();
    for (const n of ['hips', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR']) if (this.bone[n]) this.kept.push([this.bone[n], this.bone[n].quaternion.clone()]);
    this.hipAt.copy(this.bone.hips.position); /* the streets are drawn a little over their height, so the dark spots come nearer to the eye */ const m = this.dark = (f.soles[0][0].material as THREE.MeshBasicMaterial).clone(); m.polygonOffsetFactor = m.polygonOffsetUnits = -8; for (const [o] of f.soles) o.material = m; this.body = new THREE.Mesh(f.soles[0][0].geometry, m); this.body.renderOrder = 1; f.root.add(this.body);
    f.mover = dt => this.step(dt); f.grounded = true;
  }
  private idle() { return this.f.clipOf('stand'); }
  private now: Mover = { x: 0, y: 0, z: 0, h: 0, v: 0, turn: 0 };
  /** One picture. fresh = the person was put here. */
  update(m: Mover, dt: number, fresh = false) {
    this.now = m; const r = this.f.root; if (fresh || !(Math.abs(this.y - m.z) < 1.2)) { this.y = m.z; this.lift.L = this.lift.R = this.hip = this.tilt.L = this.tilt.R = 0; this.v = m.v; }
    // The body rides softly over a kerb, the feet find the step themselves.
    this.y += (m.z - this.y) * (1 - Math.exp(-dt * (7 + m.v * 2.2))); this.v += (m.v - this.v) * (1 - Math.exp(-dt * 16)); this.spin += (m.turn - this.spin) * (1 - Math.exp(-dt * 12));
    this.lean += (clamp(-this.spin * this.v * .018, -.13, .13) - this.lean) * (1 - Math.exp(-dt * 6)); this.place(m.x, m.y, this.y, r.position); r.rotation.set(0, m.h + Math.PI / 2, 0); r.rotateZ(this.lean); this.f.update(dt); this.spots();
  }
  private step(dt: number) {
    const s = SPEED[this.f.p.body], v = this.v, g = this.g, k = soft(v / (s[0] * .62)); g[0].w = k * (1 - soft((v - s[0]) / (s[1] - s[0]))); g[1].w = v <= s[1] ? k - g[0].w : 1 - soft((v - s[1]) / (s[2] - s[1])); g[2].w = v <= s[1] ? 0 : 1 - g[1].w; g[0].w = v > s[1] ? 0 : g[0].w;
    const way = g.reduce((n, q) => n + q.w * q.way, 0), was = this.phase; if (way > .05) this.phase = (this.phase + Math.min(v / way, 1.9) * dt) % 1; for (const q of g) { q.act.time = this.phase * q.act.getClip().duration; q.act.setEffectiveWeight(q.w); }
    // Turning on the spot: the clip runs over the angle, so the feet stay where they are.
    const spot = (1 - soft(v / .5)) * soft((Math.abs(this.spin) - .5) / 1.2); this.spinW += (spot - this.spinW) * (1 - Math.exp(-dt * 11)); const side = this.spin > 0 ? 0 : 1; this.turns.forEach((a, i) => { if (i === side && this.spinW > .01) a.time = (a.time + Math.abs(this.spin) * dt / (Math.PI / 2)) % 1; a.setEffectiveWeight(i === side ? this.spinW * (1 - k) : 0); });
    this.t += dt; this.stand.time = this.t % this.stand.getClip().duration; this.stand.setEffectiveWeight((1 - k) * (1 - this.spinW));
    for (const [o, q] of this.kept) o.quaternion.copy(q); this.bone.hips.position.copy(this.hipAt); this.mix.update(0); this.hipAt.copy(this.bone.hips.position); for (const [o, q] of this.kept) q.copy(o.quaternion);
    if (k > .4 && this.onStep) for (const [at, left] of [[.06, true], [.56, false]] as const) if (was < at && this.phase >= at || this.phase < was && (was < at || this.phase >= at)) this.onStep(left, v);
    this.legs(dt);
  }
  /** Lowers the hips to the deeper foot and bends each leg, so that both soles meet the ground. */
  private legs(dt: number) {
    const { bone: b, now: m } = this, r = this.f.root; r.updateWorldMatrix(true, true); const sh = Math.sin(m.h), quick = 1 - Math.exp(-dt * (14 + this.v * 5)), base = r.position.y, W: Record<'L' | 'R', THREE.Vector3> = { L: A, R: B };
    for (const s of ['L', 'R'] as const) {
      const f = b['foot' + s].getWorldPosition(W[s]), dx = f.x - r.position.x, dz = f.z - r.position.z, x = m.x + dx, y = m.y - dz, up = f.y - base;
      const h0 = this.ground(x - Math.cos(m.h) * .05, y - sh * .05, m.z), h1 = this.ground(x + Math.cos(m.h) * .13, y + sh * .13, m.z), step = Math.abs(h1 - h0) > .09, want = clamp((step ? Math.max(h0, h1) : (h0 * .6 + h1 * .4)) - this.y, -.42, .42); this.under[s] = want;
      // A foot in the air goes up early and down late.
      const fast = want > this.lift[s] ? Math.min(1, quick * 1.5) : quick * (up > .2 ? .5 : 1); this.lift[s] += (want - this.lift[s]) * fast; const t = step ? 0 : clamp(Math.atan2(h1 - h0, .18), -.45, .45) * soft(1.6 - up * 5); this.tilt[s] += (t - this.tilt[s]) * quick;
    }
    const low = clamp(Math.min(this.lift.L, this.lift.R), -.4, .16); this.hip += (low - this.hip) * quick; const inv = 1 / (r.scale.y || 1); b.hips.position.y += this.hip * inv; b.hips.updateWorldMatrix(false, true);
    for (const s of ['L', 'R'] as const) if (Math.abs(this.lift[s] - this.hip) > .002 || Math.abs(this.tilt[s]) > .01) this.leg(s, W[s].y + this.lift[s], W[s]);
  }
  /** Two bones reach for a point, the knee stays on its side. */
  private leg(s: 'L' | 'R', y: number, at: THREE.Vector3) {
    const b = this.bone, leg = b['leg' + s], shin = b['shin' + s], foot = b['foot' + s], turn = foot.getWorldQuaternion(R.clone()), H = leg.getWorldPosition(new THREE.Vector3()), K = shin.getWorldPosition(new THREE.Vector3()), F = foot.getWorldPosition(new THREE.Vector3()), T = new THREE.Vector3(at.x, y, at.z);
    const l1 = H.distanceTo(K), l2 = K.distanceTo(F), most = (l1 + l2) * .9985, D = V.copy(T).sub(H); if (D.length() > most) { D.setLength(most); T.copy(H).add(D); } const d = Math.max(D.length(), Math.abs(l1 - l2) + .01);
    // The plane of the leg as the clip bends it.
    N.copy(K).sub(H).cross(C.copy(F).sub(K)); if (N.lengthSq() < 1e-7) N.set(1, 0, 0).applyQuaternion(this.f.root.getWorldQuaternion(Q)); N.normalize(); const dir = C.copy(T).sub(H).normalize(); N.addScaledVector(dir, -N.dot(dir)).normalize();
    const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), knee = dir.clone().applyAxisAngle(N, -a).multiplyScalar(l1).add(H);
    this.aim(leg, K.sub(H).normalize(), knee.clone().sub(H).normalize()); leg.updateWorldMatrix(false, true); shin.getWorldPosition(K); foot.getWorldPosition(F); this.aim(shin, F.sub(K).normalize(), T.clone().sub(K).normalize()); shin.updateWorldMatrix(false, true);
    // The sole keeps the turn of the clip and leans with the slope.
    if (this.tilt[s]) turn.premultiply(Q.setFromAxisAngle(V.set(Math.sin(this.now.h), 0, Math.cos(this.now.h)), this.tilt[s])); shin.getWorldQuaternion(P).invert(); foot.quaternion.copy(P.multiply(turn)); foot.updateWorldMatrix(false, true);
  }
  /** Turns a bone in the world so that one direction becomes another. */
  private aim(o: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) { Q.setFromUnitVectors(from, to); const p = o.parent!.getWorldQuaternion(P), w = p.clone().multiply(o.quaternion).premultiply(Q); o.quaternion.copy(p.invert().multiply(w)); }
  /** The soft dark spots lie on the ground under each shoe. */
  private spots() {
    /* on a slope they lie on it */ const n = this.now, cx = Math.cos(n.h) * .25, cy = Math.sin(n.h) * .25, up = this.ground(n.x + cx, n.y + cy, n.z) - this.ground(n.x - cx, n.y - cy, n.z), lie = Math.abs(up) < .12 ? -Math.atan2(up, .5) : 0; this.body.rotation.x = lie;
    const r = this.f.root; r.updateWorldMatrix(true, true); this.f.soles.forEach(([o, b], i) => { const s = i ? 'R' : 'L', g = this.under[s] + this.y; b.getWorldPosition(V); const w = this.base(g), up = clamp((V.y - w - .1) * 6, 0, 1); o.visible = up < .95; o.rotation.order = 'YXZ'; o.rotation.x = lie; const l = r.worldToLocal(N.set(V.x, w + .02, V.z)); o.position.y = l.y; });
    // A wide soft one under the body.
    this.bone.hips.getWorldPosition(V); const w = this.base(this.ground(this.now.x, this.now.y, this.now.z)); this.body.position.copy(r.worldToLocal(N.set(V.x, w + .02, V.z))); this.body.scale.set(.62, 1, .62 + this.v * .06);
  }
  /** Height of the ground in the space of the picture. */
  private base(z: number) { this.place(this.now.x, this.now.y, z, C); return C.y; }
  /** World place of the eyes, for the camera. */
  eye(o: THREE.Vector3) { return this.f.eyeAt(o); }
  dispose() { this.mix.stopAllAction(); this.f.mover = null; this.body.removeFromParent(); this.dark.dispose(); this.f.dispose(); }
}
