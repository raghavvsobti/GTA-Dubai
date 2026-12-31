import { UpperBody } from './motion';
import { now as sandMarks } from '../tracks';
import * as THREE from 'three';
import type { Figure } from '../cast';
import { readClips } from '../outings/clips';
import { blend, GAITS, PULL, soft, type Blend, type Gait } from './gait';
import { Loose, Spring } from './follow';
import { REST, shape, type Leaper } from './leap';
import { Style, type Moment } from './style';
import { SwimPose } from './swim';

/** What the figure needs from the person: place in map metres, heading, speed and turn. */
export interface Mover { x: number; y: number; z: number; h: number; v: number; turn: number; /** radians to where he wants to go */ toward?: number; /** a jump or a climb */ leap?: Leaper; /** no ground under the feet, and the height of the water */ swimming?: boolean; level?: number }
/** One foot. on = it carries and does not move, x and y = the place on the map that is held, p = the point of the sole: 0 heel, 1 ball. */
interface Foot { on: boolean; p: 0 | 1; x: number; y: number; h: number; /** metres and turn between the recording and the place that is held */ ox: number; oy: number; turn: number; /** seconds of a small step on the spot, below 0 = none, and where it began */ st: number; sx: number; sy: number; sh: number; /** 0 in the air, 1 on the ground */ down: number; lift: number; tilt: number; under: number; /** has left the ground before its time, because the body is too far ahead */ off: boolean }
const V = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), P = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v, angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), SIDES = ['L', 'R'] as const;
const foot = (): Foot => ({ on: false, p: 0, x: 0, y: 0, h: 0, ox: 0, oy: 0, turn: 0, st: -1, sx: 0, sy: 0, sh: 0, down: 1, lift: 0, tilt: 0, under: 0, off: false });

/** Clips for the way on foot, with what the file says about each gait. The file is read once. */
let file: Promise<Clips> | null = null;
export interface Clips { clips: ReturnType<typeof readClips>; gait: Record<'a' | 'b', Record<string, Gait>> }
export function footFile(b: ArrayBuffer): Clips { const n = new DataView(b).getUint32(0, true), gait: Clips['gait'] = { a: {}, b: {} }; for (const c of (JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as { clips: { name: string; body: 'a' | 'b'; way: number; sec: number; off: number }[] }).clips) gait[c.body][c.name] = { way: c.way, v: c.way / c.sec, off: c.off }; return { clips: readClips(b), gait }; }
export const footClips = (url: string) => file ??= fetch(url).then(async r => { if (!r.ok) throw new Error('foot_clips.bin ' + r.status); return footFile(await r.arrayBuffer()); }).catch(e => { file = null; throw e; });

