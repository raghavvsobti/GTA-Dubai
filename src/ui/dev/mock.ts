/** Fake game for interface work. Real road graph when it is built, believable player data around it. */
import { cheats, find } from '../../game/cheats/store';
import { chw } from '../../game/cheats/words';
import { emptyPolice } from '../../game/police/types';
import { tripOf } from '../../game/trip';
import { sameSpot, savedWith } from '../../game/pins';
import { KEYS, KEYS_V } from '../../game/save';
import { phoneDefaults } from '../../game/phone';
import { lifeOf, mayGo, moveTo } from '../../game/life';
import type { SyncApi, SyncState } from '../../game/sync';
import { Story } from '../../game/story/engine';
import { RoadGraph, type Route, type Snap } from '../../core/graph';
import { buildManeuvers, Navigator } from '../../core/guidance';
import { Store } from '../../core/store';
import { gunzip } from '../../core/tile';
import type { CarSpec, Clip, CoverageRow, GameApi, Hud, JourneyResult, Lang, Mission, MissionPreview, Mode, PlacePoint, Profile, PropertySpec, Screen, Settings } from '../../game/api';
import { SightBook } from '../../game/sights';
import type { FunState } from '../../game/fun/fun';
import { goalsOf } from '../../game/gang/goals';
import { NONE } from '../../game/khalas/khalas';
import { fresh } from '../../game/gang/save';
import type { CaperState } from '../../game/capers/capers';
import { coachText } from '../i18n';

const place = (name: string, ar: string, x: number, y: number, district: string, kind = 'landmark'): PlacePoint => ({ name, ar, x, y, kind, district });
const PLACES = [
  place('Burj Khalifa', 'برج خليفة', -2605, -5294, 'Downtown Dubai'), place('Dubai Frame', 'برواز دبي', 37, -1057, 'Zabeel'), place('Museum of the Future', 'متحف المستقبل', -1831, -2868, 'Trade Centre'),
  place('Burj Al Arab', 'برج العرب', -11561, -11482, 'Umm Suqeim'), place('Al Karama Metro Station', 'محطة الكرامة', -150, 900, 'Al Karama', 'train_station'), place('Atlantis The Palm', 'أتلانتس النخلة', -18446, -12676, 'Palm Jumeirah'), place('Dubai Mall', 'دبي مول', -2150, -5450, 'Downtown Dubai', 'mall'), place('Ain Dubai', 'عين دبي', -17777, -18261, 'Bluewaters'),
];
const [BURJ, FRAME, FUTURE, SAIL, KARAMA] = PLACES;

