/** The walk and the run at pictures of uneven length, 12 to 22 ms: the figure does not shake against the city, the hips do not hop, a foot on the ground lies still, a knee does not snap. */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FootCamera } from '../src/render/foot/camera';
import { FootFigure, footFile } from '../src/render/foot/figure';
import { GAITS, PULL } from '../src/render/foot/gait';

const raw = readFileSync('public/assets/models/foot_clips.bin'), buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer, FILE = footFile(buf), HEAD = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, new DataView(buf).getUint32(0, true)))) as { rest: Record<'a' | 'b', [string, string | null, number, number, number][]> };
const uneven = () => { let s = 7; return () => .012 + .010 * ((s = (s * 16807) % 2147483647) / 2147483647); };
function bones(body: 'a' | 'b') { const root = new THREE.Group(), B: Record<string, THREE.Bone> = {}; for (const [n, p, x, y, z] of HEAD.rest[body]) { const o = B[n] = new THREE.Bone(); o.name = `${n}_${body}`; o.position.set(x, y, z); (p ? B[p] : root).add(o); } return { root, B, at: (n: string) => B[n].getWorldPosition(new THREE.Vector3()) }; }
function figure(body: 'a' | 'b') {
  const { root, B, at } = bones(body), spot = () => new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial()), f = { p: { body, tall: 1 }, root, soles: [[spot(), B.footL], [spot(), B.footR]], clipOf: () => undefined, mover: null as ((dt: number) => void) | null, update(dt: number) { this.mover?.(dt); }, looks: false, grounded: true, reach() {}, dispose() {} };
  return { root, at, F: new FootFigure(f as never, FILE, (x, y, z, o) => { o.set(x, z, -y); }, () => 0) };
}
function run(body: 'a' | 'b', top: number, sec: number) {
  const { root, at, F } = figure(body), m = { x: 0, y: 0, z: 0, h: 0, v: 0, turn: 0 }, next = uneven(), knee = (s: string) => at('shin' + s).sub(at('leg' + s)).angleTo(at('foot' + s).sub(at('shin' + s))) * 180 / Math.PI;
  const o = { hop: 0, slide: 0, snap: 0 }; let was: { hip: number; feet: { on: boolean; p: THREE.Vector3[] }[]; knee: number[] } | null = null;
  for (let t = 0; t < sec;) { const dt = next(); t += dt; m.v = Math.min(top, m.v + 4.2 * dt); m.x += m.v * dt; F.update(m, dt); root.updateWorldMatrix(true, true); const now = { hip: at('hips').y, feet: (['L', 'R'] as const).map(s => ({ on: F.feet[s].on, p: [at('foot' + s), at('toe' + s)] })), knee: ['L', 'R'].map(knee) };
    if (was && t > .1) { o.hop = Math.max(o.hop, Math.abs(now.hip - was.hip) / dt); for (const i of [0, 1]) { if (was.feet[i].on && now.feet[i].on) o.slide = Math.max(o.slide, Math.min(...[0, 1].map(k => Math.hypot(now.feet[i].p[k].x - was!.feet[i].p[k].x, now.feet[i].p[k].z - was!.feet[i].p[k].z)))); o.snap = Math.max(o.snap, Math.abs(now.knee[i] - was.knee[i]) / dt); } } was = now; } return o;
}
describe('on foot at uneven pictures', () => {
  for (const [name, v] of [['walk', 1.5], ['fast walk', 2], ['jog', 3.5], ['run', 6]] as const) it(`${name}: figure and city keep their distance, 1 mm a picture at most`, () => {
    const w = { solids: { hit: () => false, inside: () => false }, surface: () => ({ z: 0 }) }, camera = new THREE.PerspectiveCamera(52, 1.6), c = new FootCamera({ camera, world: w, p: (x: number, y: number, z: number, o: THREE.Vector3) => o.set(x, z, -y) } as never), m = { x: 0, y: 0, z: 0, h: 0, v }, next = uneven(); c.reset(0); let was = NaN, most = 0;
    for (let t = 0; t < 9;) { const dt = next(); t += dt; m.x += v * dt; c.update(m, [], dt, { x: 0, y: 0 }); const d = m.x - camera.position.x; if (t > 4) most = Math.max(most, Math.abs(d - was)); was = d; } expect(most).toBeLessThan(.001);
  });
  for (const body of ['a', 'b'] as const) for (const [name, v] of [['walk', 1.5], ['fast walk', 2], ['jog', 3.5], ['run', 6]] as const) it(`${name}, body ${body}: soft hips, quiet feet, no knee that snaps`, () => { const q = run(body, v, 7); expect(q.hop, 'hips m/s').toBeLessThan(v > 2 ? 1.5 : .8); expect(q.slide, 'foot on the ground, m a picture').toBeLessThan(v > 2 ? .025 : .02); expect(q.snap, 'knee, degrees a second').toBeLessThan(v > 2 ? 1700 : 900); });
  it('a stop from the run ends upright with both feet at home, whatever step it came from', () => { for (let n = 0; n < 12; n += 2) { const { root, at, F } = figure('a'), m = { x: 0, y: 0, z: 0, h: 0, v: 0, turn: 0 }, N = 200 + n * 3, dt = 1 / 60; for (let i = 0; i < N + 90; i++) { m.v = i < N ? Math.min(6, m.v + 4.2 * dt) : Math.max(0, m.v - 9.5 * dt); m.x += m.v * dt; F.update(m, dt); } root.updateWorldMatrix(true, true); for (const s of ['footL', 'footR', 'hips', 'head']) expect(Math.abs(at(s).x - m.x), `${s}, stop ${n}`).toBeLessThan(.08); expect(at('hips').y).toBeGreaterThan(.88); } });
  it('the pull of each gait is what the foot does in the clip', () => { for (const body of ['a', 'b'] as const) { const { root, at } = bones(body), mix = new THREE.AnimationMixer(root); GAITS.forEach((g, i) => { const c = FILE.clips[body].get(g)!, a = mix.clipAction(c); mix.stopAllAction(); a.reset().play(); a.setEffectiveWeight(1); const z = (u: number) => { a.time = u * c.duration; mix.update(0); root.updateWorldMatrix(true, true); return at('toeL').z; }, u0 = .09, u1 = FILE.gait[body][g].off - .09; expect(Math.abs((z(u0) - z(u1)) / (u1 - u0) / PULL[body][i] - 1), `${g} ${body}`).toBeLessThan(.08); }); } });
});
