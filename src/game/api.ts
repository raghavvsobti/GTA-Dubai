/** Contract between the simulation (src/game) and the interface (src/ui).
 *  The UI never touches three.js or the world. The game never touches the DOM outside its canvas. */
import type { Circuit, Spoil } from './play/track';
import type { SyncApi } from './sync';
import type { Store } from '../core/store';
import type { Drawn, Resolution } from '../render/resolution';
import type { RoadGraph, Route, RouteOptions } from '../core/graph';
import type { RoomId, StoryApi, StoryState, StoryView, YardTask } from './story/types';
import type { SightsApi } from './sights';
import type { LifeState, Way } from './life';
import type { Zones } from '../core/sensors';
import type { Station } from './play/stations';
import type { DailyScore, PlayState, Window } from './play/daily';
import type { Fixed } from './sky/live';
import type { SkyState } from './sky/clock';
import type { LaneAdvice, Maneuver, ManeuverKind } from '../core/guidance';

export type Lang = 'en' | 'ar' | 'hi';
export type Screen =
  | 'loading' | 'onboarding' | 'menu' | 'map' | 'missions' | 'places' | 'garage' | 'showroom' | 'property' | 'school' | 'progress'
  | 'daily' | 'track' | 'race' | 'gang' | 'out' | 'explore' | 'create' | 'scene' | 'card' | 'phone' | 'theory' | 'settings' | 'driving' | 'paused' | 'results' | 'replay' | 'error';
export type Mode = 'free' | 'navigate' | 'commute' | 'school' | 'assessment' | 'mission' | 'memory' | 'hazard' | 'parking' | 'explore';
export type CameraMode = 'cockpit' | 'chase' | 'bonnet' | 'bumper' | 'top' | 'free';
export type Weather = 'clear' | 'clouds' | 'overcast' | 'drizzle' | 'rain' | 'storm' | 'haze' | 'fog' | 'dust' | 'sandstorm';
export type Density = 'empty' | 'light' | 'normal' | 'peak' | 'jam';
export type Quality = 'auto' | 'low' | 'medium' | 'high' | 'ultra';
export type InputKind = 'keyboard' | 'touch' | 'gamepad' | 'wheel' | 'tilt';

export interface PlacePoint { name: string; ar?: string; hi?: string; x: number; y: number; kind: string; district?: string; /** a pin with a name of your own (kind 'mine'): its sign */ tag?: PinTag }
export type PinTag = 'home' | 'work' | 'friend' | 'star';
export interface Coach { id: number; tone: 'info' | 'warn' | 'bad' | 'good'; text: string; rule?: string; until: number }

