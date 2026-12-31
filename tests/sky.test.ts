import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { mergeProfiles } from '../server/merge';
import { checkMission } from '../server/content';
import type { Weather } from '../src/game/api';
import { dict, languages } from '../src/ui/i18n';
import { SPECS, Vehicle } from '../src/core/vehicle';
import type { World } from '../src/core/world';
import { skyState } from '../src/render/sky';
import { townLight } from '../src/render/town';
import { buildCar } from '../src/render/models/vehicles';
import { newProfile, readProfile, readSkyWish } from '../src/game/save';
import { DAY, hourAt, NIGHT, nextHour, readSky, RISE, ROUND, seedOf, SET, START } from '../src/game/sky/clock';
import { WorldSky, type SkyWish } from '../src/game/sky/live';
import { badSight, fairSky, isDawn, KINDS, LampSensor, LONG, mixed, ownSky, plan, rainy, SHORT, spellAt, steady, steadyWet, trafficAir, weatherAt, wetAt, wetKind, wetStep } from '../src/game/sky/weather';

const SEEDS = Array.from({ length: 24 }, (_, i) => seedOf(`player-${i}`)), DAYS = 40, AUTO: SkyWish = { weather: 'auto', time: 16.5, timeFlow: true };
const all = (f: (seed: number, day: number) => void) => { for (const s of SEEDS) for (let d = 0; d < DAYS; d++) f(s, d); };

describe('the world clock', () => {
  test('two hours from sunrise to sunset, one hour for the night', () => {
    expect(DAY).toBe(2 * 3600); expect(NIGHT).toBe(3600); expect(hourAt(0)).toBeCloseTo(RISE); expect(hourAt(DAY)).toBeCloseTo(SET); expect(hourAt(ROUND)).toBeCloseTo(RISE);
    let light = 0, dark = 0; for (let t = 0; t < ROUND; t++) { const h = hourAt(t); if (h >= RISE && h < SET) light++; else dark++; } expect(light).toBe(7200); expect(dark).toBe(3600);
  });
  test('the hour runs on without a jump, through midnight as well', () => { for (let t = 0; t < 2 * ROUND; t += 7) { const d = (hourAt(t + 7) - hourAt(t) + 24) % 24; expect(d).toBeGreaterThan(0); expect(d).toBeLessThan(.03); } });
  test('the next moment with an hour is found', () => { for (const h of [0, 3, 6.35, 9, 12, 18.35, 18.4, 23.9]) for (const t of [0, 5000, 9000, 123456]) { const n = nextHour(t, h); expect(n).toBeGreaterThanOrEqual(t); expect(n - t).toBeLessThan(ROUND); expect(Math.abs(hourAt(n + .001) - h)).toBeLessThan(.01); } });
  test('a new game begins on a bright morning', () => { expect(hourAt(START)).toBeCloseTo(8.5); });
  test('it stands still with dt 0 and during a fixed sky', () => {
    const w = new WorldSky(); w.load('a', undefined); w.hold(null, AUTO); const t = w.t; for (let i = 0; i < 100; i++) w.step(0, AUTO); expect(w.t).toBe(t); w.step(5, AUTO); expect(w.t).toBe(t + 5);
    w.hold({ weather: 'fog', hour: 7 }, AUTO); for (let i = 0; i < 100; i++) w.step(1, AUTO); expect(w.t).toBe(t + 5); expect(w.hour).toBe(7); expect(w.now.kind).toBe('fog'); w.hold(null, AUTO); expect(w.hour).toBeCloseTo(hourAt(t + 5));
  });
});

