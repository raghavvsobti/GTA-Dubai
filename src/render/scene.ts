import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Weather } from '../game/api';
import type { Tile } from '../core/types';
import { packed } from '../core/paths';
import type { Tapers } from '../core/tapers';
import { World } from '../core/world';
import { applySky, env, makeMaterials, skyMaterial, skyState, type Materials } from './materials';
import type { Geo, TileMeshes } from './mesh';
import { BIG_SHADOW, Sun } from './sun';

export interface Tier { name: 'low' | 'medium' | 'high' | 'ultra'; pixel: number; radius: number; shadow: number; splat: number; detail: number; aniso: number; props: number; /** cars at the busiest hour, and people, in the 360 and 160 m around you */ traffic: number; people: number; mirrors: boolean; balcony: number; msaa: boolean }
export const TIERS: Record<Tier['name'], Tier> = {
  low: { name: 'low', pixel: .8, radius: 900, shadow: 0, splat: 256, detail: 0, aniso: 2, props: 220, traffic: 45, people: 30, mirrors: false, balcony: -999, msaa: false },
  medium: { name: 'medium', pixel: 1, radius: 1300, shadow: 1024, splat: 512, detail: 1, aniso: 4, props: 420, traffic: 100, people: 70, mirrors: false, balcony: 130, msaa: true },
  high: { name: 'high', pixel: 1.5, radius: 1900, shadow: 2048, splat: 512, detail: 1, aniso: 8, props: 700, traffic: 160, people: 110, mirrors: true, balcony: 300, msaa: true },
  ultra: { name: 'ultra', pixel: 2, radius: 2600, shadow: 4096, splat: 1024, detail: 1, aniso: 16, props: 1000, traffic: 210, people: 150, mirrors: true, balcony: 480, msaa: true },
};

const V = new THREE.Vector3(), D = new THREE.Vector3();
interface Loaded { group: THREE.Group; tile: Tile; mats: THREE.Material[]; geos: THREE.BufferGeometry[]; tex: THREE.Texture[]; dynamic: THREE.Object3D[]; cells: THREE.InstancedMesh[] }
/** One balcony, one metre wide: floor slab, front railing and two sides. */
let balcony: THREE.BufferGeometry | null = null; const balconyGeo = () => balcony ??= mergeGeometries([new THREE.BoxGeometry(1, .17, 1.12).translate(0, .085, .56), new THREE.BoxGeometry(1, .93, .05).translate(0, .635, 1.095), new THREE.BoxGeometry(.012, .93, 1.07).translate(-.494, .635, .535), new THREE.BoxGeometry(.012, .93, 1.07).translate(.494, .635, .535)])!;
export type TileHook = (t: Tile, g: THREE.Group) => void;

/** Streams tiles around a focus point and owns light, sky and weather. World space is offset by a floating origin. */
export class Scene3 {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(62, 1, .12, 14000);
  readonly world = new World(); mats: Materials; tier: Tier;
  /** world position (east, north) of the render origin */
  ox = 0; oy = 0;
  readonly root = new THREE.Group();
  onTile: TileHook[] = []; onDrop: ((key: string) => void)[] = [];
  readonly stats = { tileMs: [] as number[], tiles: 0, pending: 0, failed: 0, fetched: 0 };
  private sky = new Sky(); private sun: Sun; private hemi = new THREE.HemisphereLight(0xbfd6ea, 0xb09a78, .6);
  private pm: THREE.PMREMGenerator; private envRT: THREE.WebGLRenderTarget | null = null; private envScene = new THREE.Scene(); private stars: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private loaded = new Map<string, Loaded>(); private pending = new Map<string, number>(); private queue: { tile: Tile; mesh: TileMeshes }[] = []; private workers: Worker[] = []; private load: number[] = []; private seq = 0; private byId = new Map<number, string>();
  private have: Set<string>; private retry = new Map<string, number>(); private far: THREE.Object3D | null = null;
  sunDir = new THREE.Vector3(0, 1, 0); hour = 10; weather: Weather = 'clear'; private envKey = '';

