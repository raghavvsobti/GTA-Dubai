import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { aside } from '../src/core/aside';
import { decodeFronts, Fronts, type FrontRow } from '../src/core/fronts';
import { Falls } from '../src/core/knock';
import { Walkers, type Ped } from '../src/core/walkers';
import { World } from '../src/core/world';
import { clipOf, FINE, gaze } from '../src/render/models/pedsFine';
import { choose, CLIPS, MORE_FIRST, PEOPLE, WALKERS } from '../src/render/models/peds';
import { loadTile } from './util';

/** The shops of a tile, as the worker of the game reads them. */
const shops = (k: string) => { const f = `public/world/shops/${k}.json.gz`; return existsSync(f) ? new Fronts(decodeFronts(JSON.parse(gunzipSync(readFileSync(f)).toString()) as FrontRow[])) : undefined; };
async function street(x: number, y: number, kids: boolean, seconds: number) {
  const w = new World(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) await loadTile(`${Math.floor(x / 1000) + i}_${Math.floor(y / 1000) + j}`).then(t => { t.fronts = shops(t.key); w.add(t); }).catch(() => {});
  let seed = 7; const k = new Walkers(w, () => (seed = (seed * 16807) % 2147483647) / 2147483647), seen = new Set<Ped>(); k.families = kids; let kin = 0, wait = 0, n = 0; const apart: number[] = [];
  for (let i = 0; i < seconds * 10; i++) { k.step(.1, { x, y, h: 0 }, 70, !i, { clear: () => true }); for (const q of k.peds) seen.add(q); if (i % 10) continue; n += k.peds.length; for (const q of k.peds) { if (q.kin) kin++; if (q.kid && q.mate) apart.push(Math.hypot(q.x - q.mate.x, q.y - q.mate.y)); if (q.still > 1e8 && [...w.tiles.values()].some(t => t.bus.some(b => Math.hypot(t.ox + b.x - q.x, t.oy + b.y - q.y) < 8))) wait++; } }
  return { all: [...seen], kin: kin / n, wait: wait / seconds, apart };
}
describe('small scenes in the street', () => {
  it.each([['Al Karama', 460, 330], ['Deira', -240, 2700]] as const)('%s: bags from the shops, people at the stop, families who stay together', async (_, x, y) => {
    const s = await street(x, y, true, 200), kids = s.all.filter(q => q.kid); expect(kids.length).toBeGreaterThan(0); expect(s.kin).toBeLessThan(.3); expect(s.all.filter(q => q.bag).length / s.all.length).toBeGreaterThan(.08);
    for (const q of kids) expect(q.kin).toBe(true); const l = s.apart.sort((a, b) => a - b); expect(l[Math.floor(l.length * .9)]).toBeLessThan(1.6);
  }, 60000);
  it('somebody waits at a stop', async () => { const s = await street(-1500, 1500, true, 200); expect(s.wait).toBeGreaterThan(.2); }, 60000);
  it('no children where there is no figure of a child', async () => { const s = await street(460, 330, false, 60); expect(s.all.some(q => q.kid || q.kin)).toBe(false); }, 60000);
  it('no car knocks a child or its parents over: it stops before them', () => {
    const q = { x: 6, y: 0, z: 0, h: 0, phase: 0, kin: true, kid: true, v: 1 } as Ped, f = new Falls(), c = { x: 0, y: 0, z: 0, heading: 0, vx: 12, vy: 0, yaw: 0, spec: { length: 4.6, width: 1.8 } } as never as Parameters<typeof aside>[1];
    let hit = 0; for (let i = 0; i < 60; i++) { c.x += c.vx / 60; aside([q], c, 1 / 60, { hit: p => { const r = f.hit(p, c); if (r) hit++; return r; }, jump: p => f.startle(p, 0) }); } expect(hit).toBe(0); expect(q.down).toBeFalsy(); expect(f.busy).toBe(false); expect(q.x - c.x > 2.3 + .36 - .01 || Math.abs(q.y - c.y) > .9 + .36 - .01).toBe(true);
  });
});
describe('people of the high settings', () => {
  it('are more, with children among them, each with a clip for all they do', () => { expect(PEOPLE.length).toBeGreaterThan(WALKERS + 10); expect(PEOPLE.some(p => p[2] === 'c')).toBe(true); for (const b of 'abc') for (const c of ['walk', 'stand', 'look', 'talk', 'listen', 'phone', 'text', 'sit']) { if (c === 'walk' && b !== 'c') continue; for (const u of [0, .3, .6, .99]) { const [at, n, s] = clipOf(c, b, u, CLIPS, MORE_FIRST); expect(at, c + b).toBeGreaterThanOrEqual(0); expect(at + n).toBeLessThan(MORE_FIRST + FINE.rows); expect(s).toBeGreaterThan(.5); } } });
  it('close to each other wear different clothes, not only another head', () => {
    let k = 0, same = 0; for (let g = 0; g < 200; g++) { const list = Array.from({ length: 5 }, (_, i) => ({ x: i * 1.5, y: 0, id: i })), has = new Map<unknown, number>(); for (const p of list) has.set(p, choose(p as never, list as never, q => has.get(q), false, () => ++k, true)[1]); same += 5 - new Set([...has.values()].map(v => PEOPLE[v][1])).size; }
    expect(same).toBeLessThan(5);
  });
  it('turn the head to you when you are near, never further than a neck goes, and look away again', () => { const n = { yaw: 0, pitch: 0 }, p = { x: 0, y: 0, z: 0, h: 0 }; let most = 0, on = 0; for (let i = 0; i < 1200; i++) { gaze(n, p, { x: 3, y: 2, z: 1.6 }, i / 30, 1 / 30, .2); most = Math.max(most, Math.abs(n.yaw)); if (Math.abs(n.yaw - Math.atan2(2, 3)) < .1) on++; } expect(on / 1200).toBeGreaterThan(.3); expect(on / 1200).toBeLessThan(.95); expect(most).toBeLessThan(1.1); for (let i = 0; i < 90; i++) gaze(n, p, { x: -3, y: 0, z: 1.6 }, i / 30, 1 / 30, .2); expect(Math.abs(n.yaw)).toBeLessThan(.35); });
});
