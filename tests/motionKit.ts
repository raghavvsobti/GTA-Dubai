/** The player on foot without a city: the real person, legs and figure on a flat ground, and what a film of him would show in numbers. */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { Person, type Wish } from '../src/core/person';
import type { World } from '../src/core/world';
import { FootFigure, footFile } from '../src/render/foot/figure';
import { RISE, SWING, WIDE2 } from '../src/render/castPeople';

const raw = readFileSync('public/assets/models/foot_clips.bin'), buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer, FILE = footFile(buf), HEAD = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, new DataView(buf).getUint32(0, true)))) as { rest: Record<'a' | 'b', [string, string | null, number, number, number][]> };
export const NONE: Wish = { x: 0, y: 0, run: false }, DEG = 180 / Math.PI, turnOf = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export interface Shot { t: number; x: number; y: number; h: number; v: number; lift: number; phase: number; b: Record<string, [number, number, number]>; on: boolean[]; /** yaw of head, chest and hips against the map */ yaw: { head: number; chest: number; hips: number }; /** swing of upper arm, forearm and hand, radians ahead */ arm: Record<'L' | 'R', [number, number, number]>; /** lean of the trunk ahead */ lean: number }
/** hero = the figure of the player on body a: longer legs, wider shoulders, arms that hang out, see heroRig in render/cast.ts. */
export function man(body: 'a' | 'b' = 'a', hero = false) {
  const root = new THREE.Group(), B: Record<string, THREE.Bone> = {}; for (const [n, p, x, y, z] of HEAD.rest[body]) { const o = B[n] = new THREE.Bone(); o.name = `${n}_${body}`; o.position.set(x, y, z); (p ? B[p] : root).add(o); }
  if (hero) { const long = 1 + RISE / -(B.shinL.position.y + B.footL.position.y); for (const s of ['L', 'R']) { B['shin' + s].position.y *= long; B['foot' + s].position.y *= long; B['arm' + s].position.x += s === 'L' ? WIDE2 : -WIDE2; B['fore' + s].position.applyAxisAngle(new THREE.Vector3(0, 0, 1), s === 'L' ? SWING : -SWING); } B.hips.position.y += RISE; }
  const w = { overlay: () => 0, terrain: () => 0, tiles: { has: () => true, get: () => undefined }, solids: { near: () => ({ n: 0, d: [] }), inside: () => false, hit: () => false }, surface: () => ({ z: 0 }), edgesNear: () => [] } as unknown as World, p = new Person(w), spot = () => new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial());
  const f = { p: { body, tall: 1 }, root, soles: [[spot(), B.footL], [spot(), B.footR]], clipOf: () => undefined, mover: null as ((dt: number) => void) | null, update(dt: number) { this.mover?.(dt); }, looks: false, gaze: 0, grounded: true, reach() {}, dispose() {} }, F = new FootFigure(f as never, FILE, (x, y, z, o) => { o.set(x, z, -y); }, () => 0);
  p.place(0, 0, 0, 0); F.update(p, 1 / 60, true); let t = 0; const v = new THREE.Vector3(), at = (n: string) => { B[n].getWorldPosition(v); return [v.x, v.y, v.z] as [number, number, number]; }, q = new THREE.Quaternion(), way = (n: string) => { v.set(0, 0, 1).applyQuaternion(B[n].getWorldQuaternion(q)); return Math.atan2(-v.z, v.x); };
  const shot = (): Shot => { root.updateWorldMatrix(true, true); const b: Shot['b'] = {}; for (const n in B) if (!/index|rest|thumb|twist|eye/.test(n)) b[n] = at(n); const c = Math.cos(p.h), s = Math.sin(p.h), an = (m: string, n: string) => Math.atan2((b[n][0] - b[m][0]) * c - (b[n][2] - b[m][2]) * s, b[m][1] - b[n][1]), arm = (k: string): [number, number, number] => [an('arm' + k, 'fore' + k), an('fore' + k, 'hand' + k), 0]; const hand = (k: string) => { v.copy(B['hand' + k].position).normalize().applyQuaternion(B['hand' + k].getWorldQuaternion(q)); return Math.atan2(v.x * c - v.z * s, -v.y); }; const L = arm('L'), R = arm('R'); L[2] = hand('L'); R[2] = hand('R');
    return { t, x: p.x, y: p.y, h: p.h, v: p.v, lift: p.lift, phase: F.phase, b, on: [F.feet.L.on, F.feet.R.on], yaw: { head: way('head'), chest: way('chest'), hips: way('hips') }, arm: { L, R }, lean: -an('neck', 'hips') }; };
  /** Runs for some seconds. wish may depend on the time since the call. */
  const go = (sec: number, wish: Wish | ((t: number) => Wish), dt = 1 / 60) => { const out: Shot[] = []; for (let u = 0; u < sec - 1e-9; u += dt) { p.step(dt, typeof wish === 'function' ? wish(u) : wish); F.update(p, dt); t += dt; out.push(shot()); } return out; };
  return { p, F, B, f, go, shot };
}
export const to = (a: number, run = false, k = 1): Wish => ({ x: Math.cos(a) * k, y: Math.sin(a) * k, run });
/** Millimetres the held foot moves while it carries, the worst step. */
export function slides(q: Shot[]): number[] { const out: number[] = []; (['L', 'R'] as const).forEach((s, i) => { let sum = -1; for (let k = 1; k < q.length; k++) { if (q[k].on[i] && q[k - 1].on[i]) { const d = Math.min(...['foot', 'toe'].map(n => Math.hypot(q[k].b[n + s][0] - q[k - 1].b[n + s][0], q[k].b[n + s][2] - q[k - 1].b[n + s][2]))); sum = Math.max(0, sum) + d * 1000; } else if (sum >= 0) { out.push(sum); sum = -1; } } }); return out; }
/** m/s³, the root of the mean square of how suddenly the hips change their push, up and down. */
export function jerk(q: Shot[]) { const y = q.map(s => s.b.hips[1]), d = 1 / 60; let n = 0, s = 0; for (let i = 3; i < y.length; i++) { const j = (y[i] - 3 * y[i - 1] + 3 * y[i - 2] - y[i - 3]) / d ** 3; s += j * j; n++; } return Math.sqrt(s / n); }
/** Milliseconds one swing comes after the other: where both fit best. */
export function lag(a: number[], b: number[]) { const m = (l: number[]) => { const c = l.reduce((x, y) => x + y, 0) / l.length; return l.map(x => x - c); }, A = m(a), B = m(b); let best = -1e9, at = 0; const f = (k: number) => { let s = 0; for (let i = 30; i < A.length - 30; i++) s += A[i] * B[i + k]; return s; }; for (let k = -12; k <= 24; k++) { const s = f(k); if (s > best) { best = s; at = k; } } const l = f(at - 1), r = f(at + 1), u = (l - r) / (2 * (l - 2 * best + r)); return (at + u) / 60 * 1000; }
/** How different the steps are: the spread of the widest arm swing over the double steps, as a part of the mean. */
export function spread(q: Shot[], of: (s: Shot) => number) { const top: number[] = []; let hi = -9, lo = 9; for (let i = 1; i < q.length; i++) { hi = Math.max(hi, of(q[i])); lo = Math.min(lo, of(q[i])); if (q[i].phase < q[i - 1].phase) { top.push(hi - lo); hi = -9; lo = 9; } } const l = top.slice(1), m = l.reduce((a, b) => a + b, 0) / l.length; return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length) / m; }
/** Seconds until the test is true for the first time, 9 = never. */
export const until = (q: Shot[], ok: (s: Shot) => boolean) => { const i = q.findIndex(ok); return i < 0 ? 9 : (i + 1) / 60; };
export const PARENTS = Object.fromEntries(HEAD.rest.a.map(b => [b[0], b[1]]));