/** Updated in place every frame. Read it from requestAnimationFrame, do not subscribe. */
export interface YardOutcome { passed: boolean; score: number; reasons: string[]; tasks: { title: string; passed: boolean; score: number; faults: string[] }[] }
export interface Hud {
  cruiseKmh: number; canCruise: boolean; chauffeur: boolean; canChauffeur: boolean;
  /** your health, null where nothing can hurt you: lessons, tests, the story */ body?: import('./health').Vital | null;
  /** on foot */ foot?: import('./foot/onFoot').FootHud;
  speed: number; limit: number; limitEstimated: boolean; gear: string; rpm: number; manual: boolean;
  steer: number; throttle: number; brake: number; handbrake: boolean;
  indicator: 'off' | 'left' | 'right' | 'hazard'; blink: boolean; lights: 'off' | 'low' | 'high'; wipers: boolean; seatbelt: boolean;
  road: string; /** the map has a name for this road */ roadNamed: boolean; roadRef: string; nextRoad: string; district: string;
  x: number; y: number; heading: number;
  /** lanes of the current road, left to right; own = index or -1; estimated = not mapped */
  lanes: number; own: number; lanesEstimated: boolean; /** floor of the car park the car is in, 0 the lowest */ park?: number;
  nav: null | {
    kind: ManeuverKind; dist: number; exitNo: number; ref: string; toward: string[]; road: string; lanes: LaneAdvice | null; shift: number; shiftUrgent: boolean;
    after: ManeuverKind | null; remaining: number; eta: number; offRoute: boolean; /** hidden in memory mode and at high commute familiarity */ hidden: boolean;
  };
  score: number; /** nothing is counted in this drive: Explore mode or the look ahead of the story. No score, no coach, the limit is information only */ explore?: boolean; /** an Explore drive: the pause menu offers fast travel */ travel?: boolean; /** the look ahead of the story: it has a Skip button */ ahead?: boolean; coach: Coach[]; signal: null | { state: 'red' | 'amber' | 'green'; dist: number };
  parking: null | { dist: number; angle: number; inside: boolean; hold: number };
  /** what the yard says, null elsewhere */ yard: null | { task: YardTask; title: string; text: string; tries: number; score: number; test: boolean; /** the yard is not on the real map, no official product */ note?: string; at?: number; of?: number; /** seconds */ left?: number; /** km/h to reach, 0 = none */ speed?: number; result?: YardOutcome | null; /** AED of a paid shift, with the result */ pay?: number };
  /** set while the car is in R. picture = the rear camera works on this device; zones = metres to the next thing, left, middle, right as the driver sees them, Infinity = free */ rear: null | { picture: boolean; zones: Zones | null; front: Zones | null };
  /** somebody else drives */ ride: boolean;
  /** off the roads, for the small map: the track of the guide, as x, y pairs up to where he is, and his car */ guide?: { line: ArrayLike<number>; n: number; x: number; y: number } | null;
  /** the photo stop of the drive over the sand: the words on its two buttons */ sandStop?: { take: string; on: string } | null;
  /** Explore Dubai: points of the things to do, for the small map */ marks?: { x: number; y: number; kind: 'fare' | 'parcel' | 'park' | 'cup' | 'stamp' | 'goal' | 'caper'; active: boolean }[];
  objective: string; /** hour of the day, 0 to 24 */ clock: number; weather: Weather; fps: number; damage: number; money: number;
  traffic: { x: number; y: number; h: number }[];
  /** why the car does not move and how to get away, see game/stuck.ts */ stuck?: string; mapReady: boolean; notice: string; /** the picture was made simpler behind this pause */ lowered?: boolean;
  /** your best drive of this mission: its final score, and your score minus its score at the same place. null = none, or switched off */ best: null | { score: number; diff: number | null };
  /** a track day on the circuit, null elsewhere. t = seconds of this lap, null before the first pass of the start line */ track: null | { t: number | null; no: number; last: { time: number; clean: boolean } | null; best: number | null; clean: boolean; /** why this lap does not count */ why?: Spoil | null; /** seconds against your best lap at the same place */ gap: number | null; /** the next bend: metres to its brake point, negative inside the zone, and the speed at its slowest place */ bend: { dist: number; kmh: number; way: 'left' | 'right'; n: number } | null };
  /** what the radio shows. null = off */ radio: null | { station: Station; line: string; /** the line comes from the traffic of the simulation */ news: boolean };
}

export interface Mission {
  id: string; title: string; mode: Mode; from: PlacePoint; to: PlacePoint; via?: PlacePoint[];
  brief: string; objectives: string[]; hazards: string[]; reward: number; level: number; kind: 'journey' | 'lesson' | 'assessment' | 'hazard' | 'parking' | 'daily' | 'weekly';
  weather?: Weather; time?: number; density?: Density;
  /** a delivery shift: the via points and the end are doors, see src/game/shift.ts */ shift?: boolean; /** pay of each leg, without it SHIFT */ rates?: { per: number; smooth: number; wide: number }; /** a passenger, not parcels */ rider?: boolean;
}
export interface MissionPreview { mission: Mission; route: Route; maneuvers: Maneuver[]; signs: string[]; lanesMappedShare: number }

export type SkillKey = 'lane' | 'speed' | 'indicator' | 'route' | 'following' | 'mirrors' | 'signals' | 'braking' | 'steering' | 'hazard' | 'parking';
export interface Incident { rule: string; title: string; severity: 'critical' | 'major' | 'minor'; t: number; x: number; y: number; road: string; detail: string; why: string; fix: string; count: number;
  penalty: null | { fine: number | null; points: number | null; note: string; verification: string }; source: string }