const mission = (id: string, title: string, kind: Mission['kind'], from: PlacePoint, to: PlacePoint, level: number, reward: number, brief: string, objectives: string[], hazards: string[], mode: Mode = 'mission'): Mission => ({ id, title, kind, from, to, level, reward, brief, objectives, hazards, mode });
const MISSIONS = [
  mission('karama-burj', 'Karama to Burj Khalifa', 'journey', KARAMA, BURJ, 1, 450, 'Leave the old streets of Karama and reach Downtown without missing a lane change.', ['Choose your lane before each junction', 'Hold a steady speed on Sheikh Zayed Road'], ['Buses pulling out of stops', 'Late lane changes near Trade Centre']),
  mission('frame-museum', 'Frame to Museum of the Future', 'journey', FRAME, FUTURE, 1, 300, 'A short drive across Zabeel with two lane choices.', ['Indicate before every lane change'], ['Yellow box at the park exit']),
  mission('night-marina', 'Night run to Burj Al Arab', 'daily', FUTURE, SAIL, 2, 700, 'Drive the coast after dark.', ['Use low beam', 'Keep a safe distance'], ['Fast traffic from behind']),
  mission('downtown-test', 'Downtown assessment', 'assessment', FRAME, BURJ, 3, 900, 'One scored drive with no hints about mistakes.', ['Every skill counts'], ['Pedestrians at crossings'], 'assessment'),
  mission('mall-parking', 'Park at the mall', 'parking', FUTURE, PLACES[6], 1, 250, 'Reverse into a marked bay.', ['Stop inside the lines'], ['Pedestrians between cars'], 'parking'),
  mission('week-tour', 'Seven landmarks', 'weekly', KARAMA, PLACES[5], 6, 2500, 'Visit seven landmarks in one week.', ['Plan a route with stops'], []),
];
const LESSONS = [
  mission('l-lanes', 'Hold your lane', 'lesson', KARAMA, FRAME, 1, 100, 'Stay in the centre of one lane for two kilometres.', ['Lane position'], ['Parked cars'], 'school'),
  mission('l-indicate', 'Mirror, indicator, move', 'lesson', FRAME, FUTURE, 1, 120, 'Change lanes three times in the right order.', ['Mirrors', 'Indicators'], ['Cars in your blind spot'], 'school'),
  mission('l-exit', 'Take a highway exit', 'lesson', FUTURE, BURJ, 1, 150, 'Move right early and leave at the correct exit.', ['Lane choice', 'Speed on the ramp'], ['Exit only lanes'], 'school'),
  mission('l-round', 'Roundabouts', 'lesson', FUTURE, SAIL, 2, 150, 'Pick the correct lane before you enter.', ['Lane choice', 'Giving way'], ['Cars leaving across you'], 'school'),
];
const car = (id: string, name: string, category: CarSpec['category'], price: number, power: number, mass: number, topSpeed: number, zeroTo100: number, drive: CarSpec['drive'], blurb: string): CarSpec => ({ id, name, category, price, power, mass, topSpeed, zeroTo100, drive, blurb });
const CARS = [car('dana', 'Dana 1.4', 'compact', 38000, 98, 1090, 175, 12.1, 'fwd', 'Light and easy to park. A good first car.'), car('sahil', 'Sahil S', 'sedan', 79000, 168, 1420, 210, 8.8, 'fwd', 'Calm on long commutes.'), car('volt', 'Barq E', 'ev', 145000, 272, 1840, 190, 6.1, 'rwd', 'Quiet, quick and smooth in traffic.'), car('ghaf', 'Ghaf 4X', 'suv', 168000, 284, 2150, 200, 7.9, 'awd', 'High seat and a clear view.'), car('hilal', 'Hilal Work', 'pickup', 118000, 204, 1980, 175, 10.6, 'rwd', 'Long body. Practise your turning circle.'), car('majlis', 'Majlis L', 'luxury', 420000, 390, 2080, 250, 5.3, 'rwd', 'Long, wide and silent.'), car('shamal', 'Shamal R', 'sports', 690000, 520, 1480, 305, 3.5, 'rwd', 'Very fast. The limits still apply.')];
const home = (id: string, name: string, district: string, kind: PropertySpec['kind'], price: number, rent: number, garage: number, x: number, y: number, blurb: string): PropertySpec => ({ id, name, district, kind, price, rent, garage, x, y, blurb });
const HOMES = [home('karama', 'Karama studio', 'Al Karama', 'studio', 210000, 90, 2, -200, 700, 'Above a tailor, five minutes from the metro.'), home('jlt', 'Lake view flat', 'Jumeirah Lakes Towers', 'apartment', 890000, 260, 2, -16500, -19500, 'Two bedrooms over the lake.'), home('mirdif', 'Mirdif townhouse', 'Mirdif', 'townhouse', 1950000, 410, 3, 12500, -4500, 'Quiet street with a covered garage.'), home('jumeirah', 'Garden villa', 'Jumeirah', 'villa', 5400000, 980, 5, -5200, -3600, 'A walled garden two streets from the beach.'), home('bay', 'Canal penthouse', 'Business Bay', 'penthouse', 11200000, 1900, 6, -3200, -6500, 'The whole top floor.')];

/** The car the interface asked the scene to show. */
export interface Stand { spec: string; colour: string; cx: number; cy: number }

const settings = (lang: Lang): Settings => ({ ...phoneDefaults(), steeringMode: "balanced", laneAssist: false, touchAuto: false, lang, voice: true, calmStreets: false, deviceVoice: false, volume: .8, music: .4, radio: 'oud', ghost: true, police: 'on', trackLine: true, wayLine: true, units: 'kmh', quality: 'auto', resolution: 'auto', fpsCap: 60, textScale: 1, colourblind: false, reduceMotion: false, highContrast: false, camera: 'chase', transmission: 'auto', holdReverse: true, sensors: 'sound', mirrorDip: false, reverseHint: false, input: 'auto', steerSensitivity: 1, steerDeadzone: .05, tiltRange: 30, touchLayout: 'wheel', touchSwap: false, touchScale: 1, keys: structuredClone(KEYS), keysV: KEYS_V, density: 'normal', weather: 'auto', time: 17.5, timeFlow: true, skyV: 1, coach: 'full', minimap: 'heading', assists: { abs: true, tc: true, steer: false } });

