import { cheats } from '../src/game/cheats/store';
import { beforeAll, describe, expect, test } from 'vitest';
import { exitAt } from '../src/core/door';
import { MODELS } from '../src/core/models';
import { Person } from '../src/core/person';
import { Drive } from '../src/game/drive';
import type { OnFoot } from '../src/game/foot/onFoot';
import type { Input } from '../src/game/input';
import { Gang, type GangHost } from '../src/game/gang/mode';
import { gangTexts } from '../src/game/gang/text';
import { Officer } from '../src/game/police/foot';
import { Police } from '../src/game/police/police';
import { loadGraph, loadWorld } from './util';

const store = new Map<string, string>(); Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } } });
let d: Drive, g: Gang, p: Person; const foot = { on: true, person: null as Person | null, get spot() { return foot.on && foot.person ? { x: foot.person.x, y: foot.person.y, heading: foot.person.h } : null; }, coming: false, woke: null as unknown, wake(at: unknown) { foot.woke = at; }, jump() {} }, said: string[] = [], cars: string[] = [], hospital = { x: 0, y: 0, kind: 'hospital' };
const host = (): GangHost => ({ drive: () => d, foot: () => foot as unknown as OnFoot, lang: () => 'en', input: () => ({ kind: 'keyboard', byPad: false }) as Input, playing: () => true, day: () => 3, places: k => k.length === 1 && k[0] === 'hospital' ? [hospital] : [], note: t => { said.push(t); }, key: () => 'Enter', go: async () => {}, car: async (id, c) => { cars.push(id + c); }, colour: () => '#123456', body() {}, bare() {}, extra() {}, eye: () => null, burst() {}, district: () => 'Al Karama', cockpit: () => false, bus: () => null, bump() {}, shake() {}, blink() {}, picture: () => null });
const run = (s: number) => { for (let i = 0; i < s * 30; i++) { d.watch(1 / 30, foot.on ? p : null); g.frame(1 / 30, true); } };
beforeAll(async () => { const w = await loadWorld(['0_0', '0_1', '1_0', '1_1', '-1_0', '0_-1', '-1_-1', '1_-1']), graph = await loadGraph(); d = new Drive({ world: w, graph, car: 'corolla', mode: 'explore', mission: null, route: null, dest: null, density: 'normal', seed: 5, police: { calm: false, stations: [] } }); d.placeAt(graph.snap(300, 300)!); d.fill(); for (let i = 0; i < 60; i++) d.traffic.step(1 / 30, d.player()); p = foot.person = new Person(w); const q = exitAt(p, { x: d.car.x, y: d.car.y, z: d.car.z, h: d.car.heading, len: 4.6, wid: 1.8, v: 0 }, []); if (typeof q === 'string') throw new Error(q); p.place(q.x, q.y, q.z, q.h); hospital.x = d.car.x + 400; hospital.y = d.car.y; g = new Gang(host()); g.begin(d, 'corolla', '#aa0000'); }, 60000);

