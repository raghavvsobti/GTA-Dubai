import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Idle } from '../src/render/idle';

/** The skeleton of a grown-up at rest, metres, with loose knees. */
const J = Object.fromEntries((JSON.parse(readFileSync('pipeline/blender/rig.json', 'utf8')).a.bones as [string, string | null, [number, number, number]][]).map(([n, p, at]) => [n, [p, at] as const]));
function body() {
  const b: Record<string, THREE.Bone> = {}, root = new THREE.Group(); for (const [n, [p, at]] of Object.entries(J)) { const o = b[n] = new THREE.Bone(), q = p ? J[p][1] : [0, 0, 0]; o.position.set(at[0] - q[0], at[1] - q[1], at[2] - q[2]).divideScalar(100); (p ? b[p] : root).add(o); }
  for (const s of ['L', 'R']) { b['leg' + s].rotation.x = -.05; b['shin' + s].rotation.x = .1; b['foot' + s].rotation.x = -.05; } root.position.set(12, 3, -7); root.rotation.y = 1.1; root.updateMatrixWorld(true); return { b, root };
}
const rnd = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647, at = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());

describe('somebody who stands and waits', () => {
  it('moves the weight from leg to leg, and the feet stay where they are', () => {
    const { b, root } = body(), was = { L: at(b.footL), R: at(b.footR) }, first = Object.fromEntries(Object.entries(b).map(([n, o]) => [n, o.quaternion.clone()])), hip: number[] = [], i = new Idle(b, root, rnd(5)), home = root.worldToLocal(at(b.hips)).x; let slip = 0, lean = 0, step = 0; let last = at(b.head);
    for (let k = 0; k < 40 * 30; k++) { i.before(); i.after(1 / 30, true); root.updateMatrixWorld(true); for (const s of ['L', 'R'] as const) slip = Math.max(slip, at(b['foot' + s]).distanceTo(was[s])); hip.push(root.worldToLocal(at(b.hips)).x - home); const h = at(b.head); step = Math.max(step, h.distanceTo(last)); last = h; const u = root.worldToLocal(h.clone()); lean = Math.max(lean, Math.abs(u.x)); }
    expect(slip).toBeLessThan(.004); expect(Math.max(...hip)).toBeGreaterThan(.02); expect(Math.min(...hip)).toBeLessThan(-.02); /* the head stays over the feet and never jumps */ expect(lean).toBeLessThan(.07); expect(step).toBeLessThan(.008);
    // the turns do not add up from frame to frame, and nothing is left when the person walks on
    for (let k = 0; k < 60; k++) { i.before(); i.after(1 / 30, false); } i.before(); for (const [n, q] of Object.entries(first)) expect(b[n].quaternion.angleTo(q), n).toBeLessThan(1e-3);
  });
  it('looks to the side now and then, and back', () => { const { b, root } = body(), i = new Idle(b, root, rnd(9)); let away = 0, n = 0; for (let k = 0; k < 60 * 30; k++) { i.before(); i.after(1 / 30, true); n++; if (i.glance > .5) away++; } expect(away / n).toBeGreaterThan(.08); expect(away / n).toBeLessThan(.5); });
});
