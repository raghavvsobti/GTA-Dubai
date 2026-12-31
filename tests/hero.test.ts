/** The figure of the hero and how he carries himself: longer legs and wider shoulders on the same bones, a narrow track, a weight that changes sides, small things to do while he waits. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EYE_CLEAR, EYE_LIGHT } from '../src/render/castFine';
import { heroRig, raise, type Rig } from '../src/render/cast';
import { RISE, SWING, TAIL, WIDE, WIDE2 } from '../src/render/castPeople';
import { type Moment, Style } from '../src/render/foot/style';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** A small skeleton: hips, spine, two legs, two arms. */
function rig(): Rig {
  const all: [string, number, THREE.Vector3][] = [['hips', -1, V(0, .95)], ['spine', 0, V(0, .5)], ...(['L', 'R'] as const).flatMap((s, k) => { const i = k ? -1 : 1, n = 2 + k * 4; return [['leg' + s, 0, V(.1 * i, -.05)], ['shin' + s, n, V(0, -.42)], ['foot' + s, n + 1, V(0, -.42)], ['arm' + s, 1, V(.17 * i, 0)]] as [string, number, THREE.Vector3][]; })];
  const at = all.map(q => q[2]), parent = all.map(q => q[1]), sum = (i: number): THREE.Vector3 => parent[i] < 0 ? at[i].clone() : sum(parent[i]).add(at[i]);
  return { names: all.map(q => q[0]), parent, at, inverse: at.map((_, i) => { const p = sum(i).negate(); return new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).scale(V(2, 2, 2)); }), clips: new Map() };
}
const place = (r: Rig, n: string) => { const go = (i: number): THREE.Vector3 => r.parent[i] < 0 ? r.at[i].clone() : go(r.parent[i]).add(r.at[i]); return go(r.names.indexOf(n)); };

describe('the skeleton of the hero', () => {
  const a = rig(), h = heroRig(a);
  it('has longer legs and wider shoulders, even on both sides, and leaves the other one alone', () => {
    for (const s of ['L', 'R']) { expect(place(a, 'foot' + s).y - place(h, 'foot' + s).y).toBeCloseTo(RISE, 6); expect(Math.abs(place(h, 'arm' + s).x) - Math.abs(place(a, 'arm' + s).x)).toBeCloseTo(WIDE, 6); }
    expect(place(h, 'shinL').y - place(h, 'footL').y).toBeCloseTo(place(h, 'legL').y - place(h, 'shinL').y, 6); expect(place(a, 'footL').y).toBeCloseTo(.06, 6); expect(h.long).toBeGreaterThan(1.03); expect(h.long).toBeLessThan(1.09);
  });
  it('keeps the measure of the packed meshes: a point at a joint stays at that joint', () => {
    a.names.forEach((n, i) => { const p = place(h, n), m = new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(h.inverse[i]), old = place(a, n), k = new THREE.Matrix4().makeTranslation(old.x, old.y, old.z).multiply(a.inverse[i]); expect(m.getMaxScaleOnAxis(), n).toBeCloseTo(2, 6); /* at rest the whole mesh lies where the picture of body a has it */ const q = V(.1, .2, .3).applyMatrix4(m), w = V(.1, .2, .3).applyMatrix4(k); expect(q.distanceTo(w), n).toBeLessThan(1e-6); });
  });
  it('stands higher in every clip, and less on a seat', () => {
    const c = new THREE.AnimationClip('x', 1, [new THREE.VectorKeyframeTrack('hips_a.position', [0, 1], [.1, .92, .2, .3, .46, .4]), new THREE.VectorKeyframeTrack('spine_a.position', [0], [0, .5, 0])]), r = raise(c), v = r.tracks[0].values;
    expect(v[1]).toBeCloseTo(.92 + RISE, 5); expect(v[4]).toBeCloseTo(.46 + RISE / 2, 5); expect(v[0]).toBeCloseTo(.1, 5); expect(r.tracks[1]).toBe(c.tracks[1]); expect(c.tracks[0].values[1]).toBeCloseTo(.92, 5); expect(raise(c)).toBe(r);
  });
});