/** Moves the player's figure on foot. The steps follow the metres, a foot that carries stays where it came down, and both legs reach for the ground that is drawn under each foot. */
export class FootFigure {
  private mix: THREE.AnimationMixer; private stand: THREE.AnimationAction; private around: THREE.AnimationAction; private acts: THREE.AnimationAction[]; private g: Gait[]; private b: Blend = { w: [], go: 0, way: 0, off: 0, reach: 1, still: 0 }; /** metres the hips have given way for a leg that reaches far */ private sunk = 0; /** the first step after a stand is quicker: the foot that stayed is already behind */ private first = 0; private bone: Record<string, THREE.Object3D> = {}; private kept: [THREE.Object3D, THREE.Quaternion][] = [];
  /** part of a double step, 0 = the left heel comes down, half = the right one */ phase = 0; /** called when a foot comes down */ onStep: ((left: boolean, v: number) => void) | null = null; readonly feet = { L: foot(), R: foot() };
  private upper = new UpperBody();
  private dark: THREE.MeshBasicMaterial; private body: THREE.Mesh; private t = 0; private v = 0; private acc = 0; private spin = 0; private y = NaN; private hip = 0; private lean = 0; private pitch = new Spring(11, .62); private sit = new Spring(13, .6); private look1 = 0; private look2 = 0; private loose = new Loose(); private laps = 0; private rise = 0; private idle = 0; private lookIn = 7; private hipAt = new THREE.Vector3(); private sole: THREE.Vector3[]; private was = 0; private raw = { L: { p: new THREE.Vector3(), q: new THREE.Quaternion() }, R: { p: new THREE.Vector3(), q: new THREE.Quaternion() } }; private place0 = { x: 0, y: 0 }; private pose = { ...REST }; private flew = false; private held = false;
  /** ground = height of what is drawn at a place near height z */
  constructor(readonly f: Figure, c: Clips, private place: (x: number, y: number, z: number, out: THREE.Vector3) => void, private ground: (x: number, y: number, z: number) => number) {
    const b = f.p.body, own = c.clips[b], tall = (f.p.tall ?? 1) * (f.long ?? 1), fit = (n: THREE.AnimationClip) => f.long > 1 ? f.fit(n) : n; this.mix = new THREE.AnimationMixer(f.root); f.root.traverse(o => { const n = o.name; if (n.endsWith('_' + b)) this.bone[n.slice(0, -2)] = o; });
    const act = (n: THREE.AnimationClip) => { const a = this.mix.clipAction(n); a.play(); a.setEffectiveWeight(0); return a; };
    this.g = GAITS.map((n, i) => { const q = c.gait[b][n]; return { way: q.way * tall, v: q.v * tall, off: q.off, pull: PULL[b][i] * tall }; }); this.acts = GAITS.map(n => act(fit(own.get(n)!))); this.around = act(fit(own.get('around')!)); this.stand = act(f.clipOf('stand') ?? fit(own.get('around')!)); this.stand.setEffectiveWeight(1);
    // The heel and the ball of the sole, from the ankle.
    const toe = this.bone.toeL.position, high = -(this.bone.hips.position.y + ['legL', 'shinL', 'footL'].reduce((n, k) => n + this.bone[k].position.y, 0)) + .004; this.sole = [new THREE.Vector3(0, high, -.055), new THREE.Vector3(0, high, toe.z + .015)];
    for (const n of ['hips', 'spine', 'mid', 'chest', 'neck', 'head', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'twistL', 'twistR']) if (this.bone[n]) this.kept.push([this.bone[n], this.bone[n].quaternion.clone()]);
    this.hipAt.copy(this.bone.hips.position); /* the streets are drawn a little over their height, so the dark spots come nearer to the eye */ const m = this.dark = (f.soles[0][0].material as THREE.MeshBasicMaterial).clone(); m.polygonOffsetFactor = m.polygonOffsetUnits = -8; for (const [o] of f.soles) o.material = m; this.body = new THREE.Mesh(f.soles[0][0].geometry, m); this.body.renderOrder = 1; f.root.add(this.body);
    f.mover = dt => this.step(dt); f.grounded = true;
  }
  private style = new Style(); /** the hands hold something or fight, so they do nothing of their own */ busy = false; /** he aims or fights: he stands firm on both legs */ firm = false; private now0: Moment = { v: 0, go: 0, phase: 0, steps: 0, off: 0, h: 0, dt: 0, idle: 0, busy: false }; /** the leg that goes first over a gap */ private lead: 'L' | 'R' = 'L';
  /** he does not walk now */ get standing() { return this.now0.go < .02; }
  /** by their name without the body, for a pose on top of the walk: render/gang/punch.ts */ get bones() { return this.bone; }
  private sea = new SwimPose(); /** what lies under the feet is not drawn while there is water */ private wet = false;
  private now: Mover = { x: 0, y: 0, z: 0, h: 0, v: 0, turn: 0 };
  /** metres of a whole double step at the speed of now */ get way() { return this.b.way; }
  /** One picture. fresh = the person was put here. */
  update(m: Mover, dt: number, fresh = false) {
    this.now = m; sandMarks?.foot(m.x, m.y, m.h, m.v); if (fresh || !(Math.abs(this.y - m.z) < 1.2) || Math.hypot(m.x - this.place0.x, m.y - this.place0.y) > 1.5) { this.y = m.z; this.pitch.clear(); this.sit.clear(); this.upper.reset(); this.spin = this.idle = 0; this.look1 = this.look2 = 0; this.hip = this.acc = this.lean = this.sunk = this.first = 0; this.v = m.v; for (const s of SIDES) Object.assign(this.feet[s], foot()); }
    this.place0.x = m.x; this.place0.y = m.y;
    // The body rides softly over a kerb, the feet find the step themselves.
    this.y += (m.z - this.y) * (1 - Math.exp(-dt * (7 + m.v * 2.2))); const v0 = this.v; this.v += (m.v - this.v) * (1 - Math.exp(-dt * 16)); if (dt > 0) this.acc += ((this.v - v0) / dt - this.acc) * (1 - Math.exp(-dt * 13)); this.spin += (m.turn - this.spin) * (1 - Math.exp(-dt * 12));
    this.f.update(dt); this.spots();
  }
  private step(dt: number) {
    const v = this.v, b = blend(this.g, v, this.b), was = this.phase, r = this.f.root, m = this.now, J = shape(m.leap, v, this.pose), air = !!m.leap?.air, lift = m.leap?.lift ?? 0;
    // Who starts begins with the leg on the side of the turn.
    if (this.was < .06 && v >= .06) { this.phase = (this.spin < 0 ? .5 : 0) + b.off - .02; this.first = .5; } if (v < .06 && this.was >= .06) this.idle = 0; this.was = v; if (v > .02) { const go = Math.min(v / b.way, 2.1) * dt * (air ? .3 : 1) * (1 + .9 * soft(this.first / .3)); this.first = Math.max(0, this.first - go); this.phase += go; if (this.phase >= 1) { this.phase -= 1; this.laps++; } } else this.first = 0;
    this.acts.forEach((a, i) => { a.time = this.phase * a.getClip().duration; a.setEffectiveWeight(b.w[i] * b.go); });
    // Standing: weight from one leg to the other, a breath, and now and then a look around.
    this.t += dt; this.idle = v > .05 || air || this.busy || this.firm || this.f.looks || m.swimming || Math.abs(this.spin) > .3 ? 0 : this.idle + dt; const long = this.around.getClip().duration; if (this.idle > this.lookIn + long) { this.idle = 0; this.lookIn = 8 + (this.t * 7.3) % 9; } const at = this.idle - this.lookIn, k = this.f.looks ? 0 : soft(at / .6) * soft((long - at) / .6); // Hold the outgoing pose while it fades when a greeting or a turn interrupts it.
    const breath = this.upper.step(dt, v, b.go, k);
    if (at >= 0) this.around.time = Math.min(at, long - .001); this.stand.time = this.t % this.stand.getClip().duration; this.around.setEffectiveWeight(this.upper.idleWeight * (1 - b.go)); this.stand.setEffectiveWeight((1 - this.upper.idleWeight) * (1 - b.go));
    const B = this.bone; for (const [o, q] of this.kept) o.quaternion.copy(q); B.hips.position.copy(this.hipAt); this.mix.update(0); this.hipAt.copy(B.hips.position); for (const [o, q] of this.kept) q.copy(o.quaternion);
    const into = clamp(this.spin, -5, 5); B.chest.quaternion.multiply(Q.setFromAxisAngle(X, -breath)); for (const [n, a] of [['mid', .012], ['chest', .014], ['neck', .016], ['head', .018]] as const) B[n].quaternion.premultiply(Q.setFromAxisAngle(UP, into * a));
    { /* who turns looks there first, then the shoulders come, and the hips with the feet last */ const aim = this.busy || this.firm || air ? 0 : clamp(m.toward ?? 0, -1.5, 1.5); this.look1 += (aim * .5 - this.look1) * (1 - Math.exp(-dt * 15)); this.look2 += (aim * .3 - this.look2) * (1 - Math.exp(-dt * 11)); const h = this.look1 - this.look2 * .6; for (const [n, a] of [['spine', this.look2 * .3], ['mid', this.look2 * .35], ['chest', this.look2 * .35], ['neck', h * .45], ['head', h * .55]] as const) if (Math.abs(a) > 1e-4) B[n].quaternion.premultiply(Q.setFromAxisAngle(UP, a)); this.f.gaze = clamp(this.look1 * .6, -.35, .35); }
    if (this.wet !== !!m.swimming) { this.wet = !!m.swimming; this.sea.reset(); for (const [o] of this.f.soles) o.visible = !this.wet; this.body.visible = !this.wet; } if (m.swimming) { this.sea.pose(this.f, B, m, dt, this.place, this.onStep); return; }
    if (J.arms || J.bend) for (const s of SIDES) { const o = s === 'L' ? 1 : -1, a = s === 'L' ? 1 - J.hand : 1; B['arm' + s].quaternion.premultiply(Q.setFromAxisAngle(X, -J.arms * a)).premultiply(Q.setFromAxisAngle(V.set(0, 0, 1), o * J.arms * .22 * a)); B['fore' + s].quaternion.premultiply(Q.setFromAxisAngle(X, -J.bend * a)); }
    if (air && !this.flew) this.lead = this.phase > .5 ? 'L' : 'R'; if (J.split) for (const s of SIDES) B['arm' + s].quaternion.premultiply(Q.setFromAxisAngle(X, (s === this.lead ? .55 : -.45) * J.split)); if (this.flew && !air) { this.onStep?.(true, Math.max(v, 3)); this.onStep?.(false, Math.max(v, 3)); } this.flew = air; if (b.go > .4 && this.onStep && !air) { const over = (a: number) => was < a ? this.phase >= a || this.phase < was && was > .5 && a > was : this.phase < was && this.phase >= a; if (this.phase < was) this.onStep(true, v); if (over(.5)) this.onStep(false, v); }
    // First the body stands straight, for the feet as they were recorded. Then it leans: into a curve, into a start, back in a stop, and up a slope.
    this.place(m.x, m.y, this.y + lift - J.drop, r.position); r.rotation.set(0, m.h + Math.PI / 2, 0); r.updateWorldMatrix(true, true); for (const s of SIDES) { B['foot' + s].getWorldPosition(this.raw[s].p); B['foot' + s].getWorldQuaternion(this.raw[s].q); }
    { /* the first step after a stand is a short one */ const more = (b.reach * (1 - .2 * soft(this.first / .3)) - 1) * b.go, c = Math.cos(m.h), d = Math.sin(m.h); for (const s of SIDES) { const p = this.raw[s].p, f = ((p.x - r.position.x) * c - (p.z - r.position.z) * d) * more; p.x += f * c; p.z -= f * d; } }
    const n = this.now0; n.v = v; n.go = b.go; n.phase = this.phase; n.steps = this.laps + this.phase; n.off = b.off; n.h = m.h; n.dt = dt; n.idle = m.leap && (air || m.leap.ready > 0 || m.leap.over) ? 0 : this.idle; n.busy = this.busy || this.firm || !!m.leap?.over; if (!air) this.style.feet(this.raw, n, r.position); this.style.body(B, n); if (!m.leap?.over) this.loose.step(B, dt, this.busy || this.firm ? 0 : (.25 + .75 * b.go) * (1 - .55 * soft((v - 2.3) / 1.4))); if (dt > 0) { B.chest.getWorldPosition(V); this.style.hands(n, V, this.f.p.tall ?? 1, (s, g) => this.f.reach?.(s, g)); }
    const ch = Math.cos(m.h), sh = Math.sin(m.h), up = clamp((this.ground(m.x + ch * .45, m.y + sh * .45, m.z) - this.ground(m.x - ch * .45, m.y - sh * .45, m.z)) / .9, -.5, .5); this.rise += (up - this.rise) * (1 - Math.exp(-dt * 5));
    this.lean += (clamp(-this.spin * v * .036, -.2, .2) - this.lean) * (1 - Math.exp(-dt * 6)); const fast = soft((v - 3) / 3) * b.go * (air ? .5 : 1), ahead = this.pitch.to(clamp(this.acc * .03, -.17, .17) + this.rise * .24 * b.go, dt), low = this.sit.to(air ? 0 : clamp(Math.abs(this.acc) * .0055, 0, .05), dt); r.rotateZ(this.lean); r.rotateX(ahead + J.lean); /* a sprint leans from the waist, so the legs keep their reach */ B.spine.quaternion.premultiply(Q.setFromAxisAngle(X, .07 * fast)); B.mid.quaternion.premultiply(Q.setFromAxisAngle(X, .06 * fast)); B.neck.quaternion.premultiply(Q.setFromAxisAngle(X, -.08 * fast)); /* the eyes stay level while the body leans */ B.neck.quaternion.premultiply(Q.setFromAxisAngle(X, -ahead * .4)); B.head.quaternion.premultiply(Q.setFromAxisAngle(X, -ahead * .35)); this.pose.squat += Math.max(0, low); this.palm(); if (air) this.fly(); else this.legs(dt);
  }
  /** Both feet: which one carries and holds its place, where the other one goes, and how deep the hips come. */
  private legs(dt: number) {
    const { bone: b, now: m, feet, f: { root: r } } = this, base = r.position.y, k = this.f.p.tall ?? 1, ch = Math.cos(m.h), sh = Math.sin(m.h), walks = this.b.go > .5, quick = 1 - Math.exp(-dt * (14 + this.v * 5)), low: number[] = [], to = { L: C.clone(), R: C.clone() };
    for (const s of SIDES) {
      const q = feet[s], other = feet[s === 'L' ? 'R' : 'L'], { p, q: turn } = this.raw[s], part = (this.phase + (s === 'L' ? 0 : .5)) % 1;
      // Metres on the map from the person to a point of the sole, as recorded and turned by the foot that holds.
      const spin = (a: number) => Q.setFromAxisAngle(UP, a), sole = (i: 0 | 1, a: number, out: THREE.Vector3) => out.copy(this.sole[i]).multiplyScalar(k).applyQuaternion(turn).applyQuaternion(spin(a)).add(p), rx = r.position.x, rz = r.position.z;
      if (walks) q.st = -1; if (part > this.b.off || !walks) q.off = false; const on = walks ? part < this.b.off - .035 && (part >= this.b.still || q.on) && !q.off : q.st < 0;
      if (!walks && q.st < 0 && !q.on && q.down < .5) { q.st = .12; q.sx = q.ox; q.sy = q.oy; q.sh = q.turn; } // stopped with this foot in the air: it comes down
      const e0 = sole(0, q.turn, new THREE.Vector3()), e1 = sole(1, q.turn, new THREE.Vector3()), carries = on && (walks || q.st < 0), hold = (i: 0 | 1) => { const e = i ? e1 : e0; q.p = i; q.x = m.x + e.x - rx + q.ox; q.y = m.y - (e.z - rz) + q.oy; };
      if (carries) {
        if (!q.on) { q.on = true; q.h = m.h + q.turn; hold(e0.y <= e1.y ? 0 : 1); } else if (q.p === 0 && e1.y < e0.y - .002 || q.p === 1 && !walks && e0.y < e1.y - .012) hold(q.p ? 0 : 1);
        q.turn = clamp(angle(q.h - m.h), -.85, .85); if (q.turn !== angle(q.h - m.h)) q.h = m.h + q.turn; const e = sole(q.p, q.turn, V); q.ox = q.x - (m.x + e.x - rx); q.oy = q.y - (m.y - (e.z - rz)); const l = Math.hypot(q.ox, q.oy), most = walks ? .34 : .5; if (walks && (l > most || Math.abs(q.turn) > .8)) { q.on = false; q.off = true; } else if (l > most) { const u = most / l; q.x -= q.ox * (1 - u); q.y -= q.oy * (1 - u); q.ox *= u; q.oy *= u; }
        // Standing with a foot too far out or turned: a small step brings it home, one foot after the other.
        if (!walks && other.st < 0 && other.on && (Math.hypot(q.ox, q.oy) > .06 || Math.abs(q.turn) > .42) && Math.hypot(q.ox, q.oy) + Math.abs(q.turn) * .16 >= Math.hypot(other.ox, other.oy) + Math.abs(other.turn) * .16) { q.on = false; q.st = 0; q.sx = q.ox; q.sy = q.oy; q.sh = q.turn; }
      } else if (q.st >= 0) { const long = Math.abs(this.spin) > 2 ? .2 : .3; q.on = false; q.st += dt; const u = soft(q.st / long); q.ox = q.sx * (1 - u); q.oy = q.sy * (1 - u); q.turn = q.sh + (clamp(this.spin * .12, -.4, .4) - q.sh) * u; if (q.st >= long) { q.st = -1; q.down = 1; } }
      else { q.on = false; const u = Math.exp(-dt * (6 + this.v * 2)); q.ox *= u; q.oy *= u; q.turn *= u; }
      // Heights. A foot in the air goes over the edge that comes, a foot on the ground lies on it with the lower end of the sole.
      sole(0, q.turn, e0); sole(1, q.turn, e1); const x = m.x + p.x - rx + q.ox, y = m.y - (p.z - rz) + q.oy, tip = Math.min(e0.y, e1.y), h0 = this.ground(x - ch * .05, y - sh * .05, m.z), h1 = this.ground(x + ch * .13, y + sh * .13, m.z), edge = Math.abs(h1 - h0) > .09, flat = edge ? Math.max(h0, h1) : h0 * .4 + h1 * .6, ahead = !q.on && walks ? this.ground(x + ch * (.2 + this.v * .07), y + sh * (.2 + this.v * .07), m.z) : flat, want = clamp(Math.max(flat, Math.min(ahead, flat + .35)) - this.y, -.45, .45); q.under = clamp(flat - this.y, -.45, .45);
      q.lift += (want - q.lift) * (want > q.lift ? Math.min(1, quick * 1.6) : quick * .6); q.down = q.on ? Math.min(1, q.down + dt / .045) : Math.max(0, q.down - dt / .07); const t = edge ? 0 : clamp(Math.atan2(h1 - h0, .18), -.45, .45); q.tilt += (t - q.tilt) * quick;
      const held = this.ground(q.on ? q.x : x, q.on ? q.y : y, m.z), h = q.on ? edge ? flat : held : q.under + this.y, stands = base + clamp(h - this.y, -.45, .45) - (tip - p.y), air = Math.max(p.y + q.lift + (q.st >= 0 ? Math.sin(Math.PI * clamp(q.st / .28, 0, 1)) * .06 : 0), stands + .012), g = to[s].set(p.x + q.ox, 0, p.z - q.oy); g.y = air + (stands - air) * q.down; low.push(q.on ? Math.min(0, g.y - p.y) : Math.min(0, q.lift));
    }
    const deep = clamp(Math.min(...low, 0), -.42, 0) + Math.max(0, Math.min(feet.L.under, feet.R.under)) * .5; this.hip += (deep - this.hip) * quick; b.hips.position.y += (this.hip - this.pose.squat) / k; b.hips.updateWorldMatrix(false, true);
    // The leg that carries never gets too short: the hips give way.
    let sink = 0; for (const s of SIDES) { const q = feet[s]; if (!q.down) continue; const H = b['leg' + s].getWorldPosition(V), K = b['shin' + s].getWorldPosition(N), l = (H.distanceTo(K) + K.distanceTo(b['foot' + s].getWorldPosition(C))) * .997, d = Math.hypot(to[s].x - H.x, to[s].z - H.z); const need = H.y - to[s].y - Math.sqrt(Math.max(0, l * l - d * d)); if (need > .035 - .031 * soft((this.v - 4) / 1.5) && this.v > 2 && q.on) { q.off = true; if (need > .06 || this.v > 5) q.on = false; } else if (need > .12 && q.on) { q.on = false; if (walks) q.off = true; else q.st = 0; q.sx = q.ox; q.sy = q.oy; q.sh = q.turn; } sink = Math.max(sink, (q.on ? Math.min(need, 1 - .990 * soft((this.v - 2) / 1.5)) : Math.min(need, .06 - .055 * soft((this.v - 2) / 1.5))) * q.down * q.down); }
    /* down at once, or the leg would tear off the ground; up again softly */ sink = Math.min(.16, sink); this.sunk = sink > this.sunk ? sink : sink + (this.sunk - sink) * Math.exp(-dt * 9); if (this.sunk > .0005) { b.hips.position.y -= this.sunk / k; b.hips.updateWorldMatrix(false, true); } for (const s of SIDES) this.leg(s, to[s]);
  }
  /** Legs in the air: the pose of the clip with the feet drawn up. Nothing holds them, and they come down where the body goes. */
  private fly() {
    const b = this.bone; b.hips.position.y -= this.pose.squat / (this.f.p.tall ?? 1); this.f.root.updateWorldMatrix(true, true); for (const s of SIDES) { const q = this.feet[s]; q.on = q.off = false; q.st = -1; q.down = q.lift = q.tilt = 0; q.ox *= .8; q.oy *= .8; q.turn *= .8; /* a long step through the air: one knee drives, the other leg stays behind with its toes down */ const far = this.pose.split, first = s === this.lead, more = far * (first ? .20 : -.24), high = far * (first ? .13 : .05); if (far && !first) this.raw[s].q.premultiply(Q.setFromAxisAngle(V.set(Math.sin(this.now.h), 0, Math.cos(this.now.h)), .55 * far)); const ahead = more + this.pose.tuck * (s === 'L' ? .5 : -.3) * (1 - this.b.go) + (this.now.leap?.over ? this.pose.lean * .85 : 0), T = new THREE.Vector3(this.raw[s].p.x + q.ox + Math.cos(this.now.h) * ahead, this.raw[s].p.y + this.pose.drop + this.pose.tuck * (s === 'L' ? 1 : .8) + high, this.raw[s].p.z - q.oy - Math.sin(this.now.h) * ahead); this.leg(s, T); } this.hip = 0;
  }
  /** In a climb the left hand lies on the thing. */
  private palm() {
    const o = this.now.leap?.over; if (!o || this.pose.hand < .5) { if (this.held) this.f.reach('L', null); this.held = false; return; } this.held = true; const h = this.now.h, c = Math.cos(h), s = Math.sin(h), x = (o.x0 + o.x1) / 2 - s * .3, y = (o.y0 + o.y1) / 2 + c * .3, at = (a: number, b: number, z: number) => { const q = new THREE.Vector3(); this.place(a, b, z, q); return q; }, to = at(x, y, o.top + .02), dir = (a: number, b: number, z: number) => at(x + a, y + b, o.top + .02 + z).sub(to); this.f.reach('L', { to, fingers: dir(c * .9 + s * .3, s * .9 - c * .3, 0), palm: dir(0, 0, -1) });
  }
  /** Two bones reach for a point, the knee stays on its side. */
  private leg(s: 'L' | 'R', T: THREE.Vector3) {
    const b = this.bone, q = this.feet[s], leg = b['leg' + s], shin = b['shin' + s], foot = b['foot' + s], turn = R.copy(this.raw[s].q).premultiply(Q.setFromAxisAngle(UP, q.turn)).clone(), H = leg.getWorldPosition(new THREE.Vector3()), K = shin.getWorldPosition(new THREE.Vector3()), F = foot.getWorldPosition(new THREE.Vector3());
    const l1 = H.distanceTo(K), l2 = K.distanceTo(F), most = (l1 + l2) * .9985, D = V.copy(T).sub(H); /* a knee never snaps straight: near its end the leg gets longer more and more slowly */ const give = (l1 + l2) * ((.012 + .02 * soft((this.v - 2) / 2)) * q.down + .05 * (1 - q.down)), far = D.length(); if (far > most - give) { D.setLength(most - give * Math.exp((most - give - far) / give)); T.copy(H).add(D); } const d = Math.max(D.length(), Math.abs(l1 - l2) + .01);
    // The plane of the leg as the clip bends it, turned a part of the way with the foot.
    N.copy(K).sub(H).cross(C.copy(F).sub(K)); if (N.lengthSq() < 1e-7) N.set(1, 0, 0).applyQuaternion(this.f.root.getWorldQuaternion(Q)); N.normalize().applyQuaternion(Q.setFromAxisAngle(UP, q.turn * .6)); const dir = C.copy(T).sub(H).normalize(); N.addScaledVector(dir, -N.dot(dir)).normalize();
    const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), knee = dir.clone().applyAxisAngle(N, -a).multiplyScalar(l1).add(H);
    this.aim(leg, K.sub(H).normalize(), knee.clone().sub(H).normalize()); leg.updateWorldMatrix(false, true); shin.getWorldPosition(K); foot.getWorldPosition(F); this.aim(shin, F.sub(K).normalize(), T.clone().sub(K).normalize()); shin.updateWorldMatrix(false, true);
    // The sole keeps the turn of the clip and leans with the slope.
    if (q.tilt) turn.premultiply(Q.setFromAxisAngle(V.set(Math.sin(this.now.h), 0, Math.cos(this.now.h)), q.tilt * q.down)); shin.getWorldQuaternion(P).invert(); foot.quaternion.copy(P.multiply(turn)); foot.updateWorldMatrix(false, true);
  }
  /** Turns a bone in the world so that one direction becomes another. */
  private aim(o: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) { Q.setFromUnitVectors(from, to); const p = o.parent!.getWorldQuaternion(P), w = p.clone().multiply(o.quaternion).premultiply(Q); o.quaternion.copy(p.invert().multiply(w)); }
  /** The soft dark spots lie on the ground under each shoe. */
  private spots() {
    /* on a slope they lie on it */ const n = this.now, cx = Math.cos(n.h) * .25, cy = Math.sin(n.h) * .25, up = this.ground(n.x + cx, n.y + cy, n.z) - this.ground(n.x - cx, n.y - cy, n.z), lie = Math.abs(up) < .12 ? -Math.atan2(up, .5) : 0; this.body.rotation.x = lie;
    const r = this.f.root; r.updateWorldMatrix(true, true); this.f.soles.forEach(([o, b], i) => { const s = i ? 'R' : 'L', g = this.feet[s].under + this.y; b.getWorldPosition(V); const w = this.base(g), up = clamp((V.y - w - .1) * 6, 0, 1); o.visible = up < .95; o.rotation.order = 'YXZ'; o.rotation.x = lie; const l = r.worldToLocal(N.set(V.x, w + .02, V.z)); o.position.y = l.y; });
    // A wide soft one under the body.
    this.bone.hips.getWorldPosition(V); const w = this.base(this.ground(this.now.x, this.now.y, this.now.z)); this.body.position.copy(r.worldToLocal(N.set(V.x, w + .02, V.z))); this.body.scale.set(.62, 1, .62 + this.v * .06);
  }
  /** Height of the ground in the space of the picture. */
  private base(z: number) { this.place(this.now.x, this.now.y, z, C); return C.y; }
  /** World place of the eyes, for the camera. */
  eye(o: THREE.Vector3) { return this.f.eyeAt(o); }
  dispose() { this.mix.stopAllAction(); this.f.mover = null; this.body.removeFromParent(); this.dark.dispose(); this.f.dispose(); }
}