describe('the weather', () => {
  test('spells last 10 to 35 minutes and join without a gap', () => { all((s, d) => { const l = plan(s, d); expect(l[0].from).toBeCloseTo(d ? plan(s, d - 1).at(-1)!.to : -900, 3); l.forEach((q, i) => { const n = q.to - q.from; expect(n).toBeGreaterThanOrEqual((d ? SHORT : 340) - .01); expect(n).toBeLessThanOrEqual(LONG + .01); expect(q.fade).toBeGreaterThanOrEqual(60); expect(q.fade).toBeLessThanOrEqual(120); if (i) expect(q.from).toBeCloseTo(l[i - 1].to, 6); }); }); });
  test('nothing jumps from one second to the next', () => { for (const s of SEEDS.slice(0, 4)) { let a = weatherAt(s, 0); for (let t = 1; t < 6 * ROUND; t++) { const b = weatherAt(s, t); expect(Math.abs(b.rain - a.rain)).toBeLessThan(.04); expect(Math.abs(b.wind - a.wind)).toBeLessThan(.04); if (b.to !== a.to) { expect(b.from).toBe(a.to); expect(a.k).toBe(1); expect(b.k).toBeLessThan(.01); } a = b; } } });
  test('a cloudy spell every day', () => { all((s, d) => { expect(plan(s, d).some(q => q.kind === 'clouds' || q.kind === 'overcast')).toBe(true); }); });
  test('rain at the latest every second day, and on the first', () => { all((s, d) => { const has = (n: number) => plan(s, n).some(q => wetKind(q.kind)); expect(has(d)).toBe(rainy(s, d)); expect(has(d) || has(d + 1)).toBe(true); }); for (const s of SEEDS) expect(plan(s, 0).find(q => wetKind(q.kind))!.from).toBeGreaterThan(START); });
  /** Seconds of play from t on until the sky has this. */
  const until = (s: number, from: number, f: (t: number) => boolean) => { let t = from; while (!f(t) && t < from + 9000) t += 5; return t - from; };
  test('a new game shows clouds within eight minutes, rain within 20 to 25, and a clear sunset over a wet road', () => { for (const s of SEEDS) {
    expect(weatherAt(s, START).kind).toBe('clear'); expect(until(s, START, t => { const n = weatherAt(s, t); return n.kind === 'clouds' && n.k > .9; })).toBeLessThan(8 * 60);
    const rain = until(s, START, t => weatherAt(s, t).rain > .15); expect(rain).toBeGreaterThanOrEqual(20 * 60); expect(rain).toBeLessThanOrEqual(25 * 60);
    expect(weatherAt(s, DAY).kind).toBe('clear'); expect(weatherAt(s, DAY).rain).toBe(0); expect(wetAt(s, DAY)).toBeGreaterThan(.15); expect(weatherAt(s, DAY + 700).kind).toBe('clear');
  } });
  test('an old save gets the same first day', () => { for (let i = 0; i < 6; i++) {
    const p = readProfile(JSON.stringify({ ...newProfile('A'), id: `old-${i}`, sky: undefined }))!, w = new WorldSky(), s = { ...AUTO, ...readSkyWish({ weather: 'clear' }), timeFlow: true }; w.load(p.id, p.sky); w.hold(null, s); const seen: Record<string, number> = {};
    for (let t = 0; t < 1500; t += .5) { w.step(.5, s); seen[w.now.kind] ??= t; if (w.now.rain > .15) seen.wet ??= t; } expect(seen.clear).toBe(0); expect(seen.clouds).toBeLessThan(480); expect(seen.wet).toBeGreaterThanOrEqual(1200); expect(seen.wet).toBeLessThan(1500); expect(w.wet).toBeGreaterThan(.1);
  } });
  test('clouds come before rain, dust before a sandstorm, and fog only at dawn', () => {
    all((s, d) => { const before = d ? plan(s, d - 1).at(-1)! : null; let was = before?.kind ?? 'clear'; for (const q of plan(s, d)) { if (wetKind(q.kind)) expect(was === 'overcast' || wetKind(was)).toBe(true); if (q.kind === 'sandstorm') expect(was).toBe('dust'); if (q.kind === 'fog') { expect(isDawn(hourAt(q.from))).toBe(true); expect(isDawn(hourAt(q.to))).toBe(true); } was = q.kind; } });
    const s = SEEDS.find(q => plan(q, 3)[0].kind === 'fog' || plan(q, 4)[0].kind === 'fog')!, d = plan(s, 3)[0].kind === 'fog' ? 3 : 4, t = plan(s, d)[0].from + 400; expect(weatherAt(s, t).kind).toBe('fog'); expect(weatherAt(s, t, 14).kind).toBe('haze');
  });
  test('mostly fair, and every kind happens', () => { const n = new Map<Weather, number>(); let sum = 0; all((s, d) => { for (const q of plan(s, d)) { n.set(q.kind, (n.get(q.kind) ?? 0) + q.to - q.from); sum += q.to - q.from; } }); for (const k of KINDS) expect(n.get(k) ?? 0, k).toBeGreaterThan(0); const fair = (['clear', 'clouds', 'haze'] as const).reduce((a, k) => a + n.get(k)!, 0) / sum; expect(fair).toBeGreaterThan(.6); expect(fair).toBeLessThan(.9); });
  test('the same seed gives the same sky, another one another sky', () => { const l = (s: number) => Array.from({ length: 300 }, (_, i) => weatherAt(s, i * 211).kind).join(); expect(l(SEEDS[1])).toBe(l(SEEDS[1])); expect(l(SEEDS[1])).not.toBe(l(SEEDS[2])); expect(spellAt(5, 1e6)).toEqual(spellAt(5, 1e6)); });
});

