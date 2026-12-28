/** Beside the fights: ramps, challenges on waste ground, the cash van and the notes of the fixer. */
import { describe, expect, test } from 'vitest';
import type { Agent } from '../src/core/traffic';
import type { World } from '../src/core/world';
import { free, out } from '../src/game/capers/lot';
import { CashVan, FIRST, halted, heap, LOAD, PACKS, type Roads } from '../src/game/gang/cashVan';
import { DARES, darePay, Dares, field, rows, wordsOf, type Yard } from '../src/game/gang/dares';
import { Fixer, GAP, LINES, NAME } from '../src/game/gang/fixer';
import { GOALS, Goals, goalsOf, type GoalId } from '../src/game/gang/goals';
import { flightPay, Jumps, RAMP, rise, slow } from '../src/game/gang/jumps';
import { fresh, readGang } from '../src/game/gang/save';
import { bare, JUMPS, PLOTS } from '../src/game/gang/sites';
import { Tiles } from './util';

const DT = 1 / 30, flat = () => { const tiles = new Map<string, unknown>(); for (let i = -20; i < 20; i++) for (let j = -25; j < 5; j++) tiles.set(`${i}_${j}`, { street: {}, sidewalks: [], medians: [], water: [], ox: 0, oy: 0 }); return { overlay: null, tiles, terrain: () => 0, edgesNear: () => [], buildingsNear: () => [], solids: { near: () => ({ n: 0, d: [] }), hit: () => false }, parked: { keepClear() {}, release() {} } } as unknown as World; };
const T3 = [0, 1, 2] as const;

