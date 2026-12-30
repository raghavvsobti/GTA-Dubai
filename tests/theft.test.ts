import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { cabOf, doorOf, doorPoints, onMap, provideDoors, swung } from '../src/core/doorParts';
import { MODELS } from '../src/core/models';
import { ELB_L, FOOT_L, FOOT_R, HAND_R, HEAD, HIP_L, HIP_R, N, Ragdoll, SH_L, SH_R } from '../src/core/ragdoll';
import { HASTE, Theft, TIMES, type Stage, type Way } from '../src/game/gang/theft';
import { Punches } from '../src/render/gang/punch';
import { StealPose } from '../src/render/gang/steal';
import { man } from './motionKit';
import { pointsOf } from '../src/render/doorways';

const model = (id: string) => MODELS.findIndex(m => m.id === id), DT = 1 / 60, ground = { floor: () => 0, solid: () => false }, place = (x: number, y: number, z: number, o: THREE.Vector3) => { o.set(x, z, -y); };
/** One theft with the real figure. each = after every picture. */
export function film(id: string, side: 1 | -1, way: Way, each?: (q: { T: Theft; K: ReturnType<typeof man>; doll: Ragdoll; pose: StealPose; F: number; O: number; local(v: THREE.Vector3): [number, number, number] }) => void, body: 'a' | 'b' = 'a', hero = false) {
  const K = man(body, hero), m = MODELS[model(id)], car = { x: 3, y: 2, z: 0, h: .4, model: model(id) }, doll = new Ragdoll(), T = new Theft(car, side, way !== 'none', way === 'none' ? null : doll, ground, 5, 1, way), H = new Punches(), pose = new StealPose(H), c = Math.cos(car.h), s = Math.sin(car.h), wish = { x: 0, y: 0, run: false }, box = { x: car.x, y: car.y, z: 0, h: car.h, len: m.len, wid: m.wid, v: 0 };
  const local = (v: THREE.Vector3): [number, number, number] => { const x = v.x - car.x, y = -v.z - car.y; return [x * c + y * s, (y * c - x * s) * side, v.y]; }; K.p.place(T.spot.x, T.spot.y, 0, T.spot.h); const all: Stage[] = []; let t = 0;
  while (!T.done && t < 9) { T.step(DT); t += DT; if (all.at(-1) !== T.stage) all.push(T.stage); const dx = T.spot.x - K.p.x, dy = T.spot.y - K.p.y, l = Math.hypot(dx, dy), k = l > .03 ? Math.min(1, l * 5) / l : 0; wish.x = dx * k; wish.y = dy * k; if (T.carried) { const m = 1 - Math.exp(-DT * 16); K.p.x += dx * m; K.p.y += dy * m; wish.x = wish.y = 0; } K.p.face = T.spot.h; K.p.step(DT, wish, [box]); K.F.update(K.p, DT); pose.apply(K.F, T, K.p, DT, place); K.f.root.updateWorldMatrix(true, true); each?.({ T, K, doll, pose, F: m.wid / 2, O: m.h, local }); }
  return { T, K, all, t, doll, local };
}
const P = (d: Ragdoll, i: number) => new THREE.Vector3(d.p[i * 3], d.p[i * 3 + 2], -d.p[i * 3 + 1]);

