import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Leap, type Over } from '../src/core/jump';
import { FootFigure, footFile, type Mover } from '../src/render/foot/figure';

const raw = readFileSync('public/assets/models/foot_clips.bin'), buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer, FILE = footFile(buf), HEAD = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, new DataView(buf).getUint32(0, true)))) as { rest: Record<'a' | 'b', [string, string | null, number, number, number][]> }, DT = 1 / 60;
/** The bones of a person who jumps or climbs, as in the game without the skin. */
function run(v: number, over: Over | null, body: 'a' | 'b' = 'a') {
  const root = new THREE.Group(), B: Record<string, THREE.Bone> = {}; for (const [n, p, x, y, z] of HEAD.rest[body]) { const o = B[n] = new THREE.Bone(); o.name = `${n}_${body}`; o.position.set(x, y, z); (p ? B[p] : root).add(o); }
  const spot = () => new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial()), grips: unknown[] = [], f = { p: { body, tall: 1 }, root, soles: [[spot(), B.footL], [spot(), B.footR]], clipOf: () => undefined, mover: null as ((dt: number) => void) | null, update(dt: number) { this.mover?.(dt); }, looks: false, grounded: true, reach: (_: string, g: unknown) => grips.push(g), dispose() {} };
  let steps = 0; const F = new FootFigure(f as never, FILE, (x, y, z, o) => { o.set(x, z, -y); }, () => 0), leap = new Leap(), m: Mover = { x: 0, y: 0, z: 0, h: 0, v, turn: 0, leap }; F.onStep = () => { steps++; }; const at = (n: string) => { root.updateWorldMatrix(true, true); return B[n].getWorldPosition(new THREE.Vector3()); }, frames: { t: number; lift: number; b: Record<string, number[]> }[] = [];
  const go = () => { const q = leap.way(DT); if (q) { m.x = q.x; m.z = q.z; } else m.x += v * DT; leap.fly(DT, 0); F.update(m, DT); }; for (let i = 0; i < 90; i++) go(); if (over) { over.x0 += m.x; over.x1 += m.x; } leap.start(over); for (let i = 0; i < 110; i++) { steps = i ? steps : 0; go(); frames.push({ t: i * DT, lift: leap.lift, b: Object.fromEntries(Object.keys(B).map(n => { const p = at(n); return [n, [p.x - m.x, p.y, -p.z]]; })) }); } return { frames, grips, F, steps: () => steps };
}
const foot = (f: { b: Record<string, number[]> }) => Math.min(f.b.footL[1], f.b.footR[1]), knee = (b: Record<string, number[]>, s: string) => { const v = (p: string, q: string) => new THREE.Vector3(...b[q] as [number, number, number]).sub(new THREE.Vector3(...b[p] as [number, number, number])); return v('leg' + s, 'shin' + s).angleTo(v('shin' + s, 'foot' + s)); };
describe('the body in a jump', () => {
  for (const [name, v, over] of [['stand', 0, null], ['run', 5, null], ['climb', 0, { x0: 0, y0: 0, z0: 0, x1: 1.5, y1: 0, z1: 0, top: .94, time: 1.05 }]] as [string, number, Over | null][]) for (const body of ['a', 'b'] as const) it(`${name}, body ${body}: the feet leave the ground and come back, nothing jerks`, () => {
    const { frames: q, grips } = run(v, over && { ...over }, body); if (process.env.LEAP_OUT && body === 'a') writeFileSync(`${process.env.LEAP_OUT}/${name}.json`, JSON.stringify({ q, parent: Object.fromEntries(HEAD.rest.a.map(b => [b[0], b[1]])) }));
    const rest = foot(q[109]), up = q.filter(f => f.lift > .3); expect(up.length).toBeGreaterThan(8); for (const f of up) expect(foot(f) - rest).toBeGreaterThan(f.lift - .06); expect(Math.abs(foot(q[109]) - foot(q[0]))).toBeLessThan(v ? .3 : .03);
    /* no bone moves faster than a body can */ for (let i = 1; i < q.length; i++) for (const n of ['hips', 'head', 'footL', 'footR', 'handL', 'handR', 'shinL', 'shinR']) expect(Math.hypot(...[0, 1, 2].map(k => q[i].b[n][k] - q[i - 1].b[n][k])) / DT, `${n} at ${q[i].t.toFixed(2)}`).toBeLessThan(v ? 14 : 8);
    /* it lands soft: the knees give way, and then it stands straight again */ if (!v) { const k = q.findIndex((f, i) => i > 10 && f.lift === 0); expect(Math.max(...q.slice(k, k + 14).map(f => knee(f.b, 'L')))).toBeGreaterThan(.5); expect(knee(q[109].b, 'L')).toBeLessThan(.35); } if (over) { expect(grips.some(Boolean)).toBe(true); expect(grips.at(-1)).toBe(null); }
  });
});
