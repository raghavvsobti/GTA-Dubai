import { doorOf } from '../core/doorParts';
import { Glide } from '../render/glide';
import { lookOf } from './look';
import { still } from '../core/heard';
import { floorOf, garageAt, garageFloor } from '../core/garage';
import { PoliceShow } from './police/show';
import { endsDrive } from '../core/knock';
import { Street } from './street';
import { again } from '../core/again';
import { shared, STAGE_AT, startPacks } from '../core/packs';
import { personLine } from './personText';
import { isFinger } from './device';
import { Buzz, buckles } from './phone';
import * as THREE from 'three';
import { Feel } from './feel';
import { shake } from './crashSound';
import { Gang } from './gang/mode';
import { FALL, HURT, share } from '../core/blast';
import { FIRE, LIT } from '../core/burn';
import type { Hit } from './foot/down';
import { COUNTER, lifeText, Thirst } from './drink';
import { crashHurt, dropHurt, FEET, Health, KEEP, LOW, sideOf, TAKES, type Vital } from './health';
import { gangSound } from './gang/sound';
import { ODDS } from './khalas/book';
import { byOf, kw, pick3 } from './khalas/causes';
import { CRASH, LANDING, newKhalas, SUN, Sun, type Fate } from './khalas/ending';
import { toKerb } from './khalas/kerb';
import { Khalas } from './khalas/khalas';
import { khalasSound, warmSound } from './khalas/sound';
import { Shot } from '../render/khalas/shot';
import { blastLine } from './burnText';
import { keep, restore } from './tripKeep';
import { roadLabel } from '../core/roadLabel';
import { RoadGraph, some, whole, type Route, type RouteOptions, type Snap } from '../core/graph';
import { between, parse } from '../core/slices';
import { plainReady, plainTile, roughHeight } from '../core/plain';
import { tapers } from '../core/tapers';
import { buildManeuvers, type Phrase } from '../core/guidance';
import { light } from '../core/signals';
import { tollPrice } from '../core/salik';
import { Shops } from './shops';
import { packed } from '../core/paths';
import { Store } from '../core/store';
import { gunzip } from '../core/tile';
import { coachText, dict, placeName, speak, tx } from '../ui/i18n';
import { Actors } from '../render/actors';
import { codeLibrary } from '../render/library';
import { loadCar, loadModelFile } from '../render/models/load';
import type { CarModel } from '../render/models/assemble';
import { bikeRow } from '../core/bike';
import { Terrace, UP } from '../render/terrace';
import { asker, BEHIND, isWebKit, Seen } from '../render/seen';
import { WIDEST } from '../render/sun';
import { Hall } from './hall';
import { keepMode } from './gang/save';
import { addSatellite } from '../render/materials';
import { Post } from '../render/post';
import { CardTurn } from '../render/cardTurn';
import { Warm } from '../render/warm';
import { nearProgress, nearReady, pace, retryTextures, setTextures, textureState, texturesReady } from '../render/textures';
import { Probe } from '../render/probe';
import { MenuPerson } from './menuPerson';
import type { MarkFile } from '../core/marks';
import { nightUniform, type LandmarkRow } from '../render/models/landmarks';
import { beepGap, nearest, type Sense } from '../core/sensors';
import { SPECS, type Lever, type Vehicle } from '../core/vehicle';
import { GROUND_DROP } from '../core/ground';
import { RearCam } from '../render/rearcam';
import { nextStation } from './play/stations';
import { HOLD, report, talkAt, TIPS } from './play/talk';
import { Dash } from '../render/dash';
import { ownLook } from '../ui/paints';
import { pw, whyText } from '../ui/play/words';
import { RULES } from '../core/rules';
import { MODELS } from '../core/models';
import type { Block } from '../core/arm';
import { LapClock, lapText, nextCorner, planLap, placeOn, readCircuit, type Circuit, type Plan } from './play/track';
import { TrackLine } from '../render/trackLine';
import { WAY_REACH, WayLine } from '../render/wayLine';
import { wayAhead } from './wayAhead';
import { GhostCar } from '../render/ghost';
import { Bests, cleanRun, makeGhost, Recorder, Rival } from './play/best';
import { cardsNeeded, dailyId, dailyMission, dailyScore, dailySeed, dailyStreak, dubaiDay, gradeOf, isDaily, limitTime, newPlay, putBest, windowFor, type Window } from './play/daily';
import { CameraRig, CarRig, type Pose } from '../render/rig';
import { Ride } from './ride';
import { BIKE_CARS } from './fun/bikes';
import { Falling, type Splash } from '../render/rain';
import { Scene3, TIERS, type Tier } from '../render/scene';
import { drawSize, RESOLUTIONS, type Drawn, type Resolution } from '../render/resolution';
import { firstTier, fromMemo, Governor, type Gfx } from './governor';
import { MOST, turn, type Turning } from './turning';
import { stops, stopsBox } from './stops';
import type { Action, CoverageRow, GameApi, Hud, JourneyResult, Mission, MissionPreview, Mode, PlacePoint, Profile, Screen, Settings, SkillKey, Weather } from './api';
import { Audio } from './audio';
import { Autopilot } from './autopilot';
import { Cruise, personalDrive, takeover } from './driveAssist';
import { findBay } from './bays';
import { Capers, type CaperHost } from './capers/capers';
import { Cheats } from './cheats/cheats';
import { cheats } from './cheats/store';
import { modelOf } from './cheats/bring';
import { CheatShow } from './cheats/show';
import { chw } from './cheats/words';
import { fineOf } from './police/heat';
import { emptyPolice, type PoliceView } from './police/types';
import { sfx } from './capers/sfx';
import { Race, type RaceHost } from './race/race';
/** A closed road has no rules of traffic: no toll, no finding, no advice. */ const RACE_OFF = new Set(['say', 'finding', 'tip', 'hazard', 'toll', 'reroute', 'noroute']);
import { RoofToy } from '../render/roofToy';
import { Fun, type FunHost } from './fun/fun';
import { fw } from './fun/words';
import { dressPlate } from '../render/funPlate';
import { ACHIEVEMENTS, ASSESSMENTS, CARS, GOOD, HAZARDS, JOURNEYS, LESSONS, P, PARKING, PROPERTIES, TRAINS, dayKey, levelFor, rewardFor, timed, type BayKind } from './content';
import { bayState, Drive, type DriveEvent } from './drive';
import { SAND, SAND_TRACK, SandRun, sandAt, sandStart } from './sandrun';
import { LeadCar, SandTrail } from '../render/lead';
import { Input } from './input';
import { FOR_SALE, homeAgain, homeOf, homeView, housed, lifeOf, lived, mayGo, moveTo, newLife, payMonth, settled, wentOut, type LifeState, type Way } from './life';
import { DESERT, EXPLORE, heard, leavesMap, mapOnly, mayStart, fastRoad, midLane, roll, startFor } from './explore';
import { SideStop } from './story/stop';
import { aim, album, fit, photoKey, photosIn, shows } from './photos';
import { inside as inRing } from '../core/ground';
import { nextHome, Shift, windowFor as shiftWindow } from './shift';
import { bought, carGoal, paid, yardPay } from './shifts';
import { alive, near as stillNear, tried } from './story/still';
import { SHIFTS } from './content';
import { nameIn } from './sights';
import { makeStock } from './stock';
import { browserParts, Talk } from './voice/player';
import { Eye } from './eye';
import { aheadLines, navLines, type NavLines, type Turn } from './voice/nav';
import { Tape } from './replay';
import type { Cast } from '../render/cast';
import { AIR } from './ambience';
import { beat } from '../render/outings/lights';
import type { LiveStage } from '../render/outings/live';
import { findSpot, LookStage, RoomStage, Stage, type CastLike, type Show } from './story/director';
import { resetToy } from './story/toys';
import { Story } from './story/engine';
import { STORY_MISSIONS } from './story/missions';
import { OUTING_BEATS, OUTING_MISSIONS } from './story/outings';
import { SCRIPT } from './story/script';
import { OnFoot } from './foot/onFoot';
import { footstep } from './foot/steps';
import { TIMES } from '../core/water';
import { waterSound } from './waterSound';
import { shoreLine, towLine, TOWING, waterText } from './waterText';
import { LOOK, type Beat, type CastMember, type Line, type Look, type RoomId } from './story/types';
import { Places } from './places';
import { newProfile, save, type Trip } from './save';
import { savePendingStart, takePendingStart, type StartOptions } from './glRecovery';
import { SOUND, WorldSky, type Fixed } from './sky/live';
import { tripOf, type Trip as TripView } from './trip';
import { findSaved, sameSpot, savedWith } from './pins';
import { badSight, LampSensor, lightsOn, ownSky, steady, trafficAir } from './sky/weather';
import { SightBook, type SightsFile } from './sights';
import { makeSync } from './sync';
import { FAULTS, TASK_TEXT, YARD_AT, YARD_TEXT, YardPilot, YardRun } from './yard';
import { learnerKit } from '../render/learner';
import { YardView } from '../render/yard';
import { hasText, say, type TextKey } from './text';

/** Cars of other people: a taxi and the car of the driving institute. */
const TAXI = { spec: 'taxi_camry', colour: '#c4161c', damage: 0 }, SCHOOL_CAR = { spec: 'school_car', colour: '#f4f4f2', damage: 0 };
/** Before the first own car, drives with a licence use the friend's car. The first own car is used and has a dent. */
/** Paint for a car of Explore mode that is not in the garage. */
const FRIEND_CAR = { spec: 'corolla', colour: '#d9dadb', odometer: 0, damage: 0 }, FIRST_CAR = { spec: 'sunny', colour: '#7c8a94', odometer: 96400e3, damage: 18 };
export const query = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
/** Test aid: simulation steps per frame. Play always uses one. */
/** The browser has drawn what the page shows now. A tab in the background draws nothing, there it ends after 0.9 s. */
const painted = () => new Promise<void>(q => { setTimeout(q, 900); /* the interface draws one step after the change of the screen */ setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(q))), 30); });
/** Screens with an opaque drawn background. */
const COVERED = new Set<Screen>(['download', 'loading', 'onboarding', 'error']);
/** Nobody drives here, and a stop of the picture behind is not seen: the tier may step. */ const REST = new Set<Screen>(['loading', 'menu', 'paused', 'map', 'results', 'settings', 'missions', 'explore', 'daily', 'progress']);
/** localStorage: what the graphics chip of this device held, see governor.ts */
const GFX = 'dd.gfx';
/** New materials in one picture behind a cover. */
const FEW = 6;
const WARP = query.has('test') ? Math.max(1, Math.min(20, +(query.get('warp') ?? 1) || 1)) : 1;

/** Times the graphics context was lost in the last three minutes, in this window. */
const losses = (): number[] => { try { return (JSON.parse(sessionStorage.getItem('dd-gl-lost') ?? '[]') as number[]).filter(t => Date.now() - t < 180000); } catch { return []; } };
/** Place of the menu picture: the street to look for, and the camera there. off = angle beside the line to the Burj Khalifa. */
/** Id of the rule about a crash. */
const HIT = RULES.find(r => r.detector === 'collision')?.id;
const STAGE = { ...STAGE_AT, side: .5, yaw: -.78, off: -.22, el: .05, dist: 5, hour: 18.55, wet: 0, /** the sun of this picture stands low on the right, radians from north clockwise; the towers have their lights on */ sun: 3.15, lit: .95, warm: 2.6 };
/** Metres. Where nothing on the street is seen before this distance, the things of the street are left out. */ const HIDDEN = 240;
/** Lamps of a parked car after dark. */
/** A car that is ready for the terrace. */
type Shown = { m: CarModel; id: string; colour: string };
const PARKED = { lights: 'low', ind: 'off', wipers: false, last: { brake: 0 }, car: { gear: 0, park: true, kmh: 0, rpm: 0, manual: false, spec: { redline: 1 } } } as unknown as Drive;
/** The same hours as in src/render/rooms.ts, which loads only with the first room. */
const isNight = (h: number) => h > 18.3 || h < 6.1;
export class Game implements GameApi {
  hud: Hud = { cruiseKmh: 0, canCruise: false, chauffeur: false, canChauffeur: false, speed: 0, limit: 0, limitEstimated: false, gear: 'D', rpm: 0, manual: false, steer: 0, throttle: 0, brake: 0, handbrake: false, indicator: 'off', blink: false, lights: 'off', wipers: false, seatbelt: false, road: '', roadNamed: false, roadRef: '', nextRoad: '', district: '', x: P.karama.x, y: P.karama.y, heading: 0, lanes: 0, own: -1, lanesEstimated: false, nav: null, score: 100, coach: [], signal: null, parking: null, yard: null, rear: null, best: null, track: null, radio: null, ride: false, objective: '', clock: 12, weather: 'clear', fps: 60, damage: 0, money: 0, traffic: [], mapReady: false, notice: '' };
  screen = new Store<Screen>('loading'); settings = new Store<Settings>(save.settings()); profile: Store<Profile>; loading = new Store({ stage: 'map', pct: 0 }); backdrop = new Store<number | null>(null); result = new Store<JourneyResult | null>(null); preview = new Store<MissionPreview | null>(null); activeRoute = new Store<Route | null>(null); error = new Store(''); /** pixels of the picture now, for the settings screen */ drawn = new Store<Drawn>(drawSize({ w: 1, h: 1 }, 1, 'auto', 'medium'));
  graph: RoadGraph | null = null; manifest: any = null; cars = CARS; properties = PROPERTIES; lessons = LESSONS; missions: Mission[] = [...JOURNEYS, ...SHIFTS, ...ASSESSMENTS, ...HAZARDS, ...PARKING, ...timed()]; readonly stock = makeStock(query.has('test') && !query.has('stock')); sync: GameApi['sync']; story: Story;
  private s3!: Scene3; private actors!: Actors; private rig!: CarRig; private cam!: CameraRig; private rain!: Falling; private places!: Places; private audio = new Audio(); private input!: Input; private hasProfile: boolean;
  private drive: Drive | null = null; private auto: Autopilot | YardPilot | null = null; private opts: StartOptions | null = null; private mission: Mission | null = null; private lastRun: StartOptions | null = null; private tape = new Tape(); readonly clip = this.tape.clip; private rp = false; private view = 0; private hour = 12; private wet = 0; private readonly sky = new WorldSky(); private horn = false; private stg: { spec: string; colour: string; cx: number; cy: number; w?: number; h?: number } | null = null; private focus = { x: P.burj.x + 60, y: P.burj.y - 190 }; private stagePose: Pose | null = null;
  private tierName: Tier['name'] = 'medium'; private fpsT = 0; private fpsN = 0; private gov = new Governor({ tier: 'medium', scale: 1, lean: false }, { phone: false, tiers: false, scales: false }); private gpu = ''; private lean = false; private last = 0; private hudT = 0; private tripT = 0; private coachId = 0; private speaking = 0; private noticeT = 0; private seenPlaces = new Set<string>(); private bayMesh: THREE.Group | null = null; private carWant = ''; private carLoad: Promise<void> | null = null; private dead = false; private pendingStart: StartOptions | null = null; private restoring: Trip | null = null; private post: Post | null = null;
  readonly sights = new SightBook({ profile: () => this.profile, hud: this.hud, lang: () => this.lang, scene: () => this.s3, car: () => this.drive?.car ?? null, plain: () => this.loose, home: () => this.home(), note: (t, s) => this.note(t, s), guide: t => { this.coach('info', t, undefined, 12); this.voice(t, true); },
    visit: async (x, y) => { this.closeStage(); this.rig.hide(); this.focus = { x, y }; await this.waitTiles(x, y, 20, 95, 300); }, leave: () => { this.stagePose = null; this.homeSky(); }, sky: h => { this.hour = h; this.weather(); } });
  private base = 'world/';
  /** Things to do in Explore Dubai: fares, parcels, parking spots, coffee and the stamps of the book, see fun/fun.ts. */
  readonly fun = new Fun({ profile: () => this.profile, hud: this.hud, lang: () => this.lang, graph: () => this.graph!, scene: () => this.s3, world: () => this.s3.world, sights: () => this.sights.list.value, guide: to => { this.guideTo(to, undefined, [], false); }, guiding: () => !!this.activeRoute.value, district: (x, y) => this.places.district(x, y), districtName: n => this.districtName(n), reduced: () => this.settings.value.reduceMotion, note: (t, s) => this.note(t, s), chime: ok => this.audio.chime(ok), stampSound: () => this.audio.stamp(), jolt: () => this.audio.tick(170, .05, .09) } satisfies FunHost);
  readonly capers = new Capers({ profile: () => this.profile, hud: this.hud, lang: () => this.lang, drive: () => this.drive, scene: () => this.s3, actors: () => this.actors, circuit: () => this.circuit, cam: () => this.cam, horn: () => this.horn, reduced: () => this.settings.value.reduceMotion, night: () => this.nightLevel(), canvas: () => this.canvas, open: () => !!this.drive && this.loose && !this.inStory && this.opts?.mode === 'explore' && !this.gang.on && !this.foot.on, explore: async o => { const was = this.lastExplore; await this.explore(o); this.lastExplore = was; }, car: async (id, colour) => { await this.putCar(id, colour ?? ownLook(id)); if (this.drive && SPECS[id]) this.drive.car.spec = SPECS[id]; }, own: async () => { const c = this.anyCar(); await this.putCar(c.spec, c.colour); if (this.drive && !this.busy) this.drive.car.spec = SPECS[c.spec] ?? this.drive.car.spec; }, sky: f => this.setSky(f && { ...f, runs: true }), guide: to => { this.guideTo(to, undefined, [], false); }, guiding: () => !!this.activeRoute.value, snap: () => this.snap(), sound: (n, w, t) => sfx(this.audio.bus, n, w, t), release: () => this.input.release(), model: async (id, colour) => (await loadCar(id, colour)).root, linked: async most => { await this.shaders?.done(most); }, error: e => { console.error(e); this.note(e instanceof Error ? e.message : String(e), 8); } } satisfies CaperHost); private toy = new RoofToy();
  /** Race: closed real roads and dunes, see race/race.ts. */
  readonly race = new Race({ profile: () => this.profile, hud: this.hud, lang: () => this.lang, drive: () => this.drive, scene: () => this.s3, actors: () => this.actors, cam: () => this.cam, reduced: () => this.settings.value.reduceMotion, night: () => this.nightLevel(), canvas: () => this.canvas, wet: () => this.wet, cheated: () => cheats.used, ghosts: () => this.settings.value.ghost, paint: id => this.profile.value.xpaint ?? this.profile.value.cars.find(c => c.spec === id)?.colour ?? ownLook(id),
    explore: async o => { const was = this.lastExplore; await this.explore(o); this.lastExplore = was; }, car: async (id, colour) => { await this.putCar(id, colour ?? ownLook(id)); }, sky: f => this.setSky(f && { ...f, runs: false }), near: async (x, y) => { this.focus = { x, y }; await this.waitTiles(x, y, 20, 95); }, quit: () => { this.go('race'); }, json: p => this.json(p), sound: n => sfx(this.audio.bus, n), chime: ok => this.audio.chime(ok), release: () => this.input.release(), linked: async most => { await this.shaders?.done(most); }, replay: d => { this.tape.load(d.frames, d.t, []); this.replay(-1); }, error: e => { console.error(e); this.note(e instanceof Error ? e.message : String(e), 8); } } satisfies RaceHost);
  /** A caper or a race has the street: no police, no jobs, no walking. */ private get busy() { return this.capers.busy || this.race.on; }

  constructor(private canvas: HTMLCanvasElement) {
    const p = save.profile(); this.hasProfile = !!p; this.profile = new Store(p ?? newProfile('Driver')); this.profile.subscribe(v => { if (this.hasProfile) save.setProfile(v); }); this.settings.subscribe(s => { save.setSettings(s); this.applySettings(); });
    this.loadSky(); this.profile.subscribe(() => this.loadSky());
    this.story = new Story(SCRIPT, { load: () => this.profile.value.story ?? null, spoken: l => this.settings.value.voice ? this.talk.seconds(l.who, l.text[this.settings.value.lang], this.settings.value.lang) : 0, show: (k, b) => this.showStory(k, b), act: step => { (this.scene as Partial<LiveStage> | null)?.act?.(step); if (step.startsWith('air') || step.startsWith('belt') || step.startsWith('cup')) this.audio.amb?.cue(step.split('-')[0] as 'air'); }, drive: b => this.start({ mode: b.t === 'yard' ? 'parking' : 'navigate', mission: b.t === 'yard' ? undefined : b.mission, story: true, ...(b.t === 'drive' && b.ahead ? { sky: { weather: 'clouds' as const, hour: 18.1, runs: true } } : {}) }), prepare: b => { this.warm(b); if (this.settings.value.voice) this.talk.part(b, this.settings.value.lang); },
      save: (s, o = {}) => {
        const q = this.profile.value; let n: Profile = { ...q, story: s, money: Math.max(0, q.money + (o.money ?? 0)), ...(o.car || !s && !q.cars.length ? { cars: [...q.cars, { ...(o.car ? FIRST_CAR : FRIEND_CAR) }], activeCar: q.cars.length } : {}), updated: new Date().toISOString() };
        if (o.shift) n = paid(n, o.shift); if (o.home) n = housed(n, o.home, o.again); if (o.month) n = payMonth(n, o.month); if (o.end || !s) n = settled(n); if (!s && !n.life!.home && !n.properties.length) n = { ...n, properties: ['karama'], home: 'karama' }; this.profile.set(n);
      } });
    this.story.view.subscribe(() => this.lines()); this.life.state.set(lifeOf(this.profile.value)); this.profile.subscribe(p => { const l = lifeOf(p); if (l !== this.life.state.value) this.life.state.set(l); });
    this.sync = makeSync(this.profile, q => {
      const other = q.id !== this.profile.value.id || !this.hasProfile, beat = this.story.beat?.id; this.hasProfile = true; this.profile.set(q); this.story.refresh();
      if (this.drive && other || beat !== this.story.beat?.id && ['scene', 'card', 'phone', 'theory'].includes(this.screen.value) || this.screen.value === 'onboarding') this.go('menu');
    }, undefined, { leave: () => this.wipe() });
  }
  private async bin(p: string) { const r = await fetch(packed(this.base + p)); if (!r.ok || r.headers.get('content-type')?.includes('html')) { console.error('map file missing', p); throw new Error(say('map_missing', this.settings.value.lang)); } return r.arrayBuffer(); }
  /** The same for the big files that come while somebody may be driving already: read in small steps. */ private big<T>(p: string): Promise<T> { return this.bigs[p] ??= (async () => between(parse<T>(p.endsWith('.gz') ? new TextDecoder().decode(await gunzip(await this.bin(p))) : await (await shared(this.base + p)).text())))().catch(e => { delete this.bigs[p]; throw e; }); } private bigs: Record<string, Promise<any>> = {};
  private async json<T>(p: string): Promise<T> { return JSON.parse(new TextDecoder().decode(await gunzip(await this.bin(p)))); }

  /** The first choice stands on the screen before the city is loaded. A step that needs the city waits here behind the loading panel; the last one counts. */
  up = false; private later: (() => unknown) | null = null;
  private city(f: () => unknown) { if (this.up || this.dead) return true; this.later = f; this.screen.set('loading'); return false; }