describe('the second figure', () => {
  const a = rig(); for (const [s, i] of [['L', 1], ['R', -1]] as const) { a.names.push('fore' + s); a.parent.push(a.names.indexOf('arm' + s)); a.at.push(V(.2 * i, -.2)); const p = place(a, 'fore' + s).negate(); a.inverse.push(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)); }
  const h = heroRig(a, WIDE2, TAIL, SWING), n = a.names.length;
  it('has four more bones for the tail of the shirt, on the hips, behind the old ones, and they rest still', () => {
    expect(h.names.slice(0, n)).toEqual(a.names); expect(h.names.slice(n)).toEqual(['cloth_frontL', 'cloth_frontR', 'cloth_backL', 'cloth_backR']); expect(a.names.length).toBe(n);
    TAIL.forEach(([k, x, y, z], i) => { const p = place(h, k), hip = h.names.indexOf('hips'), rest = place(h, 'hips'); expect(p.distanceTo(V(x, y, z)), k).toBeLessThan(1e-9); expect(h.parent[n + i]).toBe(hip);
      /* at rest a point of the shirt lies where the hips alone would have it */ const q = V(.1, .9, .1), own = new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(h.inverse[n + i]), hips = new THREE.Matrix4().makeTranslation(rest.x, rest.y, rest.z).multiply(h.inverse[hip]); expect(q.clone().applyMatrix4(own).distanceTo(q.clone().applyMatrix4(hips)), k).toBeLessThan(1e-6); });
  });
  it('lets the elbows hang further out, evenly, with arms as long as before', () => {
    const arm = (r: Rig, s: string) => place(r, 'fore' + s).sub(place(r, 'arm' + s)), l = arm(h, 'L'), r = arm(h, 'R'); expect(l.length()).toBeCloseTo(arm(a, 'L').length(), 6); expect(l.x).toBeCloseTo(-r.x, 6); expect(l.angleTo(arm(a, 'L'))).toBeCloseTo(SWING, 6); expect(l.x).toBeGreaterThan(arm(a, 'L').x);
  });
});

describe('his style', () => {
  const moment = (o: Partial<Moment>): Moment => ({ v: 0, go: 0, phase: 0, steps: 0, off: .6, h: 0, dt: 1 / 30, idle: 0, busy: false, ...o }) as Moment;
  const feet = (wide: number) => ({ L: { p: V(0, .1, -wide), q: new THREE.Quaternion() }, R: { p: V(0, .1, wide), q: new THREE.Quaternion() } });
  it('walks near one line, and the shoes never cross', () => {
    const s = new Style(), wide = feet(.16), narrow = feet(.08); s.feet(wide, moment({ v: 1.5, go: 1 }), V()); s.feet(narrow, moment({ v: 1.5, go: 1 }), V());
    expect(-wide.L.p.z).toBeLessThan(.12); expect(-wide.L.p.z).toBeGreaterThan(.07); expect(-narrow.L.p.z).toBeGreaterThan(.07); expect(wide.R.p.z).toBeCloseTo(-wide.L.p.z, 6); expect(wide.L.p.y).toBeCloseTo(.1, 6);
  });
  it('lifts only the foot that is in the air when he runs', () => { const s = new Style(), f = feet(.1); s.feet(f, moment({ v: 5, go: 1, phase: .8 }), V()); expect(f.L.p.y).toBeGreaterThan(.15); expect(f.R.p.y).toBeCloseTo(.1, 6); });
  it('rests the weight on one leg and changes it after a while, and lets go when he walks', () => {
    const s = new Style(); let t = 0; const go = (sec: number, m: Partial<Moment>) => { for (let i = 0; i < sec * 30; i++) { t += 1 / 30; s.feet(feet(.1), moment({ idle: t, ...m }), V()); } };
    go(5, {}); const first = s.side; expect(Math.abs(first)).toBeGreaterThan(.9); go(9, {}); expect(s.side * first).toBeLessThan(-.8); go(3, { idle: 0, go: 1, v: 1.4 }); expect(s.side).toBe(0);
  });
  it('has small things to do with his hands, one after the other, and stops at once when he needs them', () => {
    const s = new Style(), seen: (string | null)[] = []; let held = 0; const chest = V(0, 1.3, 0), reach = (_: 'L' | 'R', g: unknown) => { held += g ? 1 : -1; };
    for (let t = 0; t < 40; t += 1 / 30) { s.hands(moment({ idle: t }), chest, 1, reach); if (seen[seen.length - 1] !== s.habit) seen.push(s.habit); } expect(seen.filter(Boolean).slice(0, 2)).toEqual(['cuff', 'collar']);
    for (let t = 0; !s.habit && t < 40; t += 1 / 30) s.hands(moment({ idle: 9 }), chest, 1, reach); expect(s.habit).not.toBeNull(); held = 0; s.hands(moment({ idle: 9, busy: true }), chest, 1, reach); expect(s.habit).toBeNull(); expect(held).toBe(-2);
  });
});

describe('lamplight on him', () => {
  it('comes with the night and goes with the day, without a jump', async () => {
    const { darkness } = await import('../src/game/foot/onFoot'); for (const h of [7, 12, 17.5]) expect(darkness(h)).toBe(0); for (const h of [19, 23, 0, 24, 3]) expect(darkness(h)).toBe(1);
    for (let h = 0; h < 24; h += .05) expect(Math.abs(darkness(h + .05) - darkness(h))).toBeLessThan(.1);
  });
});

describe('the material of the heroes', () => { it('finds the lines of the shader that it changes', () => { expect(EYE_CLEAR).not.toBe(EYE_LIGHT); expect(EYE_CLEAR).toContain('w1*2.2'); expect(EYE_CLEAR).toContain('-.40,.40'); }); });