describe('places', () => {
  test('no road, house, fence, tree or water of the map lies under the ramps and the plots', () => { const T = new Tiles(null); for (const [L, slope] of [...JUMPS.map(q => [q, 1.8] as const), ...PLOTS.map(q => [q, 2.8] as const)]) { const keys = new Set<string>(); for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const [x, y] = out(L, a * (L.l / 2 + 4), b * (L.w / 2 + 4)); keys.add(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`); } const w = T.world([...keys], true); expect(free(w, L, slope), `${L.x} ${L.y}`).not.toBeNull(); expect(bare(w, L), `${L.x} ${L.y}`).toBe(true); } }, 100000);
  test('one plot for each challenge, and boards and cars stand clear of each other', () => { expect(PLOTS).toHaveLength(DARES.length); for (const d of DARES) { const l = d.up ? field(d.up) : rows(d.need + 1); for (const [i, a] of l.entries()) { expect(Math.abs(a[0])).toBeLessThan(37); expect(Math.abs(a[1])).toBeLessThan(30); for (const b of l.slice(i + 1)) expect(Math.hypot(a[0] - b[0], a[1] - b[1]), d.id).toBeGreaterThan(4); } } });
});
describe('stunt jumps', () => {
  const L = JUMPS[0], fly = (j: Jumps, far: number, v = 20) => { let got = null; const C = Math.cos(L.h), S = Math.sin(L.h); for (let a = -30; a < far + 20; a += v * DT) { const x = L.x + C * a, y = L.y + S * a, r = j.step(DT, { x, y }, { x, y, z: 0, vx: v, heading: L.h, airborne: a > 8 && a < 8 + far }); if (r) got = r; } return got; };
  test('the ramp lies only where it is, and goes away', () => { const w = flat(), j = new Jumps(); j.begin(w); j.step(1, L, null); expect(j.id).toBe(0); expect(w.overlay!(L.x, L.y)).toBeCloseTo(.02 + rise(.5)); expect(w.overlay!(...out(L, 7.9, 0))).toBeGreaterThan(1.9); expect(w.overlay!(...out(L, 9, 0))).toBeNull(); expect(w.overlay!(...out(L, 0, RAMP.w))).toBeNull(); j.end(); expect(w.overlay).toBeNull(); });
  test('it keeps its hands off ground of somebody else', () => { const w = flat(), mine = () => 3; w.overlay = mine; const j = new Jumps(); j.begin(w); expect(j.step(1, L, null)).toBeNull(); expect(j.id).toBe(-1); j.end(); expect(w.overlay).toBe(mine); });
  test('a real flight counts with its length, a hop does not', () => { const j = new Jumps(); j.begin(flat()); const f = fly(j, 18)!; expect(f.ok).toBe(true); expect(f.id).toBe(0); expect(f.m).toBeGreaterThan(17); expect(f.m).toBeLessThan(21); expect(j.air).toBe(0); expect(fly(j, 5)?.ok ?? false).toBe(false); });
  test('off a kerb is no jump', () => { const j = new Jumps(); j.begin(flat()); let r = null; for (let i = 0; i < 90; i++) r = j.step(DT, { x: L.x + 60, y: L.y }, { x: L.x + 60 + i * .6, y: L.y, z: 0, vx: 18, heading: 0, airborne: i > 10 && i < 40 }) ?? r; expect(r).toBeNull(); });
  test('the picture is slow for a moment and never stops', () => { expect(slow(0)).toBe(1); expect(slow(.6)).toBeCloseTo(.35); for (let t = 0; t < 6; t += .01) expect(slow(t)).toBeGreaterThanOrEqual(.349); expect(slow(2)).toBe(1); let real = 0; for (let t = 0; t < 2; t += .01) real += .01 / slow(t); expect(real).toBeLessThan(6); });
  test('the first flight pays, the same one again little', () => { expect(flightPay(20, true)).toBeGreaterThan(5 * flightPay(20, false)); expect(flightPay(30, true)).toBeGreaterThan(flightPay(12, true)); });
});
describe('challenges', () => {
  const bed = () => { const state = new Map<Agent, 'whole' | 'burns' | 'blown'>(), gone: Agent[] = []; let id = 0; const y: Yard = { world: flat(), park: (x, Y) => { const a = { id: id++, x, y: Y } as unknown as Agent; state.set(a, 'whole'); return a; }, away: a => { gone.push(a); }, state: a => state.get(a)! }; return { d: new Dares(y, () => .37), state, gone }; };
  const start = (i: number) => { const b = bed(), L = PLOTS[i]; b.d.step(1, L, null); expect(b.d.at).toBe(i); expect(b.d.begin()!.id).toBe(DARES[i].id); return { ...b, L }; };
  test('all boards down in time wins', () => { const { d, L } = start(0); expect(d.boards).toHaveLength(12); for (const b of [...d.boards]) { d.hit(b); d.hit(b); } expect(d.run!.n).toBe(12); d.step(DT, L, null); expect(d.run).toBeNull(); expect(d.events.at(-1)).toMatchObject({ t: 'end', won: true }); });
  test('time or a walk away ends it', () => { const a = start(0); for (let i = 0; i < 51 * 30; i++) a.d.step(DT, a.L, null); expect(a.d.events.at(-1)).toMatchObject({ t: 'end', won: false }); const b = start(0); b.d.step(DT, { x: b.L.x + 200, y: b.L.y }, null); expect(b.d.run).toBeNull(); });
  test('burning cars count for the grill, only blown ones for the parking', () => { for (const [i, need] of [[1, 'burns'], [2, 'blown']] as const) { const { d, state, L, gone } = start(i); for (const a of state.keys()) state.set(a, 'burns'); d.step(DT, L, null); expect(d.run === null).toBe(need === 'burns'); if (need === 'blown') { for (const a of state.keys()) state.set(a, 'blown'); d.step(DT, L, null); expect(d.run).toBeNull(); } d.clear(); expect(gone).toHaveLength(6); } });
  test('boards come back in the cleaning, and never on each other', () => { const { d, L } = start(3); for (let n = 0; n < 24; n++) { const b = d.boards.find(q => !q.down)!; expect(b).toBeDefined(); d.hit(b); for (let i = 0; i < 30 && d.run; i++) d.step(DT, L, null); } expect(d.events.at(-1)).toMatchObject({ won: true }); });
  test('a car knocks boards, a standing one does not', () => { const { d, L } = start(4), b = d.boards[0], car = { x: b.x, y: b.y, heading: 0, v: 0, len: 4.6, wid: 1.8 }; d.step(DT, L, car); expect(b.down).toBe(false); car.v = 8; d.step(DT, L, car); expect(b.down).toBe(true); });
  test('targets are boards and empty cars, never people', () => { for (const d of DARES) expect(d.task.en).toMatch(/boards|empty cars/i); });
  test('a second win pays a fifth', () => { for (const d of DARES) expect(darePay(d, false)).toBe(d.pay / 5); });
});
describe('the cash van', () => {
  const bed = () => { const l: Agent[] = []; let body: ReturnType<Roads['body']> = null, on = true; const r: Roads = { send: at => { const a = { ...at, z: 0, h: 0 } as unknown as Agent; l.push(a); return a; }, lead() {}, body: () => body, on: () => on }; return { v: new CashVan(r, () => .5), l, crash: (hurt: number, v: number, driver = true) => { body = { driver, hurt, burn: { t: -1, blown: -1 }, b: { vx: v, vy: 0 } } as never; }, lose: () => { on = false; } }; }, me = { x: 0, y: 0 };
  const run = (v: CashVan, s: number, quiet = true) => { for (let t = 0; t < s; t += DT) v.step(DT, me, quiet); };
  test('comes after a while, never into a chase', () => { const { v, l } = bed(); run(v, FIRST + 20, false); expect(l).toHaveLength(0); run(v, 1); expect(l).toHaveLength(1); });
  test('opens once, when it has had enough and stands', () => { const { v, crash } = bed(); run(v, FIRST + 1); v.events.length = 0; crash(.05, 0); run(v, 2); expect(v.events).toHaveLength(0); crash(.6, 9); run(v, 1); expect(v.events).toHaveLength(0); crash(.6, 0); run(v, 5); expect(v.events.filter(e => e.t === 'open')).toHaveLength(1); });
  test('one that is gone pays nothing; one you take opens', () => { const a = bed(); run(a.v, FIRST + 1); a.lose(); run(a.v, 1); expect(a.v.events.some(e => e.t === 'open')).toBe(false); const b = bed(); run(b.v, FIRST + 1); b.v.taken({} as Agent); expect(b.v.a).not.toBeNull(); b.v.taken(b.l[0]); expect(b.v.events.at(-1)!.t).toBe('open'); });
  test('a fire that burns stops it, a blast at once', () => { const q = (t: number, blown: number, vx: number) => halted({ driver: true, hurt: 0, burn: { t, blown }, b: { vx, vy: 0 } }); expect(q(1, -1, 0)).toBe(true); expect(q(1, -1, 9)).toBe(false); expect(q(1, 2, 9)).toBe(true); expect(q(-1, -1, 0)).toBe(false); });
  test('five bundles behind the doors', () => { const l = heap(0, 0, 0, 6); expect(l).toHaveLength(PACKS); expect(LOAD / PACKS).toBe(1000); for (const p of l) expect(p.x).toBeLessThan(-2); });
});
describe('the fixer', () => {
  test('every line in three languages, no em dash, short enough for the screen', () => { for (const [k, l] of Object.entries(LINES)) for (const q of l) { expect(q).toHaveLength(3); for (const i of T3) { expect(q[i], k).not.toMatch(/[—–]|^$/); expect(q[i].length, q[i]).toBeLessThan(110); expect((q[i].match(/\{\w+\}/g) ?? []).sort()).toEqual((q[0].match(/\{\w+\}/g) ?? []).sort()); } expect(q[1]).toMatch(/[\u0600-\u06ff]/); expect(q[2]).toMatch(/[\u0900-\u097f]/); } });
  test('quiet in a chase, never two at once, old news is dropped', () => { const f = new Fixer(() => 0), hear = (s: number, calm: boolean) => { const l: string[] = []; for (let t = 0; t < s; t += DT) { const q = f.step(DT, calm, 'en'); if (q) l.push(q); } return l; }; f.tell('hello'); expect(hear(20, false)).toEqual([]); const a = hear(2, true); expect(a).toHaveLength(1); expect(a[0].startsWith(`${NAME[0]}: `)).toBe(true); f.tell('won'); f.tell('lost'); expect(hear(GAP - 2, true)).toHaveLength(0); expect(hear(3, true)).toHaveLength(1); f.tell('van', { n: 'Deira' }); expect(hear(60, false)).toEqual([]); expect(hear(30, true)).toEqual([]); });
  test('names the place and says something else next time', () => { const f = new Fixer(() => 0), one = () => { f.tell('van', { n: 'Deira' }); let s = null; while (!s) s = f.step(DT, true, 'en'); return s; }; const a = one(), b = one(); expect(a).toContain('Deira'); expect(b).not.toBe(a); });
});
describe('goals and the saved game', () => {
  const day = (g: GoalId) => { for (let d = 1; ; d++) if (goalsOf(d).includes(g)) return d; };
  test('every goal has its day', () => { for (const g of Object.keys(GOALS) as GoalId[]) expect(day(g)).toBeGreaterThan(0); });
  test('new ones are fed by jumps, the van, a win and two wheels', () => { const at = (g: GoalId) => new Goals(day(g)); const j = at('jumps'); expect(j.feed({ t: 'jump', m: 10 }, 0)).not.toContain('jumps'); expect(j.feed({ t: 'jump', m: 10 }, 1)).toContain('jumps'); expect(at('long').feed({ t: 'jump', m: 19.9 }, 0)).not.toContain('long'); expect(at('long').feed({ t: 'jump', m: 20.4 }, 0)).toContain('long'); expect(at('haul').feed({ t: 'haul' }, 0)).toContain('haul'); expect(at('dare').feed({ t: 'dare' }, 0)).toContain('dare'); });
  test('ramps and wins come back, nonsense does not', () => { const s = { ...fresh(), jumps: [0, 3], dares: ['boards' as const] }; expect(readGang(JSON.parse(JSON.stringify(s)))).toEqual(s); const b = readGang({ jumps: [1, 1, 99, -1, 'x', 1.5], dares: ['nope', 'valet', '__proto__'] }); expect(b.jumps).toEqual([1]); expect(b.dares).toEqual(['valet']); });
  test('words fill in', () => { for (const d of DARES) for (const l of ['en', 'ar', 'hi'] as const) expect(wordsOf(d, l)).not.toMatch(/[{}—–]/); });
});
