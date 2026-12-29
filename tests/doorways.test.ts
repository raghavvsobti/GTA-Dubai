import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { doorPoints, swung, WIDE } from '../src/core/doorParts';
import { MODELS } from '../src/core/models';
import { Ajar, pointsOf } from '../src/render/doorways';
import { Herd } from '../src/render/herd';
import { doorShape, leavesOf, swing } from '../src/render/models/doors';

const ID = 'corolla', K = MODELS.findIndex(m => m.id === ID), S = doorShape(ID)!;
/** A box of the size of the car, with enough stations that the door has something to be cut from. */
const box = () => { const g = new THREE.BoxGeometry(4.6, 1.2, 1.8, 40, 20, 4).translate(0, .8, 0), n = g.getAttribute('position').count; for (const [k, s] of [['color', 3], ['aORM', 3], ['aPart', 1], ['aHub', 2]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s)); return g; };
const make = () => { let level = 0, cuts = 0, news = 0; const w = new Ajar(() => new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial(), () => { cuts++; return [box(), null]; }, () => level, (x, y) => new THREE.Vector3(x, 0, -y), () => { news++; }); return { w, finer: () => { level = 1; }, get cuts() { return cuts; }, get news() { return news; } }; };
const herd = (w: Ajar) => w.group.children[0] as Herd, at = (x: number, y: number) => new THREE.Matrix4().makeTranslation(x, 0, -y);

describe('doors that open in the street', () => {
  it('gives places for the hands that turn with the door that is drawn', () => {
    for (const m of MODELS) for (const side of [1, -1] as const) {
      const p = pointsOf(m.id, side); if (!p) continue; expect(Math.sign(p.handle[1]), m.id).toBe(side); expect(Math.sign(p.hinge[1]), m.id).toBe(side); expect(p.handle[0], m.id).toBeLessThan(p.hinge[0]); expect(p.seat[2], m.id).toBeLessThan(m.h);
      if (doorShape(m.id)!.leaves === 2) continue; const l = leavesOf(doorShape(m.id)!, side)[0]; for (const o of [.3, 1]) { const [x, y, z] = swung(p, p.handle, o), q = new THREE.Vector3(p.handle[0], p.handle[2], -p.handle[1]).applyMatrix4(swing(l, o)); expect(Math.hypot(q.x - x, q.z + y, q.y - z), `${m.id} ${o}`).toBeLessThan(.002); }
    }
    expect(WIDE).toBeGreaterThan(1); expect(doorPoints(K).handle).toHaveLength(3);
  });
  it('takes only the car that is open, and gives it back', () => {
    const a = make(), w = a.w, car = { x: 10, y: 5 }, d = w.of({ model: K, side: 1, of: car })!; expect(d).not.toBeNull(); expect(w.takes(ID, at(10, 5))).toBe(false); d.set(.5); expect(a.news).toBe(1); expect(w.takes(ID, at(10, 5))).toBe(true); expect(w.takes(ID, at(14, 5))).toBe(false); expect(w.takes('patrol', at(10, 5))).toBe(false);
    w.put(at(10, 5), new THREE.Vector4(1, 0, 0, 1), 0, 0, 0, 0, true); w.tick(true); const h = herd(w); expect(h.visible).toBe(true); expect(h.cap).toBe(2 + leavesOf(S, 1).length); d.set(0); w.tick(false); expect(h.visible).toBe(false); expect(w.takes(ID, at(10, 5))).toBe(false); expect(a.news).toBe(2);
  });
  it('shuts a door that nobody holds any more, follows the car and is cut again for a finer body', () => {
    const a = make(), w = a.w, car = { x: 0, y: 0 }, d = w.of({ model: K, side: 1, of: car })!; d.set(1); car.x = 3; expect(w.takes(ID, at(3, 0))).toBe(true); for (let i = 0; i < 6; i++) w.tick(false); expect(w.live).toBe(false);
    w.of({ model: K, side: 1, of: car }); expect(a.cuts).toBe(1); a.finer(); w.of({ model: K, side: 1, of: car }); expect(a.cuts).toBe(2); w.of({ model: K, side: -1, of: car }); expect(a.cuts).toBe(3);
    expect(w.of({ model: MODELS.findIndex(m => m.id === 'cyclist'), side: 1, of: car })).toBeNull(); expect(w.of({ model: K, side: 1 })).toBeNull();
  });
  it('takes a shape out of a batch as it went in', () => {
    const g = box(), h = new Herd([new THREE.BoxGeometry(1, 1, 1).deleteAttribute('uv'), g.clone().deleteAttribute('uv')].map(q => { for (const n of ['color', 'aORM', 'aPart', 'aHub']) q.deleteAttribute(n); return q; }), new THREE.MeshBasicMaterial(), 2), o = h.one(1), P = g.getAttribute('position'), Q = o.getAttribute('position'), I = g.index!, J = o.index!; expect(J.count).toBe(I.count);
    for (let i = 0; i < I.count; i += 7) expect([Q.getX(J.getX(i)), Q.getY(J.getX(i)), Q.getZ(J.getX(i))]).toEqual([P.getX(I.getX(i)), P.getY(I.getX(i)), P.getZ(I.getX(i))]);
  });
});