const result = (path: number[]): JourneyResult => ({
  id: 'r1', mission: MISSIONS[0], mode: 'mission', completed: true, reason: '', distance: 9400, time: 1130, skills: { lane: 88, speed: 71, indicator: 54, route: 96, following: 79, mirrors: null, signals: 100, braking: 83, steering: 90, hazard: null, parking: null }, overall: 82, grade: 'B', criticalFail: null,
  good: ['You stopped smoothly at every red light.', 'You were in the correct lane at 9 of 10 junctions.'], practice: ['Mirror, indicator, move', 'Take a highway exit'], xp: 340, reward: 450, achievements: ['First clean roundabout'], levelUp: true, date: new Date().toISOString(), path,
  incidents: [
    { rule: 'IND-001', title: 'Lane change without indicator', severity: 'major', t: 210, x: path[Math.floor(path.length / 6) * 2] ?? 0, y: path[Math.floor(path.length / 6) * 2 + 1] ?? 0, road: 'Sheikh Zayed Road', detail: 'You moved one lane right and did not indicate.', why: 'Drivers beside you cannot see your plan. Most lane change crashes start this way.', fix: 'Check the mirror, indicate for three seconds, then move.', count: 3, penalty: { fine: 400, points: null, note: 'Reported amount for changing lanes without a signal.', verification: 'verified_secondary' }, source: '' },
    { rule: 'SPD-001', title: 'Over the speed limit', severity: 'minor', t: 560, x: path[Math.floor(path.length / 3) * 2] ?? 0, y: path[Math.floor(path.length / 3) * 2 + 1] ?? 0, road: 'Financial Centre Road', detail: '71 km/h where the limit is 60.', why: 'Stopping from 71 takes about ten metres more than from 60.', fix: 'Ease off when the limit drops. Watch the next sign, not the car in front.', count: 1, penalty: { fine: 300, points: null, note: '', verification: 'verified_secondary' }, source: '' }],
});
const profile = (path: number[]): Profile => ({
  id: 'p', name: 'Sara', created: '', updated: '', rev: 3, xp: 2340, level: 4, money: 164500, cars: [{ spec: 'sahil', colour: '#12666a', odometer: 412300, damage: 18 }, { spec: 'dana', colour: '#c9b48a', odometer: 98000, damage: 0 }], activeCar: 0, properties: ['karama'], home: 'karama',
  commutes: [{ id: 'c1', name: 'Home to office', from: KARAMA, to: BURJ, runs: 7, familiarity: 64, best: 88 }, { id: 'c2', name: 'School run', from: KARAMA, to: FUTURE, runs: 0, familiarity: 0, best: 0 }], saved: [KARAMA, SAIL], recent: [BURJ, FUTURE, FRAME],
  history: [result(path), { ...result(path), id: 'r0', mission: null, mode: 'free', completed: false, grade: 'D', distance: 3100 }], achievements: { 'First clean roundabout': new Date().toISOString(), 'Ten kilometres without a fault': new Date(Date.now() - 4e8).toISOString() },
  skills: { lane: 81, speed: 68, indicator: 52, route: 90, following: 74, mirrors: 0, signals: 95, braking: 77, steering: 85, hazard: 0, parking: 58 }, districts: { 'Al Karama': 48200, 'Downtown Dubai': 31800, 'Business Bay': 22000, Zabeel: 15400, 'Trade Centre': 9100 }, roads: { 'Sheikh Zayed Road': 38400, 'Sheikh Khalifa bin Zayed Road': 17700, 'Financial Centre Road': 9200 }, streak: { days: 5, last: '' }, missionsDone: { 'l-lanes': 2, 'frame-museum': 1 }, distance: 412300, discovered: [], lastRentDay: '',
});

const fetchGz = async (path: string) => { const r = await fetch(`/world/${path}`); if (!r.ok || r.headers.get('content-type')?.includes('html')) throw new Error(path); return r.arrayBuffer(); };
const json = async <T>(path: string, none: T): Promise<T> => { try { return JSON.parse(new TextDecoder().decode(await gunzip(await fetchGz(path)))) as T; } catch { return none; } };

