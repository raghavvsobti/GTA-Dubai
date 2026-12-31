import { passed } from './usual';
import { flash } from './police/flash';
import { quarters } from './quarters';
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Tile } from '../core/types';
import { lookPack, PACKS, shared } from '../core/packs';
import { packed } from '../core/paths';
import type { Tapers } from '../core/tapers';
import { World } from '../core/world';
import { hyp } from '../core/hyp';
import { levelPlain, replacingPlain } from '../core/plain';
import { whole, type Steps } from '../core/slices';
import { along, onWay, soon, wanted } from './tileOrder';
import { steady, type Now } from '../game/sky/weather';
import { Clouds } from './clouds';
import { env, makeMaterials, type Materials } from './materials';
import { gloss } from './models/finish';
import { townLight } from './town';
import { applySky, SKY_ORDER, skyMaterial, skyState, skyU, starField, type SkyState } from './sky';
import type { Geo, TileMeshes } from './mesh';
import { SkyPhotos } from './skyPhoto';
import { BIG_SHADOW, Sun } from './sun';
import { dressMesh, dressSeed, dressU, wearU } from './dress';
import { LampField } from './lamps';
import { BoardStore } from './boards';
import { A_PICTURE, Parcel } from './send';
import { Pieces } from './tilePieces';

export interface Tier { name: 'low' | 'medium' | 'high' | 'ultra'; radius: number; shadow: number; splat: number; detail: number; aniso: number; props: number; /** cars at the busiest hour, and people, in the 360 and 160 m around you */ traffic: number; people: number; mirrors: boolean; balcony: number; /** how far wall parts are seen, for the three kinds of reach in grammar.ts */ dress: [number, number, number]; msaa: boolean }
export const TIERS: Record<Tier['name'], Tier> = {
  low: { name: 'low', radius: 900, shadow: 0, splat: 256, detail: 0, aniso: 2, props: 220, traffic: 45, people: 30, mirrors: false, balcony: -999, dress: [0, 0, 0], msaa: false },
  medium: { name: 'medium', radius: 1300, shadow: 1024, splat: 512, detail: 1, aniso: 16, props: 420, traffic: 100, people: 70, mirrors: false, balcony: 130, dress: [95, 330, 1300], msaa: true },
  high: { name: 'high', radius: 1900, shadow: 2048, splat: 512, detail: 1, aniso: 16, props: 700, traffic: 160, people: 110, mirrors: true, balcony: 300, dress: [140, 620, 1900], msaa: true },
  ultra: { name: 'ultra', radius: 2600, shadow: 4096, splat: 1024, detail: 1, aniso: 16, props: 1000, traffic: 210, people: 150, mirrors: true, balcony: 480, dress: [200, 950, 2600], msaa: true },
};

const V = new THREE.Vector3(), D = new THREE.Vector3();
/** Sun against open sky. A camera of a clear day measures five to eight times more light in the sun than in the shade. With less, both look alike and noon has no bite. */ const SUN = 2.1;
/** steps: gives true when the rest has to wait for the next picture */ interface Waiting { tile: Tile; mesh: TileMeshes; steps?: Generator<boolean, void, void>; /** its roads and houses go into the map */ adding?: Steps; l?: Loaded }
/** Milliseconds of one picture for tiles that come and go. */ const SHARE = 4;
interface Loaded { group: THREE.Group; tile: Tile; mats: THREE.Material[]; geos: THREE.BufferGeometry[]; tex: THREE.Texture[]; dynamic: THREE.Object3D[]; cells: THREE.InstancedMesh[]; parts: THREE.Mesh[]; /** what only somebody in the street sees */ street: THREE.Object3D[]; parcel: Parcel }
/** Distances to the edges of lawns and paving, one texel per metre: turf.ts. */
const landTexture = (t: Tile, aniso: number) => { const l = t.street?.land; if (!l) return null; const x = new THREE.DataTexture(l.d, l.n, l.n, THREE.RGFormat, THREE.UnsignedByteType); x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.generateMipmaps = true; x.anisotropy = Math.min(4, aniso); x.unpackAlignment = 1; x.needsUpdate = true; return x; };
/** One balcony, one metre wide: floor slab, front railing and two sides. */
let balcony: THREE.BufferGeometry | null = null; const pane = (w: number, h: number) => new THREE.PlaneGeometry(w, h); const balconyGeo = () => balcony ??= mergeGeometries([pane(1, 1.12).rotateX(-Math.PI / 2).translate(0, .17, .56), pane(1, 1.12).rotateX(Math.PI / 2).translate(0, 0, .56), pane(1, .17).translate(0, .085, 1.12), pane(1.12, .17).rotateY(-Math.PI / 2).translate(-.5, .085, .56), pane(1.12, .17).rotateY(Math.PI / 2).translate(.5, .085, .56),
  pane(1, .93).translate(0, .635, 1.12), pane(1, .93).rotateY(Math.PI).translate(0, .635, 1.075), pane(1, .05).rotateX(-Math.PI / 2).translate(0, 1.1, 1.095), pane(1.07, .93).rotateY(-Math.PI / 2).translate(-.5, .635, .535), pane(1.07, .93).rotateY(Math.PI / 2).translate(.5, .635, .535), pane(1, .035).translate(0, 1.2, 1.12), pane(1, .05).rotateX(-Math.PI / 2).translate(0, 1.218, 1.095)])!;
export type TileHook = (t: Tile, g: THREE.Group) => void;

