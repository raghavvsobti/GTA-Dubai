import * as THREE from 'three';
import { expect, test } from 'vitest';
import { tapers } from '../src/core/tapers';
import { World } from '../src/core/world';
import { FootCamera } from '../src/render/foot/camera';
import { loadGraph, loadTile } from './util';

/** The figure hides when the camera is closer than 70 cm. That is for a corner between walls, not for a car behind you. */
test('the figure stays in the picture beside a parked car, upright and wide, with and without aim', async () => {
  const w = new World(); w.add(await loadTile('0_0', tapers(await loadGraph()))); const t = [...w.tiles.values()][0], hidden: string[] = [], all = { free: 0, car: 0 };
  for (const wide of [1.78, .46]) for (const aim of [0, 1]) for (let i = 0; i < t.edges.length; i += 23) {
    const e = t.edges[i], q = w.at(e, 1, e.len / 2, e.hw * .5); if (Math.abs(q.x - 500) > 450 || Math.abs(q.y - 500) > 450) continue;
    for (const car of [0, 1, 2]) { const far = car === 1 ? 1.7 : 3.1;  const camera = new THREE.PerspectiveCamera(52, wide, .1, 100), c = new FootCamera({ camera, world: w, ox: 0, oy: 0, p: (x: number, y: number, z: number, v = new THREE.Vector3()) => v.set(x, z, -y) } as never), p = { x: q.x, y: q.y, z: q.z, h: q.h, v: 0 }; c.reset(q.h); c.aim = aim; let seen = true;
      const b = car ? [{ x: q.x - Math.cos(q.h) * far, y: q.y - Math.sin(q.h) * far, z: q.z, h: q.h + (car === 1 ? Math.PI / 2 : 0), len: 4.6, wid: 1.8, high: 1.6 }] : [];
      for (let k = 0; k < 90; k++) seen = c.update(p, b, 1 / 30, { x: 0, y: 0 }); all[car ? 'car' : 'free']++; if (!seen) hidden.push(`${car ? 'car behind' : 'free'} ${wide} aim ${aim} at ${q.x.toFixed(0)}, ${q.y.toFixed(0)}`); }
  }
  expect(all.car).toBeGreaterThan(60); expect(hidden).toEqual([]);
}, 120000);