  /** The one context of the page. Who asks again gets the same. */ private card() { return this.canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' }); }
  /** The whole game comes to the device before anything of it is shown, see stock.ts. The graphics chip says which pictures this device gets. False = the page starts again. */
  private async whole(): Promise<boolean> {
    const gl = this.card(); if (!gl) return true; const off = this.stock.view.subscribe(v => { if (v.phase !== 'off' && v.phase !== 'done' && this.screen.value !== 'download') this.screen.set('download'); });
    const level = this.pickTier(gl); await this.stock.open(() => ({ level, phone: isFinger(), lang: this.settings.value.lang })); off(); if (gl.isContextLost()) { this.contextLost(); return false; } if (this.screen.value === 'download') this.screen.set('loading');
    /* other pictures or another voice since the download: they come while the menu is open */ this.screen.subscribe(s => { if (s === 'menu') setTimeout(() => { if (this.screen.value === 'menu' && !this.gov.trying && !losses().length) void this.stock.more({ level: this.tierName, phone: isFinger(), lang: this.settings.value.lang }); }, 5000); });
    return true;
  }

  async boot() {
    const known = this.hasProfile; try {
      if (known && !query.has('m') && !query.has('free')) { try { this.pendingStart = takePendingStart(sessionStorage, this.profile.value.id); } catch { /* private mode */ } }
      if (typeof DecompressionStream === 'undefined') throw new Error(say('old_browser', this.lang));
      /* no pause where nothing is downloaded: the page and the tests read the screen right after boot() */ if (this.stock.on && !await this.whole()) return;
      // A new player chooses while the city loads. The files of the city start after the choice is painted, so they do not hold it up.
      if (!known && !query.has('m') && !query.has('free')) { this.screen.set('onboarding'); await painted(); }
      const step = (stage: string, pct: number) => this.loading.set({ stage, pct }); step('map', 5); startPacks('near'); this.manifest = await (await fetch(this.base + 'manifest.json', { cache: 'no-cache' })).json(); step('roads', 15); const listed = fetch(`${this.base}shops/tiles.json`).then(r => r.ok ? r.json() as Promise<string[]> : null).catch(() => null), [graph, idx] = await Promise.all([RoadGraph.load(p => this.bin(p)), this.json<{ places: any[]; districts: any[] }>('places.json.gz')]); this.graph = graph; graph.setSalik(this.manifest.salik); step('places', 45); this.places = new Places(idx.places, idx.districts, graph); const named = new Set(await listed ?? []);
      // Read the real canvas once. A separate probe context costs another GPU allocation on WebKit.
      const gl = this.card();
      if (!gl) throw new Error(say(isFinger() ? 'no_webgl_touch' : 'no_webgl_keys', this.lang));
      this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.contextLost(); });
      this.tierName = this.pickTier(gl); try { this.s3 = new Scene3(this.canvas, this.manifest.tiles, this.base, this.tier(), gl); } catch (e) { if (gl.isContextLost()) { this.contextLost(); return; } throw /webgl/i.test(String(e)) ? new Error(say(isFinger() ? 'no_webgl_touch' : 'no_webgl_keys', this.settings.value.lang)) : e; } this.s3.shops = named; this.s3.onTile.push((t, g) => addSatellite(g, t.key, this.base)); void setTextures(this.s3.renderer, this.tierName, './assets/textures/'); this.post = new Post(this.s3.renderer, this.s3.scene, this.s3.camera, TIERS[this.tierName]); this.post.sun = this.s3.sun; const half = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }); this.turn = new CardTurn(this.s3.renderer.getContext() as WebGL2RenderingContext); this.shaders = new Warm(this.s3.renderer, this.s3.scene, this.s3.camera, () => this.post?.active ? half : null, undefined, () => `${this.s3.lit} ${this.post?.active ? 'target' : 'screen'}`, () => this.s3.lit === 'shadows' ? half : null); 
      this.actors = new Actors(this.s3, codeLibrary()); this.actors.street.names = graph.names; this.s3.world.side.graph = graph; { const joints = tapers(graph); this.s3.setTapers(joints); plainReady(graph); this.s3.standIn = k => plainTile(graph, this.s3.world, k, joints, this.rough); this.s3.onReal = k => this.settle(k); } this.s3.world.minSpeed = new Map(Object.entries((this.manifest.min_speed ?? {}) as Record<string, number[]>).flatMap(([v, l]) => l.map(e => [e, +v] as [number, number]))); this.actors.salik.setGates(this.manifest.salik, graph); this.rig = new CarRig(this.s3); this.cam = new CameraRig(this.s3); this.rain = new Falling(this.s3); this.input = new Input(() => this.settings.value, (a, d) => this.action(a, d), () => this.screen.value === 'driving' && !this.cardsDue()); step('graphics', 60); void this.extras(); void this.loadShops();
      document.addEventListener('visibilitychange', () => { this.asleep ||= document.hidden; }); if (query.has('debug')) { stops.start(); stopsBox(() => `${this.gpu || 'unknown card'}  ${this.tierName} ${this.gov.state.scale}${this.gov.wish ? ` (${this.gov.wish} waits)` : ''}  ${this.drawn.value.w} x ${this.drawn.value.h}  ${this.hud.fps} fps`); }
      addEventListener('resize', () => this.resize()); const ratio = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { this.resize(); ratio(); }, { once: true }); ratio(); /* another screen, or the zoom of the browser */ for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, () => { this.audio.unlock(); /* a press on a covered screen comes first: no picture nobody sees for a second */ if (COVERED.has(this.screen.value)) this.turn?.rest(1000); }, { passive: true, capture: true }); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.persistTrip(); if (this.screen.value === 'driving') this.pause(); } }); addEventListener('pagehide', () => this.persistTrip());
      this.applySettings(); void this.law.load().catch(e => console.warn('police not drawn', e)); this.homeSky(true); const c = this.car(); await this.putCar(c.spec, c.colour); if (this.dead) return; /* the street of the menu picture: showStage looks there too, so the wait and the loading mean the same place */ const f = this.focus = { x: STAGE.x, y: STAGE.y }; this.s3.update(f.x, f.y, 0, 0, .016); this.last = performance.now(); requestAnimationFrame(t => this.frame(t)); await this.waitTiles(f.x, f.y, 60, 98); /* a player who sees the city next gets it whole. Behind the choice of a new player the rest follows, and start() waits for it */ if (this.dead) return; if (this.screen.value !== 'onboarding') await this.shaders!.done(); if (this.dead) return; step('ready', 100); this.hud.mapReady = true; this.daily();
      this.up = true; this.actors.fleet.rest();
      if (this.pendingStart) { const pending = this.pendingStart; this.later = null; await this.start(pending); return; }
      const t = save.trip(); if (t && known && !query.has('fresh')) {
        this.restoring = t;
        try { await this.recover(t); return; } catch (e) { if (this.dead) { save.setTrip(t); this.pendingStart = null; return; } console.warn('trip not restored', e); save.setTrip(null); }
        finally { this.restoring = null; }
      } const l = this.later; this.later = null; if (l) await l(); else if (this.screen.value === 'loading') this.screen.set(this.hasProfile ? 'menu' : 'onboarding');
    } catch (e) { if (this.dead) return; console.error(e); this.fail(e instanceof TypeError && /fetch|load failed|network/i.test(e.message) ? say('map_missing', this.lang) : e instanceof Error ? e.message : String(e)); }
  }
  /** The real piece of the map comes under the car, and its road can lie higher or lower than the plain one: the car keeps its height over the road. */
  private settle(key: string) {
    const d = this.drive, c = d?.car, w = this.s3.world; if (!d || !c || key !== `${Math.floor(c.x / 1000)}_${Math.floor(c.y / 1000)}`) return; const p = d.pos, on = p && !c.offWheels ? p.edge : null, z = () => { if (!on) return w.terrain(c.x, c.y); const q = w.project(on, c.x, c.y); return w.at(on, 1, q.s, 0).z; }, over = c.z - z();
    return () => { c.z = z() + over; d.locate(); };
  }
  /** height of the land where no piece of the map is loaded, in rough steps */ private rough: ((x: number, y: number) => number) | undefined;
  /** Models, skyline and the far map arrive after the first picture. Each one is optional. */
  private async extras() {
    try { const { blendLibrary } = await again(() => import('../render/city')), l = await blendLibrary(); this.actors.setLibrary(l); this.nights = [...l.night, ...this.nights]; } catch (e) { console.warn('models', e); }
    try { this.nights = [...this.nights, nightUniform]; const d = await this.big<{ landmarks: LandmarkRow[] }>('landmarks.json'); /* without the outlines the city is still drawn */ try { const { Marks } = await again(() => import('../render/city')); this.s3.world.solids.show(await between(Marks.build(d.landmarks, await this.big<MarkFile>('marks.json.gz')))); delete this.bigs['marks.json.gz']; } catch (e) { console.warn('marks', e); } await this.actors.sights.set(d.landmarks); } catch (e) { console.warn('landmarks', e); }
    try { const [f, d] = [await this.big('sights.json'), await this.big('landmarks.json')]; this.bigs = {}; this.missions.push(...this.sights.load(f as SightsFile, (d as { landmarks: LandmarkRow[] }).landmarks)); } catch (e) { console.warn('places', e); }
    try { const f = await this.json<{ x0: number; y0: number; w: number; h: number; step: number; cols: number; rows: number; z: number[] }>('far.json.gz'); this.rough = roughHeight(f); const { farTerrain } = await again(() => import('../render/city')); this.s3.setFar(farTerrain(f, this.base + 'far.webp', this.s3)); } catch (e) { console.warn('far terrain', e); }
    try { const { skylineMaterial } = await again(() => import('../render/city')); this.actors.setSkyline(await this.json<number[][]>('skyline.json.gz'), skylineMaterial(this.nights)); } catch (e) { console.warn('skyline', e); }
  }
  /** Phones drop the graphics context in the background or when memory is short. Save, wait for it, start again at low quality. */
  private contextLost() {
    if (this.dead) return; this.persistTrip(); this.dead = true; const now = Date.now(), l = [...losses(), now]; try { sessionStorage.setItem('dd-gl-lost', JSON.stringify(l)); } catch { /* private mode */ }
    const stop = () => { this.error.set(say('gl_lost', this.settings.value.lang)); this.screen.set('error'); }; if (l.length > 2 || !losses().length) { stop(); return; }
    let done = false, held = false; const again = () => { if (done) return; if (this.screen.value === 'onboarding') { /* no 3D is on the screen and somebody types a name or a password: the new start waits for the next step, the profile is saved by then */ if (!held) { held = true; const off = this.screen.subscribe(() => { off(); setTimeout(again); }); } return; } done = true;
      // This also captures a start requested after a loss while the profile form was open.
      try { savePendingStart(sessionStorage, this.profile.value.id, this.restoring || query.has('m') || query.has('free') ? null : this.pendingStart); } catch { /* private mode */ }
      location.reload(); }; this.canvas.addEventListener('webglcontextrestored', again, { once: true });
    const wait = () => setTimeout(() => { if (done) return; if (document.hidden) wait(); else again(); }, 4000); wait();
  }
  private fail(m: string) { if (this.dead) return; if (this.s3 && (this.s3.renderer.getContext().isContextLost() || /WebGL(Shader|Program)\b/.test(m))) { /* the phone took the 3D picture away in the middle of the work, the event of it comes later */ this.contextLost(); return; } this.dead = true; this.persistTrip(); this.error.set(m); this.screen.set('error'); }
  /** Waits for the streets around a point. A device that builds them slowly gets time: only time in which the page itself ran counts.
   *  45 seconds without progress end the wait when a map file failed or none came in. After 4 minutes it ends in any case. */
  /** quick: for a scene of the story. It gives up when the pieces of the city failed and two more tries (one every 4 s) brought nothing, or when nothing new came for 12 s. */
  private async waitTiles(x: number, y: number, a: number, b: number, r = 350, quick = false, /** false = another screen came first */ live: () => boolean = () => true) {
    const st = this.s3.stats, f0 = st.failed; let p = a, idle = 0, all = 0, seen = st.fetched + st.tiles, bytes = 0, still = 0, t0 = performance.now(); retryTextures();
    for (;;) {
      if (this.dead) throw new Error('graphics context lost'); if (!live()) throw new Error('late'); const tiles = this.s3.ready(x, y, r); if (tiles && (nearReady() && this.s3.boards.idle(x, y, 300) || still > 30000)) return;
      const t = performance.now(), dt = Math.min(400, t - t0); t0 = t; idle += dt; all += dt; if (st.fetched + st.tiles > seen) { seen = st.fetched + st.tiles; idle = 0; }
      if (!tiles && (all > 240000 || idle > 45000 && (st.failed > f0 || !st.fetched) || quick && (idle > 12000 || idle > 9000 && st.failed > f0))) throw new Error(say('no_tiles', this.settings.value.lang));
      // The bar counts bytes: the small textures of road, walls and shops, and about 100 KB for each piece of the city. 30 seconds without a new byte end the wait for textures, they follow later.
      const q = nearProgress(), m = this.s3.around(x, y, r); still = q.got > bytes ? 0 : still + dt; bytes = Math.max(bytes, q.got); p = Math.max(p, a + (b - a) * (q.got + m.got * 1e5) / Math.max(1, q.of + m.of * 1e5)); this.loading.set({ stage: 'streets', pct: Math.round(p) }); await new Promise(f => setTimeout(f, 120));
    }
  }

  // Settings and quality ------------------------------------------------------------------------------------------
  /** Where to start: the tier of the player, or what this graphics chip held last time, or a guess from its name. The frames decide from there, see governor.ts. */
  private pickTier(gl: WebGL2RenderingContext): Tier['name'] {
    const q = query.get('q') ?? this.settings.value.quality, lost = losses().length > 0, fixed = q in TIERS, phone = isFinger(); let start: Gfx = { tier: lost ? 'low' : fixed ? q as Tier['name'] : 'medium', scale: 1, lean: false }, top: Tier['name'] | undefined;
    if (!lost) { const d = gl.getExtension('WEBGL_debug_renderer_info'), n = this.gpu = String(d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '');
      let m = null; try { m = fromMemo(JSON.parse(localStorage.getItem(GFX) ?? 'null'), n); } catch { /* private mode */ } if (!fixed) { start = m ? { tier: m.tier, scale: m.scale, lean: m.lean } : { tier: firstTier(n, phone), scale: firstTier(n, phone) === 'low' ? .75 : 1, lean: false }; top = m?.top; } }
    this.gov = new Governor(start, { phone, tiers: !lost && !fixed, scales: !query.has('q') && this.wish() === 'auto', top }); this.lean = this.gov.state.lean; return start.tier;
  }
  /** The resolution the player asked for. ?res= sets it for one run. With ?q= and no ?res= the picture has a fixed size, so tools and tests get the same pixels every time. */
  private wish(): Resolution { const q = query.get('res'), v = q === null ? query.has('q') ? 'native' : this.settings.value.resolution : q === 'auto' || q === 'native' ? q : +q; return RESOLUTIONS.includes(v as Resolution) ? v as Resolution : 'auto'; }
  /** A phone that cannot hold its frames gives up far streets and balconies before it gives up more pixels. */
  private tier(): Tier { const t = TIERS[this.tierName]; return this.lean ? { ...t, radius: Math.round(t.radius * .75), balcony: t.balcony * .6 } : t; }
  private setTier(n: Tier['name'], lean = false) { if (n === this.tierName && lean === this.lean) return; const same = n === this.tierName; this.tierName = n; this.lean = lean; const look = this.s3.lit; this.s3.applyTier(this.tier()); if (!same) { this.post?.setTier(TIERS[n]); if (this.s3.lit !== look) this.turning = { own: false, end: performance.now() + MOST }; if (!this.gov.trying) void setTextures(this.s3.renderer, this.texTier = n); } if (this.drive) { this.drive.traffic.max = this.maxTraffic(); this.drive.traffic.people = TIERS[n].people; } this.size(); }
  private maxTraffic() { return Math.round(TIERS[this.tierName].traffic * (this.lean ? .8 : 1)); }
  /** weather and time of the settings when they were last read */ private skyWish = '';
  private applySettings() { const s = this.settings.value; still.on = s.reduceMotion; this.audio.set(s.volume, s.music); if (!this.s3) return; if (s.quality !== 'auto' && !query.has('q')) this.setTier(s.quality); if (this.gov.state.tier !== this.tierName) this.gov.reset({ tier: this.tierName, lean: false }); this.gov.set({ tiers: s.quality === 'auto' && !query.has('q') && !losses().length, scales: !query.has('q') && this.wish() === 'auto' }); this.size(); this.cam.reduce = this.s3.calm = s.reduceMotion; this.cam.mode = this.chauffeur ? 'cockpit' : s.camera; if (this.drive) { this.drive.car.assists = { ...s.assists }; this.drive.car.holdReverse = s.holdReverse; this.drive.car.manual = !this.chauffeur && s.transmission === 'manual' && !this.drive.car.spec.ev; this.drive.traffic.density = this.mission?.density ?? s.density; this.drive.traffic.max = this.maxTraffic(); } if (this.drive) { /* Explore begins with its own sky. A new wish in the settings changes that one too */ const wish = `${s.weather} ${s.timeFlow} ${s.time}`; if (this.skyWish && wish !== this.skyWish && this.opts?.mode === 'explore') { this.sky.set({ hour: s.timeFlow ? this.hour : s.time, weather: s.weather === 'auto' ? undefined : s.weather, runs: s.timeFlow }, s); this.hour = this.sky.hour; } this.sky.step(0, s); if (this.screen.value === 'settings') this.sky.settle(s); } if (!this.drive && this.stagePose) this.homeSky(); else this.weather(); this.skyWish = `${s.weather} ${s.timeFlow} ${s.time}`; }
  /** The clock and the weather of this player. A profile from the account can be ahead of this device. */
  private skyId = ''; private loadSky() { const p = this.profile.value; if (p.id === this.skyId && (this.drive || (p.sky?.t ?? 0) <= this.sky.t + 1)) return; this.skyId = p.id; this.sky.load(p.id, p.sky); }
  private keepSky() { const p = this.profile.value, s = this.sky.save(); if (this.hasProfile && p.id === this.skyId && s.t > (p.sky?.t ?? 0) + 5) this.profile.patch({ sky: s }); }
  /** Menu and garage: always the last hour of sun, clear, with the light on the front and the side of the car and the road still wet from a shower. The world clock stays as it is. */
  private homeSky(force = false) { this.sky.hold(null, this.settings.value); this.hour = STAGE.hour; this.wet = STAGE.wet; this.s3.evening = { az: STAGE.sun, lit: STAGE.lit, sun: STAGE.warm }; this.s3.setSky(STAGE.hour, steady('clear'), STAGE.wet, force); }
  /** A scene, a room or a place on show sets its own hour and has clear weather. */
  private air() { return this.drive ? this.sky.now : this.hour !== this.sky.hour ? steady('clear') : badSight(this.sky.now.kind) && !this.sky.now.rain ? steady('haze') : this.sky.now; }
  private weather(force = false) { const n = this.air(); this.wet = this.drive || n === this.sky.now ? this.sky.wet : 0; this.s3.setSky(this.hour, n, this.wet, force); }
  /** The frame rate moves the resolution first, then far objects on a phone, then the tier. A step is kept for the next start. */
  private texTier: Tier['name'] | null = null;
  private tune(dt: number) {
    if (document.hidden) return; const cap = this.settings.value.fpsCap, was = this.gov.wish, g = this.gov.frame(this.asleep ? dt : this.gap, cap ? Math.min(60, cap) : 60, true); this.away = 0; this.hud.lowered = false; if (this.gov.slow && !this.toldSlow && !this.hud.notice) { this.toldSlow = true; this.note(say('quality_later', this.lang), 6); }
    if (g) this.step(g); else if (this.gov.wish !== was) this.keepGfx();
  }
  /** Seconds on a screen without driving. */ private away = 0; private toldSlow = false; /** real length of this frame in seconds */ private gap = 0; /** the page was hidden since the last frame */ private asleep = false;
  /** Behind a menu, the map or a loading screen: the step that waited, and then the pictures of a tier that has held. */
  private unseen(dt: number, scr: Screen) {
    if (document.hidden || !REST.has(scr)) { this.away = 0; return; } if ((this.away += dt) < .4 && scr !== 'loading') return; const down = this.gov.wish === 'down', g = this.gov.rest(); if (g) { this.step(g); if (this.turning) this.turning.own = true; this.toldSlow = false; this.hud.lowered = down && !!this.drive; return; }
    if (this.texTier !== this.tierName && !this.gov.trying) { if (this.texTier) void setTextures(this.s3.renderer, this.tierName); this.texTier = this.tierName; }
  }
  /** Other programs are being linked for a new tier. */ private turning: Turning | null = null;
  /** At the start of a picture: true while the last one has to stay, see turn(). The new size comes with the first new picture, because a canvas that gets a size is empty. */
  private held(scr: Screen) {
    const t = this.turning; if (!t) return false; const what = COVERED.has(scr) ? 'go' /* the loading screen waits for the shaders itself */ : turn(t, this.shaders?.missing ?? 0, performance.now(), scr === 'driving'); if (what === 'wait') return true;
    this.turning = null; if (what === 'undo') { this.step(this.gov.undo()); this.turning = null; } this.size(); return false;
  }
  private step(g: Gfx) { this.setTier(g.tier, g.lean); this.size(); stops.part('quality step'); this.keepGfx(); }
  private keepGfx() { if (this.gpu) try { localStorage.setItem(GFX, JSON.stringify(this.gov.memo(this.gpu))); } catch { /* private mode */ } }
  /** One figure in one room, as on the screen "Your look": every tier draws it with all pixels up to 2160 lines, four samples and the edge filter. Off puts the tier back. */
  portrait(on: boolean) { if (on === this.still) return; this.still = on; this.post?.setTune(on ? { samples: 4, edge: 'smaa' } : {}); this.size(); } private still = false;
  /** How many pixels the picture gets: from the screen, the setting, the tier and the frame rate, see resolution.ts. */
  private size() {
    if (!this.s3 || this.turning) return; const c = this.canvas, css = { w: c.clientWidth || innerWidth, h: c.clientHeight || innerHeight }, on = !!this.post?.active, d = drawSize(css, devicePixelRatio || 1, this.still ? 'auto' : this.wish(), this.still ? 'high' : this.tierName, this.still ? 1 : this.gov.state.scale, on); this.s3.resize((d.cw + .01) / css.w);
    const full = d.w === d.cw && d.h === d.ch, w = full ? c.width : Math.min(d.w, c.width), h = full ? c.height : Math.min(d.h, c.height), o = this.drawn.value; this.post?.resize(w, h, c.width, c.height); this.s3.view.set(w, h); if (o.w !== w || o.h !== h || o.cw !== c.width || o.ch !== c.height || o.scale !== d.scale) this.drawn.set({ ...d, w, h, cw: c.width, ch: c.height });
  }
  private resize() { if (!this.s3) return; const up = this.s3.camera.aspect < .8; this.size(); if (this.stagePose && !this.drive && up !== this.s3.camera.aspect < .8) this.stageView(); }

  // Car and stage --------------------------------------------------------------------------------------------------
  private car() { const p = this.profile.value; return p.cars[p.activeCar] ?? p.cars[0] ?? FRIEND_CAR; }
  /** the car of the drive that runs or loads: what stands here after somebody looked at another one */ private taken: { spec: string; colour: string } | null = null;
  private putCar(id: string, colour: string): Promise<void> { this.hall.flush(this.stand); const plate = id === TAXI.spec ? undefined : this.profile.value.plate, k = id + colour + (plate ?? ''); if (this.carWant === k && this.carLoad) return this.carLoad.then(() => { /* the terrace had asked for it: no show now */ if (this.carWant === k) this.hall.flush(this.stand); }); this.carWant = k; this.carLoad = loadCar(id, colour).then(m => { if (this.carWant === k) { dressPlate(m, plate); this.rig.set(m, id, colour); } }); return this.carLoad; }
  /** The terrace where cars are shown, and how one leaves it and another one comes. */
  private terrace: Terrace | null = null; private readonly hall = new Hall<Shown>(); private greetT = 9; private wings = new THREE.Group(); private stand = (n: Shown) => { this.wings.clear(); this.probe?.release(); this.rig.set(n.m, n.id, n.colour); };
  stage(spec: string | null, colour = '#d9dadb', cx = .5, cy = .5, w?: number, h?: number) {
    if (!spec) { this.stg = null; const c = this.taken ?? this.car(); this.hall.home(); if (this.s3) void this.putCar(c.spec, c.colour); return; }
    if (!this.stg) { /* another car is only looked at: the one of the drive comes back */ if (this.drive && this.rig?.id) this.taken = { spec: this.rig.id, colour: this.rig.colour }; this.hall.home(); if (this.s3 && this.stagePose) this.stageView(); } this.stg = { spec, colour, cx, cy, w, h }; if (this.s3) this.showCar(spec, colour);
  }
  /** Another car for the terrace. All of it is loaded and its shaders are linked before it is seen, the old one makes room meanwhile. */
  private showCar(id: string, colour: string) {
    if (!this.rig.model || this.drive || !this.stagePose) { void this.putCar(id, colour); return; } const plate = this.profile.value.plate, k = id + colour + (plate ?? ''); if (this.carWant === k) return; this.carWant = k;
    this.carLoad = loadCar(id, colour).then(async m => { if (this.carWant !== k) return; dressPlate(m, plate); this.wings.visible = false; this.wings.clear(); this.wings.add(m.root); this.s3.scene.add(this.wings); await this.shaders?.done(1500); if (this.carWant !== k || this.rig.model === m) return; const n = { m, id, colour }; this.hall.bring(n); /* another paint, or the car that still stands there: at once */ if (!this.stg || this.drive || this.rig.id === id && this.hall.seen) this.hall.flush(this.stand); });
  }
  /** The next cars of the line, so a choice does not wait for the network. */ ahead(ids: string[]) { for (const id of ids) if (!bikeRow(id)) void loadModelFile(id).catch(() => {}); }
  /** The sound of the car that was taken. */ ignite(spec: string) { this.audio.ignite(!!SPECS[spec]?.ev, SPECS[spec]?.redline ?? 6000); this.greetT = 0; }
  orbit(dx: number, dy: number, zoom = 0) { const s = this.scene as Partial<LiveStage> | null; if (s?.orbit) s.orbit(dx, dy, zoom); else if (this.sights.view.value) this.sights.orbit(dx, dy, zoom); else if (this.foot.on) this.foot.orbit(dx, dy, zoom); else if (this.stg && !this.drive) { this.hall.drag(dx); this.cam?.orbit(0, dy, zoom); this.cam?.keep(.4, 13); } else this.cam?.orbit(dx, dy, zoom); }
  setCamera(c: Settings['camera']) { if (this.chauffeur) { this.cam.mode = c; this.cam.reset(); return; } this.settings.patch({ camera: c }); if (c === 'free') this.cam.arc(this.drive ? this.drive.car.heading : 0, .25, 9); this.cam.reset(); }

  // Story -----------------------------------------------------------------------------------------------------------
  private scene: Show | null = null; private folk = new THREE.Group(); private cast: Promise<CastLike> | null = null; private rang = 0;
  /** In the car of the desert guide: from the seat to outside and back. */
  seat() { const s = this.scene as Partial<LiveStage> | null; if (s?.view) s.view(s.inside ? 'out' : 'in'); }
  /** An outing in the open world, src/render/outings. */
  private async openLive(p: Extract<Beat, { t: 'scene' | 'task' }>, look: Look) {
    const run = ++this.roomRun, M = await again(() => import('../render/outings')), at = M.LIVE_AT[p.live!] ?? p.at, cast = await this.people(), live = () => run === this.roomRun; if (!live()) return false; this.left = this.focus; this.hour = p.hour; this.weather(); this.focus = { ...at }; if (p.live === 'then') Object.assign(this.focus, M.thenAt(p.id) ?? at); if (!M.ALONE.has(p.live!)) await this.waitTiles(this.focus.x, this.focus.y, 20, 85, 500, false, live); this.s3.scene.add(this.folk); resetToy(); const st = await M.openLive(p.live!, { s: this.s3, cast: cast as Cast, members: p.cast, look, hour: p.hour, beat: p, choices: this.story.state?.choices }, this.tierName); if (run !== this.roomRun || !this.post) { st.close(); return false; }
    this.scene?.close(); this.scene = st; if (st.room) { this.folk.removeFromParent(); st.room.scene.add(this.folk); } M.wire(st, this.post); this.dressed = JSON.stringify(look); this.lineAt = performance.now(); this.audio.stage(AIR[p.live!] ?? null); return true;
  }
  private lineAt = 0;
  /** Goes up with every new part of the story and every drive. A part that finishes loading later than that is out of date and must not take the screen. */
  private stageRun = 0;
  private closeStage() { if (this.backdrop.value !== null) this.backdrop.set(null); this.portrait(false); this.audio.stage(null); this.stageRun++; this.roomRun++; this.left = null; this.scene?.close(); this.scene = null; if (this.post) { this.post.scene = this.s3.scene; this.post.back = null; this.post.mood = null; } }
  /** The player stands beside the car on the menu, src/game/menuPerson.ts. */
  private beside = new MenuPerson({ people: async () => { const c = await this.people(); if (this.folk.parent !== this.s3.scene) this.s3.scene.add(this.folk); return c; }, ground: (_x, _y, z) => z, look: () => lookOf(this.profile.value), night: () => Math.max(.7, this.nightLevel()), toEye: (x, y, z) => { const o = this.s3.p(x, y, z, new THREE.Vector3()), e = this.s3.camera.position; return [e.x - o.x, o.z - e.z, z + e.y - o.y]; } });
  private people() { return this.cast ??= again(() => import('../render/cast')).then(async m => { const c: CastLike = new m.Cast(this.folk, (x, y, z, o) => { if (this.scene?.room || this.folk.parent !== this.s3.scene) o.set(x, z, -y); else this.s3.p(x, y, z, o); }); await c.load(); return c; }).catch(e => { this.cast = null; throw e; }); }
  /** Opens the screen for a part of the story. Scenes load their street first. When the 3D people do not load, the words still show. */
  private roomRun = 0;
  /** Opens a room in front of the city. false = the model is missing or another screen came first. */
  private async enter(id: RoomId, hour: number, cast: CastLike | null, members: CastMember[], look: Look, view = '', sign: () => void = () => {}) {
    const run = ++this.roomRun, live = () => run === this.roomRun, { Room } = await again(() => import('../render/rooms')); if (cast && (id === 'club' || id === 'camp')) await again(() => import('../render/outings/clips')).then(m => m.learn(cast as Cast)); const room = await Room.open(id, this.s3, view === 'look' && this.tierName === 'low' ? 'medium' : this.tierName, hour, null, view === 'look' ? 'downtown' : view, sign, live).catch(e => { if (!live()) return null; throw e; }); if (!room) return false; if (run !== this.roomRun || !this.post) { room.close(); return false; }
    this.scene?.close(); room.scene.add(this.folk); this.scene = view === 'look' && cast ? new LookStage(this.s3, room, cast, look) : new RoomStage(this.s3, room, cast, members, look); this.post.scene = room.scene; this.post.mood = room.info.bloom; this.rig.hide(); if (cast) this.audio.stage(AIR[id] ?? null); return true;
  }
  /** A live look into a home behind a see-through part of the screen. In the own home the player sits on the sofa, or stands at the window in the evening. */
  private shownHome = ''; private homeRun = 0; private homeAt = { x: .5, y: .5 };
  room(id: RoomId | null, cx = .5, cy = .5, home = '', ready?: (tour: import('./story/homeTour').HomeTour | null) => void) {
    const s = this.scene; if (!id) { this.shownHome = ''; this.homeRun = 0; if (s instanceof RoomStage) this.closeStage(); else this.roomRun++; return; } this.homeAt = { x: cx, y: cy }; const free = () => { const { x: cx, y: cy } = this.homeAt; if (this.scene) this.scene.free = Math.abs(cx - .5) + Math.abs(cy - .5) < .02 ? null : { x: cx - Math.min(cx, 1 - cx), y: cy - Math.min(cy, 1 - cy), w: 2 * Math.min(cx, 1 - cx), h: 2 * Math.min(cy, 1 - cy) }; };
    const v = this.profile.value, mine = !!home && home === (lifeOf(v).home || v.home), key = `${id} ${home} ${mine} ${isNight(this.sky.hour)}`;
    if (this.shownHome === key && this.homeRun === this.roomRun) return;
    if (!this.homeRun && s?.room?.id === id && s.room.night === isNight(this.sky.hour) && this.shownHome === key) { free(); return; }
    this.shownHome = key;
    const look = lookOf(v), me: CastMember[] = mine ? [{ who: 'hero', pose: 'sit', right: 0, ahead: 0, turn: 0 }] : [];
    let token = this.homeRun = ++this.roomRun;
    const failed = () => {
      if (token !== this.roomRun) return;
      this.shownHome = ''; this.homeRun = 0;
      if (this.scene instanceof RoomStage) this.closeStage();
      ready?.(null);
    };
    void (mine ? this.people() : Promise.resolve(null)).then(cast => {
      if (token !== this.roomRun) return false;
      token = this.homeRun = this.roomRun + 1;
      return this.enter(id, this.sky.hour, cast, me, look, homeView(home));
    }).then(ok => {
      if (token !== this.roomRun) return;
      const stage = this.scene;
      if (!ok || !(stage instanceof RoomStage)) { failed(); return; }
      this.homeRun = 0; free();
      const pose = mine ? (isNight(this.sky.hour) ? 'home-stand' : 'home-sit') : null;
      if (pose) stage.act(pose);
      ready?.(stage.tour(pose, () => this.scene === stage && token === this.roomRun));
    }).catch(e => { failed(); console.warn('room', id, e); });
  }
  /** The part after the one on show is known. Its code, its people and its files are fetched now, into the cache of the browser, so that the part opens faster. Nothing is drawn and nothing changes on the screen. */
  private warmed = '';
  private warm(b: Beat) {
    if (this.warmed === b.id || !this.s3 || !this.manifest) return; this.warmed = b.id; const get = (u: string) => void fetch(new URL(u, document.baseURI).href).then(r => r.arrayBuffer()).catch(() => { /* the part loads it itself */ });
    setTimeout(() => {
      const place = b.t === 'scene' || b.t === 'task' ? b : null, inside = place?.room ?? (place?.live === 'camp' ? 'camp' : undefined), have = new Set<string>(this.manifest!.tiles);
      if (place) { void this.people().catch(() => {}); if (inside) { void again(() => import('../render/rooms')); get(`${import.meta.env.BASE_URL}assets/models/room_${inside}.glb`); } }
      const at = b.t === 'drive' || b.t === 'ride' ? this.find(b.mission)?.from : place && !inside ? (place.t === 'scene' ? place.spot : undefined) ?? place.at ?? P.karama : null; if (!at) return;
      for (let i = Math.floor((at.x - 450) / 1000); i <= Math.floor((at.x + 450) / 1000); i++) for (let j = Math.floor((at.y - 450) / 1000); j <= Math.floor((at.y + 450) / 1000); j++) if (have.has(`${i}_${j}`)) get(packed(`${this.base}t/${i}_${j}.json.gz`));
    }, 300);
  }
  /** What loads for the story stops here, the open stage stays. The city goes back to the place that it left. */
  private halt() { this.stageRun++; if (this.screen.value !== 'loading') return; this.roomRun++; if (this.left) this.focus = this.left; this.left = null; }
  /** where the city was before a part of the story asked for its street */ private left: { x: number; y: number } | null = null;
  private async showStory(k: 'scene' | 'card' | 'phone' | 'theory' | 'menu' | 'create', b: Beat | null): Promise<void> {
    if (!this.city(() => this.showStory(k, b))) return;
    if (this.drive) this.leave(); if (this.backdrop.value !== null) this.backdrop.set(null); if (k !== 'scene' && k !== 'create') { if (k === 'menu' || k === 'theory') this.closeStage(); else this.halt(); this.go(k); return; }
    const place = b?.t === 'scene' || b?.t === 'task' ? b : null, inside = place?.room ?? (place?.live === 'camp' ? 'camp' : undefined);
    if (place?.live && !inside) { const look = lookOf(this.profile.value); this.closeStage(); this.screen.set('loading'); this.loading.set({ stage: 'streets', pct: 20 }); const run = this.stageRun; try { if (await this.openLive(place, look) && run === this.stageRun) { this.go(k); this.lines(); } return; } catch (e) { if (run !== this.stageRun) return; console.warn('outing', place.live, e); } }
    if (place && inside) {
      const look = lookOf(this.profile.value); this.closeStage(); this.screen.set('loading'); this.loading.set({ stage: 'streets', pct: 40 }); const run = this.stageRun;
      try { const live = () => run === this.stageRun, cast = await tried(() => this.people(), live); if (run !== this.stageRun) return; this.loading.set({ stage: 'streets', pct: 70 }); this.folk.removeFromParent(); const open = await tried(() => alive(sign => this.enter(inside, place.hour, cast, place.cast, look, '', sign)), live); if (run !== this.stageRun) return; if (open) { this.dressed = JSON.stringify(look); this.go(k); this.lines(); return; } } catch (e) { console.warn('room', inside, e); if (run !== this.stageRun) return; this.plain(k, place.at); return; }
    }
    if (k === 'create') {
      const look = lookOf(this.profile.value); this.closeStage(); this.screen.set('loading'); this.loading.set({ stage: 'streets', pct: 30 }); const run = this.stageRun;
      try { const cast = await this.people(); if (run !== this.stageRun) return; this.loading.set({ stage: 'streets', pct: 60 }); this.folk.removeFromParent(); this.hour = 19; const open = await this.enter('twobed', 19, cast, [], look, 'look'); if (run !== this.stageRun) return; if (open) { this.scene!.free = this.heroFree; this.dressed = JSON.stringify(look); this.portrait(true); this.go(k); return; } } catch (e) { console.warn('look', e); if (run !== this.stageRun) return; }
    }
    this.s3.scene.add(this.folk); const sc = place, own = sc?.t === 'scene' ? sc.spot : undefined, at = own ?? sc?.at ?? P.karama, look = lookOf(this.profile.value); this.closeStage(); this.screen.set('loading'); this.loading.set({ stage: 'streets', pct: 20 }); const run = this.stageRun;
    try {
      const [cast] = await Promise.all([tried(() => this.people(), () => run === this.stageRun), (async () => { this.left = this.focus; this.focus = { x: at.x, y: at.y }; await this.waitTiles(at.x, at.y, 20, 95, 300, true, () => run === this.stageRun); })()]); if (run !== this.stageRun) return; const w = this.s3.world, spot = own ? { ...own, z: w.terrain(own.x, own.y) + .15 } : findSpot(w, at.x, at.y); if (!spot) throw new Error('no place for the scene ' + (b?.id ?? k));
      this.hour = sc?.hour ?? 16.6; this.weather(); this.focus = { x: spot.x, y: spot.y }; const T = TIERS[this.tierName]; this.scene = new Stage(this.s3, cast, spot, sc?.t === 'scene' ? sc : null, sc?.cast ?? [{ who: 'hero', pose: 'stand', right: 0, ahead: 0, turn: 0 }], look, T.traffic * .7, T.people); this.dressed = JSON.stringify(look); if (k === 'create') this.scene.free = this.heroFree;
    } catch (e) { if (run !== this.stageRun) return; console.warn('scene', e); this.plain(k, at); return; }
    this.go(k); this.lines();
  }
  /** The room or the street of a part did not come, after two more tries. The part plays in front of a still picture of the area, without the car of the menu. The steps and the lines work as always. */
  private plain(k: 'scene' | 'create', at: { x: number; y: number }) { this.closeStage(); this.backdrop.set(stillNear(this.sights.list.value, at)); this.go(k); this.lines(); }
  /** Sound, voice and camera for the line on show. */
  private lines() {
    const v = this.story.view.value, b = v.beat, l = v.call ? v.call.line : b?.t === 'scene' && this.screen.value === 'scene' ? b.lines[v.line] ?? null : b?.t === 'task' && this.screen.value === 'scene' ? (v.acted ? this.story.step()?.after : this.story.step()?.say) ?? null : null; if (b?.t === 'scene' || b?.t === 'task') { if (!v.acted) (this.scene as Partial<LiveStage> | null)?.rest?.(); this.scene?.speak(l?.who ?? null); }
    if (v.call?.ringing) { if (!this.rang) { const ring = () => { this.audio.tick(620, .14, .1); setTimeout(() => this.audio.tick(780, .16, .1), 170); }; ring(); this.rang = window.setInterval(ring, 1800); } } else if (this.rang) { clearInterval(this.rang); this.rang = 0; }
    const k = l ? `${b?.id}/${l.text.en}` : ''; if (k === this.spoken) return; this.spoken = k; this.lineAt = performance.now(); if (this.screen.value !== 'driving' || l) this.talk.stop(); if (l) this.speakLine(l); if (b && this.settings.value.voice) this.talk.part(b, this.settings.value.lang);
  }
  private spoken = ''; /** recorded voices first, the browser voice where a clip is missing */ private talk = new Talk(browserParts(l => dict(l).voice));
  private speakLine(l: Line) {
    const s = this.settings.value; if (!s.voice || l.who === 'hero' || l.who === 'system') return; const t = l.text[s.lang]; this.speaking = performance.now(); this.talk.say(l.who, t, { lang: s.lang, volume: Math.min(1, s.volume + .2), device: !!s.deviceVoice });
  }
  private showScene(dt: number) { const S = this.s3, L = this.scene as Partial<LiveStage> & Show, f = L.focus ?? this.focus, l = this.screen.value === 'create' ? lookOf(this.profile.value) : null, k = l ? JSON.stringify(l) : ''; if (l && k !== this.dressed) { this.dressed = k; this.scene!.dress(l); } this.rig.hide(); if (!this.scene!.room) S.update(f.x, f.y, 0, 0, dt); beat.calm = this.settings.value.reduceMotion; const song = this.audio.amb?.clock; if (song != null && this.scene!.room) beat.t = song - dt; this.scene!.step(dt, this.nightLevel(), beat.calm); if (L.speed !== undefined) this.audio.amb?.drive(L.speed, L.pull ?? 0);
    // The lines of a ride go on by themselves. The player can still tap to read faster.
    if (L.flow && this.screen.value === 'scene') { const v = this.story.view.value, b = v.beat, t = b?.t === 'scene' ? b.lines[v.line]?.text[this.lang] : undefined; if (t && performance.now() - this.lineAt > 3200 + t.length * 62) { this.lineAt = performance.now(); this.story.next(); } }
  }

  // Trips -----------------------------------------------------------------------------------------------------------
  go(s: Screen) { if (s !== 'loading') this.pendingStart = null; if (this.dead) { if (this.screen.value !== 'error') this.screen.set(s); return; } if (s === 'driving' && !this.drive || s !== 'onboarding' && s !== 'error' && s !== 'loading' && !this.city(() => this.go(s))) return; if (s === 'menu') this.pickExplore = false; /* back from the figure */ if (s === 'settings' && this.scene && !this.drive) this.closeStage(); this.newDay(); if (s === 'results' || s === 'replay') this.ghost?.hide(); if (s !== 'driving') this.keepSky(); if (s === 'menu') this.story.leaveVisit(); this.audio.mute(s !== 'driving'); if (s !== 'driving') { this.stopAids(); this.input?.release(); } if (this.screen.value === 'replay' && s !== 'replay') this.rp = false; if (['menu', 'race', 'garage', 'showroom', 'property'].includes(s)) { if (this.drive) this.leave(); this.closeStage(); } this.screen.set(s); }
  createProfile(name: string, story = false, play = true) { this.hasProfile = true; this.profile.set({ ...newProfile(name), ...(story ? { properties: [], home: null, cars: [], life: newLife(-1) } : {}) }); this.daily(); if (story) { this.story.begin(LOOK); if (play) void this.story.play(); else this.go('menu'); } else { this.story.refresh(); this.go('menu'); } }
  openLook() { void this.showStory('create', null); } setLook(look: Look) { this.profile.patch({ look, updated: new Date().toISOString() }); this.story.setLook(look); } get parked() { return !!this.drive && !this.drive.arrived; }
  frameHero(free: { x: number; y: number; w: number; h: number }) { this.heroFree = free; if (this.scene && this.screen.value === 'create') this.scene.free = free; } private heroFree: Show['free'] = null; private dressed = '';
  /** Real shops for the search and for errands. They come after the first picture. */ shops: Shops | null = null;
  private async loadShops() { try { this.shops = new Shops(await this.json('shops.json.gz'), (x, y) => this.places.district(x, y)); } catch { /* the search goes on without them */ } }
  search(q: string, limit = 10) { const own = findSaved(this.profile.value.saved, q), l = this.places?.search(q, limit, this.hud) ?? []; return [...own, ...this.shops && !/^[\d\s.,-]+$/.test(q) ? this.shops.mix(q, l, this.hud, limit) : l].slice(0, limit); }
  describe(x: number, y: number) { return this.places.describe(x, y); }
  districtName(n: string) { return this.lang === 'ar' && this.places ? this.places.districtAr(n) : n; }
  private home(): PlacePoint { const r = homeOf(lifeOf(this.profile.value).home); if (r) return { name: r.name.en, ar: r.name.ar, hi: r.name.hi, x: r.x, y: r.y, kind: 'home', district: r.district }; const h = PROPERTIES.find(p => p.id === this.profile.value.home) ?? PROPERTIES[0]; return { name: h.name, x: h.x, y: h.y, kind: 'home', district: h.district }; }
  private here(): PlacePoint { return this.drive ? { ...this.places.describe(this.drive.car.x, this.drive.car.y) } : this.home(); }
  private snaps(l: PlacePoint[]) { const g = this.graph!, car = this.drive?.car; return l.map((p, i) => i === 0 && car && Math.hypot(p.x - car.x, p.y - car.y) < 1 ? g.snap(p.x, p.y, { heading: car.heading }) : g.snap(p.x, p.y)); }
  private *planning(from: PlacePoint | null, to: PlacePoint, via: PlacePoint[], opt: RouteOptions, one = false): Generator<void, Route[], void> {
    const g = this.graph; if (!g) return []; const s = this.snaps([from ?? this.here(), ...via, to]); if (s.some(q => !q)) return []; if (!this.drive) s[0] = yield* g.leavingBy(s[0]!, s[1]!, opt); if (!one && !via.length) return yield* g.choices(s[0]!, s[1]!, opt); const r = yield* g.searchVia(s as Snap[], opt); return r ? [r] : [];
  }
  plan(from: PlacePoint | null, to: PlacePoint, via: PlacePoint[], opt: RouteOptions, one = false): Route[] { return whole(this.planning(from, to, via, opt, one)); }
  planSoon(from: PlacePoint | null, to: PlacePoint, via: PlacePoint[], opt: RouteOptions, done: (r: Route[]) => void) {
    const it = this.planning(from, to, via, opt); let id = 0; const go = () => { const end = performance.now() + 8; for (;;) { const r = it.next(); if (r.done) { done(r.value); return; } if (performance.now() > end) { id = window.setTimeout(go); return; } } }; id = window.setTimeout(go, 30); return () => { clearTimeout(id); it.return([]); };
  }
  /** The way to a new goal in the middle of a drive, a few slices in every frame. */ private quest: { it: Generator<void, Route[], void>; done: (r: Route | null) => void } | null = null;
  private seek() { const q = this.quest; if (q) some(q.it, r => { if (this.quest === q) this.quest = null; q.done(r[0] ?? null); }); }
  private find(id?: string) { return id ? [...this.missions, ...this.lessons, ...STORY_MISSIONS, ...OUTING_MISSIONS].find(m => m.id === id) ?? null : null; }
  private brief(m: Mission, r: Route): MissionPreview { const mv = buildManeuvers(this.graph!, r), k = mv.filter(q => q.lanes); return { mission: m, route: r, maneuvers: mv, signs: [...new Set(mv.flatMap(q => q.toward))].slice(0, 12), lanesMappedShare: k.length ? k.filter(q => q.lanes!.trust === 'mapped').length / k.length : 0 }; }
  async previewMission(id: string) { const m = this.find(id); if (!m) return null; const r = this.plan(m.from, m.to, m.via ?? [], {}, true)[0] ?? (m.kind === 'parking' ? this.stub(m.from) : null); if (!r) return null; const p = this.brief(m, r); this.preview.set(p); if (!this.drive) this.activeRoute.set(r); return p; }
  private stub(p: PlacePoint): Route { return { arcs: [], length: 0, time: 0, tolls: [], startS: 0, endS: 0, line: new Float32Array([p.x, p.y, p.x, p.y]) } as Route; }
  previewTrip(from: PlacePoint | null, to: PlacePoint, route: Route, mode: Mode): MissionPreview { const f = from ?? this.here(), p = this.brief({ id: 'trip', kind: 'journey', title: to.name, mode, from: f, to, brief: '', objectives: [], hazards: [], reward: 0, level: 1 }, route); this.preview.set(p); if (!this.drive) this.activeRoute.set(route); return p; }

  licensed = () => this.story.licence === 'full';
  async start(o: StartOptions) {
    this.pendingStart = o;
    if (this.dead) { if (this.screen.value !== 'error') this.screen.set('loading'); return; }
    // Explore mode has no rules, and the map works in it like in any car: a goal shows the way there. The car moves at once only when a starting point was chosen as well.
    if (!o.story && o.mode !== 'explore' && !o.track && (this.pickExplore || this.loose && this.drive && !this.inStory)) { if (!o.to) return this.explore({ at: o.from ?? undefined }); if (this.drive && !o.from) { this.guideTo(o.to, o.route); this.resume(); return; } return this.explore({ at: o.from ?? this.here(), to: o.to, route: o.route }); }
    if (!this.city(() => this.start(o))) return;
    if (!mayStart(o, this.licensed())) { this.note(say('need_licence', this.lang), 7); this.go('menu'); return; } const beat = o.story ? this.story.beat : null, ahead = beat?.t === 'drive' && !!beat.ahead, sand = beat?.t === 'drive' && !!beat.sand; this.loose = ahead || sand || o.mode === 'explore'; this.closeStage();
    const g = this.graph!, com = o.commute ? this.profile.value.commutes.find(c => c.id === o.commute) : null, m = this.find(o.mission); if (com) o = { ...o, from: com.from, to: com.to, mode: 'commute' }; if (m) o = { ...o, mode: m.mode, from: m.from, to: m.to }; const inYard = beat?.t === 'yard' ? beat : null, from = inYard ? YARD_AT : o.from ?? this.here(), to = inYard || sand ? null : o.to ?? null; this.leave(); this.mission = m; this.trackDay = !!o.track; this.screen.set('loading'); this.loading.set({ stage: 'route', pct: 10 });
    try {
      const parking = m?.kind === 'parking', side = beat?.t === 'drive' && !ahead && this.licensed() ? beat.stop : undefined, via = side ? [...(m?.via ?? []), { name: '', kind: 'stop', x: side.x, y: side.y }] : m?.via, route = parking || !to ? null : o.route ?? this.plan(from, to, via ?? [], {}, true)[0] ?? null; if (to && !parking && !route) throw new Error(say('trip_lost', this.settings.value.lang)); const a = g.snap(from.x, from.y); if (!a) throw new Error(say('trip_lost', this.settings.value.lang));
      let start: Snap = a; if (route) { const arc = route.arcs[0]; start = { ...a, edge: arc >> 1, dir: arc & 1 ? -1 : 1, s: route.startS }; const poly = g.poly(arc); start.x = poly[0]; start.y = poly[1]; if (Math.hypot(poly[0] - a.x, poly[1] - a.y) > 1500) start = a; }
      this.focus = { x: a.x, y: a.y }; this.cam.reset(); await this.waitTiles(a.x, a.y, 15, 92, 300); /* a car that a friend lends for this part of the story */ const lend = beat?.t === 'drive' && !ahead && this.licensed() && CARS.some(q => q.id === beat.car) ? beat.car : undefined; const c = beat?.t === 'ride' ? TAXI : ahead ? FIRST_CAR : o.mode === 'explore' ? this.anyCar(o.car) : inYard?.job?.car ? { spec: inYard.job.car, colour: '#f4f4f2', odometer: 0, damage: 0 } : beat && !this.licensed() ? SCHOOL_CAR : lend ? { spec: lend, colour: sand ? SAND.sand : '#e9e7e2', odometer: 0, damage: 0 } : this.car(); this.lent = this.loose || !!inYard?.job?.car || !!lend || c === TAXI || c === SCHOOL_CAR || c === FRIEND_CAR; this.taken = { spec: c.spec, colour: c.colour }; await this.putCar(c.spec, c.colour); if (this.dead) return; const site = parking ? findBay(this.s3.world, a.x, a.y, (m as Mission & { bay: BayKind }).bay) : null; if (parking && !site) throw new Error(say('no_bay', this.settings.value.lang));
      const dest = route && to ? g.snap(to.x, to.y) : null; this.drive = new Drive({ world: this.s3.world, graph: g, car: c.spec, mode: o.mode, mission: m, route, dest: dest ? { x: dest.x, y: dest.y } : null, via: m?.rates && !beat ? via?.map(v => g.snap(v.x, v.y) ?? v) : via, density: o.track ? 'empty' : inYard ? 'light' : m?.density ?? this.settings.value.density, maxTraffic: this.maxTraffic(), seed: m && isDaily(m.id) ? dailySeed(+m.id.slice(2)) : (Date.now() / 1000) | 0, bay: site?.bay ?? null, parked: site?.neighbours, practice: o.mode === 'school' || !!inYard, collect: !!(m?.rates && !beat), police: (o.mode === 'explore' || o.mode === 'free') && !m && !beat && !inYard && !o.track ? { calm: this.settings.value.police === 'calm', stations: this.places.stations, view: this.police } : undefined }); const d = this.drive; if (!d.police) Object.assign(this.police, emptyPolice()); this.police.chase.best = this.profile.value.police?.best ?? 0;  d.car.damage = c.damage / 100; d.traffic.people = TIERS[this.tierName].people; d.traffic.names = g.names; d.traffic.clock = { hour: this.hour, day: new Date().getDay() }; this.sky.hold(o.sky ?? ownSky(m, !!o.track, !!beat, dubaiDay()), this.settings.value); this.hour = this.sky.hour; d.traffic.clock.hour = this.hour;
      if (!(site ? d.placeAt({ ...a, edge: site.edge.id, dir: 1, s: Math.max(3, site.s - 26) * g.arcLen(site.edge.id * 2) / Math.max(site.edge.len, .1) }) : (ahead || o.mode === 'explore' && fastRoad(this.s3.world, start)) && d.placeAt(start, midLane(this.s3.world, start)) || d.placeAt(start) || d.placeAt(a))) throw new Error(say('trip_lost', this.settings.value.lang)); if (ahead) roll(d.car); this.street.begin(d); d.fill(); if (site) this.showBay(site); if (o.track) await this.toCircuit(d); if (sand) await this.toSand(d);
      if (this.loose && !o.story && this.profile.value.story?.done['first-evening']) void again(() => import('../render/storyProps')).then(m => { const s = this.profile.value.story ?? null, level = m.vanLevel(s); if (this.drive === d && level !== null) this.karak = new m.ParkedVan(this.s3, { level, name: m.vanName(s), night: () => this.dark(), say: l => this.note(l[this.lang], 8) }); });
      if (o.story && beat?.t === 'drive' && beat.stand) { const st = beat.stand; void again(() => import('../render/storyProps')).then(m => { if (this.drive === d) this.roadside = new m.StoryProp(this.s3, st); }); }
      if (inYard) { this.jobPay = 0; this.yard = new YardRun({ world: this.s3.world, drive: d, tasks: inYard.tasks, test: inYard.test, seed: (Date.now() / 1000) | 0 }); this.yardView = new YardView(this.s3, this.yard); this.cam.reset(); } if (c === SCHOOL_CAR && this.rig.model) this.kit = learnerKit(this.rig.model.root, this.rig.model.dims);
      this.opts = { ...o, from, to: to ?? undefined, route: undefined }; this.activeRoute.set(route); d.lights = this.sensor.start(this.dark() || lightsOn(this.sky.now), o.mode, !!inYard, query.has('auto') || beat?.t === 'ride'); d.belt ||= buckles(o.mode, !!inYard, this.settings.value); d.wipers = this.sky.now.rain > .1; this.applySettings(); this.auto = query.has('auto') || beat?.t === 'ride' ? this.yard ? new YardPilot(this.yard) : new Autopilot(d) : null; this.hud.ride = beat?.t === 'ride'; if (beat) this.story.rewind(); this.inStory = !!beat; { const q = side && (g.snap(side.x, side.y) ?? side); this.side = side && q ? { stop: new SideStop({ x: q.x, y: q.y }), hint: side.hint[this.settings.value.lang], done: side.done[this.settings.value.lang], t: 0 } : null; this.shift = m?.shift && route && !beat ? new Shift((m.via ?? []).map(v => { const s = g.snap(v.x, v.y); return s ? { x: s.x, y: s.y } : { x: v.x, y: v.y }; }), shiftWindow(route.time, (m.via?.length ?? 0) + 1), m.rates) : null; this.rider = !!m?.rider; this.shiftT = 0; } this.beginRun(d, m, route); this.hud.coach = []; this.seenPlaces.clear(); this.sights.begin(m?.id ?? null); this.hud.objective = this.yard ? '' : parking ? say('park', this.lang) : to ? say('drive_to', this.lang, { n: placeName(to, this.lang) }) : say('free', this.lang); if (to) this.remember(to); if (this.hud.ride) this.hud.objective = tx(m?.title ?? '', this.lang); else if (this.loose && !this.auto) { d.belt = true; if (sand) { this.hud.objective = say('sand_obj', this.lang); this.note(say('sand_start', this.lang), 10); } else this.looseNote(ahead); } else if (!this.auto) this.beltNote(); else this.note(say('cruise_demo', this.lang), 6); this.tripT = 0; this.hud.explore = this.loose; this.hud.ahead = ahead; if (o.gang) { this.gang.begin(d, c.spec, c.colour); this.gangView ??= await again(() => import('../render/gang/view')).then(m => new m.GangShow(this.s3), e => { console.warn('gang pictures', e); return null; }); this.gangView?.warm(); } await Promise.race([this.actors.fleet.whole, new Promise(f => setTimeout(f, 20000))]); /* lorries and buses, and the shaders of all of it */ (this.back ??= new RearCam(this.s3)).prepare(); await this.shaders?.done(); if (this.dead) return; /* before the screen changes: the first picture of the drive already knows that nothing is counted */ this.go('driving'); if (o.gang) this.foot.getOut();
    } catch (e) { if (this.dead) return; this.pendingStart = null; console.error(e); this.leave(); this.screen.set('menu'); this.note(e instanceof Error ? e.message : String(e), 8); }
  }
  /** The circuit comes from the map data. Without one there is no track day. */
  private circ: Circuit | null | undefined; get circuit() { return this.circ === undefined && this.graph ? this.circ = readCircuit(this.graph, this.manifest?.raceways) : this.circ ?? null; }
  async startTrack() { const c = this.circuit; if (c) await this.start({ mode: 'free', track: true, from: { name: 'Dubai Autodrome', x: c.x[0], y: c.y[0], kind: 'point' } }); }
  private track: { clock: LapClock; plan: Plan; rec: Recorder; rival: Rival | null; was: number | null; wet: number; best: { time: number; list: Recorder['list'] } | null } | null = null; private lineOn: TrackLine | null = null;
  /** The stretch over the sand behind the guide, in the story: his car on his line, solid for the car of the player. Nothing is counted there. */ private sand: { run: SandRun; car: LeadCar; trail: SandTrail; t: number; /** the photo stop at sunset is open */ stop: boolean; /** seconds until the part ends after the picture, 0 = not yet */ left: number; over: boolean } | null = null;
  private async toSand(d: Drive) {
    const s = sandStart(), w = this.s3.world, z = (x: number, y: number) => w.surface(x, y, w.terrain(x, y)).z; this.focus = { x: s.x, y: s.y }; await this.waitTiles(s.x, s.y, 20, 95); d.car.place(s.x, s.y, s.h, z(s.x, s.y)); d.car.slides = true; d.locate(); this.cam.reset();
    const run = new SandRun(z), car = new LeadCar(this.s3), trail = new SandTrail(this.s3, (x, y) => w.terrain(x, y) - GROUND_DROP, s); for (let m = 0; m <= SAND.ahead; m += .8) { const p = sandAt(m); trail.mark(1, p.x, p.y, p.h); } this.sand = { run, car, trail, t: 0, stop: false, left: 0, over: false }; d.touch = c => run.touch(c); d.solids = () => [run.box()]; await car.load(SAND.car, SAND.white).catch(e => console.warn('lead car', e));
  }
  /** One step behind the guide. He waits by himself. A player who is far from him reads where he is. */
  private sandStep(dt: number, d: Drive) { const s = this.sand; if (!s) return; const c = d.car; s.run.step(dt, c.x, c.y, c.vx);
    if (s.left > 0 && (s.left -= dt) <= 0) s.over = true;
    const q = s.run.pose; this.hud.guide = { line: SAND_TRACK, n: Math.floor(s.run.s / 2) + 1, x: q.x, y: q.y }; s.trail.step(dt, [{ x: c.x, y: c.y, h: c.heading, v: c.vx, slip: Math.min(1, c.slip * 4) }, { x: q.x, y: q.y, h: q.h, v: s.run.v, slip: 0 }]);
    if (s.run.done) { if (!s.stop) { s.stop = true; this.hud.sandStop = { take: say('sand_take', this.lang), on: say('sand_on', this.lang) }; this.hud.objective = say('sand_stop_obj', this.lang); this.note(say('sand_stop', this.lang), 9); this.audio.chime(true); /* the view turns to the west, where the sun goes down behind both cars */ this.cam.arc(Math.PI - c.heading + .26, .11, Math.max(16, s.run.far(c.x, c.y) * 1.25)); } return; }
    const far = s.run.far(c.x, c.y); if (far < 70) s.t = 4; else if ((s.t -= dt) <= 0) { s.t = 15; this.note(say('sand_wait', this.lang, { n: Math.round(far / 10) * 10 }), 7); } }
  /** The view of the photo stop: between both cars, into the sunset. A finger still turns it. */
  private sandView(run: SandRun, c: Vehicle, dt: number) { const q = run.pose, t = this.s3.p((c.x + q.x) / 2, (c.y + q.y) / 2, (c.z + q.z) / 2 + 1.3, new THREE.Vector3()); this.cam.auto = 0; this.rig.model!.interior.visible = true; this.cam.arcRotate(t, c.heading, dt, 0, 0, this.s3.world.terrain((c.x + q.x) / 2, (c.y + q.y) / 2)); }
  /** Your picture from the photo stop, kept as a file. The story goes on a moment later. */
  private async sandPhoto() {
    const s = this.sand; if (!s?.stop || s.left > 0) return false; s.left = 1e9; const b = await this.snap(true); if (this.sand !== s) return false; if (!b) { s.left = 0; return false; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'yalla-drift-sunset.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); s.left = 3; this.hud.sandStop = null; this.note(say('sand_saved', this.lang), 6); this.audio.chime(true); return true;
  }
  private async toCircuit(d: Drive) {
    const c = this.circuit; if (!c) throw new Error(say('trip_lost', this.lang)); const i = (c.n - Math.round(160 / c.step)) % c.n, { x, y, h } = c.pit ?? { x: c.x[i], y: c.y[i], h: c.h[i] }; this.focus = { x, y }; await this.waitTiles(x, y, 20, 95); for (const q of c.pitLane) this.s3.world.parked.keepClear(q.x, q.y, 13); d.car.place(x, y, h, this.s3.world.surface(x, y, this.s3.world.terrain(x, y)).z); d.locate(); this.cam.reset();
    const g = this.bests.get('lap'), rival = g ? new Rival(g, true) : null; this.track = { clock: new LapClock(c), plan: planLap(c, d.car.spec, this.wet), rec: new Recorder(), rival: rival?.ok ? rival : null, was: this.profile.value.play?.lap?.time ?? null, wet: this.wet, best: null }; this.lineOn = new TrackLine(this.s3, c); if (g && this.track.rival) void (this.ghost ??= new GhostCar(this.s3)).load(g.car, g.colour).catch(e => console.warn('best lap', e));
  }
  /** One step of a track day: the clock, your best lap as a see-through car, the line and the next bend. */
  private lapping(d: Drive, dt: number) {
    const t = this.track; if (!t) return; const c = d.car, k = t.clock, C = k.c; if (Math.abs(t.wet - this.wet) > .2) { t.wet = this.wet; t.plan = planLap(C, c.spec, this.wet); } k.corners = t.plan.corners;
    const hits = d.monitor.incidents.reduce((n, i) => i.rule === HIT ? n + i.count : n, 0), hit = hits > this.hits; this.hits = hits; /* hard braking and hard steering belong to a track */ const lap = k.step(dt, c.x, c.y, { offWheels: c.offWheels, hit }), L = this.lang;
    if (lap) { const best = lap.clean && (t.was === null || lap.time < t.was) && (!t.best || lap.time < t.best.time); if (best) { t.best = { time: lap.time, list: t.rec.list.slice() }; this.keepLap(d); const g = this.bests.get('lap'), r = g && new Rival(g, true); if (g && r?.ok) { t.rival = r; void (this.ghost ??= new GhostCar(this.s3)).load(g.car, g.colour); } } this.note(lap.why ? `${pw('t_void', L, { t: lapText(lap.time) })} ${whyText(lap.why, L)}` : pw(best ? 't_new' : 't_done', L, { t: lapText(lap.time) }), lap.why ? 9 : 6); this.audio.chime(lap.clean); }
    if (k.t !== null && k.t < dt * 1.5) { t.rec = new Recorder(); t.rival?.again(k.t); } if (k.t !== null) t.rec.step(dt, k.t, c, 0, k.s, () => 0);
    const r = t.rival && k.t !== null ? t.rival.step(dt, c.x, c.y, Math.abs(c.vx), 0) : null, near = r?.car ? Math.hypot(r.car.x - c.x, r.car.y - c.y) : 0; this.ghost?.pose(this.settings.value.ghost ? r?.car ?? null : null, near < 5 ? .35 : 1, Math.abs(c.vx), dt); this.lineOn?.update(this.settings.value.trackLine ? { plan: t.plan, s: k.s, v: Math.abs(c.vx), z: c.z } : null, this.dark());
    const n = k.s >= 0 ? nextCorner(C, t.plan, k.s) : null; this.hud.track = { t: k.t, no: k.laps.length + 1, last: k.laps.at(-1) ?? null, best: t.best?.time ?? t.was, clean: k.clean, why: k.why, gap: r?.diff ?? null, bend: n && { dist: n.dist, kmh: Math.round(n.corner.v * 3.6 / 5) * 5, way: n.corner.way, n: n.n } };
  }
  private hits = 0;
  /** The best lap goes into the profile, its recording stays on this device. */
  private keepLap(d: Drive) { const b = this.track!.best!, p = this.profile.value, car = d.car.spec.id, g = makeGhost('lap', car, this.rig.colour ?? this.car().colour, -b.time, b.list); this.profile.patch({ play: { ...(p.play ?? newPlay()), lap: { time: b.time, car } }, updated: new Date().toISOString() }); if (g) this.bests.put(g, dailyId(dubaiDay())); }
  /** Laps bring no money, no level and no score of the road. */
  private endTrack() {
    const d = this.drive!, t = this.track!, p = this.profile.value, C = t.clock.c, km = d.monitor.dist; this.profile.patch({ cars: p.cars.map((c, i) => i === p.activeCar && !this.lent ? { ...c, odometer: Math.round(c.odometer + km), damage: Math.round(d.car.damage * 100) } : c), updated: new Date().toISOString() });
    const res: JourneyResult = { id: crypto.randomUUID?.() ?? String(Date.now()), mission: null, mode: 'free', completed: true, reason: 'ended', distance: Math.round(km), time: Math.round(d.t), skills: d.monitor.skills(), overall: 0, grade: 'A', criticalFail: null, good: [], incidents: [], practice: [], xp: 0, reward: 0, achievements: [], path: d.path, levelUp: false, date: new Date().toISOString(), car: { spec: d.car.spec.id, colour: this.rig.colour ?? this.car().colour }, track: { laps: t.clock.laps, best: t.clock.best, was: t.was, name: C.name, ar: C.ar } };
    this.lastRun = this.opts; this.tape.load(d.frames, d.t, []); this.lineOn?.update(null, false); this.ghost?.hide(); save.setTrip(null); d.done = true; this.arrival = this.snap(); this.result.set(res); this.go('results');
  }
  async startFree(at?: PlacePoint) { await this.start({ mode: 'free', from: at ?? this.home() }); }
  private get lang() { return this.settings.value.lang; }
  private key(a: Action) { return (this.settings.value.keys[a]?.[0] ?? '').replace(/^Key|^Digit/, ''); }
  private dark() { return this.hour < 6.4 || this.hour > 18.1; }
  private remember(p: PlacePoint) { const r = [p, ...this.profile.value.recent.filter(q => q.name !== p.name || Math.hypot(q.x - p.x, q.y - p.y) > 200)].slice(0, 12); this.profile.patch({ recent: r }); }
  private lent = false; private inStory = false;
  /** A delivery shift: a parcel is handed over where the car stands at a door, the goal line counts the parcels and the minutes of the window. */
  private shift: Shift | null = null; private shiftT = 0; private rider = false; /** the pieces of the map that exist, by their key */ private pieces: Set<string> | null = null;
  private shiftStep(dt: number, d: Drive) { const s = this.shift; if (!s) return; const open = s.left > 0; if (s.step(dt, d.car.x, d.car.y, d.car.vx)) { if (s.must) d.collected(); this.note(say(this.rider ? 'ride_in' : 'shift_done', this.lang, { k: s.legs.length, n: s.of }), 6); this.audio.chime(true); this.shiftT = 0; } if (s.missed) { this.note(say(this.rider ? 'ride_missed' : 'door_missed', this.lang), 8); d.replan(); } if (open && s.left <= 0) this.note(say('shift_late', this.lang), 7); if ((this.shiftT -= dt) <= 0) { this.shiftT = 1; this.hud.objective = say(this.rider ? 'ride_obj' : 'shift_obj', this.lang, { k: s.now, n: s.of, m: Math.ceil(s.left / 60) }); } }
  /** The small stop on the way of a story drive. It is said once after the first seconds and done when the car stands there. Nothing is won. */
  private side: { stop: SideStop; hint: string; done: string; t: number } | null = null;
  private sideStep(dt: number, d: Drive) { const s = this.side; if (!s || s.stop.state !== 'open') return; if (s.t < 6 && (s.t += dt) >= 6) this.note(s.hint, 9); if (s.stop.step(dt, d.car.x, d.car.y, d.car.vx)) { this.note(s.done, 7); this.audio.chime(true); } }
  /** Out of the car: walk, run, look around, get in again. */
  /** the one health of the player, in every mode */ private readonly vital = new Health();
  readonly foot = new OnFoot({ drive: () => this.drive, may: () => this.loose && !this.inStory && this.opts?.mode === 'explore' && !this.yard && !this.track && !this.sand && !this.hud.ride && !this.rp && !this.busy && !this.drive?.fly?.high(), scene: () => this.s3, hud: this.hud, lang: () => this.lang, settings: () => this.settings.value, input: () => this.input, hour: () => this.hour, look: () => lookOf(this.profile.value),
    cast: async () => { const c = await this.people(); if (this.folk.parent !== this.s3.scene) this.s3.scene.add(this.folk); return c as Cast; }, clips: this.base.replace('world/', '') + 'assets/models/foot_clips.bin', note: (t, s) => this.note(t, s), key: a => this.key(a), world: (d, dt) => this.world(d, dt), sights: () => this.sights.list.value, seen: () => this.profile.value.discovered, visit: (dt, p, yaw) => { if (!this.gang.on) this.sights.drive(dt, { x: p.x, y: p.y, z: p.z, heading: yaw, v: p.v, limit: 0, road: null }); }, rough: () => this.gang.on ? this.gang : null, struck: k => this.hitOnFoot(k), held: () => this.khalas.on || this.busy,
    focus: (x, y) => { this.focus = { x, y }; }, out: on => { this.cam.mode = on ? 'chase' : this.settings.value.camera; }, back: () => { this.cam.reset(); this.hudT = 0; }, glide: () => { if (this.settings.value.reduceMotion || this.settings.value.camera === 'cockpit') this.blink(); else this.glide.begin(this.s3.camera); }, blink: () => { this.canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: this.settings.value.reduceMotion ? 1 : 420, easing: 'ease-out' }); }, step: (on, v, left) => on === 'water' ? waterSound(this.audio.bus, 'stroke', v) : footstep(this.audio.mix, on, v, left), sea: (what, p) => { const L = this.lang; if (what === 'splash') { waterSound(this.audio.bus, 'splash', 5); for (let i = 0; i < 5; i++) this.feel.burst('water', p.x + Math.cos(i * 1.26) * .5, p.y + Math.sin(i * 1.26) * .5, p.level + .3, 5); } else if (what === 'gone') { if (this.gang.on && !cheats.on('NOKHALAS')) this.gang.drowned(); else { this.foot.ashore(); this.note(shoreLine(L, this.wetN++), 7); } } else if (what !== 'in') this.note(waterText(what, L), 5); }, quiet: () => this.audio.rest(), roadText: (e, dir) => this.roadText(e, dir), district: (x, y) => { const n = this.places.district(x, y); return this.lang === 'ar' ? this.places.districtAr(n) : n; }, save: () => this.persistTrip() });
  /** Gangster mode: a drive of the open city with fists, cash and every car of the street, see gang/mode.ts. */
  /** horns, voices and words of the street */ private street = new Street({ bus: () => this.audio.bus, lang: () => this.lang, calm: () => !!this.settings.value.calmStreets, hush: () => !!this.hud.ride || this.inStory || !!this.yard || this.opts?.mode === 'school' || !!this.drive?.o.practice, inside: () => !this.foot.on && this.cam.mode === 'cockpit', voice: q => this.actors.crowd.voice(q),
    project: (x, y, z) => { const v = this.s3.p(x, y, z).project(this.s3.camera); return v.z < 1 ? { x: v.x / 2 + .5, y: .5 - v.y / 2 } : null; }, tell: () => this.gang.called(), bail: a => this.gang.bail(a), brave: q => this.gang.brave(q),
    sky: () => ({ hour: this.hour, heat: [.1, .1, .2, .4, .7, 1, 1, 1, .9, .6, .3, .1][new Date().getMonth()] }), mosques: () => this.places.kinds(['mosque']), daily: () => this.drive?.o.mode === 'explore' && !this.mission && !this.inStory && !this.hud.ride }); get shouts() { return this.street.shouts; }
  /** from the eye on foot to the one behind the car */ private readonly glide = new Glide();
  readonly gang = new Gang({ drive: () => this.drive, foot: () => this.foot, lang: () => this.lang, input: () => this.input, playing: () => this.screen.value === 'driving', day: () => dubaiDay(), places: k => this.places.kinds(k), note: (t, s) => this.note(t, s), key: a => this.key(a),
    go: async (at, car) => { const p = at ? { name: '', x: at.x, y: at.y, kind: 'point' } : P.karama; await this.start({ mode: 'explore', gang: true, from: p, car: this.anyCar(car).spec, sky: { hour: 17.2, weather: 'clear', runs: true } }); }, car: (id, colour) => this.putCar(id, colour), colour: l => this.actors.fleet.hex(l), body: q => this.rig?.body(q), bare: on => { if (this.rig) this.rig.bare = on; }, extra: l => { if (this.actors) this.actors.extra = l ? { cars: l, folk: [] } : null; }, eye: () => this.foot.on ? this.foot.cam?.sight() ?? null : null, burst: (w, x, y, z, n) => this.feel.burst(w, x, y, z, n), district: (x, y) => { const n = this.places.district(x, y); return this.lang === 'ar' ? this.places.districtAr(n) : n; }, cockpit: () => this.cam.mode === 'cockpit',
    bus: () => this.audio.bus, bump: v => { if (!this.settings.value.reduceMotion) this.foot.cam?.bump(v); }, close: v => { const c = this.foot.cam; if (c) c.close = this.settings.value.reduceMotion ? 0 : v; }, shake: s => { shake(s); if (this.settings.value.vibrate && this.input.hands === 'touch') try { navigator.vibrate?.(Math.round(20 + s * 90)); } catch { /* not allowed here */ } }, blink: () => { this.canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: this.settings.value.reduceMotion ? 1 : 420, easing: 'ease-out' }); }, khalas: f => { this.khalas.begin(f); }, health: this.vital, marks: l => { this.hud.marks = l; }, noted: () => !!this.hud.notice, picture: () => this.gangView });
  /** Cheat codes, see cheats/cheats.ts. */ readonly cheats: Cheats = new Cheats({ drive: () => this.drive, playing: () => this.screen.value === 'driving' && !this.cardsDue(), lang: () => this.lang, note: (t, s) => this.note(t, s), release: () => this.input.release(), gang: () => this.gang.on,
    may: () => (this.loose && this.opts?.mode === 'explore' || this.opts?.mode === 'free') && !this.khalas.on && !this.inStory && !this.mission && !this.shift && !this.yard && !this.track && !this.sand && !this.hud.ride && !this.rp && !this.busy, person: () => this.foot.on ? this.foot.person : null, swim: () => this.foot.swim, life: () => this.vital,
    settings: () => { const s = this.settings.value; return { tc: s.assists.tc, density: s.density, police: s.police !== 'off' && !!this.drive?.police }; }, most: () => this.maxTraffic(), sky: () => ({ hour: this.sky.hour, weather: this.sky.now.kind }), setSky: f => this.setSky(f), clock: n => { this.sky.rate = n; }, first: () => this.opts?.sky ?? null,
    coat: { car: (id, colour) => this.putCar(id, colour), own: () => { const c = this.anyCar(); return this.putCar(c.spec, c.colour); }, body: q => this.rig?.body(q), bare: on => { if (this.rig) this.rig.bare = on; }, extra: l => { if (this.actors) this.actors.extra = l ? { cars: l, folk: [] } : null; }, cockpit: () => this.cam.mode === 'cockpit' }, wear: c => this.gang.wear(modelOf(c)), fetch: () => this.foot.bring(),
    blink: () => this.blink(), sound: ok => ok ? this.audio.chime(true) : this.audio.tick(170, .05, .09), mended: () => this.gang.mended(),
    mob: () => this.gang.on ? this.gang : null, fire: (x, y, z) => this.cheatShow.fire(x, y, z), load: k => this.cheatShow.load(k), mounted: (m, dt) => this.cheatShow.mounted(m, dt), climb: () => { const H = this.input.held; return (H.has('handbrake') ? 1 : 0) - (H.has('run') || H.has('gearDown') ? 1 : 0); }, pin: () => this.drive?.o.dest ?? null, travel: p => this.travel(p),
    famous: () => { const d = this.drive, l = this.sights.list.value.filter(q => q.model && d && Math.hypot(q.x - d.car.x, q.y - d.car.y) > 900), q = l[Math.floor(Math.random() * l.length)]; return q ? { x: q.ax, y: q.ay, name: this.lang === 'ar' ? q.ar : this.lang === 'hi' ? q.hi : q.name } : null; },
    road: () => { const d = this.drive; if (!d) return; if (this.foot.on) { this.foot.ashore(); return; } if (d.afloat.on) d.fished(); else if (!d.onward()) d.putBack('wall'); this.cam.reset(); this.blink(); },
    hint: () => this.input.hands === 'touch' ? chw('fly_touch', this.lang) : chw('fly_keys', this.lang, { f: this.key('throttle'), b: this.key('brake'), l: this.key('left'), r: this.key('right'), u: this.key('handbrake'), d: this.key('run').replace('Left', ''), g: this.key('door') }) });
  private readonly cheatShow: CheatShow = new CheatShow({ scene: () => this.s3, rig: () => this.rig, actors: () => this.actors, cast: async () => await this.people() as Cast, look: () => lookOf(this.profile.value), figure: () => this.foot.on ? this.foot.figure?.f.root ?? null : null, calm: () => this.settings.value.reduceMotion, bus: () => this.audio.bus, burst: (w, x, y, z, n) => this.feel.burst(w, x, y, z, n), foot: () => this.foot.on, close: () => this.cam.mode === 'cockpit' || this.cam.mode === 'bonnet' || this.cam.mode === 'bumper', outside: () => { this.cam.mode = 'chase'; this.cam.reset(); } });
  /** PINJUMP and SURPRISE: the car, you in it, and the city around that place. */ private hopping = false;
  private async travel(to: { x: number; y: number; name?: string }) {
    const d = this.drive, g = this.graph; if (!d || !g || this.hopping) return; const s = g.snap(to.x, to.y, { radius: 1500 }), c = d.car, was = { x: c.x, y: c.y, h: c.heading, z: c.z }; if (!s) return; this.hopping = true; if (this.foot.on) this.foot.stop(); if (d.afloat.on) d.fished(); this.input.release(); this.loading.set({ stage: 'streets', pct: 10 }); this.screen.set('loading');
    try { c.place(s.x, s.y, c.heading, 0); this.focus = { x: s.x, y: s.y }; await this.waitTiles(s.x, s.y, 15, 95, 350, true); if (this.drive !== d) return; if (!d.placeAt(s)) c.place(s.x, s.y, c.heading, this.s3.world.surface(s.x, s.y, this.s3.world.terrain(s.x, s.y)).z); d.locate(); d.fill(); if (d.o.dest) d.replan(); if (to.name) this.note(to.name, 5); }
    catch (e) { console.warn('cheat trip', e); if (this.drive === d) { c.place(was.x, was.y, was.h, was.z); d.locate(); this.note(chw('not_now', this.lang), 5); } } finally { this.hopping = false; if (this.drive === d) { this.cam.reset(); this.screen.set('driving'); this.blink(); } }
  }
  private blink(ms = 420) { this.canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: this.settings.value.reduceMotion ? 1 : ms, easing: 'ease-out' }); }
  /** The end of a life and what comes after it, see khalas/khalas.ts. */
  readonly khalas = new Khalas({ lang: () => this.lang, mode: () => this.gang.on ? 'gang' : this.story.state?.beat ? 'story' : 'free', load: () => this.profile.value.khalas ?? newKhalas(), keep: k => this.profile.patch({ khalas: k }), money: () => this.gang.on ? this.gang.save.cash : this.profile.value.money, pay: n => this.profile.patch({ money: Math.max(0, this.profile.value.money - n) }),
    facts: () => { const d = this.drive!, p = this.foot.on ? this.foot.person : null, x = p?.x ?? d.car.x, y = p?.y ?? d.car.y, n = this.places.district(x, y); return { inside: !p, car: this.opts?.car ?? '', hour: this.hour, rain: this.sky.now.rain, x, y, carAt: Math.hypot(d.car.x - x, d.car.y - y), place: this.districtName(n), day: new Date().toISOString().slice(0, 10) }; },
    begun: () => { const d = this.drive!, F = this.foot, p = F.on ? F.person : null; this.input.release(); this.hud.notice = ''; if (p) F.fall(p.h + Math.PI); else d.ind = 'hazard'; this.shot.begin(this.s3, p?.x ?? d.car.x, p?.y ?? d.car.y, p?.z ?? d.car.z, p?.h ?? d.car.heading, !p && this.cam.mode !== 'chase'); if (!p) this.cam.mode = 'chase'; this.inCar = !p; }, move: () => this.toHospital(), hush: on => this.audio.mute(on), sound: w => khalasSound(this.audio.over, w),
    ward: async s => { const { Ward } = await again(() => import('../render/khalas/ward')), w = await Ward.open(this.s3, this.tierName, this.hour, lookOf(this.profile.value), !s.phone); if (!this.post || !this.khalas.still) { w.close(); return null; } this.post.scene = w.room.scene; this.post.mood = w.room.info.bloom; this.ward = w; return { speak: v => w.turn(v === 'nurse' ? 'clerk' : v === 'friend' ? 'friend' : null), close: () => { this.ward = null; w.close(); if (this.post) { this.post.scene = this.s3.scene; this.post.mood = null; } } }; },
    over: () => { this.shot.end(); this.vital.full(); this.sun.t = 0; this.gang.risen(); if (this.foot.on) this.foot.cam?.reset(this.foot.person?.h ?? 0); else if (this.drive) { this.drive.car.damage = 0; this.drive.car.power = 1; this.resetCar(); this.cam.reset(); } const f = this.khalas.view.value.fresh; if (f.length) this.found = `${kw('fresh', this.lang)}: ${f.map(i => pick3(ODDS.find(o => o.id === i)!.name, this.lang)).join(', ')}`; } });
  private ward: import('../render/khalas/ward').Ward | null = null; private shot = new Shot(); private sun = new Sun(); private inCar = false; private carBack = false; private found = ''; private drop = 0;
  /** Does health count here? In the open city, never in a lesson, a test, a mission, a talk or on a film set. */
  private get lives() { const d = this.drive; return !!d && !d.done && (d.o.mode === 'explore' || d.o.mode === 'free') && !this.auto && !this.inStory && !this.mission && !this.shift && !this.yard && !this.track && !this.race.on && !this.sand && !this.hud.ride && !this.rp && !this.busy; }
  /** May it end now? */ private get mortal() { return this.lives && !cheats.on('NOKHALAS') && !this.fun.state.value.job && !this.khalas.on && !this.foot.coming; }
  private die(f: Fate) { if (!this.mortal) return false; if (this.gang.on) { this.gang.ended(f); return true; } this.vital.v = 0; return this.khalas.begin(f); }
  /** Out of the picture: to the kerb of the nearest hospital, and the car comes after you. */
  private toHospital(): number {
    const d = this.drive!, F = this.foot, c = d.car, p = F.on ? F.person : null, lost = this.gang.on ? this.gang.bill(true) : 0; d.police?.quit(); if (toKerb(F, this.s3.world, this.graph!, this.places.kinds(['hospital']), p ? { x: p.x, y: p.y, z: p.z, h: p.h } : { x: c.x, y: c.y, z: c.z, h: c.heading }) && F.on && !this.gang.on) this.carBack = this.inCar; if (this.inCar) { c.damage = 0; c.power = 1; c.vx = c.vy = c.yaw = 0; d.afloat.clear(); d.burn.t = d.burn.blown = -1; d.ind = 'off'; } return lost;
  }
  /** Every picture: what can hurt you, on foot and in the car. The rules are in health.ts, core/struck.ts and khalas/ending.ts. */
  private lifeStep(d: Drive, dt: number) {
    const V = this.vital, c = d.car, F = this.foot, p = F.on ? F.person : null, B = this.body, gang = this.gang.on; if (!this.lives) { this.hud.body = null; this.drop = 0; return; } if (this.khalas.on) return; if (!gang) V.step(dt); this.beatT -= dt; if (V.v > 0 && V.v < LOW && this.beatT <= 0) { this.beatT = 1.15; khalasSound(this.audio.bus, 'beat'); }
    if (!this.endReady && this.audio.bus) { this.endReady = true; warmSound(this.audio.bus); void again(() => import('../render/khalas/ward')).catch(() => { /* comes when it is needed */ }); }
    this.thirst.step(dt, p, V.v < 96 || this.sun.t > SUN.word * .5, (x, y, r) => this.shops?.counters(x, y, r) ?? []); this.hud.body = B; B.v = V.v; B.up = V.heals; B.guard = gang && this.gang.view.guard; B.breath = p && (p.swimming || p.deep > .5) ? Math.round(F.swim.power * 100) : -1; B.drink = this.thirst.here?.what ?? null; B.price = Math.min(COUNTER.price, this.purse()); if (B.n !== V.n) { B.side = sideOf(V.from, p ? F.cam?.yaw ?? p.h : c.heading); B.n = V.n; }
    if (this.found && !this.hud.notice && !F.coming) { this.note(this.found, 6); this.found = ''; } if (this.carBack && p && !F.coming) { this.carBack = false; F.bring(); } if (!this.mortal) { this.drop = 0; this.high = false; return; }
    if (!p) { this.sun.t = 0; this.high = false; if (c.airborne && !d.afloat.on && !(d.blasts && d.blasts.fly > 0)) this.drop = Math.max(this.drop, -c.vz); else if (this.drop) { const v = this.drop, end = gang ? LANDING.gang : LANDING.free; this.drop = 0; if (!d.afloat.on && V.hit(dropHurt(v, end))) this.die({ cause: 'fall', kmh: v * 3.6 }); } return; }
    this.drop = 0; const L = p.leap; if (this.high && !L.air && !p.swimming && p.deep <= 0 && L.down < .3 && !cheats.on('MOONJUMP') && V.hit(dropHurt(L.hard, FEET))) { this.die({ cause: 'fall', kmh: L.hard * 3.6 }); return; } this.high = L.air;
    if (p.swimming && F.swim.power <= 0) { if (gang || V.v > KEEP) { if (V.hit(TAKES.air * dt)) { this.die({ cause: 'drowned' }); return; } } else V.since = 0; }
    if (!gang) { const at = (b: { t: number }, x: number, y: number, z: number) => b.t > LIT && b.t < FIRE && Math.hypot(x - p.x, y - p.y) < 2.7 && Math.abs(z - p.z) < 2 ? Math.atan2(y - p.y, x - p.x) : null; let f = at(d.burn, c.x, c.y, c.z); if (f === null) for (const q of d.wrecks.cars) if ((f = at(q.burn, q.b.x, q.b.y, q.z)) !== null) break; if (f !== null && V.hit(TAKES.fire * dt, false, f)) { this.die({ cause: 'burned' }); return; } }
    const h = this.hour, dry = h >= SUN.from && h < SUN.to && this.sky.now.rain < .02 && !['overcast', 'fog'].includes(this.sky.now.kind) && !p.swimming && p.deep <= 0 && Math.hypot(c.x - p.x, c.y - p.y) > 14 && !this.s3.world.edgesNear(p.x, p.y).length && !this.s3.world.solids.hit(p.x, p.y, p.z + 1, 3), n = this.sun.step(dt, dry); if (n === 'end' || dry && this.sun.t > SUN.warn && V.hit(TAKES.heat * dt)) this.die({ cause: 'heat' }); else if (n) this.note(kw(n === 'word' ? 'hot1' : 'hot2', this.lang), 8);
  }
  private endReady = false; private beatT = 0; private high = false; private thirst = new Thirst(); private body: Vital = { v: 100, n: 0, side: 'all', up: false, breath: -1, guard: false, drink: null, price: 0 }; private purse() { return this.gang.on ? this.gang.save.cash : this.profile.value.money; }
  /** A karak or water at the counter: half of your strength, and the sun counts from the start. */
  drink() { const r = this.lives && !this.khalas.on ? this.thirst.drink(this.vital, this.purse()) : null; if (!r) return; this.sun.t = 0; if (this.gang.on) this.gang.save.cash -= r.paid; else if (r.paid) this.profile.patch({ money: this.profile.value.money - r.paid }); this.audio.tick(520, .05, .08); this.note(lifeText(r.what === 'karak' ? 'had_karak' : 'had_water', this.lang), 4); }
  private hitOnFoot(k: Hit) { shake(k.blow === 'stumble' ? .2 : .7); gangSound(this.audio.bus, k.blow === 'stumble' ? 'thud' : 'heavy'); if (!this.mortal) return; if (this.vital.hit(k.hurt, false, k.from ?? null)) this.die({ cause: 'runover', by: byOf(k.kind), kmh: k.kmh }); else if (k.blow === 'down') this.note(kw('struck', this.lang), 4); }
  /** Two wheels: lean, rider, fall. */ readonly ride = new Ride({ drive: () => this.drive, model: () => this.rig?.model ?? null, onFoot: () => this.foot.on, cast: async () => { const c = await this.people(); if (this.folk.parent !== this.s3.scene) this.s3.scene.add(this.folk); return c as Cast; }, look: () => lookOf(this.profile.value), outside: () => this.cam.mode === 'chase' || this.cam.mode === 'top' || this.cam.mode === 'free' || this.screen.value !== 'driving', thrown: (a, v) => { if (!this.foot.blast(a)) return; if (this.gang.on) this.gang.thrown(v); else if (this.vital.hit(Math.min(120, v * 3))) this.die({ cause: 'crash', by: 'bike', kmh: v * 3.6 }); } });
  private gangView: import('../render/gang/view').GangShow | null = null;
  /** Nothing is counted in this drive: Explore mode, or the look ahead that opens the story. No coach, no fines, no score, no reward. */ private loose = false; private looseSaid = false;
  /** Explore mode has every car of the game. The garage of the story stays as it is. */
  private anyCar(id?: string) { const cars = this.profile.value.cars, k = [...CARS, ...BIKE_CARS].find(c => c.id === (id ?? this.lastExplore.car))?.id ?? cars[this.profile.value.activeCar]?.spec ?? FIRST_CAR.spec; return { spec: k, colour: this.profile.value.xpaint ?? cars.find(c => c.spec === k)?.colour ?? ownLook(k), odometer: 0, damage: 0 }; }
  private looseNote(ahead: boolean) { const L = this.lang, touch = this.input.hands === 'touch'; if (ahead) this.note(touch ? say('ahead_touch', L) : say('ahead_keys', L, { k: (['throttle', 'left', 'brake', 'right'] as const).map(a => this.key(a).replace('Arrow', '')).join(' ') }), 12); else if (!this.looseSaid && !this.opts?.to /* with a goal of your own the view stays free */) { this.looseSaid = true; this.note(fw('explore', L), 12); } }
  private lastExplore: { at?: PlacePoint; car?: string; hour?: number; weather?: Weather } = {}; private pickExplore = false;
  /** The map, to choose where an Explore drive starts: the next start from it is one. */
  /** The trip that is running, for the map. null = no goal, on foot, or a drive from memory. */
  trip(): TripView | null {
    const d = this.drive, g = this.graph; if (!d?.nav || !g || d.arrived || this.foot.on || this.hidden() || this.yard || this.track) return null;
    return tripOf(g, d.nav, d.car, { to: this.opts?.to ?? null, via: d.stops.map(q => 'name' in q ? q as PlacePoint : this.describe(q.x, q.y)), free: this.loose && !this.inStory && !this.fun.state.value.job && !this.hud.ride, hour: s => this.sky.hourIn(s, this.settings.value) });
  }
  guideTo(to: PlacePoint | null, route?: Route, via: PlacePoint[] = [], /* a leg of a job is no place to remember */ keep = true): boolean {
    const d = this.drive, g = this.graph; if (!d || !g || !this.loose || this.inStory) return false; this.quest?.it.return([]); this.quest = null; const L = this.lang, free = () => { this.hud.objective = say('free', L); };
    if (!to) { this.stopAids(); d.guide(null, null); this.activeRoute.set(null); if (this.opts) this.opts = { ...this.opts, to: undefined }; free(); return true; }
    const end = g.snap(to.x, to.y), lost = () => { this.note(say('trip_lost', L), 6); return false; }; if (!end) return lost();
    const go = (r: Route) => { d.guide(r, { x: end.x, y: end.y }, via); this.activeRoute.set(r); if (this.opts) this.opts = { ...this.opts, to, route: undefined }; if (keep && !this.gang.on) this.remember(to); this.hud.objective = say('drive_to', L, { n: placeName(to, L) }); return true; }; if (route) return go(route);
    let ok = true; this.quest = { it: this.planning(null, to, via, {}, true), done: r => { if (this.drive === d) ok = r ? go(r) : lost(); } }; this.seek(); return ok;
  }
  swapCar(car: string) { if (!this.drive || !this.loose || this.inStory) return; /* a chase goes on, and falls faster when nobody saw the change */ const k = this.drive.police?.keep(); void this.explore({ at: this.here(), to: this.opts?.to, car, hour: this.hour, weather: this.sky.now.kind }).then(() => { if (k) this.drive?.police?.take(k); }); }
  /** What the screen, the map and the sound read of a chase. */ readonly police: PoliceView = emptyPolice();
  /** Chases only where nothing else is going on: a job, a caper or a story ends them quietly. */
  private policeStep(d: Drive) { const p = d.police; if (!p) return; const s = this.settings.value.police, may = s !== 'off' && !this.inStory && !this.mission && !this.shift && !this.yard && !this.track && !this.sand && !this.hud.ride && !this.busy && !this.fun.state.value.job; const q = this.cheats.police, on = may && !q.off; if (!on && p.active) p.quit(); p.active = on; p.most = s === 'calm' && !q.more ? 2 : 5; }
  /** Burning cars blow up in the open city and in Gangster mode, never where a drive counts or something else is going on. */
  private blastStep(d: Drive) {
    const off = !!this.auto || this.inStory || !!this.mission || !!this.shift || !!this.yard || !!this.track || !!this.sand || this.hud.ride || this.busy || !!this.fun.state.value.job; if (!d.blasts) { if (off || d.o.mode !== 'explore' && d.o.mode !== 'free') return; d.explosive(); } const B = d.blasts!; B.off = off; if (off) { B.fresh.length = B.felt.length = 0; B.thrown = false; return; } const c = d.car;
    if (B.felt.length) for (const b of B.felt.splice(0)) if (this.gang.on) this.gang.felt(b); else if (this.foot.on && this.foot.person) { const p = this.foot.person; const l = Math.hypot(p.x - b.x, p.y - b.y); if (l < FALL * b.size && Math.abs(p.z - b.z) < 4) { this.foot.blast(Math.atan2(p.y - b.y, p.x - b.x)); if (this.mortal && this.vital.hit(TAKES.blast * share(l, HURT * b.size), false, Math.atan2(b.y - p.y, b.x - p.x))) this.die({ cause: 'blast' }); } }
    if (B.thrown && !this.gang.on && this.die({ cause: 'burned' })) B.thrown = false; if (B.thrown) { B.thrown = false; if (this.foot.blast(c.heading + Math.PI / 2)) { if (!this.gang.on) this.note(blastLine(this.lang), 7); } else this.backAt = d.t + 4; } if (this.backAt > 0 && d.t > this.backAt) { this.backAt = 0; this.resetCar(); }
  }
  private backAt = 0; private wetN = Math.floor(Math.random() * 40); /** the car that lies in the water is being dealt with */ private fishing = false;
  /** What the water does to a drive: noise and spray, then the tow truck in the open city, the end of a drive that counts, or KHALAS in Gangster mode. */
  private waterStep(d: Drive, e: Extract<DriveEvent, { t: 'water' }>) {
    const L = this.lang, c = d.car, bus = this.audio.bus, z = d.afloat.level, wet = (n: number, r: number) => { for (let i = 0; i < n; i += 6) { const a = Math.random() * 6.283; this.feel.burst('water', c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, z + .3, 6); } }; if (e.what === 'splash') { waterSound(bus, 'splash', e.speed); wet(48, 2.2); shake(.5); } else if (e.what === 'wade') { waterSound(bus, 'wade', e.speed); wet(e.speed > 6 ? 18 : 6, 1.6); }
    else if (e.what === 'engine') { waterSound(bus, 'glug'); this.note(waterText('engine', L), 4); } else if (e.what === 'sink') { waterSound(bus, 'bubbles'); wet(18, 1.4); } else if (e.what === 'gone') { waterSound(bus, 'bubbles'); wet(24, 1); }
    if (e.what === 'splash' || e.what === 'sink') this.persistTrip(); if (!this.foot.on && !this.said && d.afloat.on) { this.said = true; if (this.loose && this.opts?.mode === 'explore') this.note(this.input.hands === 'keys' ? waterText('out_keys', L, { d: this.key('door') }) : waterText('out_tap', L), 6); }
  }
  private said = false; private airT = 0;
  /** Every picture, also on foot. */
  private wetStep(d: Drive, dt: number) {
    const A = d.afloat; d.keepsSunk = true; this.s3.world.steepBeach = this.tierName === 'low'; this.cam.sea = A.stage === 'dry' ? -1e9 : A.level + .5; if (!A.on) { this.said = false; this.fishing = false; return; } if (A.dark) d.lights = 'off'; if (this.cam.mode === 'cockpit' && A.stage !== 'float') this.cam.mode = 'chase';
    if (A.t > TIMES.engine && A.under < 3 && (this.airT -= dt) < 0) { this.airT = .35; this.feel.burst('water', d.car.x + (Math.random() - .5) * 1.6, d.car.y + (Math.random() - .5) * 1.6, A.level + .28, 4); if (Math.random() < .3) waterSound(this.audio.bus, 'bubbles'); }
    if (this.fishing || A.stage !== 'gone' || A.under < 1.4) return; this.fishing = true; if (this.gang.on && !cheats.on('NOKHALAS')) { if (!this.foot.on) this.gang.drowned(); return; } if (!this.loose && endsDrive(d.o.mode, this.inStory, !!this.mission)) { this.note(waterText('failed', this.lang), 6); this.finish(false, 'water'); return; } if (this.capers.reset() || this.race.reset()) { A.clear(); return; } if (this.yard || this.track || this.sand) { A.clear(); this.resetCar(); return; }
    d.police?.quit(); if (this.foot.on) this.foot.bring(); else d.fished(); this.cam.mode = this.foot.on ? 'chase' : this.settings.value.camera; const p = this.profile.value, fee = this.inStory ? 0 : Math.min(TOWING, Math.max(0, p.money)); if (fee) this.profile.patch({ money: p.money - fee }); this.note(towLine(this.lang, this.wetN++, fee), 7);
  }
  /** The end of a chase: a fine that never goes below nothing, or a time to remember. Getting away pays nothing. */
  private policeEvent(e: Extract<DriveEvent, { t: 'police' }>) {
    if (this.gang.on) { if (e.what === 'start') this.police.fine = 0; const n = this.gang.police(e); if (e.what === 'caught') this.police.fine = n; return; }
    const v = this.police, p = this.profile.value; if (e.what === 'start') v.fine = 0; if (e.what === 'caught') { v.fine = fineOf(e.level, p.money); if (v.fine) this.profile.patch({ money: p.money - v.fine }); }
    if (e.what === 'lost' && !cheats.used && v.chase.t > (p.police?.best ?? 0)) { this.profile.patch({ police: { best: Math.round(v.chase.t), m: Math.round(v.chase.m) } }); v.chase.best = Math.round(v.chase.t); }
  }
  explorePick() { this.pickExplore = true; this.go('map'); }
  /** Explore Dubai: any place, any car, any hour, no rules and no rewards. Open from the first start. */
  async explore({ to, route, ...o }: { at?: PlacePoint; to?: PlacePoint; route?: Route; car?: string; hour?: number; weather?: Weather } = {}) { keepMode('explore'); this.pickExplore = false; /* a goal without a start: the drive begins where the player is and shows the way */ const begin = to && !o.at ? startFor(to, this.drive ? this.here() : this.lastExplore.at ?? this.home(), [P.burj, P.karama]) : null; const w = this.lastExplore = { ...this.lastExplore, ...o }; if (this.drive) this.finish(false, 'travel', true); await this.start({ mode: 'explore', from: to && !o.at ? begin! : w.at ?? P.burj, to, route, car: w.car, sky: { hour: w.hour ?? EXPLORE.hour, weather: w.weather ?? EXPLORE.weather, runs: true } }); /* at the desert the car stands on the sand behind the end of the road and looks at the dunes */ const d = this.drive, at = w.at; if (d && at && !to && at.x === DESERT.x && at.y === DESERT.y) { const s = DESERT.start; d.car.place(s.x, s.y, s.h); this.cam.reset(); } }
  /** The practice yard of the driving institute, while a yard beat runs. */
  /** what the yard shift that just ended paid, for the result card */ private jobPay = 0; private yard: YardRun | null = null; private yardView: YardView | null = null; private kit: { remove(): void } | null = null; /** what the voice of a story drive speaks of, beside the road */ private roadside: import('../render/storyProps').StoryProp | null = null; /** the blue van at its places in Explore */ private karak: import('../render/storyProps').ParkedVan | null = null;
  private yardEvents(d: Drive) {
    const L = this.lang; for (const e of this.yard!.events.splice(0)) {
      if (e.t === 'say') { const t = e.text[L]; this.coach('info', t); this.voice(t, !!e.urgent); } else if (e.t === 'fault') this.coach(e.points >= 4 ? 'bad' : 'warn', e.text[L]); else if (e.t === 'reset') this.cam.reset();
      else if (e.t === 'done') { const b = this.story.beat, pay = b?.t === 'yard' && b.job ? yardPay(b.job, e.result) : 0; this.jobPay = pay; this.story.result({ completed: e.result.passed, score: e.result.score, critical: !e.result.passed, km: d.monitor.dist / 1000, min: d.t / 60, pay }); this.input.release(); }
    }
  }
  private endYard() { const r = this.yard!.result, d = this.drive!; if (!r) this.story.result({ completed: false, score: 0, critical: false, km: d.monitor.dist / 1000, min: d.t / 60 }); this.leave(); if (r?.passed && this.story.flows) void this.story.play(); else this.go('menu'); }
  private leave() { this.stopAids(); this.hud.canCruise = this.hud.canChauffeur = false; this.taken = null; this.
capers.end(); this.race.end(); this.cheats.end(); this.khalas.drop(); this.shot.end(); this.vital.full(); this.thirst.clear(); this.hud.body = null; this.sun.t = 0; this.carBack = false; this.drain(0); this.gang.end(); this.quest?.it.return([]); this.quest = null; this.fun.end(); if (this.drive) this.reversing(this.drive, 0, false); this.run = null; this.track = null; this.hud.track = null; this.hits = 0; this.lineOn?.dispose(); this.lineOn = null; this.sand?.car.dispose(); this.sand?.trail.dispose(); this.sand = null; this.hud.sandStop = null; this.hud.guide = null; this.hud.best = null; this.ghost?.hide(); this.box = null; this.yardView?.dispose(); this.yard?.dispose(); this.kit?.remove(); this.roadside?.dispose(); this.roadside = null; this.karak?.dispose(); this.karak = null; this.yardView = this.yard = this.kit = null; this.hud.yard = null; this.hud.ride = false; this.inStory = false; this.drive = null; this.auto = null; this.mission = null; this.opts = null; this.activeRoute.set(null); this.rp = false; save.setTrip(null); if (this.bayMesh) { this.s3.scene.remove(this.bayMesh); this.bayMesh = null; } this.hud.nav = null; this.hud.signal = null; this.hud.parking = null; this.hud.coach = []; this.hud.traffic = []; this.stagePose = null; this.homeSky(); this.keepSky(); this.audio.mute(true); this.talk.stop(); }
  resume() { if (this.drive && !this.drive.arrived) this.go('driving'); } pause() { if (this.screen.value !== 'driving') return; this.persistTrip(); this.go('paused'); this.talk.stop(); }
  restart() { if (this.race.on) { this.race.again(); this.go('driving'); return; } const o = this.opts ?? this.lastRun; if (o?.track) { void this.startTrack(); return; } if (o?.story) void this.story.play(); else if (o) void this.start(o); } endDrive() { if (this.race.on) this.race.leave(); else if (this.yard) this.endYard(); else if (this.track && this.drive && !this.drive.done) this.endTrack(); else if (this.drive) this.finish(false, 'ended'); }
  /** Your own picture of one of the 99 places. The car stands, the place is near and the camera looks at it. The note says what is missing. */
  private shots = album();
  async photo(): Promise<boolean> {
    const d = this.drive, L = this.lang, S = this.s3; if (!d || this.hud.ride) return false; if (this.sand) return this.sandPhoto(); const o = S.p(d.car.x, d.car.y, 0, new THREE.Vector3()), e = S.p(d.car.x + 1, d.car.y, 0, new THREE.Vector3()).sub(o), n = S.p(d.car.x, d.car.y + 1, 0, new THREE.Vector3()).sub(o), v = S.camera.getWorldDirection(new THREE.Vector3());
    const at = this.foot.spot ?? d.car, a = aim(this.sights.list.value, { x: at.x, y: at.y, v: at.vx, look: Math.atan2(v.dot(n), v.dot(e)) });
    if (!a.ok) { this.note(a.why === 'turn' ? say(a.turn > 0 ? 'photo_left' : 'photo_right', L, { n: nameIn(a.s, L) }) : say(a.why === 'moving' ? 'photo_stop' : 'photo_far', L), 7); return false; }
    { // The place has to be in the picture: a part of it inside the frame of the real camera, and no house between.
      const W = S.world, O = S.p(0, 0, 0, new THREE.Vector3()), ux = S.p(1, 0, 0, new THREE.Vector3()).sub(O), uy = S.p(0, 1, 0, new THREE.Vector3()).sub(O), uz = S.p(0, 0, 1, new THREE.Vector3()).sub(O), c = S.camera.position.clone().sub(O), q = new THREE.Vector3();
      const roof = (x: number, y: number) => { let top = -Infinity; for (const { t, b } of W.buildingsNear(x, y)) { const X = x - t.ox, Y = y - t.oy; if (X >= b.minx && X <= b.maxx && Y >= b.miny && Y <= b.maxy && inRing(b.rings[0], X, Y)) top = Math.max(top, W.terrain(x, y) + b.h); } return top; };
      if (!shows(a.s, { x: c.dot(ux), y: c.dot(uy), z: c.dot(uz) }, W.terrain(a.s.x, a.s.y), m => { S.p(m.x, m.y, m.z, q).project(S.camera); return Math.abs(q.x) < .96 && Math.abs(q.y) < .96 && q.z > -1 && q.z < 1; }, roof)) { this.note(say('photo_hidden', L, { n: nameIn(a.s, L) }), 7); return false; }
    }
    const b = await this.snap(); if (!b) return false; let keep = b; const fresh = !photosIn(this.profile.value.discovered).has(a.s.n);
    try { const im = await createImageBitmap(b), [w, h] = fit(im.width, im.height), cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d')!.drawImage(im, 0, 0, w, h); keep = await new Promise<Blob>(ok => cv.toBlob(q => ok(q ?? b), 'image/jpeg', .85)); } catch { /* the full picture is kept */ }
    await this.shots.put(a.s.n, keep); const p = this.profile.value, k = photoKey(a.s.n); if (!p.discovered.includes(k)) this.profile.patch({ discovered: [...p.discovered, k], updated: new Date().toISOString() });
    this.note(say('photo_done', L, { n: nameIn(a.s, L), k: photosIn(this.profile.value.discovered).size, of: this.sights.total }), 7); this.audio.chime(true); this.fun.stamped(a.s.n, fresh); return true;
  }
  /** The picture the player took of a place, or null. */ photoOf(n: number) { return this.shots.get(n); }
  resetCar() { this.stopAids(); const d = this.drive; if (!d) return; if (this.foot.on) { this.foot.bring(); this.go('driving'); return; } if (this.capers.reset() || this.race.reset()) { this.go('driving'); return; } if (this.yard) { this.yard.retry(); this.go('driving'); return; } if (this.sand) { const q = this.sand.run.behind(), w = this.s3.world; d.car.place(q.x, q.y, q.h, w.surface(q.x, q.y, w.terrain(q.x, q.y)).z); d.locate(); this.cam.reset(); this.go('driving'); return; } if (this.track) { const c = this.track.clock.c, i = Math.round(placeOn(c, d.car.x, d.car.y).s / c.step) % c.n; this.track.clock.clean = false; d.car.place(c.x[i], c.y[i], c.h[i], this.s3.world.surface(c.x[i], c.y[i], this.s3.world.terrain(c.x[i], c.y[i])).z); d.locate(); this.cam.reset(); this.go('driving'); return; } if (d.onward()) this.cam.reset(); d.car.damage = 0; if (this.loose) this.note(say('explore_fixed', this.lang), 5); this.go('driving'); }

  private persistTrip() { if (this.restoring) { save.setTrip(this.restoring); return; } if (this.pendingStart && this.screen.value === 'loading') return; const d = this.drive; if (!d || d.arrived || !this.opts || this.gang.on /* it has a save of its own */ || this.yard || this.track || this.sand || this.busy || this.story.view.value.visit) return; const c = d.car, { route: _r, ...o } = this.opts; void _r; save.setTrip({ at: Date.now(), o, x: c.x, y: c.y, z: c.z, h: c.heading, t: d.t, belt: d.belt, lights: d.lights, sky: this.sky.save().t, keep: keep(d, this.shift), foot: this.foot.keep() }); }
  private async recover(t: Trip) { if ((t.sky ?? 0) > this.sky.t) this.sky.load(this.skyId, { v: 1, t: t.sky! }); await this.start({ ...t.o, mode: t.o.mode as Mode, from: t.o.mission || !t.o.to ? { name: '', x: t.x, y: t.y, kind: 'point' } : { name: '', x: t.x, y: t.y, kind: 'point' } }); if (this.dead) throw new Error('graphics context lost'); const d = this.drive; if (!d) throw new Error('no drive'); if (Math.hypot(d.car.x - t.x, d.car.y - t.y) > 60) { this.focus = { x: t.x, y: t.y }; await this.waitTiles(t.x, t.y, 20, 95); } if (this.dead) throw new Error('graphics context lost'); d.car.place(t.x, t.y, t.h, t.z); d.belt = t.belt; d.lights = t.lights; const kept = restore(d, t.keep, this.shift); if (this.run) { this.run.before = kept ? 0 : t.t; this.run.part = true; this.run.rival = null; this.hud.best = null; } d.locate(); if (d.o.dest) d.replan(); this.foot.restore(t.foot); this.pause(); this.note(say('recovered', this.lang), 8); }

  // Best drive ------------------------------------------------------------------------------------------------------
  private bests = new Bests(); private ghost: GhostCar | null = null; private run: { rec: Recorder; window: Window | null; rival: Rival | null; /** seconds before the drive was opened again */ before: number; /** opened again on the way, so the recording has no start */ part: boolean; /** the demo drove */ demo: boolean } | null = null;
  hasBest(id: string) { return !!this.bests.get(id); }
  private beginRun(d: Drive, m: Mission | null, route: Route | null) {
    this.run = null; this.hud.best = null; this.ghost?.hide(); if (!m || !route || this.inStory) return; const g = m.mode === 'memory' ? null : this.bests.get(m.id), rival = g ? new Rival(g) : null; this.run = { rec: new Recorder(), window: isDaily(m.id) ? windowFor(route.length, limitTime(this.graph!, route)) : null, rival: rival?.ok ? rival : null, before: 0, part: false, demo: false };
    if (g && this.run.rival) { this.hud.best = { score: g.score, diff: null }; void (this.ghost ??= new GhostCar(this.s3)).load(g.car, g.colour).catch(e => console.warn('best drive', e)); } void d;
  }
  /** The see-through car goes a little ahead of you and at your own speed, so there is nobody to race. It makes room for real cars and fades when you stop. */
  private showBest(d: Drive, dt: number) {
    const r = this.run?.rival, h = this.hud; if (!r || !this.ghost) return; if (!this.settings.value.ghost) { this.ghost.hide(); h.best = null; return; } const { car, diff } = r.step(dt, d.car.x, d.car.y, Math.abs(d.car.vx), d.monitor.overall().score); if (!h.best || h.best.diff !== diff) h.best = { score: r.ghost.score, diff };
    const free = car && !d.traffic.agents.some(a => Math.hypot(a.x - car.x, a.y - car.y) < 7); this.ghostA += ((free ? Math.max(0, Math.min(1, (Math.abs(d.car.vx) - .6) / 1.6)) : 0) - this.ghostA) * Math.min(1, dt * 5); this.ghost.pose(car, this.ghostA, Math.abs(d.car.vx), dt);
  }
  private ghostA = 0;
  /** The radio of the car. The talk station changes between a tip and news of the cars around you, which belong to the simulation. */
  private talkN = 0; private talkT = 0;
  private radio(d: Drive, dt: number) {
    const s = this.settings.value, L = s.lang, st = s.radio, near = d.traffic.agents.some(a => a.siren && Math.hypot(a.x - d.car.x, a.y - d.car.y) < 120) || this.police.units.some(u => u.siren && Math.hypot(u.x - d.car.x, u.y - d.car.y) < 120), z = this.hud.rear?.zones; this.audio.radio(st, { voice: this.talk.busy, beep: s.sensors === 'sound' && !!z && nearest(z) < 1.5, siren: near });
    if (st === 'off') { this.hud.radio = null; this.talkT = 0; return; } if (st !== 'talk') { if (this.hud.radio?.station !== st) this.hud.radio = { station: st, line: '', news: false }; this.talkT = 0; return; }
    if ((this.talkT -= dt) > 0 && this.hud.radio?.station === 'talk') return; this.talkT = HOLD; const p = d.pos, name = this.hud.roadNamed ? this.hud.road : '', on = p ? d.traffic.agents.filter(a => Math.hypot(a.x - d.car.x, a.y - d.car.y) < 450 && Math.cos(a.h - d.car.heading) > .7) : [], k = name || near ? report(on.map(a => a.v), p?.edge.speed ?? 0, near) : null, t = talkAt(this.talkN++, !!k);
    this.hud.radio = { station: 'talk', line: t.news && k ? pw(k, L, { road: name }) : TIPS[t.tip][L], news: t.news };
  }
  /** The three cards before the first drive. The car stands and waits as long as they are on the screen. */
  cardsDue() { return cardsNeeded(this.profile.value, { story: this.inStory || !!this.story.view.value.state || this.loose /* in Explore nobody teaches */, track: this.trackDay, auto: !!this.auto || query.has('auto') }); } private trackDay = false;
  cardsDone() { const p = this.profile.value; if (!p.play?.cards) this.profile.patch({ play: { ...(p.play ?? newPlay()), cards: true } }); if (this.drive && !this.drive.belt) this.beltNote(); }
  private beltText = '';
  private beltNote() { this.beltText = this.input.hands === 'touch' ? say('belt_touch', this.lang) : say('belt', this.lang, { n: this.key('seatbelt') }); this.note(this.beltText, 9); }
  /** The daily drive changes at midnight in Dubai, also when the page stays open. */
  private newDay() { const n = dubaiDay(), l = this.missions, i = l.findIndex(m => isDaily(m.id)); if (i >= 0 && l[i].id !== dailyId(n)) l[i] = dailyMission(n); }
  /** The last frame of a finished drive, for the picture to share. */ private arrival: Promise<Blob | null> | null = null;
  /** The picture of the screen as a JPEG. photo = the button with the camera: the frame is drawn once more, 3840 pixels wide (a phone: its own pixels) with the best light, edges and shadows, whatever the tier. */
  snap(photo = false): Promise<Blob | null> {
    const s = this.screen.value; if (this.arrival && (s === 'results' || s === 'replay')) return this.arrival; const plain = () => { this.paint(this.screen.value, .001); return new Promise<Blob | null>(ok => { try { this.canvas.toBlob(b => ok(b), 'image/jpeg', .92); } catch { ok(null); } }); }; if (!photo || !this.post) return plain();
    const c = this.canvas, phone = isFinger(), k = phone ? 1 : 3840 / Math.max(c.width, c.height), w = Math.round(c.width * k / 2) * 2, h = Math.round(c.height * k / 2) * 2; let px: Uint8Array | null = null;
    try { this.s3.shadows(phone ? 2048 : 4096); this.s3.view.set(w, h); px = this.post.shot(w, h, phone ? 2 : 4, () => this.paint(this.screen.value, .001)); } finally { this.s3.applyTier(this.tier()); this.size(); } if (!px) return plain();
    const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = w; cv.height = h; if (!g) return plain(); const im = g.createImageData(w, h), row = w * 4; for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * row, (h - y) * row), y * row); g.putImageData(im, 0, 0);
    return new Promise<Blob | null>(ok => cv.toBlob(b => ok(b), 'image/jpeg', .92));
  }

  /** The end of a drive in which nothing counts. What stays is the city: places seen, districts and roads on the map. No score, money, XP, skill, history or wear on a car. stay = another start follows at once. */
  private looseEnd(d: Drive, done: boolean, stay: boolean) {
    this.profile.patch({ ...mapOnly(this.profile.value, d, (x, y) => this.places.district(x, y), n => this.graph!.names[n]?.[0], this.seenPlaces), updated: new Date().toISOString() }); const story = this.inStory, sand = !!this.sand; save.setTrip(null); this.leave(); if (stay) return;
    // The stretch over the sand: the story goes on at the camp. An early end is the other answer, Saif drives the rest. Nobody stays on the sand for good.
    if (story && sand) { if (this.story.result({ completed: true, score: 100, critical: false, km: 0, min: 0 }) && this.story.flows) void this.story.play(); else this.go('menu'); return; }
    // The look ahead is over: the player gives the hero a face, then the story begins a year earlier.
    if (story) { this.story.result({ completed: done, score: 0, critical: false, km: 0, min: 0 }); void this.showStory('create', null); } else this.go('menu');
  }
  /** Closes a trip: score, money, skills, mastery, history. */
  private finish(done: boolean, reason: string, stay = false) {
    const d = this.drive; if (!d) return; if (this.gang.on) { this.leave(); if (!stay) this.go('gang'); return; } if (this.loose || this.opts?.passengerTrip || cheats.used /* places and districts count, records do not */) return this.looseEnd(d, done, stay); if (this.hud.ride) { this.leave(); this.story.result({ completed: true, score: 100, critical: false, km: 0, min: 0 }); if (this.story.flows) void this.story.play(); else this.go('menu'); return; }
    const mon = d.monitor, sk = mon.skills(), ov = { ...mon.overall(sk) }, km = mon.dist / 1000, crit = !!ov.critical, m = this.mission, o = this.opts!, p = this.profile.value, run = this.run, mine = done && !!m && !this.inStory && !run?.demo, day = mine && run?.window ? dailyScore({ overall: ov.score, critical: crit, skills: sk, overT: run.rec.overT, time: d.t + run.before, window: run.window }) : null; if (day) { ov.score = day.score; ov.grade = gradeOf(day.score, crit); } const rw = rewardFor(m, ov.score, crit, km, done && (o.mode !== 'free')), used = (Object.keys(sk) as SkillKey[]).filter(k => sk[k] !== null);
    const skills = { ...p.skills }; if (km > .3 || m?.kind === 'parking') for (const k of used) skills[k] = Math.round(skills[k] ? skills[k] * .7 + sk[k]! * .3 : sk[k]!); const weak = used.filter(k => sk[k]! < 80).sort((a, b) => sk[a]! - sk[b]!).slice(0, 3), good = used.filter(k => sk[k]! >= 90).slice(0, 4).map(k => GOOD[k]);
    const districts = { ...p.districts }, roads = { ...p.roads }; for (let i = 0; i < d.path.length; i += 2) { const n = this.places.district(d.path[i], d.path[i + 1]); if (n) districts[n] = Math.round((districts[n] ?? 0) + 12); } for (const [n, l] of d.roads) if (n >= 0) { const k = this.graph!.names[n]?.[0]; if (k) roads[k] = Math.round((roads[k] ?? 0) + l); }
    const today = dayKey(), y = dayKey(new Date(Date.now() - 864e5)), counts = km > .5 || done, streak = !counts || p.streak.last === today ? p.streak : { days: p.streak.last === y ? p.streak.days + 1 : 1, last: today }, total = p.distance + mon.dist, ach: string[] = [], achievements = { ...p.achievements }, clean = !mon.incidents.length; for (const a of ACHIEVEMENTS) if (!achievements[a.name] && a.test({ score: ov.score, clean, km, total, mission: m?.id ?? null, night: this.dark(), mode: o.mode, streak: streak.days, districts: Object.keys(districts).length, money: p.money, props: p.properties.length, reroutes: d.reroutes, completed: done })) { achievements[a.name] = new Date().toISOString(); ach.push(a.name); }
    if (!done) rw.xp = 0; /* an unfinished drive gives no XP */ const repeat = m && ['daily', 'weekly'].includes(m.kind) && p.missionsDone[m.id]; if (repeat) rw.money = 0; const sp = this.shift ? (done && this.shift.arrive(), this.shift.pay()) : null; if (sp) rw.money = crit ? 0 : sp.pay; const res: JourneyResult = { id: crypto.randomUUID?.() ?? String(Date.now()), mission: m ?? (o.to ? { id: 'trip', kind: 'journey', title: o.to.name, mode: o.mode, from: o.from ?? this.home(), to: o.to, brief: '', objectives: [], hazards: [], reward: 0, level: 1 } : null), mode: o.mode, completed: done, reason, distance: Math.round(mon.dist), time: Math.round(d.t), skills: sk, overall: ov.score, grade: ov.grade, criticalFail: ov.critical, good, incidents: mon.incidents, practice: [...new Set(weak.map(k => TRAINS[k]))].map(id => this.find(id)?.title ?? id), xp: rw.xp, reward: rw.money, achievements: ach, path: d.path, levelUp: levelFor(p.xp + rw.xp) > levelFor(p.xp), date: new Date().toISOString() };
    const play = p.play ?? newPlay(), was = m && m.id in play.best ? play.best[m.id] : null, clean2 = mine && cleanRun(res), best = mine && (day || clean2) ? putBest(play, m!.id, ov.score) : play; res.car = { spec: d.car.spec.id, colour: this.rig.colour ?? this.car().colour }; if (day) res.daily = { ...day, window: run!.window!, was, days: dailyStreak(best) };
    if (sp) { const q = paid({ ...p, money: p.money + rw.money }, rw.money, res.id), car = !bought(q) && carGoal(q).left, h = nextHome(q); res.shift = { ...sp, pay: rw.money, goal: car ? { name: say('used_car', this.settings.value.lang), left: car } : h && { name: h.name[this.settings.value.lang], left: h.left } }; }
    if (mine) { const g = clean2 && run && !run.part ? makeGhost(m!.id, res.car.spec, res.car.colour, ov.score, run.rec.list) : null; res.best = { was, saved: !!g && this.bests.put(g, dailyId(dubaiDay())) }; }
    const commutes = p.commutes.map(c => c.id === o.commute && done ? { ...c, runs: c.runs + 1, best: Math.max(c.best, ov.score), familiarity: Math.max(0, Math.min(100, Math.round(c.familiarity + (d.reroutes ? 2 : 13) * ov.score / 100 - (d.reroutes > 2 ? 8 : 0)))) } : c), cars = p.cars.map((c, i) => i === p.activeCar && !this.lent ? { ...c, odometer: Math.round(c.odometer + mon.dist), damage: Math.round(d.car.damage * 100) } : c); const { path: _p, ...hist } = res; void _p;
    this.lastRun = o; this.tape.load(d.frames, d.t, mon.incidents); this.profile.patch({ play: best, skills, districts, roads, streak, distance: total, achievements, commutes, cars, xp: p.xp + rw.xp, level: levelFor(p.xp + rw.xp), money: p.money + rw.money, ...(sp ? { shifts: paid(p, rw.money, res.id).shifts } : {}), history: [hist, ...p.history].slice(0, 200), missionsDone: done && m ? { ...p.missionsDone, [m.id]: (p.missionsDone[m.id] ?? 0) + 1 } : p.missionsDone, discovered: [...new Set([...p.discovered, ...this.seenPlaces])], updated: new Date().toISOString() }); if (counts && this.licensed()) this.profile.set(lived(this.profile.value));
    if (this.inStory) { const id = this.story.beat?.id ?? ''; res.story = { beat: id, passed: this.story.result({ completed: done, score: ov.score, critical: crit, km, min: d.t / 60 }) }; }
    save.setTrip(null); d.done = true; this.arrival = this.snap(); this.result.set(res); this.go('results'); this.audio.chime(done && !crit); if (this.sync.state.value.mode === 'account') void this.sync.now();
  }
  replay(i: number) { if (!this.tape.open(i)) return; if (!this.rp) { this.view = 0; this.cam.arc(-.5, .35, 14); } this.rp = true; this.screen.set('replay'); }
  replayTo(o: Parameters<GameApi['replayTo']>[0]) { this.tape.set(o); }
  /** Side, behind, front, above. A drag turns the camera from there. */
  replayView() { const l = [[-.5, .35, 14], [0, .2, 8], [2.6, .22, 9], [0, 1.35, 55]]; this.view = (this.view + 1) % l.length; const [a, e, d] = l[this.view]; this.cam.arc(a, e, d); }

  // Actions ---------------------------------------------------------------------------------------------------------
  // The demo pilot and story rides remain separate, so they cannot be
  // interrupted through the passenger UI or used to unlock a mission.
  private cruise = new Cruise();
  private chauffeur: Autopilot | null = null;
  private passengerStop = false;
  private allowed(d: Drive) {
    return this.screen.value === 'driving' && personalDrive(d.o.mode) &&
      !d.done && !d.arrived && !d.afloat.on && !d.police?.holds && d.car.power > 0 &&
      !this.auto && !this.inStory && !this.hud.ride && !this.mission && !this.shift &&
      !this.yard && !this.track && !this.sand && !this.rp && !this.busy &&
      !this.fun.state.value.job && !this.gang.on && !this.race.on && !this.khalas.on &&
      !this.foot.on && !this.foot.leaving && !this.foot.coming && !this.cardsDue();
  }
  private canRide(d: Drive) {
    return this.allowed(d) && !!d.nav && !!d.route?.arcs.length && !!d.o.dest &&
      !this.rig.model?.bike && d.car.selector === 'D' && !this.quest;
  }
  toggleCruise() {
    const d = this.drive;
    if (this.cruise.kmh) this.cruise.cancel();
    else if (d && this.allowed(d) && !this.chauffeur && d.car.selector === 'D')
      this.cruise.engage(d.car.vx, d.last);
    this.hud.cruiseKmh = this.cruise.kmh;
  }
  toggleChauffeur() {
    if (this.chauffeur) { this.stopAids(); return; }
    const d = this.drive;
    if (!d || !this.canRide(d)) return;
    this.stopAids();
    this.chauffeur = new Autopilot(d);
    this.hud.chauffeur = true;
    d.car.manual = false;
    d.belt = true;
    this.cam.passenger = true;
    this.cam.mode = 'cockpit';
    this.cam.reset();
    // Persist only the fact that the trip is unscored, never active controls.
    if (this.opts) this.opts.passengerTrip = true;
    if (this.run) this.run.demo = true;
    this.persistTrip();
  }
  private stopAids() {
    this.cruise.cancel();
    this.hud.cruiseKmh = 0;
    this.passengerStop = false;
    if (!this.chauffeur) return;
    this.chauffeur = null;
    this.hud.chauffeur = false;
    this.cam.passenger = false;
    this.cam.mode = this.settings.value.camera;
    this.cam.reset();
    const d = this.drive;
    if (d) {
      d.ind = 'off';
      d.car.manual = this.settings.value.transmission === 'manual' && !d.car.spec.ev;
      // In a reverse recovery manoeuvre a brake press must stay a brake.
      if (d.car.gear < 0 && !d.car.select(1)) d.car.byLever = true;
    }
  }
  private drivingHands(d: Drive, dt: number) {
    if (this.auto) return this.auto.controls(dt);
    const c = d.car;
    const hand = this.input.read(dt, c.speed, {
      lock: c.lock, wheelbase: c.spec.wheelbase, spec: c.spec,
      lane: !this.chauffeur && !this.rig.model?.bike && d.pos && d.pos.lane >= 0 ? d.pos : null,
    });
    if (!(this.chauffeur || this.cruise.kmh || this.passengerStop)) return hand;
    if (!this.allowed(d)) { this.stopAids(); return hand; }
    if (this.chauffeur || this.passengerStop) {
      if (takeover(hand, this.input.manualSteering)) { this.stopAids(); return hand; }
      if (this.passengerStop) {
        // Explore clears the route at the arrival threshold, which can be
        // reached while still moving. Brake to rest instead of coasting away.
        if (c.speed < .35) {
          this.passengerStop = false;
          if (!c.manual) d.choose('P');
          return { ...hand, throttle: 0, brake: 0, handbrake: true };
        }
        return { ...hand, throttle: 0, brake: .42, handbrake: false };
      }
      if (this.chauffeur && d.nav && d.route && d.o.dest) return this.chauffeur.controls(dt);
      this.stopAids();
      return hand;
    }
    if (c.selector !== 'D') this.stopAids();
    return this.cruise.step(c.vx, hand, dt);
  }

  touch(v: { steer?: number; throttle?: number; brake?: number; tilt?: number }) { this.input?.setTouch(v); }
  action(a: Action, down: boolean) {
    if (this.khalas.on && this.screen.value === 'driving' && this.khalas.view.value.phase !== 'back') { if (down) a === 'pause' ? this.khalas.skip() : this.khalas.press(); return; }
    if (a === 'pause') { if (down && !(this.screen.value === 'driving' && this.cardsDue())) this.screen.value === 'driving' ? this.pause() : this.screen.value === 'paused' && this.resume(); return; } const d = this.drive; if (!d || this.screen.value !== 'driving' || down && this.cardsDue()) return; this.input.held[down ? 'add' : 'delete'](a); if (down && (this.cruise.kmh || this.chauffeur || this.passengerStop) &&
      (a === 'brake' || a === 'handbrake' || a === 'door' || a.startsWith('gear') ||
        (!this.cruise.kmh && (a === 'left' || a === 'right' || a === 'throttle')))) this.stopAids();
    if (this.cheats.action(a, down)) return; if (a === 'door' && down && this.foot.on && !this.foot.hud.near && this.thirst.here) { this.drink(); return; } if (this.gang.pad(a, down) || this.foot.action(a, down) || this.capers.action(a, down)) return;
    if (a === 'horn') this.horn = down; if (a === 'lookBack') this.cam.back = down || this.helper; if (a === 'mirrorLeft' || a === 'mirrorRight') { d.mirror = down ? a === 'mirrorLeft' ? -1 : 1 : 0; this.cam.look = this.cam.mode === 'cockpit' || this.cam.mode === 'chase' ? down ? a === 'mirrorLeft' ? -.75 : .75 : 0 : 0; } if (!down) return;
    if (this.auto && !this.hud.ride && (a === 'throttle' || a === 'brake')) { this.auto = null; d.ind = 'off'; }
    switch (a) {
      case 'indicatorLeft': d.indicate('left'); break; case 'indicatorRight': d.indicate('right'); break; case 'hazard': d.indicate('hazard'); break; case 'lights': this.sensor.hand(); d.lights = d.lights === 'off' ? 'low' : 'off'; break; case 'highBeam': d.lights = d.lights === 'high' ? 'low' : 'high'; break; case 'wipers': d.wipers = !d.wipers; break; case 'seatbelt': d.belt = !d.belt; if (d.belt && this.hud.notice === this.beltText) this.noticeT = 1e-6; this.audio.tick(700, .05, .05); break;
      case 'camera': { const l = ['chase', 'cockpit', 'bonnet', 'bumper', 'top', 'free'] as const; this.setCamera(l[(l.indexOf(this.chauffeur ? this.cam.mode : this.settings.value.camera) + 1) % l.length]); break; } case 'radioPrev': case 'radioNext': this.settings.patch({ radio: nextStation(this.settings.value.radio, a === 'radioNext' ? 1 : -1) }); this.audio.tick(900, .04, .03); break; case 'gearUp': if (d.car.manual) d.car.shift(1); else this.lever('D'); break; case 'gearP': this.lever('P'); break; case 'gearR': this.lever('R'); break; case 'gearN': this.lever('N'); break; case 'gearD': this.lever('D'); break; case 'gearDown': if (d.car.manual) d.car.shift(-1); else this.lever(this.input.held.has('handbrake') ? 'P' : d.car.selector === 'R' ? 'D' : 'R'); break; case 'map': this.persistTrip(); this.go('map'); break; case 'reset': this.resetCar(); break;
    }
  }

  /** The player moves the gear selector. */
  private lever(k: Lever) { const d = this.drive!, r = d.choose(k), L = this.lang; if (r === 'ok') { if (!this.hud.ride) this.auto = null; this.audio.tick(520, .05, .04); if (k === 'R') this.settings.patch({ reverseHint: true }); } else if (r === 'fast' || k !== 'P') this.note(say(r === 'no' ? 'gear_no' : k === 'P' ? 'gear_stop_p' : 'gear_stop', L, { g: k }), 3); }
  /** Cars, vans and buses around the player, for the arm of the camera. */
  private stood: Block[] = []; private stoodAt = 0;
  private vehicles(d: Drive, dt: number): Block[] { const c = d.car, high = (i: number) => MODELS[i]?.h ?? 2; if ((this.stoodAt -= dt) <= 0) { this.stoodAt = .15; this.stood = this.s3.world.parked.cars(c.x, c.y, 16).map(p => ({ x: p.x, y: p.y, z: p.z, h: p.h, len: p.len, wid: p.wid, high: high(p.model) })); } const l = [...this.stood]; for (const a of d.traffic.agents) if (Math.abs(a.x - c.x) + Math.abs(a.y - c.y) < 20 + a.len) l.push({ x: a.x, y: a.y, z: a.z, h: a.h, len: a.len, wid: a.wid, high: high(a.model) }); return l; }
  /** Reverse gear: picture behind the car, sensors, and the view back on devices without the picture. */
  private box: { x: number; y: number; w: number; h: number } | null = null; private back: RearCam | null = null; private nearT = 0; private stoodT = 0; private around: Sense | null = null; private helper = false;
  hudFloor(y: number) { if (this.cam) this.cam.floor = y; }
  rearView(box: { x: number; y: number; w: number; h: number } | null) { this.box = box; }
  private reversing(d: Drive, dt: number, on: boolean) {
    const s = this.settings.value, rev = on && d.car.gear < 0 && !this.hud.ride, cam = this.back ??= new RearCam(this.s3), helper = rev && !cam.can && s.camera !== 'top' && s.camera !== 'free'; if (this.helper !== helper) { this.helper = helper; this.cam.back = helper; this.cam.reset(); } this.rig.dip = rev && s.mirrorDip; cam.update(this.rig, d.car, rev, s.camera === 'cockpit' && !this.cam.back, this.dark(), dt);
    if (!rev) this.hud.rear = null; if (!on) return; const park = !!d.bay || !!this.yard && this.yard.task !== 'hill' && this.yard.task !== 'brake', still = d.car.speed < .3; if ((this.nearT -= dt) <= 0) { this.nearT = .1; this.around = rev && s.sensors !== 'off' || still && !s.reverseHint ? d.around() : null; }
    if (rev) { const a = s.sensors === 'off' ? null : this.around; this.hud.rear = { picture: cam.can, zones: a && a.rear, front: a && a.front }; this.stoodT = still ? this.stoodT + dt : 0; if (a && s.sensors === 'sound' && this.stoodT < 3) { const b = nearest(a.rear), f = nearest(a.front); this.audio.sensor(beepGap(Math.min(b, f)), f < b); } return; }
    // Once: how to drive backwards, when something is right in front or a parking lesson begins.
    this.stoodT = still && this.around && nearest(this.around.front) < .9 ? this.stoodT + dt : 0; if (s.reverseHint || this.auto || this.hud.ride || this.inStory && !this.yard || !(this.stoodT > 1.2 || park && d.t > 3)) return; this.stoodT = 0; this.settings.patch({ reverseHint: true }); const t = this.howToReverse(); this.coach('info', t, undefined, 14); this.voice(t);
  }
  private howToReverse() { const L = this.lang, i = this.input.hands, touch = i === 'touch', pad = i === 'pad'; if (this.drive?.car.manual) return say(touch ? 'rev_manual_touch' : 'rev_manual', L, { k: this.key('gearDown') }); return say(touch ? 'rev_touch' : pad ? 'rev_pad' : 'rev_keys', L, { r: this.key('gearR') || this.key('gearDown'), d: this.key('gearD') || this.key('gearUp') }) + (this.settings.value.holdReverse ? ' ' + say('rev_hold', L) : ''); }

  // Money -----------------------------------------------------------------------------------------------------------
  buyCar(spec: string, colour: string) { const c = CARS.find(q => q.id === spec), p = this.profile.value; if (!c || p.money < c.price || p.cars.length >= this.carSpaces()) return false; this.profile.patch({ money: p.money - c.price, cars: [...p.cars, { spec, colour, odometer: 0, damage: 0 }], activeCar: p.cars.length, updated: new Date().toISOString() }); return true; }
  carSpaces() { return Math.max(2, PROPERTIES.filter(q => this.profile.value.properties.includes(q.id)).reduce((n, q) => n + q.garage, 0) + 1 + (homeOf(lifeOf(this.profile.value).home)?.garage ?? 0)); }
  selectCar(i: number) { if (this.profile.value.cars[i]) this.profile.patch({ activeCar: i }); }
  paintCar(i: number, colour: string) { this.profile.patch({ cars: this.profile.value.cars.map((c, k) => k === i ? { ...c, colour } : c) }); }
  repairCar(i: number) { const p = this.profile.value, c = p.cars[i], s = CARS.find(q => q.id === c?.spec); if (!c || !s) return 0; const cost = Math.round((150 + s.price * .0012 * c.damage) * (c.damage > 0 ? 1 : 0)); if (cost > p.money) return -1; this.profile.patch({ money: p.money - cost, cars: p.cars.map((q, k) => k === i ? { ...q, damage: 0 } : q) }); return cost; }
  buyProperty(id: string) { const h = FOR_SALE.find(q => q.id === id), p = this.profile.value; if (!h || p.money < h.price! || p.properties.includes(id)) return false; this.profile.patch({ money: p.money - h.price!, properties: [...p.properties, id], life: { ...lifeOf(p), months: { ...lifeOf(p).months, [`buy-${id}`]: -h.price! } }, updated: new Date().toISOString() }); return true; }
  setHome(id: string) { const n = homeAgain(this.profile.value, id); if (n) this.profile.set({ ...n, updated: new Date().toISOString() }); }
  /** Homes to rent, months and evenings out: the rules are in life.ts. */
  readonly life: GameApi['life'] = {
    state: new Store<LifeState>(newLife()),
    move: id => { const n = moveTo(this.profile.value, id); if (n) this.profile.set({ ...n, updated: new Date().toISOString() }); return !!n; },
    go: (id, way: Way = 'drive') => { const beats = OUTING_BEATS[id as keyof typeof OUTING_BEATS]; if (!beats || this.drive || !mayGo(this.profile.value, id, way)) return false; void this.story.visit(id, beats, () => { const p = wentOut(this.profile.value, id, way); this.profile.set({ ...p, updated: new Date().toISOString() }); }, { way }); return true; },
    closeNote: () => { const l = lifeOf(this.profile.value); if (l.note) this.profile.patch({ life: { ...l, note: null } }); },
  };
  /** Rent arrives once a day for homes you own and do not live in, for seven missed days at most. */
  private daily() { const p = this.profile.value, t = dayKey(); if (!this.hasProfile || p.lastRentDay === t) return; const days = p.lastRentDay ? Math.min(7, Math.round((Date.parse(t) - Date.parse(p.lastRentDay)) / 864e5)) : 0, sum = days * PROPERTIES.filter(h => p.properties.includes(h.id) && h.id !== p.home).reduce((n, h) => n + h.rent, 0); this.profile.patch({ lastRentDay: t, money: p.money + Math.max(0, sum) }); if (sum > 0) this.note(say('rent', this.lang, { n: sum }), 8); }
  saveCommute(name: string, from: PlacePoint, to: PlacePoint) { this.profile.patch({ commutes: [...this.profile.value.commutes, { id: crypto.randomUUID?.() ?? String(Date.now()), name, from, to, runs: 0, familiarity: 0, best: 0 }] }); }
  deleteCommute(id: string) { this.profile.patch({ commutes: this.profile.value.commutes.filter(c => c.id !== id) }); }
  savePlace(p: PlacePoint) { this.profile.patch({ saved: savedWith(this.profile.value.saved, p) }); }
  removePlace(p: PlacePoint) { const v = this.profile.value; this.profile.patch({ saved: v.saved.filter(q => !sameSpot(q, p)), recent: v.recent.filter(q => q.kind !== 'mine' || !sameSpot(q, p)) }); }
  reportMapError(kind: string, note: string) { void again(() => import('./report')).then(r => r.report({ kind, note, x: this.hud.x, y: this.hud.y, src: this.drive?.pos?.edge.src, map: this.manifest?.map_version })).then(ok => this.note(say(ok ? 'report_sent' : 'report_kept', this.lang), 5)); }
  coverage() { return this.json<CoverageRow[]>('coverage.json.gz'); }
  exportSave() { return JSON.stringify({ app: 'yalla-drift', v: 1, profile: this.profile.value }); }
  importSave(s: string) { const p = save.read(s); if (!p) return false; this.hasProfile = true; this.profile.set({ ...p, updated: new Date().toISOString() }); this.story.refresh(); return true; }
  wipe() { this.pendingStart = null; this.later = null; this.leave(); save.wipe(); this.bests.clear(); this.hasProfile = false; this.profile.set(newProfile('Driver')); this.story.refresh(); this.screen.set('onboarding'); }

  // Voice and instructor ----------------------------------------------------------------------------------------------
  private feel = new Feel({ s3: () => this.s3, rig: () => this.rig, cam: () => this.cam, audio: this.audio, settings: () => this.settings.value, input: () => this.input.using, lang: () => this.lang, say: t => { this.hud.stuck = t; }, onFoot: () => this.foot.on, wind: () => this.air().wind, shown: () => this.hasProfile ? this.car() : null, quiet: () => !!this.yard || !!this.sand || !!this.auto || !!this.hud.ride });
  private note(t: string, s: number) { this.hud.notice = t; this.noticeT = s; }
  /** device = a text that is made at run time, such as a turn with a street name: the voice of the device may read it. Every other text has a recorded clip or stays silent. */
  /** A sentence of the coach, or an instruction of the navigation: its clips one after the other. The voice of the device reads only where the player has switched it on. */
  private voice(text: string | NavLines, urgent = false) { const s = this.settings.value; if (!s.voice || !text || this.hud.ride || this.screen.value !== 'driving') return; if (this.talk.busy && !urgent && performance.now() - this.speaking < 6000) return; this.speaking = performance.now(); const o = { lang: s.lang, volume: Math.min(1, s.volume + .2), device: !!s.deviceVoice }; if (typeof text === 'string') this.talk.coach(text, o); else this.talk.chain(o.device && !text.whole ? [] : text.clips, { ...o, plain: text.full }); }
  /** The clips of the next two turns are fetched when the turn comes up: a street name is loaded only for the route that is driven. */
  private turnAhead: Turn = null;
  private warmTurns(next: Turn, after: Turn) { if (next === this.turnAhead) return; this.turnAhead = next; const s = this.settings.value; if (next && s.voice && this.graph) this.talk.warm(aheadLines([next, after], s.lang, this.graph), s.lang); }
  private coach(tone: 'info' | 'warn' | 'bad' | 'good', text: string, rule?: string, secs = 6) { if (!text) return; const now = performance.now() / 1000; this.hud.coach = [...this.hud.coach.filter(c => c.until > now && c.text !== text).slice(-2), { id: ++this.coachId, tone, text, rule, until: now + secs }]; }
  private familiar() { const o = this.opts; return o?.commute ? this.profile.value.commutes.find(c => c.id === o.commute)?.familiarity ?? 0 : 0; }
  /** Guidance fades as you learn a commute, and stays off in memory mode. A wrong turn brings it back. */
  /** The arrows on the road that lead to the goal. Not in a test, not when you drive by memory, not for a passenger. */
  private stickMirror = false;
  private examined() { const b = this.inStory ? this.story.beat : null; return b?.t === 'yard' || b?.t === 'drive' && (!!b.exam || b.pass >= 70); }
  private way: WayLine | null = null; private wayT = 0; private wayAt: unknown = null;
  private showWay(dt: number, scr: string) {
    const d = this.drive, nav = d?.nav, p = d?.pos, on = !!d && !!nav && !this.rp && (scr === 'driving' || scr === 'paused') && this.settings.value.wayLine && !this.foot.on && !this.hud.ride && !this.yard && !this.track && !this.sand && this.opts?.mode !== 'assessment' && !this.examined() && !this.hidden() && !nav.now.offRoute && !d.arrived;
    if (!on && !this.way) return; const l = this.way ??= new WayLine(this.s3); if (nav !== this.wayAt) { this.wayAt = nav; this.wayT = 0; }
    const t = performance.now(); if (on && p && nav && nav.now.remaining > 0 && t > this.wayT) { const a = nav.route.arcs, k = nav.now.arcIndex; if (a[k] === p.edge.id * 2 + (p.dir === 1 ? 0 : 1)) { this.wayT = t + 250; l.set(wayAhead(this.s3.world, d.traffic.ways, a, k, { edge: p.edge, dir: p.dir, s: p.s, lane: p.lane, z: d.car.z }, nav.now.progress, nav.now.dist < Math.max(220, d.car.speed * 14) ? nav.now.goodNow : null, Math.min(WAY_REACH, nav.now.remaining))); } }
    l.step(dt, on, nav?.now.progress ?? 0, this.nightLevel(), this.settings.value.reduceMotion);
  }
  private hidden(): boolean { const d = this.drive; if (!d || !d.nav || d.nav.now.offRoute) return false; return this.opts?.mode === 'memory' || this.familiar() >= 85; }
  private events(list: DriveEvent[]) {
    const s = this.settings.value, L = s.lang, d = this.drive!; for (const e of list) {
      if (e.t === 'impact' || e.t === 'back' || e.t === 'water' || e.t === 'noroute') this.stopAids();
      if (this.yard && ['finding', 'tip', 'hazard', 'say', 'toll'].includes(e.t) || !heard(e, this.loose)) continue; // road rules do not count in the yard, and nothing counts in Explore mode or a look ahead
      if (e.t === 'finding' && !e.f.estimated) this.shift?.spoil(); // a leg with a finding loses its bonus, a guess about the road costs nothing
      if (e.t === 'say') { const k = (e.phrase as Phrase).key; if (this.hidden() && !['reroute', 'arrived', 'arrive_soon', 'too_late'].includes(k)) continue; if (this.familiar() >= 55 && k.startsWith('in_')) continue; this.voice(navLines(e.phrase, L, this.graph!), k.startsWith('now_')); }
      else if (e.t === 'finding') { const cr = !e.f.estimated && e.f.severity === 'critical'; if (s.coach === 'off' && !cr) continue; const t = e.f.det === 'lights_at_night' && !this.dark() ? say('lights_fog', L) : coachText(e.f.det, L) ?? tx(e.f.detail, L); if (e.f.estimated) {
        const label = L === 'ar' ? 'تقديري، بلا خصم' : L === 'hi' ? 'अनुमान, अंक नहीं कटेंगे' : 'Estimate, no deduction';
        this.coach('info', label + ': ' + t);
      } else this.coach(e.f.severity === 'minor' ? 'warn' : 'bad', t, e.f.det); if (s.coach === 'full') this.voice(t); }
      else if (e.t === 'tip') { if (s.coach !== 'full' || this.opts?.mode === 'assessment') continue; const t = hasText(e.key) ? say(e.key, L, e.p) : coachText(e.key, L, e.p) ?? ''; this.coach('info', t); this.voice(t); }
      else if (e.t === 'hazard') { if (s.coach !== 'off') this.coach(e.ok ? 'good' : 'warn', e.ok ? say('hazard_ok', L, { n: e.time.toFixed(1) }) : say('hazard_late', L)); }
      else if (e.t === 'reroute') { this.activeRoute.set(e.route); this.voice(speak({ key: 'reroute' }, L, this.graph!), true); } else if (e.t === 'noroute') this.note(say('trip_lost', L), 5);
      else if (e.t === 'toll') { const p = tollPrice(this.hour); this.note(say(e.paid ? 'toll_pair' : p ? 'toll' : 'toll_free', L, { n: tx(e.gate, L), p: p.toFixed(2) }), 6); } else if (e.t === 'impact') { if (e.speed >= (this.gang.on ? CRASH.gang : CRASH.free)) this.die({ cause: 'crash', kmh: e.speed * 3.6 }); else if (this.mortal) this.vital.hit(crashHurt(e.speed, this.gang.on ? CRASH.gang : CRASH.free), false, d.car.heading); this.feel.event(e, d); this.cam.bump(e.speed); if (d.car.damage > .85) this.note(this.loose ? this.input.hands === 'keys' ? say('explore_fix_keys', L, { n: this.key('reset') }) : say('explore_fix_menu', L) : say('tow', L), 8); } else if (e.t === 'water') this.waterStep(d, e); else if (e.t === 'back' && e.why === 'water') { this.cam.reset(); this.canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: this.settings.value.reduceMotion ? 1 : 700, easing: 'ease-out' }); } else if (e.t === 'back') { this.cam.reset(); this.canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: this.settings.value.reduceMotion ? 1 : 450, easing: 'ease-out' }); this.note(say('back_on_road', L), 4); } else if (e.t === 'bush') this.feel.event(e, d); else if (e.t === 'police') this.policeEvent(e); else if (e.t === 'person') { const strict = endsDrive(d.o.mode, this.inStory, !!this.mission); if (strict && (e.what === 'hit' || e.what === 'hard' || e.what === 'out')) { d.ind = 'hazard'; this.note(personLine('rules', L), 6); } else if (e.what !== 'hit') this.note(personLine(e.what, L), 3); } else if (e.t === 'arrived') { if (!this.hud.ride) this.sights.arrived(d.car.x, d.car.y); this.voice(speak({ key: 'arrived' }, L, this.graph!), true); if (this.loose && !this.inStory) { const passenger = !!this.chauffeur; this.audio.chime(true); this.guideTo(null); this.passengerStop = passenger; continue; } this.finish(true, 'arrived'); return; }
    }
  }

  // Frame -------------------------------------------------------------------------------------------------------------
  private frame(now: number) {
    if (this.dead) return; requestAnimationFrame(t => this.frame(t)); const cap = this.settings.value.fpsCap; if (cap && now - this.last < 1000 / cap - 2) return; const gap = (now - this.last) / 1000, dt = Math.min(.1, gap); this.last = now; if (dt <= 0) return; this.gap = gap; stops.frame(gap * 1000, () => `${this.tierName} ${this.gov.state.scale} ${this.screen.value}`, this.asleep);
    if (this.screen.value === 'driving' && this.drive && !this.asleep) this.khalas.step(Math.min(.3, gap)); try { this.tick(dt * this.gang.pace * this.cheats.pace * this.khalas.pace, now); } catch (e) { console.error(e); this.fail(e instanceof Error ? e.message : String(e)); } this.asleep = false; stops.part('draw');
  }
  private tick(dt: number, now: number) {
    const on = this.screen.value, held = this.held(on), scr = held && on === 'driving' ? 'paused' : on, d = this.drive, S = this.s3, blink = now % 700 < 350; S.hurry = COVERED.has(scr); pace.most = S.hurry ? Infinity : 1e6; this.fpsN++; this.fpsT += dt; if (this.fpsT > 1) { this.hud.fps = Math.round(this.fpsN / this.fpsT); this.fpsN = this.fpsT = 0; } if (scr === 'driving') this.tune(dt); else this.unseen(dt, scr); if (this.noticeT > 0 && !COVERED.has(scr) /* a note waits until the street is on the screen */ && (this.noticeT -= Math.min(1, this.gap)) /* real seconds, also where the picture is slow */ <= 0) this.hud.notice = '';
    if (this.quest) this.seek(); this.cheats.step(dt, scr === 'driving'); if (d) { this.policeStep(d); this.blastStep(d); if (this.foot.on && d.events.length) for (const e of d.events.splice(0)) if (e.t === 'police') this.policeEvent(e); else if (e.t === 'water') this.waterStep(d, e); if (scr === 'driving') { this.wetStep(d, dt); this.lifeStep(d, dt); } } if (d && this.drive === d && scr === 'driving' && !this.khalas.still && !this.yard?.result && !this.cardsDue() && !this.foot.step(dt)) {
      if (this.loose && !this.hud.ride && this.manifest && leavesMap(k => (this.pieces ??= new Set<string>(this.manifest!.tiles)).has(k), d.car.x, d.car.y, d.car.heading, d.car.vx)) { const c = d.car; c.heading += Math.PI; c.vx = c.vy = c.yaw = 0; this.note(say('map_end', this.lang), 7); } // Explore: no ground beyond the last piece of the map
      const plain = S.ground(d.car.x, d.car.y, d.car.heading, dt); stops.ground(!plain, () => `${this.tierName} ${Math.round(d.car.vx * 3.6)} km/h`); for (let i = 0; i < WARP && !d.arrived && (!i || this.yard || this.sand || this.busy || S.world.edgesNear(d.car.x, d.car.y).length); i++) { const hand = this.drivingHands(d, dt), raw = this.khalas.on ? { ...hand, steer: 0, throttle: 0, brake: 0, handbrake: false } : this.foot.leaving ? { ...hand, throttle: 0, brake: d.car.vx > .4 ? 1 : 0, handbrake: d.car.vx < 1.5 } : hand; d.step(dt, this.race.hands(this.capers.hands(raw)), { wet: this.wet, night: this.dark() || this.sky.now.kind === 'fog' }); this.ride.step(dt, d); this.capers.step(dt); this.race.step(dt); this.lapping(d, dt); this.sandStep(dt, d); this.yard?.step(dt, { wet: this.wet }); if (this.run) { this.run.demo ||= !!this.auto && !query.has('test'); this.run.rec.step(dt, d.t, d.car, d.pos?.edge.speed ?? 0, d.monitor.dist, () => d.monitor.overall().score); } } if (this.yard) this.yardEvents(d); if (plain) { if (!this.hud.notice) this.note(say('streaming', this.lang), 1); } else if (this.hud.notice === say('streaming', this.lang)) this.hud.notice = ''; d.show();
      this.world(d, dt); if (!this.hud.ride && !this.gang.on) this.sights.drive(dt, { x: d.car.x, y: d.car.y, z: d.car.z, heading: d.car.heading, v: d.car.vx, limit: d.pos?.edge.speed ?? 0, road: d.pos && { cls: d.pos.edge.cls, lane: d.pos.lane } }); const ev = d.events.splice(0).filter(e => !this.race.on || !RACE_OFF.has(e.t)); if (this.race.on) d.tolls.length = 0; this.buzz.step(ev, d.car.offWheels, d.car.speed, this.settings.value.vibrate && !this.hud.ride, now); if (ev.length) this.events(ev); if ((this.tripT -= dt) < 0) { this.tripT = 5; this.persistTrip(); } this.sideStep(dt, d); this.shiftStep(dt, d); this.fun.step(dt, d.car, d.pos?.edge.speed ?? 0, this.loose && !this.inStory && this.opts?.mode === 'explore' && !this.gang.on && !this.busy); if (this.inStory && this.drive && (this.story.tick(dt * WARP, d.nav && d.route ? 1 - d.nav.now.remaining / Math.max(1, d.route.length) : this.sand?.run.part ?? 0) || this.sand?.over)) this.finish(true, 'arrived'); /* a burning car ends a drive where the rules count, with nothing won */ if (!d.done && d.burn.t > 6 && !this.loose && endsDrive(d.o.mode, this.inStory, !!this.mission)) this.finish(false, 'burnt'); if (!d.done && (d.people?.since ?? -1) > 3.5 && !this.loose && endsDrive(d.o.mode, this.inStory, !!this.mission)) this.finish(false, 'person');
    }
    this.roadside?.step(); if (this.karak && this.drive && !this.rp) this.karak.step(dt, this.drive.car);
    stops.part('driving and traffic'); if (this.drive && !this.rp) { const c = this.drive.car; this.rig.pose({ x: c.x, y: c.y, z: c.z, h: c.heading, pitch: 0, roll: 0, steer: c.steer }, scr === 'driving' ? c.vx : 0, dt); this.rig.ground(c); this.ride.show(dt, scr === 'driving'); this.feel.body(dt); this.rig.seat = this.cam.mode === 'cockpit' || this.cam.mode === 'free' || scr !== 'driving' /* a photo, or the camera goes round the car */; this.rig.lamps(this.drive, blink, dt); if (this.sand) this.sand.car.pose(this.sand.run.pose, scr === 'driving' ? this.sand.run.v : 0, dt, this.drive.lights !== 'off'); this.focus = { x: c.x, y: c.y }; const h = c.heading, v = c.vx * 7; if (scr === 'paused' || scr === 'results') { const t = this.rig.holder.position.clone(); t.y += .9; this.cam.auto = .05; this.cam.arcRotate(t, h, dt, 0, 0, c.z); } else if (this.capers.look(dt) || this.race.look3(dt) || this.law.look(dt) || !this.foot.on && scr === 'driving' && this.cheatShow.look(dt, { x: c.x, y: c.y, z: c.z, h, v: c.vx })) this.rig.model!.interior.visible = true; else if (this.sand?.stop && c.speed < 2) this.sandView(this.sand.run, c, dt); else { this.cam.auto = 0; this.cam.blocks = this.vehicles(this.drive, dt); { const H = this.input.held, k = this.input.look, z = (H.has('zoomIn') ? 1 : 0) - (H.has('zoomOut') ? 1 : 0), x = Math.abs(k.x) > .15 ? k.x : 0, y = Math.abs(k.y) > .15 ? k.y : 0; if (x || y || z) this.cam.orbit(x * dt * 420, y * dt * 320, z * dt * 9); /* on a controller the look to the side is the look into the mirror */ if (Math.abs(x) > .6) { this.stickMirror = true; this.drive.mirror = x < 0 ? -1 : 1; } else if (this.stickMirror) { this.stickMirror = false; this.drive.mirror = 0; } } this.cam.update(this.rig, Math.abs(c.vx), dt); if (this.glide.on) this.glide.step(this.s3.camera, dt); this.feel.eye(); } if (this.foot.show(dt, scr === 'driving' && !this.khalas.on)) { const p = this.foot.person; if (p && scr === 'driving') this.cheatShow.look(dt, { x: p.x, y: p.y, z: p.z, h: p.h, v: p.v }); } else S.update(c.x, c.y, Math.cos(h) * v, Math.sin(h) * v, dt); this.lastLook(dt, scr); this.yardView?.update(dt); }
    this.beside.frame(dt, !this.rp && !this.drive && !this.scene && !this.sights.view.value && this.screen.value === 'menu' && this.rig.model && this.tierName !== 'low' ? this.stagePose : null, this.settings.value.reduceMotion);
    this.foot.check(); if (this.drive || this.rp || this.scene || this.sights.view.value) { this.terrace?.hide(); this.aloft(false); this.hall.flush(this.stand); if (this.s3.evening) { this.s3.evening = null; this.weather(true); } } if (this.rp) this.play(dt); else if (!this.drive) { if (this.scene) this.showScene(dt); else if (!this.sights.frame(dt, this.settings.value.reduceMotion)) this.showStage(dt); }
    this.feel.frame(this.rp ? null : this.drive, dt, scr === 'driving'); const f = this.focus; stops.part('camera and city'); this.capers.frame(dt, scr === 'driving'); this.race.frame(dt, scr === 'driving', this.rp ? this.tape.clip.at : null); this.law.frame(dt, scr === 'driving'); this.gang.frame(dt, scr === 'driving' && !this.khalas.still); { const p = this.foot.on ? this.foot.person : null, c = this.drive?.car; this.street.step(dt, this.rp ? null : this.drive, scr === 'driving' && !this.khalas.still, p ? { x: p.x, y: p.y, h: this.foot.cam?.yaw ?? p.h, v: p.v } : c ? { x: c.x, y: c.y, h: c.heading, v: c.vx } : null); } this.cheats.frame(scr === 'driving' ? dt : 0); this.cheatShow.frame(scr === 'driving' ? dt : 0); this.toy.update(this.rig, this.drive && this.loose && !this.gang.on && !this.inStory && !this.busy ? this.profile.value.roof : undefined); this.actors.update(this.rp ? null : this.drive?.traffic ?? this.scene?.traffic ?? null, f.x, f.y, dt); stops.part('cars, people, street'); this.showWay(dt, scr); this.falling(dt, scr === 'driving'); for (const n of this.nights) n.value = this.nightLevel(); if (this.drive && scr === 'driving' && !this.foot.on) { this.reversing(this.drive, dt, true); this.showBest(this.drive, dt); this.radio(this.drive, dt); this.audio.update(this.drive, this.cam.mode === 'cockpit', this.horn, blink, this.sky.now); this.fillHud(this.drive, blink, dt); } else if (scr === 'driving') this.audio.sky(this.air());
    if (COVERED.has(scr) && !this.turn?.free()) return;
    stops.part('map, sound, dials'); this.shaders?.step(scr === 'driving'); /* shaders, a few a picture */ stops.part('shaders'); if (held || this.turning /* a step in this very picture */) return;
    // A drawn city covers these screens. The 3D picture behind it only has to be warm, so the buttons get the time.
    if (COVERED.has(scr)) { const t0 = performance.now(); /* nobody sees it: of the canvas only a corner of 8 pixels is filled, the card still gets all shapes, textures and states */ const R = this.s3.renderer; R.setScissor(0, 0, 8, 8); R.setScissorTest(true); try { this.paint(scr, dt, FEW); } finally { R.setScissorTest(false); } this.turn?.sent(t0, !!this.shaders?.more); } else this.paint(scr, dt);
  }
  /** Hour and weather of your choice in the middle of a drive, for free play and the story. null = the world clock again. See WorldSky.set. */
  setSky(f: Fixed | null) { this.sky.set(f, this.settings.value); if (this.drive) { this.hour = this.sky.hour; this.weather(); } }
  /** One step of the world clock while you drive. */
  private world(d: Drive, dt: number) {
    const w = this.sky, L = this.lang; w.step(dt, this.settings.value); this.hour = w.hour; d.traffic.clock.hour = w.hour; this.weather();
    d.traffic.air = trafficAir(w.now, w.wet); if (w.flash) { this.s3.lightning(w.flash); this.thunder.push({ in: w.flash.dist / SOUND, power: w.flash.power }); } for (const b of this.thunder) if ((b.in -= dt) <= 0) this.audio.thunder(b.power); if (this.thunder.length) this.thunder = this.thunder.filter(b => b.in > 0);
    const n = w.turned; if (n && !this.hud.ride && !this.yard && hasText(`wx_${n}`)) this.note(say(`wx_${n}` as TextKey, L), 6);
    // The rain sensor of the car: wipers start and stop with the rain. The key still works in between.
    const rain = w.now.rain > .1; if (rain !== this.raining) { this.raining = rain; d.wipers = rain; } d.lights = this.sensor.step(this.dark() || lightsOn(w.now), d.lights);
  }
  private buzz = new Buzz();
  private raining = false; private sensor = new LampSensor(); private thunder: { in: number; power: number }[] = [];
  /** Drops in the air, spray behind wheels and water on the windscreen. */
  private falling(dt: number, on: boolean) {
    const n = this.air(), d = this.rp ? null : this.drive, c = d?.car, l: Splash[] = []; if (d && c && on && (this.wet > .2 || this.rain.drift.desert > .1)) {
      for (const a of d.traffic.agents) { const q = Math.hypot(a.x - c.x, a.y - c.y); if (a.v > 5 && q < 60 && a.kind !== 'cyclist') l.push({ x: a.x, y: a.y, z: a.z, h: a.h, v: a.v, len: a.len, wid: a.wid }); } l.push(...this.race.wakes(c.x, c.y)); l.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y)); const m = this.rig.model?.dims; if (m && Math.abs(c.vx) > 5) l.unshift({ x: c.x, y: c.y, z: c.z, h: c.heading, v: Math.abs(c.vx), len: m.length, wid: m.width });
    }
    this.rain.update(n, this.wet, on || !d ? dt : 0, { holder: this.rig.holder, model: this.rig.model, lights: !d || d.lights === 'off' ? 0 : d.lights === 'high' ? 1.6 : 1, vx: c?.vx ?? 0 }, l, this.race.on ? 6 : 3, this.actors.street.count);
    const glass = !!d && this.cam.mode === 'cockpit' && this.tierName !== 'low' && (n.rain > .02 || this.wet > .3); if (this.post) this.post.keep = glass; this.rig.drops(on ? dt : 0, glass, n.rain, !!d?.wipers, this.post?.before ?? null);
  }
  private turn: CardTurn | null = null; private shaders: Warm | null = null;
  /** The camera and the colours of an end, and the bed after it. Last word before the picture. */
  private lastLook(dt: number, scr: Screen) {
    const K = this.khalas, still = this.settings.value.reduceMotion, d = this.drive!; if (this.ward) { this.ward.step(scr === 'driving' ? dt : 0, this.nightLevel(), still); this.drain(0); return; } if (K.end.phase !== 'stamp' && K.end.phase !== 'dark') { this.drain(0); return; } const p = this.foot.on ? this.foot.person : null; if (K.end.phase === 'stamp' && scr === 'driving') this.shot.step(this.s3, this.s3.world, K.end.fate.cause, K.end.t, still, p?.x ?? d.car.x, p?.y ?? d.car.y, Math.max(p?.z ?? d.car.z, d.afloat.on || p?.swimming ? d.afloat.level || p?.level || -1e9 : -1e9)); this.drain(Math.min(1, K.end.phase === 'dark' ? 1 : K.end.t / .7));
  }
  private drained = 0; private drain(v: number) { if (v === this.drained) return; this.drained = v; if (this.post) this.post.drain = v; const css = v > 0 && !this.post?.active ? `saturate(${(1 - .82 * v).toFixed(2)}) sepia(${(.3 * v).toFixed(2)}) contrast(${(1 + .08 * v).toFixed(2)})` : ''; if (this.canvas.style.filter !== css) this.canvas.style.filter = css; }
  /** Eyes that get used to a tunnel, see eye.ts. */ private sight = new Eye();
  private paint(scr: Screen, dt: number, most?: number) { if (this.shaders) this.shaders.hold(() => this.draw(scr, dt), most); else this.draw(scr, dt); }
  private draw(scr: Screen, dt: number) {
    const S = this.s3; this.rig.renderMirrors(scr === 'driving' && this.cam.mode === 'cockpit'); this.dashboard(scr); this.reflect(); if (this.bayMesh) this.s3.p(this.bayMesh.userData.x, this.bayMesh.userData.y, this.bayMesh.userData.z, this.bayMesh.position); if (this.post) { this.post.eye = this.sight.step(scr === 'driving' ? this.s3.world : null, this.foot.on ? this.foot.person : this.drive?.car, this.nightLevel(), dt); this.post.soak.copy(S.soak); if (this.post.active) { const m = S.mood; this.post.grade.lean = this.gang.on ? 1.35 : 1; this.post.grade.mood(m.look, m.deg, this.sky.now.rain); } this.post.render(dt); } else S.render(); if (scr === 'driving' && this.hud.rear?.picture) this.back?.overlay(this.box);
  }
  /** The live screen in the dashboard. It costs time only while the driver looks at it. */
  private dash: Dash | null = null; private dashboard(scr: Screen) {
    const s = this.rig.screens, d = this.drive; if (!s) return; if (!d || scr !== 'driving' && scr !== 'paused') { s.show(null); return; } if (scr !== 'driving' || this.cam.mode !== 'cockpit' || !this.graph) return;
    (this.dash ??= new Dash()).update(performance.now(), this.hud, this.graph, this.activeRoute.value?.line ?? null, this.lang, d.monitor.dist); s.show(this.dash.texture);
  }
  /** Street reflections on the car, on the two upper tiers. The cockpit view does not show the paint, so it pauses there. */
  private probe: Probe | null = null; private reflect() { const n = this.tierName, on = (n === 'high' || n === 'ultra') && this.rig.holder.visible && !!this.rig.model; if (!on) { this.probe?.dispose(); this.probe = null; return; } if (this.drive && this.cam.mode === 'cockpit') { this.probe?.release(); return; } (this.probe ??= new Probe(this.s3.renderer, this.s3.scene)).update(this.rig.holder, this.rig.model!.interior, .9, n === 'ultra' ? 1 : 2); }
  private nights: { value: number }[] = []; private nightLevel() { const h = this.hour; return Math.max(this.s3?.lamps ?? 0, h > 18.4 || h < 5.9 ? 1 : h > 17.8 ? (h - 17.8) / .6 : h < 6.4 ? (6.4 - h) / .5 : 0); }
  /** Menu, garage and showroom: the car on a real street with the Burj Khalifa behind it, seen through the arc-rotate camera. The menu keeps the tower in the picture, the garage turns around the car. */
  private stageT = 0; private toBurj = 0; /** The place of the terrace, once found. Coming back from a drive it stands at once and the streets below fill in. */ private roof: { p: NonNullable<Game['stagePose']>; burj: number } | null = null; private shown = false;
  private showStage(dt: number) {
    const S = this.s3; if (this.screen.value !== 'loading' && !this.stagePose) {
      this.focus = { ...STAGE }; if (this.roof) { this.stagePose = { ...this.roof.p }; this.toBurj = this.roof.burj; this.focus = { x: this.roof.p.x, y: this.roof.p.y }; this.stageView(); } else if (S.ready(STAGE.x, STAGE.y, 40)) { let b: { x: number; y: number; z: number; h: number } | null = null, bd = 1e9; for (const e of S.world.edges.values()) { if (e.cls < 3 || e.cls > 7 || e.len < 40 || e.o.some(v => Math.abs(v) > .2)) continue; for (const dir of e.lb ? [1, -1] as const : [1] as const) { const p = S.world.at(e, dir, e.len / 2, e.hw * .45 - STAGE.side), t = Math.atan2(P.burj.y - p.y, P.burj.x - p.x) - p.h, q = Math.hypot(p.x - STAGE.x, p.y - STAGE.y) + 120 * Math.abs(Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) - 3.1); if (q < bd) { bd = q; b = p; } } }
        if (b) { this.stagePose = { x: b.x, y: b.y, z: S.world.surface(b.x, b.y, b.z).z + UP, h: b.h + STAGE.yaw, pitch: 0, roll: 0, steer: .18 }; this.focus = { x: b.x, y: b.y }; this.toBurj = Math.atan2(P.burj.y - b.y, P.burj.x - b.x) - this.stagePose.h; this.roof = { p: { ...this.stagePose }, burj: this.toBurj }; this.stageView(); } }
    }
    S.indoors = .12; /* back from a part of the story: its street is let go */ if (this.stagePose && !COVERED.has(this.screen.value) && this.screen.value !== 'map' && (this.focus.x !== this.stagePose.x || this.focus.y !== this.stagePose.y)) this.focus = { x: this.stagePose.x, y: this.stagePose.y }; S.update(this.focus.x, this.focus.y, 0, 0, dt); const p = this.stagePose, H = this.hall, calm = this.settings.value.reduceMotion, menu = this.screen.value === 'menu', g = this.stg;
    /* a picture behind a cover shows the car already: its head lamp is a light, and every shader is built for the number of lights */ this.rig.holder.visible = !!p || COVERED.has(this.screen.value) && !!this.rig.model; if (!p) { S.camera.position.set(0, 60, 0); this.aloft(false); return; }
    H.step(dt, { calm, idle: !!g && !menu }, this.stand); if (H.arrived) this.greetT = 0; this.greetT += dt; const h = p.h + H.turn, on = calm ? this.greetT < .9 : this.greetT < .16 || this.greetT > .3 && this.greetT < .9;
    this.rig.pose({ ...p, h, x: p.x + Math.cos(h) * H.shift, y: p.y + Math.sin(h) * H.shift }, H.speed, dt); this.rig.holder.visible = H.seen; this.rig.lamps(on || this.nightLevel() > .3 ? PARKED : null, false, dt, 0 /* the dark floor of the terrace shows a lamp like a mirror */);
    (this.terrace ??= new Terrace(S)).place(p.x, p.y, p.z, p.h + this.toBurj); this.terrace.show(this.rig.model?.root ?? null, this.rig.holder, this.tierName !== 'low', STAGE.sun);
    if (this.shown !== menu) { this.shown = menu; this.stageView(); H.home(); } S.p(p.x, p.y, p.z + .7, this.eyeAt); this.cam.auto = 0; const m = this.rig.model;
    this.cam.arcRotate(this.eyeAt, h, dt, g ? g.cx - .5 : 0, g ? g.cy - .5 : 0, p.z, this.s3.camera.aspect < .8 ? 56 : 44, g?.w && g.h && m ? { car: { len: m.dims.length, wid: m.dims.width, h: m.dims.height }, free: { w: g.w, h: g.h } } : undefined, -H.turn);
    this.aloft(!COVERED.has(this.screen.value) && this.terrace.sight(S.camera) > HIDDEN);
  }
  /** From the terrace the streets are hidden behind its edge. Behind a cover all is there, so that it is sent and linked for the drive. */ private aloft(on: boolean) {
    const S = this.s3; S.aloft = on; this.actors.aloft = on; S.sun.rest = on && !this.hall.speed; this.casting(!on || S.sun.wide || !!this.hall.speed); if (!on || S.tier.mirrors || !this.shaders?.idle) { this.seen?.clear(); return; }
    if (!this.seen) { this.seen = new Seen(isWebKit() ? null : asker(S.renderer)); /* no question stays open when another part of the game loads */ this.screen.subscribe(s => { if (COVERED.has(s)) this.seen!.clear(); }); }
    this.seen.step(S.camera, [S.root, ...this.actors.tall], S.sun.shaded ? WIDEST + 60 : 0, !S.sun.shaded && this.screen.value === 'menu' && S.camera.aspect > 1.2 ? BEHIND : []);
  }
  /** No tower throws its shadow on the terrace: the evening sun stands low over the sea of roofs. So the city is left out of the sharp ring, which is drawn in every picture. */ private dull: THREE.Object3D[] = [];
  private casting(on: boolean) { const l = this.dull; if (on) { for (const o of l) o.castShadow = true; l.length = 0; } else if (!l.length && this.s3.sun.shaded) for (const r of [this.s3.root, ...this.actors.tall, this.actors.street.group]) r.traverse(o => { if (o.castShadow) { o.castShadow = false; l.push(o); } }); }
  private seen: Seen | null = null;
  private eyeAt = new THREE.Vector3();
  /** An upright screen sees a narrow part of the street: a wider angle and more distance keep the whole car and the tower in it. */
  private stageView() { const a = this.s3.camera.aspect, tall = a < .8; this.cam.arc(this.toBurj + (tall ? .16 : STAGE.off), STAGE.el, tall ? Math.min(14, Math.max(7, 4.5 / a)) : STAGE.dist); }
  private play(dt: number) {
    const T = this.tape; T.step(dt, (x, y) => this.s3.ready(x, y, 60, true)); const p = T.shot(), k = T.clip.playing && !T.clip.loading ? T.clip.speed : 0, look = p.v * 7 * Math.max(1, k), d = this.drive; this.focus = { x: p.x, y: p.y }; this.s3.update(p.x, p.y, Math.cos(p.h) * look, Math.sin(p.h) * look, dt);
    this.rig.pose({ x: p.x, y: p.y, z: p.z, h: p.h, pitch: 0, roll: 0, steer: p.steer }, p.v * k, dt); this.rig.holder.rotation.z = p.pitch; if (d) this.rig.lamps({ lights: d.lights, ind: 'off', wipers: false, last: { brake: p.braking ? 1 : 0 }, car: { gear: 1, kmh: p.v * 3.6, rpm: 900, manual: false, spec: d.car.spec } } as unknown as Drive, false, dt);
    const t = this.rig.holder.position.clone(); t.y += .8; this.cam.auto = 0; this.cam.arcRotate(t, p.h, dt, 0, 0, p.z);
  }

  /** HUD updates since the car was last on a road */ private offRoad = 0;
  /** Name of the road, or a description when the map has none. Never empty. */
  roadText(e: number, dir: 1 | -1): string { const g = this.graph!, l = roadLabel(g, e, dir), [n, m] = l.by.map(q => g.roadName(q, this.lang)); return l.kind === 'road' ? n : say(`road_${l.kind}${n ? m ? '2' : '' : '0'}` as TextKey, this.lang, { n: n ?? '', m: m ?? '' }); }
  private fillHud(d: Drive, blink: boolean, dt: number) {
    if ((this.chauffeur || this.cruise.kmh || this.passengerStop) && !this.allowed(d)) this.stopAids();
    this.hud.canCruise = this.allowed(d) && !this.chauffeur && d.car.selector === 'D' &&
      d.car.vx * 3.6 >= 20 && !d.last.handbrake && d.last.brake <= .02;
    this.hud.cruiseKmh = this.cruise.kmh;
    this.hud.canChauffeur = this.canRide(d);
    const h = this.hud, c = d.car, p = d.pos, g = this.graph!, L = this.lang; h.speed = c.kmh; h.rpm = c.rpm; h.manual = c.manual; h.gear = c.manual && c.gear > 0 ? String(c.gear) : c.selector; h.steer = -c.steer / c.spec.maxSteer; h.throttle = d.last.throttle; h.brake = d.last.brake; h.handbrake = d.last.handbrake; h.indicator = d.ind; h.blink = blink; h.lights = d.lights; h.wipers = d.wipers; h.seatbelt = d.belt; h.x = c.x; h.y = c.y; h.heading = c.heading; h.clock = this.hour; h.weather = this.sky.now.kind; h.damage = Math.round(c.damage * 100); h.money = this.profile.value.money; if (!this.loose) h.marks = undefined; h.parking = d.bay ? (({ dist, angle, inside }) => ({ dist, angle, inside, hold: d.holdT }))(bayState(d.bay, c.x, c.y, c.heading, c.spec.length, c.spec.width)) : null;
    this.fun.fill(); this.capers.fill(); this.race.fill(); if ((this.hudT -= dt) > 0) return; this.hudT = .1; h.park = undefined; if (p && garageFloor(this.s3.world, c.x, c.y, c.z) === null) { this.offRoad = 0; const e = p.edge; h.limit = e.speed; h.limitEstimated = !!(e.cf & 2); h.road = this.roadText(e.id, p.dir); h.roadNamed = !!g.roadName(e.id); h.roadRef = g.roadRef(e.id); h.lanes = p.lanes; h.own = p.lane; h.lanesEstimated = !!(e.cf & 1); const s = d.traffic.signalFor(e, p.dir), l = s && light(s.c, s.phase, d.traffic.time), q = s ? s.s - p.s : -1; h.signal = l && q > -2 && q < 160 ? { state: l.state, dist: Math.max(0, q) } : null; } else if (garageFloor(this.s3.world, c.x, c.y, c.z) !== null) { /* in a car park: its name and the letter of the floor */ const q = garageAt(c.x, c.y)!, k = floorOf(q.g, q.u, q.v, c.z); h.park = k; h.own = -1; h.signal = null; h.limit = 0; h.roadRef = ''; h.roadNamed = true; h.road = `${q.g.name[L === 'ar' ? 1 : L === 'hi' ? 2 : 0]}, ${q.g.zones[k].letter}`; } else { h.own = -1; h.signal = null; if (++this.offRoad > 12) { const q = g.snap(c.x, c.y, { named: true, radius: 3000 }) ?? g.snap(c.x, c.y); h.limit = 0; h.roadRef = ''; h.roadNamed = false; h.road = q ? say('road_off', L, { n: this.roadText(q.edge, 1) }) : ''; } }
    if (this.track || this.race.on) h.limit = 0; this.yardHud(); h.explore = this.loose; h.ahead = this.loose && this.inStory && !this.sand; h.travel = this.loose && !this.inStory && !this.gang.on && !this.race.on; h.score = this.loose ? 100 : d.monitor.overall().score; if (this.loose && h.coach.length) h.coach = []; h.traffic = d.traffic.agents.map(a => ({ x: a.x, y: a.y, h: a.h })); const now = performance.now() / 1000; if (h.coach.some(q => q.until < now)) h.coach = h.coach.filter(q => q.until >= now); const dn = this.places.district(c.x, c.y); h.district = L === 'ar' ? this.places.districtAr(dn) : dn;
    const n = d.nav?.now, m = n?.next; this.warmTurns(m, n?.after); h.nav = n && m ? { kind: m.kind, dist: n.dist, exitNo: m.exitNo, ref: m.ref, toward: m.toward, road: g.roadName(m.road, L), lanes: m.lanes, shift: n.shift, shiftUrgent: n.shiftUrgent, after: n.after?.kind ?? null, remaining: n.remaining, eta: n.eta, offRoute: n.offRoute, hidden: this.hidden() } : null; h.nextRoad = h.nav?.road ?? '';
    for (const k in P) { const q = P[k as keyof typeof P]; if (q.kind !== 'district' && Math.hypot(q.x - c.x, q.y - c.y) < 420 && !this.seenPlaces.has(q.name) && !this.sights.covers(q)) { this.seenPlaces.add(q.name); if (!this.profile.value.discovered.includes(q.name)) this.note(say('new_place', L, { n: placeName(q, L) }), 4); } }
  }
  private yardHud() {
    const r = this.yard, L = this.lang; if (!r) return; const y = r.hud(), q = r.result; this.hud.road = YARD_TEXT.name[L]; this.hud.roadRef = ''; this.hud.roadNamed = false; this.hud.limit = 0;
    if (q) this.hud.coach = []; this.hud.yard = { pay: q ? this.jobPay : 0, task: y.task, title: y.title[L], text: (y.help ?? y.say)[L], tries: y.attempts - 1, score: y.score, test: y.test, note: y.n === 1 && y.state === 'go' || q ? y.note[L] : undefined, at: y.n, of: y.of, left: y.left, speed: y.speed, result: q && { passed: q.passed, score: q.score, reasons: q.reasons.map(t => t[L]), tasks: q.tasks.map(k => ({ title: TASK_TEXT[k.task][L], passed: k.passed, score: k.score, faults: k.faults.map(f => FAULTS[f].text[L]) })) } };
  }
  private showBay(s: NonNullable<ReturnType<typeof findBay>>) { const g = new THREE.Group(), w = this.s3.world, b = s.bay, z = w.surface(b.x, b.y, w.terrain(b.x, b.y)).z + .04, line = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6, polygonOffset: true, polygonOffsetFactor: -4 }), pad = new THREE.MeshStandardMaterial({ color: 0x3a3c3e, roughness: .95 }); const slab = (q: { x: number; y: number; h: number }, target: boolean) => { const o = new THREE.Group(); o.position.set(q.x - b.x, 0, -(q.y - b.y)); o.rotation.y = q.h; const f = new THREE.Mesh(new THREE.BoxGeometry(b.l, .06, b.w), pad); f.position.y = -.04; f.receiveShadow = true; o.add(f); for (const k of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(b.l, .02, .1), line); l.position.set(0, .005, k * b.w / 2); o.add(l); } const e = new THREE.Mesh(new THREE.BoxGeometry(.1, .02, b.w), line); e.position.set(b.l / 2, .005, 0); o.add(e); if (target) { const t = new THREE.Mesh(new THREE.BoxGeometry(b.l * .7, .01, b.w * .5), new THREE.MeshStandardMaterial({ color: 0x1fa37a, transparent: true, opacity: .45 })); t.position.y = .01; o.add(t); } g.add(o); }; slab(b, true); for (const n of s.neighbours) { slab(n, false); void loadCar(['mina', 'wadi', 'sahra'][Math.abs(Math.round(n.x)) % 3], '#8d9396').then(m => { m.root.position.set(n.x - b.x, 0, -(n.y - b.y)); m.root.rotation.y = n.h; g.add(m.root); }); } g.userData = { x: b.x, y: b.y, z }; this.bayMesh = g; this.s3.scene.add(g); }
  private law = new PoliceShow({ view: () => this.police, scene: () => this.s3, actors: () => this.actors, cam: () => this.cam, drive: () => this.rp ? null : this.drive, night: () => this.nightLevel(), reduced: () => this.settings.value.reduceMotion, bus: () => this.audio.bus, inside: () => this.cam.mode === 'cockpit', key: () => `${this.tierName} ${!!this.post?.active} ${!!this.drive} ${this.cam.mode}` /* the street has other lights than the menu, the cockpit has mirrors */, foot: () => this.foot.on ? this.foot.person : null });
  /** Read by the browser tests and the ?debug overlay. */
  get debug() { return { doors: doorOf, law: this.law, drive: this.drive, scene: this.s3, tier: this.tierName, /** true when all textures and ground pictures around the camera are in their final size: wait for it before a picture */ texturesReady: texturesReady() && (this.shaders?.idle ?? true) && this.s3.ready(this.focus.x, this.focus.y, 350), textures: textureState(), actors: this.actors, cam: this.cam, info: this.s3?.renderer.info.render }; }
}