/** Builds the mock. The graph is optional: without it, map screens stay empty and everything else works. */
export async function createMock(lang: Lang): Promise<GameApi & { drive(on: boolean): void; stand: Store<Stand | null> }> {
  let graph: RoadGraph | null = null; try { graph = await RoadGraph.load(fetchGz); } catch (e) { console.warn('No road graph yet', e); }
  const manifest = await fetch('/world/manifest.json').then(r => r.json()).catch(() => null), index = await json<{ districts: [string, string, number, number, string][]; places: [string, string, number, number, string, number, string, number][] } | null>('places.json.gz', null), rows = await json<CoverageRow[]>('coverage.json.gz', []);
  const g = graph, snap = (p: { x: number; y: number }): Snap | null => g?.snap(p.x, p.y, { maxCls: 6 }) ?? null;
  const plan = (a: PlacePoint, b: PlacePoint, via: PlacePoint[] = [], opt = {}): Route[] => { const s = [a, ...via, b].map(snap); if (!g || s.some(x => !x)) return []; if (via.length) { const r = g.routeVia(s as Snap[], opt); return r ? [r] : []; } return g.routes(s[0]!, s[1]!, opt); };
  const main = plan(KARAMA, BURJ)[0] ?? null, path = main ? Array.from(main.line) : [], nav = g && main ? new Navigator(g, main) : null;
  const preview = (m: Mission, route: Route): MissionPreview => { const mv = g ? buildManeuvers(g, route) : []; const known = mv.filter(x => x.lanes); return { mission: m, route, maneuvers: mv, signs: [...new Set(mv.flatMap(x => x.toward))], lanesMappedShare: known.length ? known.filter(x => x.lanes!.trust === 'mapped').length / known.length : 0 }; };
  const screen = new Store<Screen>('menu'), prof = new Store(profile(path)), hud: Hud = { cruiseKmh: 0, canCruise: true, chauffeur: false, canChauffeur: true, speed: 74, limit: 80, limitEstimated: false, gear: 'D', rpm: 2100, manual: false, steer: 0, throttle: 0, brake: 0, handbrake: false, yard: null, rear: null, best: { score: 88, diff: 3 }, track: null, radio: { station: 'oud', line: '', news: false }, ride: false, indicator: 'right', blink: true, lights: 'low', wipers: false, seatbelt: true, road: 'Sheikh Zayed Road', roadNamed: true, roadRef: 'E 11', nextRoad: '', district: 'Trade Centre', x: KARAMA.x, y: KARAMA.y, heading: 1, lanes: 5, own: 2, lanesEstimated: false, nav: null, score: 92, coach: [], signal: null, parking: null, objective: '', clock: 17.5, weather: 'clouds', fps: 60, damage: 0, money: 0, traffic: [], mapReady: true, notice: '' };
  const near = (x: number, y: number): PlacePoint => { const s = g?.snap(x, y), d = index?.districts.reduce((a, b) => Math.hypot(a[2] - x, a[3] - y) < Math.hypot(b[2] - x, b[3] - y) ? a : b); return { name: s && g ? g.roadName(s.edge) || 'Unnamed road' : 'Map point', ar: s && g ? g.roadName(s.edge, 'ar') : undefined, x, y, kind: 'point', district: d?.[0] ?? '' }; };
  const go = (s: Screen) => screen.set(s), log = (...a: unknown[]) => console.info('[mock]', ...a);

  const clip: Clip = { at: 0, len: 1130, playing: false, speed: 1, loading: false, marks: [210, 560] };
  let led = true, progress = 1500, driving = false, last = performance.now(), coach = 0;
  const line = main?.line ?? new Float32Array();
  const tick = (now: number) => {
    requestAnimationFrame(tick); const dt = Math.min(.1, (now - last) / 1000); last = now; if (clip.playing && (clip.at += dt * clip.speed) >= clip.len) { clip.at = clip.len; clip.playing = false; } if (!driving || !main || !g || !nav) return;
    progress = (progress + dt * 18) % main.length; let s = progress, i = 2; for (; i < line.length - 2; i += 2) { const l = Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]); if (s < l) break; s -= l; }
    const dx = line[i] - line[i - 2], dy = line[i + 1] - line[i - 1], l = Math.hypot(dx, dy) || 1; hud.x = line[i - 2] + dx / l * s; hud.y = line[i - 1] + dy / l * s; hud.heading = Math.atan2(dy, dx); hud.speed = 74 + Math.sin(now / 2500) * 9; hud.blink = now % 800 < 400;
    let at = -main.startS, a = 0; while (a < main.arcs.length - 1 && at + g.arcLen(main.arcs[a]) < progress) at += g.arcLen(main.arcs[a++]);
    const arc = main.arcs[a], e = arc >> 1, lanes = g.arcLanes(arc); nav.update(dt, arc, progress - at, Math.min(1, lanes - 1), 18); const n = nav.now, m = n.next;
    const lg = api.settings.value.lang; hud.road = g.roadName(e, lg); hud.roadNamed = !!hud.road; hud.roadRef = g.roadRef(e); hud.limit = g.speed[e]; hud.limitEstimated = !!(g.cf[e] & 2); hud.lanes = lanes; hud.own = Math.min(1, lanes - 1);
    hud.nav = m ? { kind: m.kind, dist: n.dist, exitNo: m.exitNo, ref: m.ref, toward: m.toward, road: g.roadName(m.road, lg), lanes: m.lanes, shift: n.shift, shiftUrgent: n.shiftUrgent, after: n.after?.kind ?? null, remaining: n.remaining, eta: n.eta, offRoute: false, hidden: false } : null;
    hud.traffic = [30, -25, 60, 95].map((o, k) => ({ x: hud.x + dx / l * o - dy / l * (k % 2 * 7 - 3.5), y: hud.y + dy / l * o + dx / l * (k % 2 * 7 - 3.5), h: hud.heading }));
    if (now > coach) { coach = now + 9000; const ids = ['no_indicator', 'mirror_check', 'speeding'], id = ids[Math.floor(now / 9000) % 3]; hud.coach = [{ id: now, tone: id === 'speeding' ? 'bad' : id === 'mirror_check' ? 'info' : 'warn', text: coachText(id, lg) ?? '', until: now / 1000 + 6 }]; }
  };
  requestAnimationFrame(tick);

  const stand = new Store<Stand | null>(null);
  const book = new SightBook({ profile: () => prof, hud, lang: () => api.settings.value.lang, scene: () => { throw new Error('no scene here'); }, car: () => null, home: () => KARAMA, note: t => log('note', t), guide: t => log('guide', t), visit: () => new Promise(q => setTimeout(q, 700)), leave: () => {}, sky: () => {} });
  const file = await fetch('/world/sights.json').then(r => r.json()).catch(() => null); if (file) MISSIONS.push(...book.load(file));
  const lifeState = new Store(lifeOf(prof.value)); prof.subscribe(p => lifeState.set(lifeOf(p)));
  const api: GameApi & { drive(on: boolean): void; stand: Store<Stand | null> } = {
    toggleCruise() { hud.cruiseKmh = hud.cruiseKmh || hud.chauffeur ? 0 : Math.round(hud.speed); },
    toggleChauffeur() { hud.chauffeur = !hud.chauffeur; hud.cruiseKmh = 0; },
    hud, screen, profile: prof, settings: new Store(settings(lang)), loading: new Store({ stage: '', pct: 62 }), backdrop: new Store<number | null>(null), result: new Store<JourneyResult | null>(result(path)), preview: new Store<MissionPreview | null>(null), activeRoute: new Store<Route | null>(main), error: new Store('The graphics context was lost.'), drawn: new Store({ cw: 3840, ch: 2160, w: 3264, h: 1836, nw: 3840, nh: 2160, scale: .85, ratio: 2 }),
    shouts: [], police: emptyPolice(), foot: { door: () => { if (hud.foot) hud.foot.on = !hud.foot.on; }, bring: () => log('bring', ''), stick: () => {}, run: () => {}, jump: () => {}, view: () => {} },
    sights: book, swapCar() {}, drink() {}, khalas: { view: new Store(NONE), press() {}, skip() {} }, fun: { state: new Store<FunState>({ on: false, near: [], job: null, result: null, stamp: null, moment: null }), start() {}, leave() {}, dismiss() {}, pins: () => [] }, race: { state: new Store({ on: false } as unknown as import('../../game/race/race').RaceState), ready: new Store(false), async load() {}, look: () => null, course: () => null, last: () => null, save: () => ({ v: 1 as const, best: {}, medals: {} }), async start() {}, again() {}, leave() {}, reset: () => false, watch() {} }, cheats: { state: cheats.state, open: true, gang: false, hurt: false, fly: '', height: 0, broken: false, line: on => cheats.state.patch({ line: on, say: '' }), run: s => { const c = find(s); if (c && c.kind !== 'go') cheats.turn(c.id, !cheats.on(c.id)); if (!c) cheats.state.patch({ say: chw('wrong1', api.settings.value.lang) }); return { ok: !!c, text: '' }; }, rest: id => cheats.rest(id) }, gang: { start: () => {}, view: { on: false, health: 100, cash: 1240, rank: 0, guard: false, offers: [], pops: [], dark: 0, arm: 'fists', loaded: 0, beside: 0, loading: false, aim: false, cone: 0, dot: null, bomb: false, wheel: false, car: false, run: '' }, save: { ...fresh(), cash: 1240, earned: 2300 }, today: () => goalsOf(1).map(id => ({ id, at: 0, done: false })), grown() {}, async play() {}, punch() {}, guard() {}, buy() {}, trigger() {}, arms: () => [], hand() {}, wheel() {}, van: () => '', holds: false }, capers: { state: new Store<CaperState>({ id: null, call: null, task: '', goal: null, meter: null, count: null, clock: null, choice: null, over: null, offer: null, ready: false }), start() {}, retry() {}, leave() {}, answer() {}, phone() {}, picture: () => null, pins: () => [] }, graph, cars: CARS, properties: HOMES, missions: MISSIONS, lessons: LESSONS, manifest, go, drive: on => { driving = on; },
    createProfile: name => prof.patch({ name }), story: new Story({ chapters: [], beats: [] }, { load: () => null, save: () => {}, show: () => {}, drive: async () => {} }), licensed: () => true,
    search: (q, limit = 10) => { const k = q.toLowerCase(), hit = (index?.places ?? []).filter(p => p[0].toLowerCase().includes(k) || p[1].includes(q)).slice(0, limit).map(p => place(p[0], p[1], p[2], p[3], index!.districts[p[7]]?.[0] ?? '', p[4])); return hit.length ? hit : PLACES.filter(p => p.name.toLowerCase().includes(k) || p.ar!.includes(q)); },
    describe: near, districtName: n => api.settings.value.lang === 'ar' ? index?.districts.find(d => d[0] === n)?.[1] || n : n, planSoon: (from, to, via, opt, done) => { const id = setTimeout(() => done(plan(from ?? { ...KARAMA, x: hud.x, y: hud.y }, to, via, opt)), 30); return () => clearTimeout(id); }, plan: (from, to, via, opt) => plan(from ?? { ...KARAMA, x: hud.x, y: hud.y }, to, via, opt),
    previewMission: async id => { const m = [...MISSIONS, ...LESSONS].find(x => x.id === id), r = m && plan(m.from, m.to, m.via)[0]; return m && r ? preview(m, r) : null; },
    previewTrip: (from, to, route, mode) => preview(mission('trip', to.name, 'journey', from ?? KARAMA, to, 1, 0, '', [], [], mode), route),
    start: async o => { log('start', o); if (o.route) api.activeRoute.set(o.route); driving = true; go('driving'); }, circuit: null, startTrack: async () => log('startTrack'), startFree: async at => { log('startFree', at); driving = true; go('driving'); }, explore: async o => { log('explore', o); api.hud.explore = true; driving = true; go('driving'); }, explorePick: () => go('map'),
    setSky: s => log('setSky', s), resume: () => { driving = true; go('driving'); }, pause: () => { driving = false; go('paused'); }, endDrive: () => go('results'), restart: () => go('driving'), resetCar: () => log('reset'), photo: async () => { log('photo'); return true; }, photoOf: async () => null, clip, replay: i => { clip.at = i < 0 ? 0 : clip.marks[i] - 6; clip.playing = true; go('replay'); }, replayTo: o => { Object.assign(clip, o); clip.at = Math.max(0, Math.min(clip.len, clip.at)); }, replayView: () => log('replay view'), action: (a, d) => log(a, d), touch: v => { Object.assign(hud, v); }, stage: (spec, colour = '', cx = .5, cy = .5) => stand.set(spec ? { spec, colour, cx, cy } : null), guideTo: to => { log('guideTo', to); led = !!to; return true; }, trip: () => g && nav && led && nav.now.remaining > 0 ? tripOf(g, nav, hud, { to: BURJ, via: [], free: !!hud.explore, hour: s => hud.clock + s / 600 }) : null, orbit: (dx, dy, zoom = 0) => log('orbit', dx, dy, zoom), ahead: () => {}, ignite: id => log('ignite', id), stand, setCamera: camera => api.settings.patch({ camera }),
    buyCar: (id, colour) => { const c = CARS.find(x => x.id === id)!; if (c.price > prof.value.money) return false; prof.patch({ money: prof.value.money - c.price, cars: [...prof.value.cars, { spec: id, colour, odometer: 0, damage: 0 }] }); return true; }, selectCar: activeCar => prof.patch({ activeCar }), paintCar: (i, colour) => prof.patch({ cars: prof.value.cars.map((c, n) => n === i ? { ...c, colour } : c) }), repairCar: i => { prof.patch({ cars: prof.value.cars.map((c, n) => n === i ? { ...c, damage: 0 } : c) }); return 720; },
    buyProperty: id => { prof.patch({ properties: [...prof.value.properties, id] }); return true; }, setHome: id => prof.patch({ home: id }), saveCommute: (name, from, to) => prof.patch({ commutes: [...prof.value.commutes, { id: name, name, from, to, runs: 0, familiarity: 0, best: 0 }] }), deleteCommute: id => prof.patch({ commutes: prof.value.commutes.filter(c => c.id !== id) }), savePlace: p => prof.patch({ saved: savedWith(prof.value.saved, p) }), removePlace: p => prof.patch({ saved: prof.value.saved.filter(q => !sameSpot(q, p)) }), reportMapError: (k, n) => log('report', k, n),
    coverage: async () => rows,
    offline: { regions: new Store([{ id: 'a', name: 'Al Karama and Bur Dubai', tiles: 40, mb: 6.4, have: 40 }, { id: 'b', name: 'Downtown and Business Bay', tiles: 60, mb: 11, have: 22 }, { id: 'c', name: 'All of Dubai', tiles: 2400, mb: 310, have: 0 }]), download: async id => log('download', id), remove: async id => log('remove', id) },
    sync: mockSync(),
    room: (id, x, y) => log('room', id, x, y), life: { state: lifeState, move: id => { const n = moveTo(prof.value, id); if (n) prof.set(n); return !!n; }, go: (id, way) => { log('out', id, way); return mayGo(prof.value, id, way); }, closeNote: () => prof.patch({ life: { ...lifeOf(prof.value), note: null } }) },
    openLook: () => go('create'), setLook: look => prof.patch({ look }), get parked() { return driving; }, rearView: () => {}, hudFloor: y => { (window as unknown as { floor: number }).floor = y; }, snap: async () => null, carSpaces: () => 2, cardsDue: () => !prof.value.play?.cards && !prof.value.history.length, cardsDone: () => prof.patch({ play: { ...(prof.value.play ?? { v: 1, best: {}, cards: false }), cards: true } }), hasBest: () => true, frameHero: () => {}, exportSave: () => JSON.stringify(prof.value), importSave: s => s.startsWith('{'), wipe: () => go('onboarding'),
  };
  return api;
}
/** An account without a server, for looking at the screens. */
function mockSync(): SyncApi {
  const state = new Store<SyncState>({ mode: 'guest', user: '', last: '', busy: false, error: '', save: 'none', wait: 0, code: '', ask: null }), yes = async () => true;
  return { state, signIn: async (user, _, create) => { state.patch({ mode: 'account', user, last: new Date().toISOString(), save: 'saved', code: create ? 'K7QM2-XRD9H-TV4WP-N3S8J' : '' }); return true; }, recover: async user => { state.patch({ mode: 'account', user, save: 'saved' }); return true; }, choose: async () => { state.patch({ ask: null }); return true; }, loaded: () => true, codeSaved: () => state.patch({ code: '' }), now: async () => {},
    signOut: async () => { state.patch({ mode: 'guest', user: '', save: 'none' }); return true; }, reach: async () => '', password: yes, newCode: yes, devices: async () => [{ id: '1', device: 'Chrome, Windows', created: '2026-12-20T10:00:00Z', expires: '', current: true }, { id: '2', device: 'Safari, iPhone', created: '2026-12-22T18:30:00Z', expires: '', current: false }], endDevice: yes, endOthers: yes, remove: yes, download: async () => '{}' };
}