/** Streams tiles around a focus point and owns light, sky and weather. World space is offset by a floating origin. */
export class Scene3 {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(62, 1, .12, 14000);
  readonly world = new World(); mats: Materials; tier: Tier;
  /** world position (east, north) of the render origin */
  ox = 0; oy = 0;
  readonly root = new THREE.Group();
  onTile: TileHook[] = []; onDrop: ((key: string) => void)[] = [];
  readonly stats = { tileMs: [] as number[], tiles: 0, pending: 0, failed: 0, fetched: 0, /** messages of the workers that nobody has read yet */ inbox: 0, /** longest share of one picture for tiles, ms */ share: 0, /** plain pieces: made, times the car came on one, ms on them */ plain: { made: 0, times: 0, ms: 0 } };
  private sky = new Sky(); readonly sun: Sun; private hemi = new THREE.HemisphereLight(0xbfd6ea, 0xb09a78, .6);
  private pm: THREE.PMREMGenerator; private envRT: THREE.WebGLRenderTarget | null = null; private envScene = new THREE.Scene(); private stars = starField(); readonly clouds: Clouds; readonly photos: SkyPhotos;
  private loaded = new Map<string, Loaded>(); private pending = new Map<string, number>(); private queue: Waiting[] = []; private workers: Worker[] = []; private load: number[] = []; private seq = 0; private byId = new Map<number, string>();
  private have: Set<string>; private retry = new Map<string, number>(); /** tiles with real shop names */ shops: Set<string> | null = null; readonly boards: BoardStore; private far: THREE.Object3D | null = null;
  sunDir = new THREE.Vector3(0, 1, 0); hour = 10; now: Now = steady('clear'); /** 0 to 1: street lamps and car lamps are on, at night and under dark clouds */ lamps = 0; /** weak flashes, for reduced motion */ calm = false; private look: SkyState | null = null; private baked: { hour: number; now: Now; light: number; pic: string } | null = null; private strike = { t: 9, power: 0 };