export interface JourneyResult {
  id: string; mission: Mission | null; mode: Mode; completed: boolean; reason: string; distance: number; time: number;
  /** null = not measured on this trip */
  skills: Record<SkillKey, number | null>; overall: number; grade: 'A' | 'B' | 'C' | 'D' | 'Fail'; criticalFail: string | null;
  good: string[]; incidents: Incident[]; practice: string[]; xp: number; reward: number; achievements: string[]; path: number[]; levelUp: boolean; date: string;
  /** set for the drive of the day */ daily?: DailyScore & { window: Window; /** best score before this drive, null = first time */ was: number | null; days: number };
  /** your best score of this mission: before this drive, and whether this one is kept as the see-through car */ best?: { was: number | null; saved: boolean };
  /** the car you drove */ car?: { spec: string; colour: string };
  /** laps of a track day */ track?: { laps: { time: number; clean: boolean; no: number; why?: Spoil }[]; best: number | null; was: number | null; name: string; ar: string };
  /** set when the drive belonged to the story */ story?: { beat: string; passed: boolean };
  /** set after a delivery shift: parcels, legs without a finding, and what is still missing for the next home (name in the language of the player, null when there is none) */
  shift?: { delivered: number; of: number; late: number; smooth: number; base: number; bonus: number; pay: number; goal: { name: string; left: number } | null };
}

/** The recording of the last drive. The game updates it in place. Times are seconds from its first moment. */
export interface Clip { at: number; len: number; playing: boolean; speed: 1 | 2 | 4; /** the street around the car is still loading */ loading: boolean; /** one entry per incident, -1 when the recording no longer holds it */ marks: number[] }

export interface CarSpec {
  id: string; name: string; category: 'compact' | 'sedan' | 'suv' | 'luxury' | 'sports' | 'pickup' | 'ev'; price: number; power: number; mass: number; topSpeed: number; zeroTo100: number; drive: 'fwd' | 'rwd' | 'awd'; blurb: string; /** two wheels: only in the choice of Explore, see fun/bikes.ts */ bike?: boolean;
}
export interface OwnedCar { spec: string; colour: string; odometer: number; damage: number }
export interface PropertySpec { id: string; name: string; district: string; kind: 'studio' | 'apartment' | 'townhouse' | 'villa' | 'penthouse'; price: number; rent: number; garage: number; x: number; y: number; blurb: string }
export interface Commute { id: string; name: string; from: PlacePoint; to: PlacePoint; runs: number; familiarity: number; best: number }
export interface Profile {
  id: string; name: string; created: string; updated: string; rev: number;
  xp: number; level: number; money: number; cars: OwnedCar[]; activeCar: number; properties: string[]; home: string | null;
  commutes: Commute[]; saved: PlacePoint[]; recent: PlacePoint[]; history: Omit<JourneyResult, 'path'>[]; achievements: Record<string, string>;
  skills: Record<SkillKey, number>; districts: Record<string, number>; roads: Record<string, number>; streak: { days: number; last: string }; missionsDone: Record<string, number>;
  distance: number; discovered: string[]; lastRentDay: string;
  /** pay of the shifts and what the used car took from it, src/game/shifts.ts */ shifts?: string[];
  /** null = no story, full licence. Saves from before the story have none. */ story?: StoryState | null;
  /** how the player looks, in every mode. Read it with lookOf in game/look.ts */ look?: import('./story/types').Look; /** 2 = this profile knows the second standard figure, see renewed in game/look.ts */ figure?: number;
  /** rented home, months and evenings out. home is null while the player rents. Older saves get it in readProfile */ life?: LifeState;
  /** best scores of missions and daily drives. Older saves get it in readProfile */ play?: PlayState;
  /** the world clock. Older saves get it in readProfile */ sky?: SkyState;
  /** number plate and Explore paint chosen from the sticker book, unset = as usual */ plate?: string; xpaint?: string; /** what a caper gave you, on the roof of the car in Explore */ roof?: string;
  /** stamps and visits of the Khalas book, src/game/khalas */ khalas?: import('./khalas/ending').KhalasSave;
  /** the longest police chase that you got away from: seconds and metres. Pays nothing */ police?: { best: number; m: number };
  /** best times, medals and the last choice of the race mode */ race?: import('./race/setup').RaceSave;
}
export interface Settings {
  lang: Lang; voice: boolean; /** the voice of the device reads what has no recorded clip. Off: such a text stays on the screen only */ deviceVoice: boolean; volume: number; /** volume of the radio */ music: number; radio: Station; /** show the car of your best drive */ ghost: boolean; /** the coloured line on the circuit */ trackLine: boolean; /** arrows on the road that lead to the goal */ wayLine: boolean; units: 'kmh'; quality: Quality; /** lines of the picture: as many as the frame rate allows, a fixed number, or every pixel of the screen */ resolution: Resolution; fpsCap: 0 | 30 | 60; textScale: number; colourblind: boolean; reduceMotion: boolean; highContrast: boolean;
  camera: CameraMode; transmission: 'auto' | 'manual'; /** the brake held at a standstill selects R */ holdReverse: boolean; /** parking sensors: beeps and picture, picture only, off */ sensors: 'sound' | 'picture' | 'off'; /** the right mirror shows the rear wheel while you reverse */ mirrorDip: boolean; /** the hint about reversing was shown */ reverseHint: boolean; input: InputKind | 'auto'; steeringMode: 'arcade' | 'balanced' | 'simulation'; laneAssist: boolean; steerSensitivity: number; steerDeadzone: number; tiltRange: number; touchLayout: 'wheel' | 'buttons' | 'tilt'; touchSwap: boolean; touchScale: number;
  keys: Record<Action, string[]>; /** which layout the keys come from */ keysV: number; density: Density; /** auto = it changes by itself */ weather: Weather | 'auto'; /** the hour that stays when time does not move on */ time: number; /** day and night follow the world clock */ timeFlow: boolean; /** settings since the world clock */ skyV: 1; coach: 'full' | 'errors' | 'off'; minimap: 'north' | 'heading'; assists: { simulation?: boolean; abs: boolean; tc: boolean; steer: boolean };
  /** phone: little on the screen, or every key */ touchScreen: 'clean' | 'all'; /** touchLayout was never chosen by hand, so a phone may take tilt */ touchAuto: boolean; vibrate: boolean; /** an iPhone was offered tilt once */ tiltAsked: boolean;
  /** nobody screams in the street: a start is a soft gasp, and no feet run past */ calmStreets: boolean;
  /** police chases in Explore and free drives: calm = never above level 2 */ police: import('./police/types').PoliceSetting;
}
export type Action = 'throttle' | 'brake' | 'left' | 'right' | 'handbrake' | 'indicatorLeft' | 'indicatorRight' | 'hazard' | 'lights' | 'highBeam' | 'wipers' | 'horn' | 'camera' | 'lookBack' | 'mirrorLeft' | 'mirrorRight' | 'gearUp' | 'gearDown' | 'gearP' | 'gearR' | 'gearN' | 'gearD' | 'seatbelt' | 'pause' | 'map' | 'reset' | 'radioPrev' | 'radioNext' | 'zoomIn' | 'zoomOut' | 'door' | 'run';

