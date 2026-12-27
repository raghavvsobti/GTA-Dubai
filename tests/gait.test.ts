import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FootFigure, footFile, type Mover } from '../src/render/foot/figure';
import { blend, GAITS } from '../src/render/foot/gait';
import { MORE, readGaits, wayOf, WAYS } from '../src/render/models/gaits';
import table from '../src/render/walkers.json';

const raw = readFileSync('public/assets/models/foot_clips.bin'), buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer, FILE = footFile(buf), HEAD = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, new DataView(buf).getUint32(0, true)))) as { rest: Record<'a' | 'b', [string, string | null, number, number, number][]> };
const part = (u: number) => u - Math.floor(u);
/** The bones of a person without skin, moved like in the game. */
function person(body: 'a' | 'b', ground = (_x: number, _y: number) => 0, tall = 1) {
  const root = new THREE.Group(), bones: Record<string, THREE.Bone> = {}; for (const [n, p, x, y, z] of HEAD.rest[body]) { const o = bones[n] = new THREE.Bone(); o.name = `${n}_${body}`; o.position.set(x, y, z); (p ? bones[p] : root).add(o); } root.scale.setScalar(tall);
  const spot = () => new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial()), f = { p: { body, tall }, root, soles: [[spot(), bones.footL], [spot(), bones.footR]], clipOf: () => undefined, mover: null as ((dt: number) => void) | null, update(dt: number) { this.mover?.(dt); }, looks: false, grounded: true, dispose() {} };
  const F = new FootFigure(f as never, FILE, (x, y, z, o) => { o.set(x, z, -y); }, (x, y) => ground(x, y)), m: Mover = { x: 0, y: 0, z: ground(0, 0), h: 0, v: 0, turn: 0 }, high = bones.toeL.position.z + .015, down = HEAD.rest[body].filter(b => ['hips', 'legL', 'shinL', 'footL'].includes(b[0])).reduce((n, b) => n - b[3], .004);
  /** Places of heel and ball in the world. */ const sole = (s: 'L' | 'R') => { root.updateWorldMatrix(true, true); return [-.055, high].map(z => bones['foot' + s].localToWorld(new THREE.Vector3(0, down, z))); };
  return { F, m, bones, sole, go(dt: number, v: number, turn = 0) { m.v = v; m.turn = turn; m.h += turn * dt; m.x += Math.cos(m.h) * v * dt; m.y += Math.sin(m.h) * v * dt; m.z = ground(m.x, m.y); F.update(m, dt); } };
}
/** How far a foot moves from where it came down until it leaves the ground, in metres, and how far the sole is from the ground then. */
function slide(p: ReturnType<typeof person>, seconds: number, v: (t: number) => number, turn: (t: number) => number = () => 0, ground = (_x: number, _y: number) => 0) {
  const out: number[] = [], gap: number[] = [], air: boolean[] = [], held: Record<string, { p: number; at: THREE.Vector3; most: number } | null> = { L: null, R: null }; const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) { p.go(dt, v(t), turn(t)); air.push(!p.F.feet.L.on && !p.F.feet.R.on); for (const s of ['L', 'R'] as const) { const q = p.F.feet[s], e = p.sole(s), h = held[s]; if (!q.on) { if (h) out.push(h.most); held[s] = null; continue; } if (!h || h.p !== q.p) held[s] = { p: q.p, at: e[q.p].clone(), most: h?.most ?? 0 }; else h.most = Math.max(h.most, Math.hypot(e[q.p].x - h.at.x, e[q.p].z - h.at.z)); if (q.down === 1) gap.push(Math.min(...e.map(k => k.y - ground(k.x, -k.z)))); } }
  return { out, gap, air: air.filter(Boolean).length / air.length };
}

describe('the gaits on the pavement', () => {
  const b = readFileSync('public/assets/models/walkers/gaits.bin'), g = readGaits(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, table.rows), N = table.bones.length, at = (row: number, bone: string, p: number[], c: number) => { const o = ((row - table.rows) * N + table.bones.indexOf(bone)) * 12 + c * 4, f = (i: number) => THREE.DataUtils.fromHalfFloat(g.rows[o + i]); return f(0) * p[0] + f(1) * p[1] + f(2) * p[2] + f(3); };
  it('seven ways for each body in a small file, the cycle ends where it began', () => { expect(b.length).toBeLessThan(60 * 1024); expect(g.rows.length).toBe(MORE * N * 12); expect(Object.keys(g.clips).sort()).toEqual(['a', 'b'].flatMap(k => WAYS.map(w => `${w}_${k}`)).sort()); for (const [, [r, n]] of Object.entries(g.clips)) for (const c of [0, 1, 2]) for (const q of ['head', 'footL', 'handR']) expect(at(r, q, [0, 1, 0], c)).toBeCloseTo(at(r + n, q, [0, 1, 0], c), 2); });
  it('the foot on the ground goes back as fast as the person goes on', () => { for (const [k, [r, n, way]] of Object.entries(g.clips)) { const rest = HEAD.rest[k.endsWith('_a') ? 'a' : 'b'], sum = (l: string[], i: number) => l.reduce((s, q) => s + (rest.find(e => e[0] === q)![i] as number), 0), foot = ['hips', 'legL', 'shinL', 'footL'], heel = [sum(foot, 2), .004, sum(foot, 4) - .055], ball = [heel[0], .004, sum(foot, 4) + rest.find(e => e[0] === 'toeL')![4] + .015], mv: number[] = [], low: number[] = []; for (let f = 1; f < n * .5; f++) { const p = at(r + f, 'footL', heel, 1) < at(r + f, 'footL', ball, 1) ? heel : ball; low.push(at(r + f, 'footL', p, 1)); mv.push((at(r + f + 1, 'footL', p, 0) - at(r + f, 'footL', p, 0)) * n / way); } mv.sort((x, y) => x - y); expect(mv[mv.length >> 1], k).toBeGreaterThan(-1.12); expect(mv[mv.length >> 1], k).toBeLessThan(-.88); expect(Math.max(...low.map(Math.abs)), k).toBeLessThan(.03); } });
  it('hands, age, clothes and hurry say how somebody walks', () => { expect(wayOf({ v: 1.2, bag: true }, false, false, 'stand', .5)).toBe('carry'); expect(wayOf({ v: 1.2 }, true, false, 'phone', .5)).toBe('call'); expect(wayOf({ v: 1.2 }, true, false, 'stand', .5)).toBe('gown'); expect(wayOf({ v: 1.6 }, false, false, 'stand', .5)).toBe('brisk'); expect(wayOf({ v: 1.2 }, false, true, 'stand', .5)).toBe('old'); expect(new Set(Array.from({ length: 40 }, (_, i) => wayOf({ v: .95 + i * .018 }, false, false, i % 5 ? 'stand' : 'text', part(i * .618)))).size).toBeGreaterThan(3); });
});