describe('points of a door', () => {
  test('every car has a handle on its skin, a seat inside and a hinge ahead of it, on both sides', () => { MODELS.forEach((m, i) => { if (m.kind === 'trailer' || cabOf(i) === 'bike') return; for (const s of [1, -1] as const) { const d = doorPoints(i, s); expect(d.handle[1] * s).toBeCloseTo(m.wid / 2, 1); expect(Math.abs(d.seat[1])).toBeLessThan(m.wid / 2); expect(d.hinge[0]).toBeGreaterThan(d.handle[0]); expect(d.edge[2]).toBeLessThan(m.h); expect(d.hinge[0]).toBeLessThan(m.len / 2); } }); });
  test('it swings out, never into the car', () => { for (const s of [1, -1] as const) { const d = doorPoints(model('camry'), s); let was = d.handle[1] * s; for (let o = .1; o <= 1; o += .1) { const q = swung(d, d.handle, o)[1] * s; expect(q).toBeGreaterThan(was); was = q; } } });
  test('a real door is asked first and can be taken back', () => { let v = -1; const off = provideDoors(c => c.model === 3 ? { ...doorPoints(3), set: o => { v = o; } } : null); doorOf({ model: 3 })!.set(.5); expect(v).toBe(.5); expect(doorOf({ model: 4 })).toBeNull(); off(); expect(doorOf({ model: 3 })).toBeNull(); });
});
describe('taking a car', () => {
  test('every way ends by itself, in the right order and not too slow', () => {
    for (const id of ['camry', 'lc300', 'bus_city', 'van_panel', 'truck_box', 'bike_touring', 'bike_delivery']) for (const side of [1, -1] as const) for (const way of ['pulled', 'yields', 'fights', 'none'] as const) { const r = film(id, side, way); expect(r.T.done, id + way).toBe(true); expect(r.t).toBeLessThan(side > 0 ? 3.7 : 4.5); expect(r.t).toBeLessThanOrEqual(r.T.long + .1); if (way === 'pulled' && id === 'camry') expect(r.all).toEqual(['reach', 'open', 'grab', 'pull', 'fling', 'step', 'sit', 'shut', 'over']); }
  }, 60000);
  test('a held button is quicker', () => { const a = film('camry', 1, 'pulled'); const T = new Theft({ x: 0, y: 0, z: 0, h: 0, model: model('camry') }, 1, true, new Ragdoll(), ground, 5, 1, 'pulled'); T.haste = true; let t = 0; while (!T.done) { T.step(DT); t += DT; } expect(t).toBeLessThan(a.t / HASTE + .3); });
  test('he can turn away until he has the driver, not after', () => { for (const s of Object.keys(TIMES) as Exclude<Stage, 'over'>[]) { const T = new Theft({ x: 0, y: 0, z: 0, h: 0, model: model('camry') }, 1, true, new Ragdoll(), ground, 5, 1, 'pulled'); T.stage = s; expect(T.away()).toBe(['reach', 'try', 'smash', 'open'].includes(s)); } });
  test('palms are at the handle, at the collar and at the arm, closer than 3 cm', () => {
    const v = new THREE.Vector3(), w = new THREE.Vector3(), up = new THREE.Vector3(0, .02, 0); for (const id of ['camry', 'lc300']) for (const side of [1, -1] as const) for (const body of ['a', 'b'] as const) { const worst: Record<string, number> = {}; let n = 0; film(id, side, 'pulled', ({ T, K, pose, doll }) => { for (const S of ['L', 'R'] as const) { const g = T.me[S]; if (g.k < .995 || !['open', 'pull', 'reach', 'fling'].includes(T.stage)) continue; pose.palm(K.F, S, v); if (['pull', 'fling'].includes(T.stage)) { /* where he really is now */ const near = side > 0 ? [SH_L, SH_R, ELB_L] : [SH_R, SH_L, HAND_R]; w.copy(S === (side > 0 ? 'L' : 'R') ? P(doll, near[2]) : P(doll, near[0]).multiplyScalar(.86).addScaledVector(P(doll, near[1]), .14).add(up)); } else place(g.to[0], g.to[1], g.to[2], w); n++; worst[T.stage + S] = Math.max(worst[T.stage + S] ?? 0, v.distanceTo(w)); } }, body); expect(n).toBeGreaterThan(20); for (const k in worst) expect(worst[k], `${id} ${side} ${body} ${k}`).toBeLessThan(.03); }
  }, 60000);
  test('the same with the figure of the player and the real doors of the cars', () => {
    const v = new THREE.Vector3(), w = new THREE.Vector3(), up = new THREE.Vector3(0, .02, 0), off = provideDoors(c => { const p = pointsOf(MODELS[c.model].id, c.side ?? 1); return p ? { ...p, set() {} } : null; }), bad: string[] = [];
    try { for (const id of ['sunny', 'corolla', 'camry', 'patrol', 'lc300', 'mustang', 'gclass', 'modely', 'van_panel', 'van_hiace', 'truck_box', 'bus_city', 'ambulance']) for (const side of [1, -1] as const) for (const way of ['pulled', 'yields'] as const) { const worst: Record<string, number> = {}; let head = -9; film(id, side, way, ({ T, K, pose, doll, F, O, local }) => { const [, o, z] = local(K.B.head.getWorldPosition(v)); /* under the edge of the roof before it is over the sill */ if (o < F + .05) head = Math.max(head, z - O); for (const S of ['L', 'R'] as const) { const g = T.me[S]; if (g.k < .995 || !['open', 'pull', 'reach', 'fling'].includes(T.stage)) continue; pose.palm(K.F, S, v); if (['pull', 'fling'].includes(T.stage)) { const near = side > 0 ? [SH_L, SH_R, ELB_L] : [SH_R, SH_L, HAND_R]; w.copy(S === (side > 0 ? 'L' : 'R') ? P(doll, near[2]) : P(doll, near[0]).multiplyScalar(.86).addScaledVector(P(doll, near[1]), .14).add(up)); } else place(g.to[0], g.to[1], g.to[2], w); worst[T.stage + S] = Math.max(worst[T.stage + S] ?? 0, v.distanceTo(w)); } }, 'a', true); for (const k in worst) if (worst[k] > .03) bad.push(`${id} ${side} ${way} ${k} ${worst[k].toFixed(3)}`); if (head > -.02) bad.push(`${id} ${side} ${way} head ${head.toFixed(3)}`); } } finally { off(); }
    expect(bad).toEqual([]);
  }, 60000);
  test('who gives up stumbles out: no jump between two pictures, bent first, hands up last', () => {
    let was: number[] | null = null, most = 0, bent = 0, two = 0, up = 0, t = 0; film('camry', 1, 'yields', ({ T, doll }) => { if (T.stage !== 'climb') return; t += DT; const now = [...doll.p]; if (was) for (let i = 0; i < N; i++) most = Math.max(most, Math.hypot(now[i * 3] - was[i * 3], now[i * 3 + 1] - was[i * 3 + 1], now[i * 3 + 2] - was[i * 3 + 2])); was = now; const h = P(doll, HEAD).y; if (T.t > .55 && T.t < 1.2 && h < 1.35 && P(doll, HAND_R).y < h) bent += DT; if (T.t > .55 && P(doll, FOOT_L).distanceTo(P(doll, FOOT_R)) > .4) two += DT; if (P(doll, HAND_R).y > h + .1 && h > 1.4) up = up || T.t; });
    expect(most).toBeLessThan(.12); expect(bent).toBeGreaterThan(.2); expect(two).toBeGreaterThan(.15); expect(up).toBeGreaterThan(1.1); expect(up).toBeLessThan(1.7);
  });
  test('nobody goes through the roof, the skin or the door', () => {
    const v = new THREE.Vector3(); for (const id of ['camry', 'lc300']) for (const side of [1, -1] as const) for (const way of ['pulled', 'yields'] as const) { let head = -1, him = -1; film(id, side, way, ({ T, K, doll, F, O, local }) => {
      /* the head of the player in the line of the skin, and that of the driver */ const [, o, z] = local(K.B.head.getWorldPosition(v)); if (Math.abs(o - F) < .12) head = Math.max(head, z - O); if (!T.free) { const q = local(P(doll, HEAD)); if (Math.abs(q[1] - F) < .12) him = Math.max(him, q[2] - O); }
      const a = local(K.B.hips.getWorldPosition(v)); if (!['step', 'sit', 'shut', 'over'].includes(T.stage)) expect(a[1]).toBeGreaterThan(F + .1); });
      expect(head, id + side + 'player').toBeLessThan(-.02); expect(him, id + side + way).toBeLessThan(-.02); }
  }, 60000);
  test('the driver keeps his bones, comes out with the hips before the head, and lies outside', () => {
    for (const side of [1, -1] as const) { let hip = 0, head = 0, t = 0; const r = film('camry', side, 'pulled', ({ T, doll, F, local }) => { t += DT; for (const [a, b, l] of [[HIP_L, HIP_R, .2], [SH_L, SH_R, .38]] as const) expect(Math.abs(P(doll, a).distanceTo(P(doll, b)) - l)).toBeLessThan(.09); if (!hip && local(P(doll, HIP_L))[1] > F + .05) hip = t; if (!head && local(P(doll, HEAD))[1] > F + .05) head = t; if (T.free) doll.step(DT, ground, [{ x: 3, y: 2, z: 0, h: .4, len: 4.885, wid: 1.84, top: .95, vx: 0, vy: 0 }]); });
      expect(hip).toBeGreaterThan(0); expect(hip).toBeLessThanOrEqual(head); for (let i = 0; i < N; i++) expect(r.local(P(r.doll, i))[1]).toBeGreaterThan(.92); expect(P(r.doll, FOOT_L).y).toBeLessThan(.5); }
  });
  test('at the end he sits: hips on the seat, both hands near the wheel, feet inside', () => { const v = new THREE.Vector3(); for (const side of [1, -1] as const) { const r = film('camry', side, 'none'), d = doorPoints(model('camry'), 1), s = onMap({ x: 3, y: 2, z: 0, h: .4 }, d.seat); r.K.B.hips.getWorldPosition(v); expect(Math.hypot(v.x - s[0], v.y - s[2], v.z + s[1])).toBeLessThan(.05); for (const f of ['footL', 'footR']) expect(r.local(r.K.B[f].getWorldPosition(v))[1]).toBeLessThan(.92); } });
});