describe('wet roads', () => {
  test('rain wets the road slowly and the sun dries it slowly', () => {
    let w = 0, n = 0; while (w < .99 && n < 1000) { const q = wetStep(w, 1, 1, 12, 'storm'); expect(q - w).toBeLessThan(.01); w = q; n++; } expect(n).toBeGreaterThan(100); expect(n).toBeLessThan(240);
    const dry = (h: number) => { let v = 1, k = 0; while (v > 0 && k < 5000) { v = wetStep(v, 1, 0, h, 'clear'); k++; } return k; }; expect(dry(12)).toBeGreaterThan(600); expect(dry(23)).toBeGreaterThan(dry(12) * 1.5);
  });
  test('light rain leaves the road wet but not flooded', () => { let w = 0; for (let i = 0; i < 3000; i++) w = wetStep(w, 1, .35, 12, 'drizzle'); expect(w).toBeGreaterThan(.5); expect(w).toBeLessThan(.8); expect(steadyWet('drizzle')).toBeCloseTo(w, 2); expect(steadyWet('storm')).toBe(1); expect(steadyWet('clear')).toBe(0); });
  test('a save in the middle of rain opens with a wet road', () => { const s = SEEDS[0], q = plan(s, 0).find(k => wetKind(k.kind))!; expect(wetAt(s, q.to)).toBeGreaterThan(.4); expect(wetAt(s, q.from)).toBe(0); });
  test('grip goes down with the water on the road, step by step', () => {
    const flat = { surface: () => ({ z: 0, edge: null, paved: true, deck: false }), terrain: () => 0, buildingsNear: () => [], edgesNear: () => [], solids: { near: () => ({ n: 0, d: [] }) } } as unknown as World;
    const stop = (wet: number) => { const c = new Vehicle(SPECS.sunny, flat); c.place(0, 0, 0); c.vx = 22; for (let i = 0; i < 4000 && c.vx > .2; i++) c.step(1 / 120, { steer: 0, throttle: 0, brake: 1, handbrake: false }, wet); return c.x; }, m = [0, .25, .5, .75, 1].map(stop);
    for (let i = 1; i < m.length; i++) expect(m[i]).toBeGreaterThan(m[i - 1] + .2); expect(m[4] / m[0]).toBeGreaterThan(1.2); expect(m[4] / m[0]).toBeLessThan(1.7);
  });
  test('traffic is slower and keeps more distance', () => { const f = trafficAir(mixed('fog', 'fog', 1), 0), r = trafficAir(mixed('rain', 'rain', 1), 1), c = trafficAir(mixed('clear', 'clear', 1), 0); expect(c).toEqual({ slow: 0, gap: 0 }); for (const a of [f, r]) { expect(a.slow).toBeGreaterThan(.1); expect(a.slow).toBeLessThan(.6); expect(a.gap).toBeGreaterThan(.4); } expect(badSight('haze')).toBe(false); expect(badSight('drizzle')).toBe(true); });
});