  constructor(canvas: HTMLCanvasElement, tiles: string[], private base: string, tier: Tier) {
    this.tier = tier; this.have = new Set(tiles);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, /* Post owns multisampling */ powerPreference: 'high-performance', reversedDepthBuffer: true } as THREE.WebGLRendererParameters);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = .92; this.renderer.shadowMap.enabled = tier.shadow > 0; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;
    this.mats = makeMaterials(tier.name === 'low' ? 1 : 2); if (this.mats.decal.map) this.mats.decal.map.anisotropy = tier.aniso;
    this.pm = new THREE.PMREMGenerator(this.renderer);
    this.sky.scale.setScalar(12000); this.sun = new Sun(this.scene); this.scene.add(this.sky, this.hemi, this.root);
    const sp = new Float32Array(900 * 3); for (let i = 0; i < 900; i++) { const a = i * 2.39996, y = .05 + (i / 900) * .95, r = Math.sqrt(1 - y * y); sp.set([Math.cos(a) * r * 9000, y * 9000, Math.sin(a) * r * 9000], i * 3); }
    this.stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: 0xcfd8ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); this.stars.frustumCulled = false; this.scene.add(this.stars);
    this.scene.fog = new THREE.FogExp2(0xc8d2d8, .00018);
    const n = Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 4) - 2));
    for (let i = 0; i < n; i++) { const w = new Worker(new URL('./tile.worker.ts', import.meta.url), { type: 'module' }); w.onmessage = e => this.receive(i, e.data); this.workers.push(w); this.load.push(0); }
    this.applyTier(tier); this.setSky(10, 'clear', true);
  }

  applyTier(t: Tier) {
    this.tier = t; this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, t.pixel)); this.renderer.shadowMap.enabled = t.shadow > 0; this.sun.tier(t.shadow);
    env.uFar.value = t.radius; this.resize();
  }
  resize() { const c = this.renderer.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  /** Solar position for Dubai at the March equinox. Good enough for light and shade. Colours and exposure come from skyState. */
  setSky(hour: number, weather: Weather, force = false) {
    this.hour = hour; const key = `${Math.round(hour * 12)}${weather}`; if (key === this.envKey && !force) return; this.envKey = key; this.weather = weather;
    const H = (hour - 12.35) / 12 * Math.PI, lat = 25.2 * Math.PI / 180, el = Math.asin(Math.cos(lat) * Math.cos(H)), az = Math.atan2(-Math.sin(H), -Math.sin(lat) * Math.cos(H));
    // az from north, clockwise; east = +x, north = -z
    this.sunDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az));
    const k = skyState(el * 180 / Math.PI, weather), night = k.night, moon = night > .85;
    env.uNight.value = night; env.uWet.value = weather === 'rain' ? 1 : 0; env.uDust.value = weather === 'dust' ? .6 : weather === 'sandstorm' ? 1 : 0; env.uSunDir.value.copy(this.sunDir);
    if (!this.sky.userData.dubai) { this.sky.userData.dubai = true; this.sky.material.dispose(); this.sky.material = skyMaterial(); this.sky.geometry.dispose(); (this.sky as THREE.Mesh).geometry = new THREE.IcosahedronGeometry(1, 5); this.sky.renderOrder = -10; this.sky.frustumCulled = false; const r = new THREE.Mesh(this.sky.geometry, skyMaterial(true)); r.scale.setScalar(12000); r.frustumCulled = false; this.envScene.add(r); }
    applySky(k, this.sunDir);
    this.sun.set(k.sun, k.sunI); if (moon) { this.sun.set(new THREE.Color(.55, .66, 1), .10 * k.clear); this.sunDir.set(.4, .8, .35).normalize(); }
    // The reflection sky holds all ambient light by day, warm ground bounce included. streetLight adds the lamps at night.
    const fog = this.scene.fog as THREE.FogExp2; fog.density = k.fog; fog.color.copy(k.horizon).multiplyScalar(k.air[1]); this.scene.background = null; this.sky.visible = true; this.stars.material.opacity = k.clear > .5 ? night * .8 : 0;
    this.renderer.toneMappingExposure = k.exposure;
    const rt = this.pm.fromScene(this.envScene, 0, .1, 13000); this.envRT?.dispose(); this.envRT = rt; this.scene.environment = rt.texture; this.scene.environmentIntensity = 1.28 - .28 * night;
  }

  /** Street lamps around the car light people, cars, trees and plots from above. Out in the desert the night stays dark. */
  private lampAt = 0; private lampN = 0;
  private streetLight(x: number, y: number, dt: number) {
    const night = env.uNight.value; if (night < .02) { this.hemi.intensity = 0; return; }
    if ((this.lampAt -= dt) <= 0) { this.lampAt = .6; let n = 0; for (const { tile: t } of this.loaded.values()) { if (Math.abs(t.ox + 500 - x) > 640 || Math.abs(t.oy + 500 - y) > 640) continue; for (const l of t.lamps) if (Math.abs(l.x + t.ox - x) < 130 && Math.abs(l.y + t.oy - y) < 130) n++; } this.lampN = Math.min(1, n / 7); }
    const want = night * .62 * this.lampN; this.hemi.color.setRGB(1, .80, .56); this.hemi.groundColor.setRGB(.34, .26, .18); this.hemi.intensity += (want - this.hemi.intensity) * Math.min(1, dt * 1.5);
  }
  setFar(o: THREE.Object3D) { this.far = o; this.scene.add(o); }

  /** Pick tiles, upload at most one per frame, keep the origin near the focus. ahead = look-ahead vector in metres. */
  /** Share of the distance for balconies and other small parts. Less than 0: none, for a deck far above the street. */ fine = 1;
  update(x: number, y: number, ax: number, ay: number, dt: number) {
    env.uTime.value += dt; this.streetLight(x, y, dt);
    if (Math.hypot(x - this.ox, y - this.oy) > 1500) this.rebase(x, y);
    const R = this.tier.radius, want: [number, string, number, number][] = [], px = x + ax, py = y + ay;
    for (let i = Math.floor((x - R - 600) / 1000); i <= Math.floor((x + R + 600) / 1000); i++) for (let j = Math.floor((y - R - 600) / 1000); j <= Math.floor((y + R + 600) / 1000); j++) {
      const k = `${i}_${j}`; if (!this.have.has(k)) continue;
      const box = (qx: number, qy: number) => Math.hypot(Math.max(i * 1000 - qx, 0, qx - i * 1000 - 1000), Math.max(j * 1000 - qy, 0, qy - j * 1000 - 1000)), d = Math.min(box(x, y), box(px, py) + 150);
      if (d < R) want.push([d, k, i, j]);
    }
    want.sort((a, b) => a[0] - b[0]);
    const waiting = new Set(this.queue.map(q => q.tile.key)); for (const [, k] of want) if (!this.loaded.has(k) && !this.pending.has(k) && !waiting.has(k) && (this.retry.get(k) ?? 0) < performance.now()) { const w = this.load.indexOf(Math.min(...this.load)); if (this.load[w] >= 2) break; this.request(k, w); }
    const keep = new Set(want.map(w => w[1]));
    for (const [k, l] of this.loaded) if (!keep.has(k)) { const cx = l.tile.ox + 500 - x, cy = l.tile.oy + 500 - y; if (Math.hypot(cx, cy) > R + 1500) this.drop(k); }
    // Nearest tile first, one per frame. When the car stands on a missing tile, upload all that is here.
    const far = (t: Tile) => Math.hypot(t.ox + 500 - x, t.oy + 500 - y); do { let n = 0; for (let i = 1; i < this.queue.length; i++) if (far(this.queue[i].tile) < far(this.queue[n].tile)) n = i; const q = this.queue.splice(n, 1)[0]; if (q) this.upload(q.tile, q.mesh); } while (this.queue.length && !this.ready(x, y, 60));
    this.stats.tiles = this.loaded.size; this.stats.pending = this.pending.size + this.queue.length;
    for (const l of this.loaded.values()) for (const c of l.cells) { const b = c.boundingSphere!.center; c.visible = Math.hypot(b.x + l.tile.ox - x, b.z - l.tile.oy + y) < (this.fine < 0 ? -999 : this.tier.balcony * this.fine) + 125; }
    this.camera.getWorldDirection(D); this.sun.update(V.set(x - this.ox, this.world.terrain(x, y), -(y - this.oy)), D.x * 40, D.z * 40, this.sunDir);
    this.sky.position.copy(this.camera.position); this.stars.position.copy(this.camera.position);
  }
  /** Before the first tile. The workers cannot see the road network beyond their tile. */ setTapers(tapers: Tapers) { for (const w of this.workers) w.postMessage({ tapers }); }
  ready(x: number, y: number, r = 350) { for (let i = Math.floor((x - r) / 1000); i <= Math.floor((x + r) / 1000); i++) for (let j = Math.floor((y - r) / 1000); j <= Math.floor((y + r) / 1000); j++) { const k = `${i}_${j}`; if (this.have.has(k) && !this.loaded.has(k)) return false; } return true; }
  get failing() { return this.stats.failed; }

  private request(key: string, w: number) { const id = ++this.seq; this.pending.set(key, id); this.byId.set(id, key); this.load[w]++; this.workers[w].postMessage({ id, url: new URL(packed(`${this.base}t/${key}.json.gz`), location.href).href, city: new URL(`${this.base}city/${key}.webp`, location.href).href, detail: this.tier.detail, splat: this.tier.splat }); }
  private receive(w: number, m: any) {
    if (m.fetched) { this.stats.fetched++; return; } this.load[w]--; const key = this.byId.get(m.id)!; this.byId.delete(m.id); this.pending.delete(key);
    if (m.error) { this.stats.failed++; console.warn('tile', key, m.error); this.retry.set(key, performance.now() + 4000); return; }
    this.stats.tileMs.push(m.ms); this.world.add(m.tile); this.queue.push({ tile: m.tile, mesh: m.mesh });
  }
  private geo(g: Geo) {
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(g.pos, 3)); if (g.nor) b.setAttribute('normal', new THREE.BufferAttribute(g.nor, 3));
    for (const k in g.attrs) b.setAttribute(k, new THREE.BufferAttribute(g.attrs[k].data, g.attrs[k].size));
    b.setIndex(new THREE.BufferAttribute(g.pos.length / 3 < 65536 ? Uint16Array.from(g.idx) : g.idx, 1)); b.boundingBox = new THREE.Box3(new THREE.Vector3(...g.box.slice(0, 3) as [number, number, number]), new THREE.Vector3(...g.box.slice(3) as [number, number, number])); b.boundingSphere = b.boundingBox.getBoundingSphere(new THREE.Sphere()); return b;
  }
  private upload(t: Tile, m: TileMeshes) {
    if (this.loaded.has(t.key)) return;
    const group = new THREE.Group(), L: Loaded = { group, tile: t, mats: [], geos: [], tex: [], dynamic: [], cells: [] };
    const add = (g: Geo | null, mat: THREE.Material, cast: boolean, recv: boolean, order = 0) => { if (!g) return; const b = this.geo(g), o = new THREE.Mesh(b, mat); o.castShadow = cast; o.receiveShadow = recv; if (cast) o.layers.enable(BIG_SHADOW); o.renderOrder = order; o.matrixAutoUpdate = false; group.add(o); L.geos.push(b); };
    let tex: THREE.Texture | null = null; if (m.splat) { tex = new THREE.Texture(m.splat as any); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = this.tier.aniso; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.needsUpdate = true; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.repeat.set(1, -1); tex.offset.set(0, 1); L.tex.push(tex); }
    const gm = this.mats.ground(tex); if (!tex) gm.color.set(0xc4a679); L.mats.push(gm);
    add(m.ground, gm, false, true); add(m.water, this.mats.water, false, true); add(m.walk, this.mats.walk, false, true); add(m.road, this.mats.road, false, true, 1); add(m.decal, this.mats.decal, false, true, 2); add(m.wall, this.mats.wall, true, true); for (const b of m.buildings) add(b, this.mats.building, true, true);
    for (const c of m.balconies) { const g = balconyGeo().clone(); g.setAttribute('aT', new THREE.InstancedBufferAttribute(c.t, 1)); const o = new THREE.InstancedMesh(g, this.mats.balcony, c.t.length); o.instanceMatrix = new THREE.InstancedBufferAttribute(c.m, 16); o.instanceColor = new THREE.InstancedBufferAttribute(c.c, 3); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, c.y, c.z), c.r); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; o.visible = false; group.add(o); L.cells.push(o); L.geos.push(g); }
    group.position.set(t.ox - this.ox, 0, -(t.oy - this.oy)); this.root.add(group); this.sun.touch(); this.loaded.set(t.key, L); for (const f of this.onTile) f(t, group);
  }
  private drop(k: string) { const l = this.loaded.get(k)!; for (const f of this.onDrop) f(k); this.root.remove(l.group); l.geos.forEach(g => g.dispose()); l.mats.forEach(m => m.dispose()); l.tex.forEach(t => { (t.image as ImageBitmap)?.close?.(); t.dispose(); }); this.loaded.delete(k); this.world.remove(k); }
  onRebase: ((dx: number, dy: number) => void)[] = [];
  private rebase(x: number, y: number) { this.sun.touch(); const nx = Math.round(x / 500) * 500, ny = Math.round(y / 500) * 500, dx = nx - this.ox, dy = ny - this.oy; this.ox = nx; this.oy = ny; for (const l of this.loaded.values()) l.group.position.set(l.tile.ox - nx, 0, -(l.tile.oy - ny)); if (this.far) this.far.position.set(-nx, 0, ny); this.camera.position.x -= dx; this.camera.position.z += dy; for (const f of this.onRebase) f(dx, dy); }
  /** World metres to render space. */
  p(x: number, y: number, z: number, out = new THREE.Vector3()) { return out.set(x - this.ox, z, -(y - this.oy)); }
  render() { this.renderer.info.reset(); this.renderer.render(this.scene, this.camera); }
  dispose() { this.workers.forEach(w => w.terminate()); for (const k of [...this.loaded.keys()]) this.drop(k); this.renderer.dispose(); }
}