describe('the gait on foot', () => {
  for (const body of ['a', 'b'] as const) {
    it(`a foot on the ground stays where it is, body ${body}`, () => {
      for (const v of [.6, 1, 1.5, 2, 2.6, 3.5, 6]) { const p = person(body), s = slide(p, 6, () => v); expect(s.out.length, `steps at ${v}`).toBeGreaterThan(5); expect(Math.max(...s.out), `slide at ${v}`).toBeLessThan(.02); expect(Math.min(...s.gap), `under the ground at ${v}`).toBeGreaterThan(-.015); expect(Math.max(...s.gap), `over the ground at ${v}`).toBeLessThan(.02); if (v <= 2) expect(s.air).toBe(0); if (v >= 3.5) expect(s.air).toBeGreaterThan(.15); }
    });
    it(`also in a start, a stop and a curve, body ${body}`, () => { const s = slide(person(body), 14, t => Math.min(2, Math.max(0, t < 6 ? t * 3 : 2 - (t - 6) * 4)), t => t > 2 && t < 4 ? .7 : 0); expect(s.out.length).toBeGreaterThan(8); expect(Math.max(...s.out)).toBeLessThan(.02); });
  }
  it('and from a stand to a jog, to a run and back', () => { for (const b of ['a', 'b'] as const) for (const at of [0, .13, .29]) { const s = slide(person(b), 9, t => { const u = t - at; return u < 0 ? 0 : u < 2.4 ? Math.min(3.5, u * 4.2) : u < 6 ? Math.min(6, 3.5 + (u - 2.4) * 4.2) : Math.max(0, 6 - (u - 6) * 8); }); expect(s.out.length).toBeGreaterThan(12); expect(Math.max(...s.out), `${b} ${at}`).toBeLessThan(.02); } });
  it('the step grows with the speed and never jumps', () => {
    for (const b of ['a', 'b'] as const) { const g = GAITS.map(n => FILE.gait[b][n]); let was = blend(g, .02).way, w0 = [...blend(g, .02).w]; for (let v = .03; v < 7; v += .01) { const q = blend(g, v); expect(q.w.reduce((n, x) => n + x, 0)).toBeCloseTo(1, 6); expect(q.way).toBeGreaterThanOrEqual(was - 1e-9); expect(q.way - was).toBeLessThan(.045); q.w.forEach((x, i) => expect(Math.abs(x - w0[i])).toBeLessThan(.05)); was = q.way; w0 = [...q.w]; const steps = 2 * v / q.way; if (v > .5) expect(steps, `steps a second at ${v}`).toBeGreaterThan(1); expect(steps).toBeLessThan(3.6); } }
  });
  it('the feet keep a hand of space between their tracks', () => { for (const b of ['a', 'b'] as const) for (const v of [1.5, 3.5, 6]) { const p = person(b), at = new THREE.Vector3(); let near = 9; for (let i = 0; i < 400; i++) { p.go(1 / 60, v); if (i > 60) for (const [s, g] of [['L', 1], ['R', -1]] as const) if (p.F.feet[s].on) near = Math.min(near, g * -p.bones['foot' + s].getWorldPosition(at).z); } expect(near, `${b} at ${v}`).toBeGreaterThan(.055); } });
  it('up a kerb and up stairs both feet stand on the steps', () => { const g = (x: number) => x < 3 ? 0 : x < 6 ? .15 : .15 + Math.min(8, Math.ceil((x - 6) / .32)) * .16, p = person('a', g), s = slide(p, 9, () => 1.2, undefined, g); expect(Math.max(...s.out)).toBeLessThan(.03); expect(Math.min(...s.gap)).toBeGreaterThan(-.17); expect(p.bones.hips.getWorldPosition(new THREE.Vector3()).y).toBeGreaterThan(1.43 + .75); });
  it('turning on the spot goes in small steps and both feet come home', () => { const p = person('b'), s = slide(p, 5, () => 0, t => t < 1 ? 2.5 : 0); expect(s.out.length).toBeGreaterThan(3); for (const q of Object.values(p.F.feet)) { expect(q.on).toBe(true); expect(Math.hypot(q.ox, q.oy)).toBeLessThan(.07); expect(Math.abs(q.turn)).toBeLessThan(.45); } });
});