describe('settings and saves', () => {
  test('another choice in the settings turns slowly while you drive', () => { const w = new WorldSky(); w.load('a', undefined); const s = { ...AUTO, weather: 'clear' as const }; w.hold(null, s); w.step(1, s); const r = { ...s, weather: 'rain' as const }; w.step(.5, r); expect(w.now.rain).toBeLessThan(.2); let turned = ''; for (let i = 0; i < 40; i++) { w.step(.5, r); if (w.turned) turned = w.turned; } expect(turned).toBe('rain'); expect(w.now.rain).toBeGreaterThan(.5); });
  test('a fixed hour stays, the weather goes on', () => { const w = new WorldSky(), s = { ...AUTO, timeFlow: false, time: 21 }; w.load('b', undefined); w.hold(null, s); for (let i = 0; i < 50; i++) w.step(60, s); expect(w.hour).toBe(21); expect(w.t).toBeCloseTo(START + 3000); });
  test('a story or free play can set hour and weather in the middle of a drive', () => {
    const w = new WorldSky(), s = { ...AUTO, weather: 'clear' as const }; w.load('s', { v: 1, t: 4000 }); w.hold(null, s); w.step(1, s); w.set({ weather: 'rain', hour: 17.8, runs: true }, s); expect(w.hour).toBeCloseTo(17.8); w.step(.1, s); expect(w.now.rain).toBeLessThan(.1);
    for (let i = 0; i < 1200; i++) w.step(.5, s); expect(w.now.kind).toBe('rain'); expect(w.wet).toBeGreaterThan(.8); expect(w.hour).toBeCloseTo(19.25, 1); expect(w.t).toBe(4001); w.set({ weather: 'fog' }, s); for (let i = 0; i < 40; i++) w.step(.5, s); expect(w.now.kind).toBe('fog'); expect(w.hour).toBeCloseTo(hourAt(4001)); w.set(null, s); for (let i = 0; i < 40; i++) w.step(.5, s); expect(w.now.kind).toBe('clear'); expect(w.t).toBeGreaterThan(4001);
  });
  test('the night glows over the city and is dark in the desert, and the blue of dusk goes out slowly', () => {
    const at = (x: number, y: number) => townLight(x, y), city = at(-2605, -5294), desert = at(40000, -30000); expect(city.here).toBeGreaterThan(.8); expect(desert.here).toBeLessThan(.08); expect(desert.far).toBeGreaterThan(.3); expect(desert.x).toBeLessThan(-.7); expect(at(-2000, -34000).y).toBeGreaterThan(.9);
    const S = (deg: number, town = .8) => skyState(deg, steady('clear'), town), blue = [-4, -7, -10, -13, -16, -20].map(d => S(d).zenith.b); for (let i = 1; i < blue.length; i++) { expect(blue[i]).toBeLessThan(blue[i - 1]); expect(blue[i]).toBeGreaterThan(blue[i - 1] * .3); }
    expect(S(10).glow.r).toBe(0); expect(S(-30).glow.r).toBeGreaterThan(S(-30).glow.b * 1.6); expect(S(-3).dusk.r).toBeGreaterThan(.05); expect(S(-30).dusk.r).toBe(0); expect(skyState(-30, steady('rain'), .9).cloudLow.g).toBeGreaterThan(skyState(-30, steady('rain'), .1).cloudLow.g * 2);
  });
  test('haze of the world is linear on every tier, and the day is not over-exposed', () => {
    for (const f of ['materials', 'streetMat', 'limitSigns', 'outings/sand']) { const s = readFileSync(`src/render/${f}.ts`, 'utf8'); expect(s).toContain('uFogC+uFogSun'); expect(s).not.toContain('fogColor'); }
    const e = (deg: number) => skyState(deg, steady('clear')).exposure; for (let d = -12; d < 80; d++) expect(e(d + 1)).toBeLessThanOrEqual(e(d) + 1e-9); expect(e(60)).toBeLessThan(.65); expect(e(1)).toBeCloseTo(1.42);
  });
  test('the sun is warm and the shade cool, and thin haze is blue by day only', () => {
    const scene = readFileSync('src/render/scene.ts', 'utf8'), sky = readFileSync('src/render/sky.ts', 'utf8'); expect(Number(/const SUN = ([\d.]+);/.exec(scene)![1])).toBeGreaterThan(1.6); expect(scene).toContain('k.sunI * holes * (SUN - ');
    const [r, , b] = /mix\(vec3\(([\d.,]+)\),vec3\([\d.,]+\),uNight\),mix\(\.60,\.80,uPic\.x\)\)/.exec(sky)![1].split(',').map(Number); expect(b).toBeGreaterThan(r); for (const d of [6, 15, 35, 60]) { const c = skyState(d, steady('clear')).sun; expect(c.r).toBeGreaterThan(c.b); }
    for (const f of ['materials', 'streetMat', 'limitSigns', 'outings/sand']) expect(readFileSync(`src/render/${f}.ts`, 'utf8')).toContain('q*exp(-q)*(1.-uNight)*vec3(.20,.36,.58)');
  });
  test('the light sensor of the car', () => {
    const s = new LampSensor(); expect(s.start(true, 'free', false)).toBe('low'); expect(s.start(false, 'explore', false)).toBe('off'); expect(s.step(false, 'off')).toBe('off'); expect(s.step(true, 'off')).toBe('low'); expect(s.step(true, 'low')).toBe('low'); expect(s.step(false, 'low')).toBe('off');
    /* the driver switches off at night: it stays off, and what he switched on stays on in the morning */
    s.step(true, 'off'); s.hand(); expect(s.step(true, 'off')).toBe('off'); expect(s.step(false, 'off')).toBe('off'); expect(s.step(true, 'high')).toBe('high'); expect(s.step(false, 'high')).toBe('high');
    for (const [mode, yard] of [['school', false], ['assessment', false], ['mission', true]] as const) { expect(s.start(true, mode, yard), mode).toBe('off'); expect(s.step(true, 'off')).toBe('off'); s.start(false, mode, yard); expect(s.step(true, 'off')).toBe('off'); expect(s.step(false, 'low')).toBe('low'); }
    /* the autopilot of a taxi ride has no hand for the switch */ expect(s.start(true, 'school', false, true)).toBe('low');
  });
  test('wipers go up the glass, not into the bonnet', () => {
    const m = buildCar('sunny', '#ffffff'), tip = (a: number) => { m.wipers[0].rotation.y = a; m.root.updateMatrixWorld(true); return m.wipers[0].localToWorld(new Vector3(0, 0, .6)); };
    const parked = tip(0), up = tip(-1.45); expect(up.y).toBeGreaterThan(parked.y + .2); expect(up.x).toBeLessThan(parked.x - .2); expect(readFileSync('src/render/rig.ts', 'utf8')).toContain('w.rotation.y = -a');
  });
  test('lightning in a thunderstorm only', () => { const w = new WorldSky(), n = (k: Weather) => { const s = { ...AUTO, weather: k }; w.hold(null, s); let c = 0; for (let i = 0; i < 4000; i++) { w.step(.1, s); if (w.flash) { c++; expect(w.flash.dist).toBeGreaterThan(500); expect(w.flash.power).toBeLessThanOrEqual(1); } } return c; }; w.load('c', undefined); expect(n('storm')).toBeGreaterThan(10); expect(n('rain')).toBe(0); });
  test('an old save loads, and the clock goes on where it was', () => {
    const p = newProfile('A'), old = { ...p, sky: undefined }; expect(readProfile(JSON.stringify(old))!.sky).toEqual({ v: 1, t: START }); expect(readProfile(JSON.stringify({ ...p, sky: { v: 1, t: 54321 } }))!.sky!.t).toBe(54321); for (const bad of [{ t: 'x' }, { t: -5 }, 7, { t: null }]) expect(readSky(bad).t).toBe(START);
    const w = new WorldSky(); w.load(p.id, { v: 1, t: 54321 }); w.hold(null, AUTO); expect(w.hour).toBeCloseTo(hourAt(54321)); expect(w.save().t).toBe(54321);
  });
  test('two devices keep the later clock', () => { const p = newProfile('A'), a = { ...p, updated: '2026-12-26T10:00:00Z', sky: { v: 1 as const, t: 9000 } }, b = { ...p, updated: '2026-12-26T09:00:00Z', xp: 5, sky: { v: 1 as const, t: 12000 } }; expect(mergeProfiles(p, a, b).sky!.t).toBe(12000); expect(mergeProfiles(p, b, a).sky!.t).toBe(12000); expect(mergeProfiles(p, { ...a, sky: undefined }, b).sky!.t).toBe(12000); });
  test('the old default becomes weather that changes, a choice stays', () => { expect(readSkyWish({ weather: 'clear' }).weather).toBe('auto'); expect(readSkyWish({}).weather).toBe('auto'); expect(readSkyWish({ weather: 'rain' }).weather).toBe('rain'); expect(readSkyWish({ weather: 'clear', skyV: 1 }).weather).toBe('clear'); expect(readSkyWish({ weather: 'snow' as never }).weather).toBe('auto'); });
  test('the fair sky of a day is dry, bright and the same for all', () => { for (let d = 20000; d < 20100; d++) { const s = fairSky(d); expect(s).toEqual(fairSky(d)); expect(badSight(s.weather)).toBe(false); expect(s.hour).toBeGreaterThan(8); expect(s.hour).toBeLessThan(17.5); } });
  test('missions keep their own sky, free drives have the world clock', () => {
    expect(ownSky(null, false, false, 20000)).toBeNull(); expect(ownSky({ weather: 'rain', time: 21 }, false, false, 20000)).toEqual({ weather: 'rain', hour: 21 }); expect(ownSky({}, false, false, 20000)).toEqual(fairSky(20000)); expect(ownSky({ weather: 'fog' }, false, false, 20000)!.hour).toBe(7); for (const d of [1, 20000, 20003]) expect(ownSky(null, true, false, d)).toEqual({ weather: 'clear', hour: 16.5 });
    const w = new WorldSky(); w.load('m', { v: 1, t: 30000 }); w.hold(ownSky({ weather: 'storm', time: 12 }, false, false, 1), AUTO); for (let i = 0; i < 2000; i++) { w.step(1, AUTO); expect(w.now.kind).toBe('storm'); expect(w.hour).toBe(12); } expect(w.save().t).toBe(30000); w.hold(null, AUTO); expect(w.hour).toBeCloseTo(hourAt(30000)); expect(w.wet).toBeCloseTo(wetAt(w.seed, 30000));
  });
  test('the choices in the settings have a name in every language', () => { for (const l of languages) { const d = dict(l).ui as Record<string, string>; for (const k of ['auto', ...KINDS]) expect(d[`weather_${k}`], `${l} ${k}`).toBeTruthy(); for (const k of ['s_weather_d', 's_flow_d', 'flow_moves', 'flow_fixed']) expect(d[k], `${l} ${k}`).toBeTruthy(); } });
  test('the server knows every kind of weather', () => { for (const k of KINDS) expect(checkMission({ weather: k }).some(e => e.startsWith('weather'))).toBe(false); });
});