  constructor(canvas: HTMLCanvasElement, tiles: string[], private base: string, tier: Tier, context?: WebGL2RenderingContext) {
    this.tier = tier; this.have = new Set(tiles);
    this.renderer = new THREE.WebGLRenderer({ canvas, ...(context ? { context } : {}), antialias: false, /* Post owns multisampling */ powerPreference: 'high-performance', reversedDepthBuffer: true } as THREE.WebGLRendererParameters); /* three.js asks the card for its log after every new program and waits for the answer. Only somebody who works on the game reads that log. */ this.renderer.debug.checkShaderErrors = import.meta.env.DEV || typeof location === 'undefined' || /[?&](test|debug)\b/.test(location.search);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = .92; this.renderer.shadowMap.enabled = tier.shadow > 0; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;
    this.mats = makeMaterials(tier.name === 'low' ? 1 : 2); this.lampField.low = tier.name === 'low'; if (this.mats.decal.map) this.mats.decal.map.anisotropy = tier.aniso;
    this.pm = new THREE.PMREMGenerator(this.renderer);
    this.sky.scale.setScalar(12000); this.sun = new Sun(this.scene); this.scene.add(this.sky, this.hemi, this.root, this.lampField.light, this.lampField.light.target);
    this.boards = new BoardStore(this.renderer, tier); this.scene.add(this.boards.seed()); if (tier.name !== 'low') this.scene.add(dressSeed(this.mats.dress)); this.scene.add(this.stars); this.sky.material.dispose(); this.sky.geometry.dispose(); this.sky.material = skyMaterial(); (this.sky as THREE.Mesh).geometry = new THREE.IcosahedronGeometry(1, 5); this.sky.renderOrder = SKY_ORDER; /* last of the solid things, so hidden sky costs nothing */ this.sky.frustumCulled = false; const ref = new THREE.Mesh(this.sky.geometry, skyMaterial(true)); ref.scale.setScalar(12000); ref.frustumCulled = false; this.envScene.add(ref);
    this.photos = new SkyPhotos(this.renderer, import.meta.env.BASE_URL); this.clouds = new Clouds(this.renderer, { a: skyU.uPa, b: skyU.uPb, k: skyU.uPk, on: skyU.uPOn }); void this.clouds.load(new URL(`${import.meta.env.BASE_URL}assets/far/clouds.webp`, document.baseURI).href).then(() => { this.baked = null; }).catch(e => console.warn('clouds', e));
    this.scene.fog = new THREE.FogExp2(0xc8d2d8, .00018);
    const n = Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 4) - 2));
    for (let i = 0; i < n; i++) { this.load.push(0); this.hire(i); }
    addEventListener('online', () => { this.retry.clear(); }); this.applyTier(tier); this.setSky(10, steady('clear'), 0, true);
  }

  /** The lights that every program is made for. Another number of them needs other programs, see Warm. */ get lit() { return this.sun.shaded ? 'shadows' : 'plain'; }
  applyTier(t: Tier) {
    this.tier = t; this.renderer.shadowMap.enabled = t.shadow > 0; this.sun.tier(t.shadow); this.clouds.tier(t.name); this.photos.tier(t.name);
    env.uFar.value = t.radius; /* no size here: a canvas that gets a size is empty, and the game may keep the last picture for a while */
  }
  /** For a photo: shadow maps of this size in the next picture. applyTier brings back those of the tier. */
  shadows(size: number) { this.renderer.shadowMap.enabled = size > 0; this.sun.tier(size); for (const l of this.sun.lights) l.shadow.needsUpdate = true; }
  /** Pixels the scene is drawn with. gl_FragCoord runs over these, they are fewer than the canvas has while the resolution is lowered. */ readonly view = new THREE.Vector2(1, 1);
  /** ratio = canvas pixels for each CSS pixel, see resolution.ts. The game works it out from the screen, the setting and the frame rate. */
  resize(ratio = this.renderer.getPixelRatio()) { const c = this.renderer.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight; this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false); this.view.set(c.width, c.height); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  /** Light of the city around the camera, for the night sky. True when it changed enough to be seen. */
  private town = townLight(0, 0); private moved() { const t = townLight(this.camera.position.x + this.ox, this.oy - this.camera.position.z), o = this.town; if (Math.abs(t.here - o.here) < .02 && Math.abs(t.far - o.far) < .03 && t.x * o.x + t.y * o.y > .99) return false; this.town = t; return true; }
  /** Solar position for Dubai at the March equinox. Good enough for light and shade. Colours and exposure come from skyState. Small steps follow the clock, so shadows wander and nothing jumps. */
  /** The evening of the terrace: from where the sun comes, radians from north clockwise, how much light the city has on already, and how strong the sun still is on the car. */ evening: { az: number; lit: number; sun: number } | null = null;
  setSky(hour: number, now: Now, wet: number, force = false) {
    env.uWet.value = wet; env.uRain.value = now.rain; const o = this.now, elsewhere = this.moved(), same = o.from === now.from && o.to === now.to; if (!force && this.look && Math.abs(hour - this.hour) < 1 / 150 && same && Math.abs(o.k - now.k) < .008 && Math.abs(o.wind - now.wind) < .05 && !elsewhere) return;
    if (Math.abs(hour - this.hour) > .3 || !same && now.k > .2 && now.k < 1 || force) this.clouds.jump(); const leap = Math.abs(hour - this.hour) > .3; this.hour = hour; this.now = { ...now };
    const H = (hour - 12.35) / 12 * Math.PI, lat = 25.2 * Math.PI / 180, el = Math.asin(Math.cos(lat) * Math.cos(H)), az = this.evening?.az ?? Math.atan2(-Math.sin(H), -Math.sin(lat) * Math.cos(H)), deg = el * 180 / Math.PI;
    // az from north, clockwise; east = +x, north = -z
    this.sunDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)); const k = this.look = skyState(deg, now, this.town.here), night = k.night; env.uSunDir.value.copy(this.sunDir); this.lamps = Math.max(night, k.lamps, Math.min(.3, now.rain), this.evening?.lit ?? 0); env.uNight.value = this.lamps; env.uDust.value = k.dust; applySky(k, this.sunDir); this.photos.set(deg, az, now, k.zenith, k.horizon, k.air, force || leap); gloss.uCity.value = night * this.town.here;
    // A full moon rises in the east at sunset and goes down in the west at sunrise.
    const m = ((hour - 18.35 + 24) % 24) / 12, a = Math.PI * (.5 + Math.min(1, m) * .96), e = (14 + 48 * Math.sin(Math.PI * Math.min(1, m))) * Math.PI / 180; V.set(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a) * -1).normalize(); const up = m < 1 ? THREE.MathUtils.smoothstep(-deg, 1, 7) * k.clear * k.clear : 0; skyU.uMoon.value.set(V.x, V.y, V.z, up);
    const holes = this.sun.shaded && this.clouds.out.on.value ? 1 : 1 - .35 * k.layer.cover * (1 - k.layer.even); if (deg < -4) { this.sun.set(new THREE.Color(.55, .66, 1), .13 * up); this.sunDir.copy(V); } else this.sun.set(k.sun, k.sunI * holes * (SUN - .55 * THREE.MathUtils.smoothstep(this.sunDir.y, .45, .9)));
    /* the last warm light from the side stays on the terrace while the sky behind it is dark already: the same one light */ if (this.evening) { const e = .16; this.sunDir.set(Math.cos(e) * Math.sin(az), Math.sin(e), -Math.cos(e) * Math.cos(az)); this.sun.set(new THREE.Color(1, .56, .27), this.evening.sun); }
    // The reflection sky holds all ambient light by day, warm ground bounce included. streetLight adds the lamps at night.
    const fog = this.scene.fog as THREE.FogExp2; fog.density = k.fog; fog.color.copy(k.horizon).multiplyScalar(k.air[1]); { const t = this.town, g = t.here + t.far * .2; skyU.uTown.value.set(t.x, -t.y, t.here, t.far); fog.color.r += k.glow.r * g; fog.color.g += k.glow.g * g; fog.color.b += k.glow.b * g; skyU.uFogC.value.copy(fog.color); } this.scene.background = null; this.sky.visible = true; this.stars.material.uniforms.uA.value = THREE.MathUtils.smoothstep(-deg, 5, 14) * (1.25 - .75 * this.town.here) * Math.max(0, k.clear * 1.3 - .3) * (1 - k.layer.even);
    this.renderer.toneMappingExposure = k.exposure * (1 + .16 * night * (1 - now.rain)); this.bake(force); { const i = this.scene.environmentIntensity, at = (c: 'r' | 'g' | 'b') => Math.max(.02, (k.zenith[c] * .6 + k.horizon[c] * .4) * i); this.soak.set(at('r'), at('g'), at('b'), .62 - .22 * night); }
  }
  /** Light and reflections of the world from the sky. Between two pictures of it the light follows by a factor, so a change of weather needs only a few of them. */
  private bake(force = false) {
    const k = this.look!, b = this.baked, n = this.now, turn = !b || b.now.from !== n.from || b.now.to !== n.to ? 1 : Math.abs(b.now.k - n.k), /* more sky light in the shade under a high sun, less in the evening, when long shadows give the picture its depth */ day = 1.46 + .32 * THREE.MathUtils.smoothstep(this.sunDir.y, .20, .55) * (1 - k.night) + .16 * (1 - k.night) - .10 * k.night;
    if (force || !b || Math.abs(b.hour - this.hour) > 1 / 9 || turn > .13 || Math.abs(Math.log(k.light / b.light)) > .16 || b.pic !== this.photos.state) { const rt = this.pm.fromScene(this.envScene, 0, .1, 13000); this.envRT?.dispose(); this.envRT = rt; this.scene.environment = rt.texture; this.baked = { hour: this.hour, now: { ...n }, light: k.light, pic: this.photos.state }; this.scene.environmentIntensity = day; }
    else this.scene.environmentIntensity = day * k.light / b.light;
  }
  /** For the last pass: the light of the open sky in the shade, and the most that a surface takes in of light from its neighbours. */ readonly soak = new THREE.Vector4(.3, .3, .3, .7);
  /** Height of the sun in degrees, and the sky of the moment. */ get mood() { return { deg: Math.asin(Math.min(1, Math.max(-1, env.uSunDir.value.y))) * 180 / Math.PI, look: this.look! }; }
  /** Lightning: az and dist as in src/game/sky/live.ts. */
  lightning(f: { az: number; dist: number; power: number }) { const e = Math.atan2(900, f.dist); skyU.uFlash.value.set(Math.sin(f.az) * Math.cos(e), Math.sin(e), -Math.cos(f.az) * Math.cos(e), 0); this.strike = { t: 0, power: f.power * (this.calm ? .22 : 1) }; skyU.uBolt.value = !this.calm && f.dist < 5200 ? .2 + Math.abs(Math.sin(f.az * 91)) : 0; }
  private glow = 0; /** light of the lamps on the cars in a car park at night, see garage.ts */ indoors = 0;
  private flash(dt: number) {
    const s = this.strike; if (s.t > 1.2) { if (this.glow) { this.glow = 0; skyU.uFlash.value.w = 0; } return; } s.t += dt; const t = s.t, v = this.calm ? Math.sin(Math.min(1, t / .9) * Math.PI) : t < .07 ? 1 : t < .15 ? .35 : t < .24 ? .85 : .85 * Math.exp(-(t - .24) * 5.5); this.glow = v * s.power; skyU.uFlash.value.w = this.glow * (.35 + .65 * env.uNight.value);
  }

  /** Street lamps around the car light the ground, walls, people and cars: lamps.ts. Out in the desert the night stays dark. This light here is only the flash of lightning. */
  readonly lampField = new LampField(); private tiles: Tile[] = [];
  private streetLight(x: number, y: number, dt: number) {
    const night = env.uNight.value, g = this.glow, l = this.tiles; l.length = 0; for (const q of this.loaded.values()) l.push(q.tile); this.lampField.update(x, y, l, this.ox, this.oy, night, dt); this.lampField.move();
    /* Sunny ground lights chins, soffits and the shaded side of cars from below. High and ultra find most of it in the picture itself, see BOUNCE in wetAir.ts. */ const day = this.look && night < .02 && !g && !this.indoors ? this.look.sunI * Math.max(0, env.uSunDir.value.y) * (this.tier.name === 'low' || this.tier.name === 'medium' ? .20 : .09) : 0; if (day > .01) { const c = this.look!.sun; this.hemi.color.setRGB(0, 0, 0); this.hemi.groundColor.setRGB(c.r, c.g * .90, c.b * .76); this.hemi.intensity = day; return; }
    this.hemi.color.setRGB(.72, .82, 1); if (night < .02) { this.hemi.groundColor.setRGB(.4, .45, .55); this.hemi.intensity = g * .9; } else { this.hemi.groundColor.setRGB(.34, .41, .52); this.hemi.intensity = g * .8; } if (this.indoors) { this.hemi.color.setRGB(.95, .98, 1); this.hemi.groundColor.setRGB(.5, .5, .5); this.hemi.intensity += this.indoors; }
  }
  setFar(o: THREE.Object3D) { this.far = o; this.scene.add(o); }

  /** Behind a cover: a whole tile in every frame, nobody sees a hold-up. */ hurry = false;
  /** Seen from a deck far above: the city is towers and trees, and the streets between them are hidden. They are not drawn then. */
  private high = false; get aloft() { return this.high; } set aloft(on: boolean) { if (on === this.high) return; this.high = on; this.fine = on ? -1 : 1; for (const l of this.loaded.values()) for (const o of l.street) o.visible = !on; this.sun.soon(); }
  /** Share of the distance for balconies and other small parts. Less than 0: none, for a deck far above the street. */ fine = 1;
  /** The next look at which tiles are needed: five times a second, after 8 m, and when one has come. */ private ask = 0; private ax = 1e9; private ay = 0;
  /** Asks for the tiles round (x, y) and round (px, py), where you will be, and lets go of those far away. */
  private wish(x: number, y: number, ax: number, ay: number) {
    const R = this.tier.radius, want = wanted(this.have, x, y, ax, ay, R), waiting = new Set(this.queue.filter(q => !q.tile.plain).map(q => q.tile.key)), next = new Set(onWay(this.have, x, y, ax, ay, 10));
    for (const k of want) if (!this.real(k) && !this.pending.has(k) && !waiting.has(k) && (this.retry.get(k) ?? 0) < performance.now()) { const w = this.load.indexOf(Math.min(...this.load)); if (this.load[w] >= 2 && !(next.has(k) && this.makeRoom(want, next))) break; this.request(k, this.load.indexOf(Math.min(...this.load)), next.has(k)); }
    this.early(x, y, ax, ay); const keep = new Set(want);
    for (const k of this.plains) if (!keep.has(k) && !this.loaded.has(k)) { this.plains.delete(k); this.world.remove(k); }
    for (const [k, l] of this.loaded) if (!keep.has(k)) { const cx = l.tile.ox + 500 - x, cy = l.tile.oy + 500 - y; if (/* nobody drives back there from the terrace */ this.aloft || Math.hypot(cx, cy) > R + 1500) { this.drop(k); if (!this.hurry) { /* one at a time */ this.ask = 0; break; } } }
  }
  /** Pick tiles, send at most one per frame and not more than its share of A_PICTURE, keep the origin near the focus. ahead = look-ahead vector in metres. */
  update(x: number, y: number, ax: number, ay: number, dt: number) {
    { const now = performance.now(); passed(now - this.seen, this.hurry); this.seen = now; } env.uTime.value += dt; flash(env.uTime.value, this.calm, env.uBeacon.value); this.flash(dt); this.streetLight(x, y, dt);
    if (Math.hypot(x - this.ox, y - this.oy) > 1500) this.rebase(x, y);
    if ((this.ask -= dt) <= 0 || hyp(x - this.ax, y - this.ay) > 8) { this.ask = .2; this.ax = x; this.ay = y; this.wish(x, y, ax, ay); }
    this.work(x, y);
    this.stats.tiles = this.loaded.size; this.stats.pending = this.pending.size + this.queue.length; this.stats.inbox = this.inbox.length;
    const seen = (this.fine < 0 ? -999 : this.tier.balcony * this.fine) + 125; for (const l of this.loaded.values()) for (const c of l.cells) { const b = c.boundingSphere!.center; c.visible = hyp(b.x + l.tile.ox - x, b.z - l.tile.oy + y) < seen; }
    this.dressed(x, y); this.boards.update(x, y);
    this.camera.getWorldDirection(D); this.sun.update(V.set(x - this.ox, this.world.terrain(x, y), -(y - this.oy)), D.x * 40, D.z * 40, this.sunDir, this.look && this.clouds.out.on.value ? { cover: this.look.layer.cover, dark: .82 * (1 - this.look.layer.even) * Math.min(1, this.look.layer.cover * 2.4), moved: this.clouds.moved, ox: this.ox, oy: this.oy } : null);
    if (this.look && this.clouds.update(dt, x, y, this.look.sunI > 0 || this.look.night < .9 ? env.uSunDir.value : this.sunDir, this.look.layer) && !this.baked) this.setSky(this.hour, this.now, env.uWet.value, true);
    this.photos.update(dt, this.now.wind); if (this.look && this.baked && this.baked.pic !== this.photos.state) this.bake();
    this.sky.position.copy(this.camera.position); this.stars.position.copy(this.camera.position);
  }
  /** Everything a tile costs the page, in steps, not more than SHARE ms of a picture: reading what the workers sent, the tile that is on its way, throwing away. Behind a cover all that is here goes at once, and so does the tile under the car when nothing stands there. */
  private work(x: number, y: number) {
    if (!this.inbox.length && !this.queue.length && !this.trash) return; const t0 = performance.now(), Q = this.queue, left = () => this.hurry || performance.now() - t0 < SHARE;
    do { const m = this.inbox.shift(); if (!m) break; this.receive(m.w, m.e.data); } while (left());
    const far = (q: Waiting) => hyp(q.tile.ox + 500 - x, q.tile.oy + 500 - y), under = (q: Waiting) => x > q.tile.ox - 60 && y > q.tile.oy - 60 && x < q.tile.ox + 1060 && y < q.tile.oy + 1060, before = (a: Waiting, b: Waiting) => under(a) !== under(b) ? under(a) : !a.tile.plain !== !b.tile.plain ? !a.tile.plain : far(a) < far(b);
    while (Q.length) {
      const now = !this.ready(x, y, 60, true) && Q.some(under); if (!now && !left()) break; this.whole = now || this.hurry;
      /* the one on its way first, then the nearest */ let n = 0; for (let i = 1; i < Q.length && (now || !Q[0].steps); i++) if (now ? before(Q[i], Q[n]) : far(Q[i]) < far(Q[n])) n = i; if (n) { this.enter(Q[0]); Q.unshift(Q.splice(n, 1)[0]); }
      const q = Q[0], r = (q.steps ??= this.bring(q)).next(); if (r.done) Q.shift(); else if (r.value && !this.whole) break;
    }
    while (this.trash && left()) if (this.trash.next().done) this.trash = null;
    this.stats.share = Math.max(this.stats.share * .995, performance.now() - t0);
  }
  /** The map takes a tile that has begun to come in to the end, before another one begins. */
  private enter(q: Waiting) { if (q.adding) while (!q.adding.next().done); }
  /** A tile on its way into the city. It stands there when all of it has arrived. Where a plain piece lies, it takes its place in the end. */
  private whole = false;
  private *bring(q: Waiting): Generator<boolean, void, void> {
    const t = q.tile, was = this.world.tiles.get(t.key); if (t.plain ? was !== t : this.real(t.key)) { (q.mesh.splat as ImageBitmap | null)?.close?.(); return; }
    const enter = function* () { while (!q.adding!.next().done) yield false; q.adding = undefined; yield false; }; if (!was) { q.adding = this.adopt(t); yield* enter(); }
    const l = q.l = this.empty(t); for (const _ of this.pack(l, q.mesh)) yield false;
    while (!l.parcel.done) { l.parcel.send(this.whole ? Infinity : A_PICTURE * .75); yield true; }
    /* the plain piece stays in the picture until now, so that the car and the road under it change together */ if (!t.plain && this.world.tiles.get(t.key) !== t) { q.adding = this.adopt(t); yield* enter(); }
    this.place(t, l, q.mesh.boards);
  }
  /** Which cells of wall parts are near enough. Those at the edge of their distance have sunk into the wall already. */
  private dressed(x: number, y: number) {
    const k = this.fine < 0 ? 0 : this.fine, w = this.tier.dress, r = dressU.uReach.value.set(w[0] * k, w[1] * k, w[2]); wearU.value = +(w[0] > 0); dressU.uEye.value.copy(this.camera.position);
    for (const l of this.loaded.values()) for (let i = 0, X = l.tile.ox - x, Y = y - l.tile.oy, n = l.parts.length; i < n; i++) { const o = l.parts[i], q = o.geometry.boundingSphere!, c = q.center, d = hyp(c.x + X, c.z + Y) - q.radius, u = o.userData.reach as number; o.visible = d < (u ? u > 1 ? r.z : r.y : r.x); o.castShadow = u > 0 || d < 40; }
  }
  /** Before the first tile. The workers cannot see the road network beyond their tile. */ setTapers(tapers: Tapers) { this.tapers = tapers; for (const w of this.workers) w.postMessage({ tapers }); }
  /** Tiles around a point: how many are built, and how many there are. */
  around(x: number, y: number, r: number): { got: number; of: number } { let got = 0, of = 0; for (let i = Math.floor((x - r) / 1000); i <= Math.floor((x + r) / 1000); i++) for (let j = Math.floor((y - r) / 1000); j <= Math.floor((y + r) / 1000); j++) { const k = `${i}_${j}`; if (this.have.has(k)) { of++; if (this.real(k)) got++; } } return { got, of }; }
  /** The real piece stands, not a plain one. */ private real(k: string) { const l = this.loaded.get(k); return !!l && !l.tile.plain; }
  /** plain: a plain piece counts as well. */
  ready(x: number, y: number, r = 350, plain = false) { for (let i = Math.floor((x - r) / 1000); i <= Math.floor((x + r) / 1000); i++) for (let j = Math.floor((y - r) / 1000); j <= Math.floor((y + r) / 1000); j++) { const k = `${i}_${j}`; if (this.have.has(k) && !(plain ? this.loaded.has(k) : this.real(k))) return false; } return true; }

  /** Makes a plain piece of the map from the road graph, given by the game. */ standIn: ((key: string) => Tile) | null = null; /** plain pieces in the world */ private plains = new Set<string>(); private onPlain = false; /** the real piece is about to replace a plain one: the answer is called when it has */ onReal: ((key: string) => (() => void) | undefined) | null = null;
  /** The shapes of a plain piece come from the worker with the least to do. Only the last order for a piece counts. */ private drawn = new Map<string, number>();
  /** the last picture */ private seen = performance.now();
  private draw(t: Tile, w = this.load.indexOf(Math.min(...this.load))) { const rev = ++this.seq; this.drawn.set(t.key, rev); this.workers[w].postMessage({ id: 0, plain: t, rev, detail: this.tier.detail, splat: this.tier.splat }); }
  /** The plain pieces beside a real one that has come take over its heights, else there is a step at the border. */
  private level(t: Tile) {
    if (this.standIn && !t.plain) for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const k = `${t.tx + i}_${t.ty + j}`, b = this.world.tiles.get(k); if (!b?.plain) continue; const now = this.standIn(k), settle = this.onReal?.(k); levelPlain(b, now); settle?.(); this.draw(b); }
  }
  /** Before each step of a drive: there is ground under the car and in front of it, h = its direction, whatever the network does. A piece that is not here in time is replaced by a plain one, the real one takes its place later. True while the car is on a plain piece. */
  ground(x: number, y: number, h: number, dt: number): boolean {
    if (this.standIn) for (const k of along(this.have, x, y, h)) {
      const there = this.world.tiles.has(k), real = () => this.queue.find(q => q.tile.key === k && !q.tile.plain); let q = real(); if (there && (!q?.adding || q.l /* in the place of a plain one: its roads are there */)) continue;
      /* it may lie among the messages that nobody has read yet */ while (!q && this.inbox.length) { const m = this.inbox.shift()!; this.receive(m.w, m.e.data); q = real(); }
      if (q) { /* it is on its way into the map, a few pictures more. That has to be done when the car is near */ if (along(this.have, x, y, h, 160).includes(k)) { for (const o of this.queue) this.enter(o); if (!there) (q.steps ??= this.bring(q)).next(); this.enter(q); } continue; }
      const t = this.standIn(k); for (const o of this.queue) this.enter(o); this.world.add(t); this.plains.add(k); this.stats.plain.made++; this.draw(t);
    }
    const on = !!this.world.tiles.get(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`)?.plain; if (on) { if (!this.onPlain) this.stats.plain.times++; this.stats.plain.ms += dt * 1000; } return this.onPlain = on;
  }
  get failing() { return this.stats.failed; }

  /** requests whose file has arrived */ private here = new Set<number>();
  /** The way ahead passes all others: the farthest request that still waits for its file gives up its place. */
  private makeRoom(want: string[], next: Set<string>): boolean {
    for (let i = want.length - 1; i >= 0; i--) { const k = want[i], id = this.pending.get(k); if (id === undefined || next.has(k) || this.here.has(id)) continue; const w = this.sent.get(id)!; this.workers[w].postMessage({ stop: id }); this.forget(id); this.load[w]--; return true; } return false;
  }
  private forget(id: number) { const k = this.byId.get(id)!; this.byId.delete(id); this.sent.delete(id); this.here.delete(id); if (this.pending.get(k) === id) this.pending.delete(k); return k; }
  private sent = new Map<number, number>();
  private at(k: string) { return new URL(packed(`${this.base}t/${k}.json.gz`), location.href).href; }
  private request(key: string, w: number, first = false) { const id = ++this.seq, [tx, ty] = key.split('_').map(Number), beside: Record<string, string> = {};  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = `${tx + i}_${ty + j}`; if (k !== key && this.have.has(k)) beside[k] = this.at(k); } this.pending.set(key, id); this.byId.set(id, key); this.sent.set(id, w); this.load[w]++; this.workers[w].postMessage({ id, url: this.at(key), first, beside, looks: { base: new URL(this.base, location.href).href, key, shops: !!this.shops?.has(key) }, detail: this.tier.detail, splat: this.tier.splat }); }
  private tapers: Tapers | null = null;
  /** A worker whose program did not come is asked for again, up to six times. Its tiles go back into the line, else the city would never stand. */
  private hire(i: number, n = 0) {
    const w = this.workers[i] = new Worker(new URL('./tile.worker.ts', import.meta.url), { type: 'module' }); let up = false; this.load[i] = 0; if (this.tapers) w.postMessage({ tapers: this.tapers });
    if (n) for (const k of this.plains) { const t = this.world.tiles.get(k); if (t?.plain && !this.loaded.has(k)) this.draw(t, i); }
    w.onmessage = e => { up = true; this.inbox.push({ w: i, e }); }; w.onerror = e => { if (up) return; console.warn('tile worker', i, e.message ?? ''); w.terminate(); this.stats.failed++; this.load[i] = 99; for (const [id, o] of [...this.sent]) if (o === i) this.forget(id); if (n < 6) setTimeout(() => { this.hire(i, n + 1); }, Math.min(8000, 800 * 2 ** n)); };
  }
  /** Files of the pieces you will reach, into the cache of the browser, two at a time. */
  private known = new Set<string>(); private coming = 0;
  private early(x: number, y: number, ax: number, ay: number) {
    if (this.pending.size > 2) return; /* what is needed now goes first */ if (this.known.size > 400) this.known.clear();
    for (const k of soon(this.have, x, y, ax, ay, this.tier.radius)) { if (this.coming >= 2) return; if (this.known.has(k) || this.loaded.has(k)) continue; this.known.add(k); this.coming++; const get = (u: string) => shared(u, { priority: 'low', signal: AbortSignal.timeout?.(40000) }).then(r => r.arrayBuffer()); void Promise.all([get(this.at(k)), PACKS && get(lookPack(new URL(this.base, location.href).href, k))]).catch(() => { this.known.delete(k); }).finally(() => { this.coming--; }); }
  }
  /** What the workers sent. A browser unpacks a message when its data is read, so that waits for its turn. */ private inbox: { w: number; e: MessageEvent }[] = []; private pieces = new Pieces();
  private receive(w: number, m: any) {
    if (m.roads || m.houses) { if (this.byId.has(m.id)) this.pieces.add(m); return; }
    if (m.plain) { const t = this.world.tiles.get(m.plain); if (m.mesh && t?.plain && m.rev === this.drawn.get(t.key)) this.queue.push({ tile: t, mesh: m.mesh }); return; }
    if (!this.byId.has(m.id)) return; /* it was taken back */ if (m.fetched) { this.stats.fetched++; this.here.add(m.id); return; } this.load[w]--; const key = this.forget(m.id); this.ask = 0;
    if (m.error) { this.pieces.drop(m.id); this.stats.failed++; console.warn('tile', key, m.error); this.retry.set(key, performance.now() + 4000); return; }
    this.stats.tileMs.push(m.ms); this.queue.push({ tile: this.pieces.into(m.id, m.tile), mesh: m.mesh });
  }
  /** The tile goes into the map. In the place of a plain one all its roads are there after the first step, for the car that is on them. */
  private *adopt(t: Tile): Steps {
    const was = this.world.tiles.get(t.key); if (!was?.plain) { yield* this.world.adding(t); yield; this.level(t); return; }
    const settle = this.onReal?.(t.key), s = replacingPlain(this.world, was, t), r = s.next(); this.plains.delete(t.key); settle?.(); if (!r.done) { yield; yield* s; } yield; this.level(t);
  }
  private geo(g: Geo, p: Parcel) {
    const b = new THREE.BufferGeometry(); b.setAttribute('position', p.attribute(g.pos, 3)); if (g.nor) b.setAttribute('normal', p.attribute(g.nor, 3));
    for (const k in g.attrs) b.setAttribute(k, p.attribute(g.attrs[k].data, g.attrs[k].size));
    b.setIndex(p.attribute(g.pos.length / 3 < 65536 ? new Uint16Array(g.idx) : g.idx, 1, { index: true })); b.boundingBox = new THREE.Box3(new THREE.Vector3(...g.box.slice(0, 3) as [number, number, number]), new THREE.Vector3(...g.box.slice(3) as [number, number, number])); b.boundingSphere = b.boundingBox.getBoundingSphere(new THREE.Sphere()); return b;
  }
  /** Makes the shapes of a tile. Their numbers wait in the parcel. */
  private empty(t: Tile): Loaded { return { group: new THREE.Group(), tile: t, mats: [], geos: [], tex: [], dynamic: [], cells: [], parts: [], street: [], parcel: new Parcel(this.renderer) }; }
  private *pack(L: Loaded, m: TileMeshes): Steps {
    const { parcel, group, tile: t } = L;
    const add = (g: Geo | null, mat: THREE.Material, cast: boolean, recv: boolean, order = 0) => { if (!g) return; const b = this.geo(g, parcel), o = new THREE.Mesh(b, mat); o.castShadow = cast; o.receiveShadow = recv; if (cast) o.layers.enable(BIG_SHADOW); o.renderOrder = order; o.matrixAutoUpdate = false; group.add(o); L.geos.push(b); if (LOW.has(mat)) L.street.push(o); }, LOW = new Set<THREE.Material>([this.mats.walk, this.mats.road, this.mats.decal, this.mats.wall]);
    let tex: THREE.Texture | null = null; if (m.splat) { tex = new THREE.Texture(m.splat as any); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = this.tier.aniso; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.needsUpdate = true; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.repeat.set(1, -1); tex.offset.set(0, 1); L.tex.push(tex); parcel.texture(tex, m.splat.width * m.splat.height * 4); }
    yield;
    const gm = this.mats.ground(tex); if (!tex) gm.color.set(0xc4a679); L.mats.push(gm); const land = landTexture(t, this.tier.aniso); if (land) { L.tex.push(land); parcel.texture(land, t.street!.land!.d.byteLength); gm.userData.uniforms.uLand.value = land; gm.userData.uniforms.uLandOn.value = 1; }
    /* after the roads: what they hide is not shaded */ add(m.ground, gm, false, true, 1.5); add(m.water, this.mats.water, false, true); yield; if (m.walk && m.cuts) for (const o of quarters(this.geo(m.walk, parcel), m.cuts, this.mats.walk)) { o.receiveShadow = true; o.matrixAutoUpdate = false; group.add(o); L.geos.push(o.geometry); L.street.push(o); } else add(m.walk, this.mats.walk, false, true); yield; add(m.road, this.mats.road, false, true, 1); add(m.decal, this.mats.decal, false, true, 2); add(m.wall, this.mats.wall, true, true); for (const b of m.buildings) { yield; add(b, this.mats.building, true, true); }
    for (const c of m.balconies) { const g = balconyGeo().clone(); g.setAttribute('aT', new THREE.InstancedBufferAttribute(c.t, 1)); const o = new THREE.InstancedMesh(g, this.mats.balcony, c.t.length); o.instanceMatrix = new THREE.InstancedBufferAttribute(c.m, 16); o.instanceColor = new THREE.InstancedBufferAttribute(c.c, 3); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, c.y, c.z), c.r); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; o.visible = false; group.add(o); L.cells.push(o); L.geos.push(g); if (!(L.cells.length & 7)) yield; }
    for (const c of m.parts) { const o = dressMesh(c, this.mats.dress); o.visible = false; if (c.reach) o.layers.enable(BIG_SHADOW); group.add(o); L.parts.push(o); L.geos.push(o.geometry); if (!(L.parts.length & 15)) yield; }
  }
  private place(t: Tile, L: Loaded, boards: TileMeshes['boards']) {
    const there = this.loaded.get(t.key), was = this.world.tiles.get(t.key); if (there && (t.plain ? there.tile !== t : !there.tile.plain) || t.plain && was !== t) { this.discard(L); return; }
    if (there) this.drop(t.key, false); if (was !== t) whole(this.adopt(t)); /* it was out of reach for a moment */
    const group = L.group; if (boards) { const o = this.boards.add(t.key, boards, t.ox, t.oy); group.add(o); L.street.push(o); } if (this.high) for (const o of L.street) o.visible = false;
    group.position.set(t.ox - this.ox, 0, -(t.oy - this.oy)); this.root.add(group); this.sun.soon(); this.loaded.set(t.key, L); for (const f of this.onTile) f(t, group);
  }
  private drop(k: string, world = true) { const l = this.loaded.get(k)!; for (const f of this.onDrop) f(k); this.boards.drop(k); this.root.remove(l.group); this.loaded.delete(k); if (world) { this.plains.delete(k); this.world.remove(k); } this.discard(l); }
  private discard(l: Loaded) { const old = this.trash, f = this.free(l); this.trash = old ? (function* () { yield* old; yield* f; })() : f; }
  /** What tiles that left still hold on the graphics card. */ private trash: Steps | null = null;
  private *free(l: Loaded): Steps { for (let i = 0; i < l.geos.length; i++) { l.geos[i].dispose(); if (!(i + 1 & 15)) yield; } yield; l.parcel.dispose(); l.mats.forEach(m => m.dispose()); l.tex.forEach(t => { (t.image as ImageBitmap)?.close?.(); t.dispose(); }); }
  onRebase: ((dx: number, dy: number) => void)[] = [];
  private rebase(x: number, y: number) { this.ask = 0; this.sun.touch(); const nx = Math.round(x / 500) * 500, ny = Math.round(y / 500) * 500, dx = nx - this.ox, dy = ny - this.oy; this.ox = nx; this.oy = ny; for (const l of this.loaded.values()) l.group.position.set(l.tile.ox - nx, 0, -(l.tile.oy - ny)); if (this.far) this.far.position.set(-nx, 0, ny); this.camera.position.x -= dx; this.camera.position.z += dy; for (const f of this.onRebase) f(dx, dy); }
  /** World metres to render space. */
  p(x: number, y: number, z: number, out = new THREE.Vector3()) { return out.set(x - this.ox, z, -(y - this.oy)); }
  render() { this.renderer.info.reset(); this.renderer.render(this.scene, this.camera); }
  dispose() { this.workers.forEach(w => w.terminate()); for (const k of [...this.loaded.keys()]) this.drop(k); if (this.trash) whole(this.trash); for (const q of this.queue) if (q.l) whole(this.free(q.l)); this.renderer.dispose(); }
}