export interface Progress { stage: string; pct: number }
export interface CoverageRow { d: string; ar: string; x: number; y: number; status: string; km: number; km_main?: number; km_lanes?: number; km_speed?: number; km_connected?: number }

export interface GameApi {
  /** out of the car and on foot, see foot/onFoot.ts */ readonly foot: import('./foot/onFoot').FootApi;
  readonly hud: Hud;
  /** the police chase, one object that changes in place, see police/types.ts */ readonly police: import('./police/types').PoliceView;
  readonly screen: Store<Screen>;
  readonly profile: Store<Profile>;
  readonly settings: Store<Settings>;
  readonly loading: Store<Progress>;
  /** Set while a part of the story plays without its room or street, because the files did not come: the number of the well known place whose photo stands behind the talk, 0 when none is near. null in every other case. */
  readonly backdrop: Store<number | null>;
  readonly result: Store<JourneyResult | null>;
  /** mission or trip currently previewed on the map or briefing screen */
  readonly preview: Store<MissionPreview | null>;
  readonly activeRoute: Store<Route | null>;
  readonly error: Store<string>;
  /** pixels of the picture now: w and h are drawn, cw and ch are the canvas, nw and nh the screen */
  readonly drawn: Store<Drawn>;
  readonly graph: RoadGraph | null;
  readonly cars: CarSpec[]; readonly properties: PropertySpec[]; readonly missions: Mission[]; readonly lessons: Mission[];
  readonly manifest: { /** race tracks of the map */ raceways?: unknown; map_version: string; attribution: string; known: string[]; sources: { name: string; version: string; licence: string }[] } | null;