describe('Gangster mode in a drive', () => {
  test('three officers, not one, and the drive knows the mode', () => { expect(d.gang).toBe(g); expect(d.police!.grip).toBe(3); expect(g.view.on).toBe(true); });
  test('blows bring somebody down, the notes fall, and walking over them fills the wallet', () => {
    const q = d.traffic.peds.find(q => !q.kid && !q.kin && !q.seat)!; expect(q).toBeTruthy(); q.x = p.x + Math.cos(p.h) * .9; q.y = p.y + Math.sin(p.h) * .9; q.z = p.z; const o = d.traffic.peds.find(o => o !== q && !o.kid && !o.kin && !o.seat)!; o.x = p.x + 9; o.y = p.y; o.z = p.z; /* somebody sees it */ const before = g.save.cash; for (let i = 0; i < 60 && g.brawl!.of(q)?.state !== 'out'; i++) { const c = g.brawl!.of(q); if (c && c.state !== 'hit') { q.x = p.x + Math.cos(p.h) * .9; q.y = p.y + Math.sin(p.h) * .9; } g.punch(); run(.25); g.brawl!.health.full(); }
    expect(g.brawl!.of(q)?.state).toBe('out'); expect(g.brawl!.notes.length).toBe(1); const n = g.brawl!.notes[0]; run(.8); p.x = n.x; p.y = n.y; run(.2); expect(g.save.cash).toBe(before + n.n); expect(g.view.pops.some(o => o.kind === 'cash')).toBe(true); run(.1); expect(g.view.cash).toBe(g.save.cash); expect(JSON.parse(store.get('dd.gang.v1')!).cash).toBe(g.save.cash);
  });
  test('somebody down brings level 2', () => { const H = d.police!.heat; expect(H.state).not.toBe('none'); run(14); expect(H.level).toBeGreaterThanOrEqual(2); });
  test('a car with a driver: he comes out, the car keeps its number, the police hears of it', () => {
    d.police!.quit(); g.brawl!.clear(); g.brawl!.health.full(); const a = d.traffic.agents.find(a => a.id > 0 && !a.rear && !a.tow && !['motorcycle', 'delivery', 'cyclist', 'trailer', 'police'].includes(a.kind) && a.v < 9)!; a.v = 0; const len = d.traffic.peds.length; p.x = a.x - Math.sin(a.h) * (a.wid / 2 + .6); p.y = a.y + Math.cos(a.h) * (a.wid / 2 + .6); p.z = a.z; p.h = a.h - Math.PI / 2; const t = g.pick(p)!; expect(t.agent).toBe(a);
    expect(g.hold(t)).toBe(true); expect(g.open(t, p)).toBeGreaterThan(.5); expect(d.traffic.peds.length).toBe(len + 1); expect(d.police!.heat.state).not.toBe('none'); run(.5); expect(g.take(t)).toBe(true); expect(g.worn.model).toBe(a.model); expect(d.traffic.agents.includes(a)).toBe(false); expect(cars.at(-1)).toContain('#123456'); expect(d.traffic.agents.some(o => o.id < 0 && MODELS[o.model].id === 'corolla' && o.rgb === '#aa0000')).toBe(true); expect(g.save.cars).toBe(1);
  });
  test('a taxi keeps the body of the street, a private car gets the full one', async () => {
    const seen: boolean[] = [], h = host(); h.bare = on => { seen.push(on); }; const dress = async (id: string) => { const m = new Gang(h); m.begin(d, 'corolla', '#aa0000'); m.worn = { model: MODELS.findIndex(q => q.id === id), id: 7 }; (m as unknown as { dress(): void }).dress(); await new Promise(r => setTimeout(r)); m.frame(1 / 30, true); m.end(); return seen.at(-2); };
    expect(await dress('taxi_camry')).toBe(true); expect(await dress('bus_city')).toBe(true); expect(await dress('gclass')).toBe(false); g.begin(d, 'corolla', '#aa0000');
  });
  test('without strength you wake up at the hospital, a tenth poorer and with no heat', () => { g.save.cash = 1000; foot.on = true; g.brawl!.health.v = 1; g.knocked(); run(1); expect(foot.woke).toBeTruthy(); expect(g.save.cash).toBe(900); expect(d.police!.heat.level).toBe(0); expect(g.view.dark).toBe(1); run(3); expect(g.view.dark).toBe(0); expect(g.view.health).toBe(100); });
  test('a shot out of a vehicle, while the key is held', () => { foot.on = false; d.police!.quit(); const A = g.guns!.arms; A.add('karak'); A.take('karak'); run(.1); const n = A.left('karak'); (g as unknown as { fire0: { key: boolean } }).fire0.key = true; run(.4); (g as unknown as { fire0: { key: boolean } }).fire0.key = false; expect(A.left('karak')).toBe(n - 1); foot.on = true; run(.1); d.police!.quit(); });
  test('the player on foot has no road and never turns into a wreck', () => { d.watch(1 / 30, p); expect(d.traffic.guests.body.x).toBeDefined(); expect(d.wrecks.loose(d.traffic.guests.body)).toBeNull(); });
  test('caught: the fine comes out of this wallet and never goes below nothing', () => { g.save.cash = 150; expect(g.police({ what: 'caught', level: 3 })).toBe(150); expect(g.save.cash).toBe(0); });
  test('the end leaves nothing behind in the drive', () => { g.end(); expect(d.gang).toBeNull(); expect(g.view.on).toBe(false); });
  test('every text has three languages and no long dash', () => { for (const t of gangTexts()) { expect(t.length).toBe(3); for (const s of t) { expect(s.length).toBeGreaterThan(0); expect(s).not.toMatch(/[\u2013\u2014]/); } expect(new Set(t[0].match(/\{\w+\}/g) ?? [])).toEqual(new Set(t[1].match(/\{\w+\}/g) ?? [])); expect(new Set(t[0].match(/\{\w+\}/g) ?? [])).toEqual(new Set(t[2].match(/\{\w+\}/g) ?? [])); } });
});
describe('the police of this mode', () => {
  test('an officer without strength stands still, and one who is out never catches', () => { const o = new Officer(1, { x: 0, y: 0, h: 0, hw: 1 } as never, 5, 5, 0, 0); o.dazed = .5; expect(o.step(d.o.world, .1, 9, 9, {} as never, true)).toBe(false); expect(o.x).toBe(5); o.out = true; o.dazed = 1e9; o.step(d.o.world, .1, 9, 9, {} as never, true); expect(o.v).toBe(0); expect(Police.prototype.want).toBeTypeOf('function'); });
});

test('the letters of a code are no keys of the fight, but a key let go is let go', () => {
  const m = new Gang(host()) as unknown as { on: boolean; onKey(e: unknown): void; fire0: { key: boolean }; press(): void; begin(...a: unknown[]): void; end(): void }; m.begin(d, 'corolla', '#aa0000'); let taken = 0; m.press = () => {}; const key = (type: string) => m.onKey({ type, code: 'KeyF', key: 'f', target: null, repeat: false, preventDefault() {}, stopImmediatePropagation() { taken++; } });
  try { key('keydown'); expect(m.fire0.key).toBe(true); expect(taken).toBe(1); cheats.state.patch({ line: true }); key('keyup'); expect(m.fire0.key).toBe(false); key('keydown'); expect(m.fire0.key).toBe(false); expect(taken).toBe(1); } finally { cheats.state.patch({ line: false }); m.end(); }
});