  /** the 99 places of the Places screen */ readonly sights: SightsApi;
  /** Explore: the same place, hour and goal in another car. */ swapCar(car: string): void;
  /** what people call out to you now, at most two, see street.ts */ readonly shouts: readonly import('./street').Shout[];
  /** Gangster mode: its save, its screen and its buttons */ readonly gang: import('./gang/mode').GangApi;
  /** a karak or water at the counter in front of you */ drink(): void;
  /** the end of a life and the hospital after it */ readonly khalas: Pick<import('./khalas/khalas').Khalas, 'view' | 'press' | 'skip'>;
  /** short funny missions in Explore Dubai */ readonly capers: import('./capers/capers').CaperApi;
  /** races on closed real roads and dunes */ readonly race: import('./race/race').RaceApi;
  /** cheat codes in Explore, free drives and Gangster mode */ readonly cheats: import('./cheats/cheats').CheatApi;
  /** things to do in Explore Dubai */ readonly fun: import('./fun/fun').FunApi;
  go(s: Screen): void;
  /** story = begin with the character creator and the arrival in Dubai. Without it the player has a licence at once. */
  /** story = the story of the expat begins, with the wheel in the hands at once. play false = the story waits on the menu, for a player who wants to explore first. */ createProfile(name: string, story?: boolean, play?: boolean): void;
  /** Opens the screen that changes the look of the player's figure. It ends a drive. */ openLook(): void; setLook(look: import('./story/types').Look): void; /** a drive waits behind the screen of now */ readonly parked: boolean;
  /** The part of the screen beside the controls, in shares of 1. The figure stands in its middle. */ frameHero(free: { x: number; y: number; w: number; h: number }): void;
  readonly story: StoryApi & { readonly view: Store<StoryView> };
  /** Everything that needs a licence: free drives, missions, commutes, the garage. */ readonly licensed: () => boolean;
  search(q: string, limit?: number): PlacePoint[];
  /** A district in the player's language. Takes its English name. */
  districtName(name: string): string;
  /** Name of a map point: road and district. */
  describe(x: number, y: number): PlacePoint;
  /** from = null means the car's position (or home before a drive) */
  /** one = only the best way: a fifth of the work. */ plan(from: PlacePoint | null, to: PlacePoint, via: PlacePoint[], opt: RouteOptions, one?: boolean): Route[];
  /** The same a few milliseconds at a time, so the screen stays alive. Returns a function that gives it up. */ planSoon(from: PlacePoint | null, to: PlacePoint, via: PlacePoint[], opt: RouteOptions, done: (r: Route[]) => void): () => void;
  previewMission(id: string): Promise<MissionPreview | null>;
  previewTrip(from: PlacePoint | null, to: PlacePoint, route: Route, mode: Mode): MissionPreview;
  start(o: { mode: Mode; mission?: string; from?: PlacePoint | null; to?: PlacePoint; route?: Route; commute?: string; /** the waiting part of the story */ story?: boolean; /** a track day */ track?: boolean; /** Explore mode only: Gangster mode, see gang/mode.ts */ gang?: boolean; /** Explore mode only: id of any car of the game */ car?: string; /** hour and weather of this drive, instead of the usual ones */ sky?: Fixed }): Promise<void>;
  /** Hour and weather of your choice while you drive. The weather comes over in eight seconds. null = the world clock again. */
  setSky(sky: Fixed | null): void;
  startFree(at?: PlacePoint): Promise<void>;
  /** Explore Dubai: no rules, no score, no fines, no rewards. Open without a licence and without the story. What is left out stays as it was in the last call: place (first the Burj Khalifa), car (first your own or the first of the list), hour (first dusk) and weather (first clear). During a drive it is the fast travel. */
  explore(o?: { /** the car starts there */ at?: PlacePoint; /** the way there is shown, the car starts where the player is */ to?: PlacePoint; car?: string; hour?: number; weather?: Weather }): Promise<void>;
  /** Opens the map to choose the place of an Explore drive. The next start from the map is that drive. */
  explorePick(): void;
  /** The circuit of the map, null while the map has none. */ readonly circuit: Circuit | null;
  /** A track day: the car waits before the start line. */ startTrack(): Promise<void>;
  resume(): void; pause(): void; endDrive(): void; restart(): void; resetCar(): void;
  /** Takes your own picture of one of the 99 places: the car stands, the place is near and in the picture. False with a note that says what is missing. */ photo(): Promise<boolean>;
  /** The picture you took of a place, kept on this device, or null. */ photoOf(n: number): Promise<Blob | null>;
  readonly clip: Clip;
  /** Plays the last drive from a moment before one mistake, or from the start with -1. */
  replay(incidentIndex: number): void;
  replayTo(o: Partial<Pick<Clip, 'at' | 'playing' | 'speed'>>): void;
  /** Next camera angle in the replay. */
  replayView(): void;
  action(a: Action, down: boolean): void;
  touch(v: { steer?: number; throttle?: number; brake?: number; /** from the motion sensor, its dead zone already taken out */ tilt?: number }): void;
  toggleCruise(): void; toggleChauffeur(): void;
  setCamera(c: CameraMode): void;
  /** Show a real 3D car behind a see-through part of the screen (garage, showroom, menu). null hides it. cx, cy = centre of the clear area, 0..1 of the window; w, h = its size, the whole car stands inside it. */
  stage(spec: string | null, colour?: string, cx?: number, cy?: number, w?: number, h?: number): void;
  /** Cars that may be chosen next: their files are fetched before. */ ahead(ids: string[]): void; /** The car that was taken starts: a short sound and its lamps. */ ignite(spec: string): void;
  /** Live look into the 3D model of a home, for screens without a car. null closes it. orbit() turns the view. cx, cy as in stage(). */
  room(id: RoomId | null, cx?: number, cy?: number, home?: string, ready?: (tour: import('./story/homeTour').HomeTour | null) => void): void;
  /** Arc-rotate camera: drag in CSS pixels, zoom in wheel or pinch steps (positive = closer). Works on the stage, in replay, when paused and in the outside views. */
  orbit(dx: number, dy: number, zoom?: number): void;
  /** The trip that is running, for the map. null = no goal, on foot, or a drive from memory. */ trip(): import('./trip').Trip | null;
  /** Explore mode: the running drive gets a route to this place, the car stays where it is. null = no route. false = no way was found. */
  guideTo(to: PlacePoint | null, route?: Route, via?: PlacePoint[]): boolean;
  /** The part of the screen where the picture of the rear camera goes, in CSS pixels. null = no panel. */
  /** Upper edge of the part of the drive screen that stands in front of the car, 0 to 1. 1 = nothing. The view from behind moves up by what is missing. */
  hudFloor(y: number): void;
  rearView(box: { x: number; y: number; w: number; h: number } | null): void;
  /** A picture of the 3D view as it is now, without the interface. */
  /** photo = drawn once more for the camera button: 3840 pixels wide on a computer, with the best light and edges whatever the tier */
  snap(photo?: boolean): Promise<Blob | null>;
  /** The three cards before the first drive were shown. */ cardsDone(): void; /** They are on the screen now: the car stands still and takes no input. */ cardsDue(): boolean;
  /** Your best drive of a mission lies on this device. */ hasBest(id: string): boolean;
  /** On the desert ride: from the seat to a camera outside and back. */
  seat?(): void;
  buyCar(spec: string, colour: string): boolean; /** Cars that have a parking space at your homes. */ carSpaces(): number; selectCar(index: number): void; paintCar(index: number, colour: string): void; repairCar(index: number): number;
  buyProperty(id: string): boolean; setHome(id: string): void;
  /** Homes to rent, months and evenings out. The rules are plain functions in life.ts. */
  readonly life: {
    readonly state: Store<LifeState>;
    /** Rents a home, buys one of step 5 or goes back to an own one. false = moveCost() or mayMove() says why. */ move(id: string): boolean;
    /** Starts an evening out. It plays like a part of the story. false = outings() says why. */ go(outing: string, way?: Way): boolean;
    /** The player read the note about the last month. */ closeNote(): void;
  };
  saveCommute(name: string, from: PlacePoint, to: PlacePoint): void; deleteCommute(id: string): void;
  /** Keeps a pin under the name it carries. A pin at the same spot gets the new name. */ savePlace(p: PlacePoint): void; removePlace(p: PlacePoint): void; reportMapError(kind: string, note: string): void;
  coverage(): Promise<CoverageRow[]>;
  offline: { regions: Store<{ id: string; name: string; tiles: number; mb: number; have: number }[]>; download(id: string): Promise<void>; remove(id: string): Promise<void> };
  /** account and cloud save */ sync: SyncApi;
  exportSave(): string; importSave(json: string): boolean; wipe(): void;
}
