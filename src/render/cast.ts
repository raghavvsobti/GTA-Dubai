/** The people of the story: a head and a body from the avatar library, moved by recorded clips. They blink, speak and look at each other. Models: pipeline/blender/people.sh, notes: docs/CHARACTERS.md. */
import * as THREE from 'three';
import { openStudio, place as room } from '../core/photos';
import { beat } from './outings/lights';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { unpacker } from './ktx';
import type { CastMember, Look, Pose, Who } from '../game/story/types';
import files from './castFiles.json';
import { bodyMat, dropMaterials, sweepMaterials, wearing, eyeMat, hairMat, headMat, lamp, lens, Pictures, plain, type RGB, soften } from './castMaterials';
import { rich } from './castFine';
import { SHORT, strands } from './castStrands';
import { trimNeck, tuck } from './castTrim';
import { type Body, fromLook, HERO, HERO2, own as made, type Person, RISE, rng, SPECS, SWING, TAIL, whoIs, WIDE, WIDE2 } from './castPeople';
import { textureState } from './textures';
import { Idle } from './idle';
import { Speech } from './speech';
import { Cloth } from './foot/follow';
import { still as still_ } from '../core/heard';
export { CLOTH, fromLook, fromSeed, GUESTS, HAIR, NAMED, type Person, SKIN, SPECS } from './castPeople';

type V = [number, number, number];

// ---- files ------------------------------------------------------------------------------------------------------
export interface Rig { names: string[]; parent: number[]; at: THREE.Vector3[]; inverse: THREE.Matrix4[]; clips: Map<string, THREE.AnimationClip>; /** longer legs than body a: how much further a step goes */ long?: number }
/** The skeleton of the hero: longer legs, wider shoulders. The eyes stay where they are, so the ground lies lower in the rest pose. */
export function heroRig(r: Rig, wide = WIDE, /** more bones on the hips, at these places */ cloth: typeof TAIL = [], /** how far the upper arms hang out */ swing = 0): Rig {
  const at = r.at.map(v => v.clone()), n = (k: string) => r.names.indexOf(k), names = [...r.names], parent = [...r.parent], leg = -(at[n('shinL')].y + at[n('footL')].y), long = 1 + RISE / leg, back: THREE.Matrix4[] = [];
  for (const s of ['L', 'R']) { at[n('shin' + s)].y *= long; at[n('foot' + s)].y *= long; at[n('arm' + s)].x += s === 'L' ? wide : -wide; if (swing) at[n('fore' + s)].applyAxisAngle(FRONT, s === 'L' ? swing : -swing); }
  const o: Rig = { names, parent, at, inverse: back, clips: r.clips, long }; at.forEach((_, i) => { const p = rest(r, i).sub(rest(o, i)); back.push(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(r.inverse[i])); });
  for (const [k, x, y, z] of cloth) { const h = n('hips'); names.push(k); parent.push(h); const p = rest(o, h); at.push(new THREE.Vector3(x, y, z).sub(p)); back.push(new THREE.Matrix4().makeTranslation(p.x - x, p.y - y, p.z - z).multiply(back[h])); } return o;
}
/** The same motion for the longer legs: the hips go higher, less when they are low, as on a seat. */
const raised = new WeakMap<THREE.AnimationClip, THREE.AnimationClip>();
export function raise(c: THREE.AnimationClip): THREE.AnimationClip { let o = raised.get(c); if (!o) { o = new THREE.AnimationClip(c.name + '_hero', c.duration, c.tracks.map(t => { if (!t.name.startsWith('hips') || !t.name.endsWith('.position')) return t; const q = t.clone(); q.values = Float32Array.from(t.values, (v, i) => i % 3 === 1 ? v + RISE * clamp(v / .92, 0, 1.05) : v); return q; })); raised.set(c, o); } return o; }
/** skin and hair of a head, cloth of a hat, body with hands, extra = something small on the body. level 1 = for the distance. */
interface Part { kind: 'skin' | 'hair' | 'cloth' | 'body' | 'extra' | 'legs'; level: 0 | 1; geo: THREE.BufferGeometry; shapes?: string[] }
interface Info { tone?: RGB; neck?: RGB; hair?: number; mean?: RGB[]; chest?: RGB; /** whose legs and shoes this body has */ legs?: string; cm?: number }
const INFO = files.piece as unknown as Record<string, Info>, SIZE = files.size as unknown as Record<string, number[]>, HAND = files.hand as Record<Body, number[][]>;
/** The file of a picture for a person near the camera, 0 = the small one inside the model is enough. Phones take 1024 at most, and 512 for people without a name. */
export function fileFor(n: string, tier: CastTier, who: string, /** a computer, not a phone or a tablet */ big = true, /** one person alone on the screen, as large as the device can hold */ fine = false): number { const most = fine ? 4096 : tier === 'low' || !big ? who === 'extra' ? 512 : 1024 : tier === 'medium' || who === 'extra' ? 2048 : 4096; return (SIZE[n] ?? []).reduce((a, s) => s <= most && s > a ? s : a, 0); }
export type CastTier = 'low' | 'medium' | 'high';
const url = (f: string) => new URL(`${(import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './'}assets/models/cast/${f}`, document.baseURI).href;
/** Heads whose picture has heavy eye shadow that goes away. The others keep their make-up. */
const BARE = new Set(['f_a08', 'f_a07', 'f_a06', 'f_a15', 'medical_f01']);
const desk = () => typeof matchMedia === 'function' && !matchMedia('(pointer: coarse)').matches;
/** Heads and clothes that stay for the next person. */ export const KEEP = 8;
/** Skeletons, clips and small things for everybody, and the heads and bodies that somebody has asked for. */
export class Bank {
  readonly rig = {} as Record<Body, Rig>; readonly geo = new Map<string, THREE.BufferGeometry>(); readonly pieces = new Map<string, Part[]>(); private asked = new Map<string, Promise<Part[]>>();
  /** The skeleton of a person, and a clip as it fits there. */ rigOf(p: Person): Rig { return p.wear === HERO ? this.own ??= heroRig(this.rig.a) : p.wear === HERO2 ? this.own2 ??= heroRig(this.rig.a, WIDE2, TAIL, SWING) : this.rig[p.body]; } private own: Rig | null = null; private own2: Rig | null = null;
  /** one person alone on the screen: full meshes and pictures on every device */ fine = false;
  constructor(readonly pics: Pictures, readonly tier: CastTier, private loader: GLTFLoader | null = null) {}
  static async open(): Promise<Bank> {
    const t = textureState().tier; rich.on = t !== 'low' && t !== 'medium'; const ktx = unpacker(null, new URL('../../textures/basis/', url('')).href);
    const b = new Bank(new Pictures(ktx, (n, s) => url(`${s}/${n}.ktx2`), t === 'low' ? 2 : 8), t === 'low' ? 'low' : t === 'medium' ? 'medium' : 'high', new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx)), g = await b.loader!.loadAsync(url('rig.glb'));
    g.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh) b.geo.set(o.name, m.geometry); }); await b.small(g);
    for (const k of ['a', 'b'] as const) { const s = (g.scene.getObjectByName('rig_' + k) as THREE.SkinnedMesh).skeleton, n = s.bones.map(x => x.name); b.rig[k] = { names: n.map(x => x.slice(0, -2)), parent: s.bones.map(x => n.indexOf(x.parent?.name ?? '')), at: s.bones.map(x => x.position.clone()), inverse: s.boneInverses, clips: new Map(g.animations.filter(a => a.name.endsWith('_' + k)).map(a => [a.name.slice(0, -2), a])) }; }
    return b;
  }
  /** The small pictures inside a file. */
  private async small(g: { parser: unknown }, of = 'rig') { const p = g.parser as { json: { textures?: { name?: string; extensions?: { KHR_texture_basisu?: { source: number } } }[]; images?: { name?: string }[] }; getDependency(k: 'texture', i: number): Promise<THREE.Texture> }, { textures = [], images = [] } = p.json; await Promise.all(textures.map(async (t, i) => { const n = images[t.extensions?.KHR_texture_basisu?.source ?? -1]?.name ?? t.name; if (n) { const l = this.brought.get(of); if (l) l.push(n); else this.brought.set(of, [n]); } if (n) this.pics.add(n, await p.getDependency('texture', i)); })); }
  /** A head h_… or a body b_…, at the level of this device. */
  piece(n: string): Promise<Part[]> {
    const lod = this.fine ? 'high' : this.tier === 'medium' ? made(n.slice(2)) && n !== 'b_' + HERO ? 'medium' : n[0] === 'h' ? 'high' : 'low' : this.tier; if (this.fine && this.tier !== 'high' && !this.full.has(n)) { this.full.add(n); this.asked.delete(n); this.pieces.delete(n); } let q = this.asked.get(n); if (!q) this.asked.set(n, q = this.loader!.loadAsync(url(`${n}_${lod}.glb`)).then(async g => { const out: Part[] = []; await this.small(g, n); g.scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; const [kind, l] = o.name.split('_'); if (kind === 'skin' && n[0] === 'h') trimNeck(m.geometry); out.push({ kind: kind as Part['kind'], level: +l as 0 | 1, geo: m.geometry, shapes: m.morphTargetDictionary && Object.keys(m.morphTargetDictionary) }); }); this.pieces.set(n, out); return out; }).catch(e => { this.asked.delete(n); throw e; })); return q;
  }
  private full = new Set<string>(); /** The model that is there now, if it is good enough. */ have(n: string) { return this.fine && this.tier !== 'high' && !this.full.has(n) ? undefined : this.pieces.get(n); }
  /** Lashes, and short hair on a head that has it only in its picture. Women have lashes in their hair piece. */
  hairs(head: string, body: Body, q: Part): Part | null { let g = this.grown.get(head); if (g === undefined) { const own = this.pieces.get('h_' + head)?.some(k => k.kind === 'hair' && k.shapes?.includes('blinkL')); const geo = own ? null : strands(q.geo, BALL[body], SHORT.has(head)); this.grown.set(head, g = geo && { kind: 'hair', level: 0, geo, shapes: q.shapes }); } return g; } private grown = new Map<string, Part | null>();
  /** Files that people wear now, by name, and what small pictures came with each. */ private worn = new Map<string, number>(); private brought = new Map<string, string[]>();
  /** Somebody wears these files. Call the result when the person leaves. */
  wear(...l: string[]) { for (const n of l) { this.worn.set(n, (this.worn.get(n) ?? 0) + 1); const p = this.pieces.get(n); if (p) { this.pieces.delete(n); this.pieces.set(n, p); } } let done = false; return () => { if (done) return; done = true; for (const n of l) { const k = this.worn.get(n)! - 1; if (k) this.worn.set(n, k); else this.worn.delete(n); } }; }
  /** Heads, clothes and pictures of people who left are freed, but for the last few: they often come again. pieces is in the order of the last use. */
  sweep(keep = KEEP) {
    sweepMaterials(keep * 2); const l = [...this.pieces.keys()].filter(n => !this.worn.has(n)), out = l.slice(0, Math.max(0, l.length - keep)); if (out.length) sweepMaterials(0);
    for (const n of out) { for (const q of this.pieces.get(n)!) q.geo.dispose(); this.pieces.delete(n); this.asked.delete(n); this.full.delete(n); if (n[0] === 'h') { this.grown.get(n.slice(2))?.geo.dispose(); this.grown.delete(n.slice(2)); } const own = this.brought.get(n) ?? []; this.brought.delete(n); const still = new Set([...this.brought.values()].flat()); for (const p of own) if (!still.has(p)) this.pics.drop(p); }
    this.pics.sweep();
  }
  dispose() { for (const g of this.geo.values()) g.dispose(); for (const g of this.grown.values()) g?.geo.dispose(); for (const p of this.pieces.values()) for (const q of p) q.geo.dispose(); this.pieces.clear(); this.asked.clear(); this.pics.dispose(); }
}
let bank: Promise<Bank> | null = null;

// ---- things in the hand -----------------------------------------------------------------------------------------
const boxes = new Map<string, THREE.BufferGeometry>();
function block(w: number, h: number, d: number, r: number, m: THREE.Material, x = 0, y = 0, z = 0) { const k = [w, h, d, r].join(); let g = boxes.get(k); if (!g) boxes.set(k, g = new RoundedBoxGeometry(w, h, d, 2, r)); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; }
const turned = (p: [number, number][], m: THREE.Material) => { const k = 't' + p.join(); let g = boxes.get(k); if (!g) boxes.set(k, g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 24)); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
const all = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };
/** A chain of small links around the left wrist. x along the forearm. */
function chain() { let g = boxes.get('chain'); if (!g) { const n = 26, l: THREE.BufferGeometry[] = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, k = new THREE.TorusGeometry(.0036, .00115, 4, 8).scale(1.45, 1, 1).rotateX(i % 2 ? 1.2 : .35); k.rotateZ(Math.PI / 2).translate(.0305, 0, 0).rotateZ(a); l.push(k); } g = mergeGeometries(l); for (const k of l) k.dispose(); g.scale(1, 1.18, 1).rotateY(Math.PI / 2); boxes.set('chain', g); } const o = new THREE.Mesh(g, plain(0xd6d9dc, .22, 1)); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; }
const PROPS: Record<string, () => THREE.Group> = {
  phone: () => all(block(.0085, .152, .073, .004, plain(0x16181c, .3)), block(.001, .142, .066, .0004, plain(0x6f8fa0, .15, 0, .35), .0045)),
  clipboard: () => all(block(.005, .315, .23, .002, plain(0x5a3d26, .6)), block(.003, .29, .208, .001, plain(0xf3f2ec, .85), .004, -.006), block(.012, .022, .085, .003, plain(0xb9bdc1, .3, .9), .006, .146), ...[0, 1, 2, 3, 4, 5].map(i => block(.001, .004, i % 3 === 2 ? .1 : .16, .0004, plain(0x8a9094, .9), .0062, .1 - i * .034, i % 3 === 2 ? .03 : 0))),
  glass: () => all(turned([[0, -.045], [.026, -.045], [.034, .055], [.031, .055], [.025, -.036], [0, -.036]], plain(0xc9dbe2, .06, .1)), turned([[0, -.035], [.0245, -.035], [.0285, .028], [0, .028]], plain(0xe0801e, .15))),
  finjan: () => all(turned([[0, -.02], [.013, -.02], [.028, .024], [.026, .024], [.012, -.014], [0, -.014]], plain(0xece6d8, .2))),
  pot: () => all(turned([[0, -.10], [.058, -.10], [.074, -.075], [.050, -.01], [.032, .02], [.052, .062], [.038, .078], [.012, .11], [.001, .135]], plain(0xb98f46, .24, 1)), ...[[.055, .035, .045, .03], [.085, .045, .04, .022], [.115, .038, .035, .014]].map(([z, y, l, w]) => block(w, .018, l, .006, plain(0xb98f46, .24, 1), 0, y, z))),
  pen: () => all(block(.007, .135, .007, .003, plain(0x1d3f78, .35))),
  luggage: () => all(block(.27, .60, .42, .045, plain(0x24506a, .42), 0, .38, 0), ...[-.12, -.04, .04, .12].map(z => block(.284, .52, .018, .006, plain(0x1c3f54, .5), 0, .38, z)), ...[-.1, .1].map(z => block(.012, .30, .014, .004, plain(0xb9bdc1, .3, .9), -.05, .78, z)), block(.026, .026, .235, .011, plain(0x17181b, .6), -.05, .925, 0), ...[-.1, .1].flatMap(x => [-.16, .16].map(z => block(.03, .06, .05, .014, plain(0x17181b, .7), x, .034, z)))),
  chair: () => all(block(.46, .035, .44, .014, plain(0xa9784a, .6), 0, .452, -.02), block(.44, .20, .022, .01, plain(0xa9784a, .6), 0, .80, -.25), ...[-.2, .2].flatMap(x => [block(.024, .45, .024, .008, plain(0x2a2d31, .5, .6), x, .225, .17), block(.024, .90, .024, .008, plain(0x2a2d31, .5, .6), x, .45, -.235)])),
};

// ---- one person --------------------------------------------------------------------------------------------------
const q0 = new THREE.Quaternion(), e0 = new THREE.Euler(0, 0, 0, 'YXZ'), v0 = new THREE.Vector3();
const HALF = .5, clamp = THREE.MathUtils.clamp, ease = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
/** Clip per pose, and how much the head follows what goes on: 1 = freely. */
const FREE: Partial<Record<Pose, number>> = { floor: .8, floortalk: .9, cup: .4, pour: .15, bar: .7, lounge: .5, stand: 1, talk: 1, listen: 1, phone: .5, text: .12, wave: 1, walk: .3, sit: .9, clipboard: .55, handshake: 1, luggage: 1, cheer: .5 };
/** Clips that several people may use at once have more than one recording. */
const MORE: Record<string, readonly string[]> = { stand: ['stand', 'stand2'], talk: ['talk', 'talk2'] };
/** Poses in which the hands are free to speak. */
const HANDS = new Set<Pose>(['talk', 'stand', 'listen', 'floortalk', 'sit']), SIDE = new THREE.Vector3(1, 0, 0);
/** A hand that goes to a place, for example onto a scanner. Vectors in the space of the parent, y up. fingers = where they point, palm = where the palm looks. */
export interface Grip { to: THREE.Vector3; fingers: THREE.Vector3; palm: THREE.Vector3 }
const FRONT = new THREE.Vector3(0, 0, 1), m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D3 = new THREE.Vector3(), E3 = new THREE.Vector3(), H3 = new THREE.Vector3();
/** Turn that takes the axes x = fingers, y = palm of a hand into the world. */
const frameOf = (f: THREE.Vector3, p: THREE.Vector3, out: THREE.Matrix4) => { const x = f.clone().normalize(), z = x.clone().cross(p).normalize(); return out.makeBasis(x, z.clone().cross(x), z); };
/** Frame of a hand at rest: -y = fingers, z = thumb, the palm looks to -x on the left and to x on the right. */
function handFrame(b: Body, side: 'L' | 'R') { const [x, y, z] = HAND[b], s = side === 'L' ? 1 : -1; return new THREE.Matrix4().makeBasis(new THREE.Vector3(x[0], s * x[1], s * x[2]), new THREE.Vector3(s * y[0], y[1], y[2]), new THREE.Vector3(s * z[0], z[1], z[2])); }
let spot: [THREE.BufferGeometry, THREE.MeshBasicMaterial] | null = null;
/** Shadow where a shoe touches the ground. */
function sole() { if (!spot) { const n = 32, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const r = Math.hypot((i % n + .5) / n * 2 - 1, (Math.floor(i / n) + .5) / n * 2 - 1); d[i * 4 + 3] = 150 * Math.max(0, 1 - r) ** 1.4; } const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; spot = [new THREE.PlaneGeometry(1.3, 1.25).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false })]; } return spot; }
export class Figure {
  readonly root = new THREE.Group(); pose: Pose = 'stand'; /** where to look, in render space */ readonly look = new THREE.Vector3(); looks = false; /** radians the eyes look ahead of the head in a turn */ gaze = 0; speaks = false; /** somebody else speaks to this person */ hears = false; /** false: this person keeps looking at one place, for example into a lens */ free = true; readonly height: number; readonly p: Person; /** the head and the body have come */ readonly ready: Promise<void>;
  private bones: Record<string, THREE.Bone> = {}; private mixer: THREE.AnimationMixer; private act: THREE.AnimationAction | null = null; private clip = ''; private near: THREE.Object3D[] = []; private far: THREE.Object3D[] = []; private skel: THREE.Skeleton; private base: [THREE.Object3D, THREE.Quaternion][] = []; private morphs: { m: THREE.Mesh; i: Record<string, number> }[] = []; private props: { name: string; o: THREE.Object3D }[] = [];
  private t: number; private blinkAt = 1; private yaw = 0; private pitch = 0; private eyeY = 0; private eyeP = 0; private dart = [0, 0, 0]; private smile = 0; private brow = 0; private rnd: () => number; private level: 0 | 1 = 0; private gone = false; private held: (() => void)[] = []; /** files and materials, until it leaves */ private files: (() => void)[] = [];
  constructor(private b: Bank, readonly who: Who | 'extra', p: Person, seed = 1) {
    this.p = p; this.rnd = rng(seed * 31 + 7); this.t = this.rnd() * 20; const R = b.rigOf(p), B = R.names.map((n, i) => { const o = new THREE.Bone(); o.name = `${n}_${p.body}`; o.position.copy(R.at[i]); this.bones[n] = o; return o; }); B.forEach((o, i) => { if (R.parent[i] >= 0) B[R.parent[i]].add(o); else this.root.add(o); });
    this.skel = new THREE.Skeleton(B, R.inverse); this.mixer = new THREE.AnimationMixer(this.root); this.root.scale.setScalar(p.tall ?? 1); this.height = (SEAT[p.body].y + (R.long ? RISE : 0)) * (p.tall ?? 1); this.long = R.long ?? 1; for (const n of ['neck', 'head', 'eyeL', 'eyeR', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR']) this.base.push([this.bones[n], new THREE.Quaternion()]);
    this.root.userData.whole = true; this.play('stand', 0); this.mixer.update(this.t); const h = 'h_' + p.head, w = 'b_' + p.wear; this.files.push(b.wear(h, w)); const H = b.have(h), W = b.have(w); if (H && W) { this.wear(H, W); this.ready = Promise.resolve(); } else this.ready = Promise.all([b.piece(h), b.piece(w)]).then(([x, y]) => { if (!this.gone) this.wear(x, y); }, e => console.warn('[cast]', p.head, p.wear, e));
  }
  private wear(head: Part[], body: Part[]) {
    const { b, p } = this, P = b.pics, hi = INFO['h_' + p.head] ?? {}, bi = INFO['b_' + p.wear] ?? {}, tone = hi.tone ?? [.5, .3, .2], own = { tone, real: p.head === HERO2, hair: hi.hair ?? .02, neck: hi.neck, eyes: SEAT[p.body].y }, cloth = { mean: bi.mean ?? [[.5, .3, .2], ...Array(5).fill([.5, .5, .5])] as RGB[], chest: bi.chest, cm: bi.cm ?? 180, eyes: SEAT[p.body].y }, skin = p.skin === null ? new THREE.Color().setRGB(tone[0], tone[1], tone[2]) : new THREE.Color(p.skin), dress = { skin, ...p.dye, weave: p.weave, satin: p.satin };
    if (p.wear === 'guest_msheikh') for (const h of head) if (h.kind === 'cloth' && !h.level) for (const q of body) if (!q.level) tuck(q.geo, h.geo);
    for (const q of head) if (q.kind === 'hair') { this.mesh(q, hairMat(P, 'o_' + p.head, own.hair, own.eyes, p.hair)); if (!q.level && !made(p.head) /* its locks lie on a closed body of hair: the soft second layer would only cost */) { const f = this.mesh(q, hairMat(P, 'o_' + p.head, own.hair, own.eyes, p.hair, true)); f.castShadow = false; f.renderOrder = 2; } } else this.mesh(q, headMat(P, (q.kind === 'skin' ? 'h_' : 'o_') + p.head, own, q.kind === 'skin' ? p.skin : null, q.kind === 'skin' ? p.hair : null, q.kind === 'skin' ? p.beard ?? 0 : 0, q.kind === 'skin' && BARE.has(p.head) ? 1 : 0));
    if (rich.on) for (const q of head) if (q.kind === 'skin' && !q.level) { const g = b.hairs(p.head, p.body, q); if (g) { const m = this.mesh(g, headMat(P, 'h_' + p.head, own, p.skin, p.hair, p.beard ?? 0, 0, true)); m.castShadow = false; } }
    for (const q of body) this.mesh(q, q.kind === 'body' ? bodyMat(P, 'b_' + p.wear, cloth, dress) : q.kind === 'legs' ? bodyMat(P, 'b_' + bi.legs, { mean: INFO['b_' + bi.legs].mean!, cm: cloth.cm, eyes: cloth.eyes }, { skin, shoes: p.dye?.shoes }) : bodyMat(P, 'e_' + p.wear, cloth, { skin: null, top: p.dye?.extra, satin: p.satin && p.dye?.extra !== undefined }));
    for (const l of [0, 1] as const) for (const s of ['eyeL', 'eyeR']) this.fix(`eye_${p.body}_${l}`, eyeMat(P, made(p.head)), s, l); if (p.glasses) for (const [n, m] of [['glasses', plain(0x1c1d20, .3)], ['lens', lens()]] as const) { const o = this.fix(n, m, 'head', 0), R = b.rigOf(p); o?.position.copy(SEAT[p.body]).sub(rest(R, R.names.indexOf('head'))); if (o) o.position.z += (SPECS[p.head] ?? 10) / 1000; if (o && p.body === 'b') o.scale.multiplyScalar(.9); }
    if (p.wear === HERO && b.tier !== 'low') { const o = chain(), d = v0.copy(this.bones.handL.position).normalize(); o.quaternion.setFromUnitVectors(A.set(1, 0, 0), d); o.position.copy(d).multiplyScalar(.012); this.bones.handL.add(o); this.near.push(o); }
    for (const s of ['L', 'R']) { const o = new THREE.Mesh(...sole()); o.renderOrder = 1; o.frustumCulled = false; o.scale.set(.15, 1, .30); this.root.add(o); this.soles.push([o, this.bones['foot' + s]]); }
    this.show();
  }
  /** moves the bones instead of the clips of this figure, see foot/figure.ts */ mover: ((dt: number) => void) | null = null; clipOf(name: string) { const c = this.b.rig[this.p.body].clips.get(name); return c && this.fit(c); }
  /** A clip of body a or b for the skeleton of this person. */ fit(c: THREE.AnimationClip) { return this.long > 1 ? raise(c) : c; } /** how much further a step goes than in the clip */ readonly long: number;
  /** Soft dark spots under the shoes. */ readonly soles: [THREE.Mesh, THREE.Bone][] = [];
  /** false = the place draws its own */ set grounded(v: boolean) { this.off = !v; for (const [o] of this.soles) o.visible = v; }
  /** A mesh that bends with the skeleton. */
  private mesh(q: Part, mat: THREE.Material) { this.files.push(wearing(mat)); const s = new THREE.SkinnedMesh(q.geo, mat); s.bind(this.skel, m0.identity()); if (q.shapes && !q.level) { s.morphTargetInfluences = q.shapes.map(() => 0); this.morphs.push({ m: s, i: Object.fromEntries(q.shapes.map((k, i) => [k, i])) }); } s.frustumCulled = false; s.castShadow = s.receiveShadow = true; if (mat.alphaToCoverage) s.onBeforeRender = soften; this.root.add(s); (q.level ? this.far : this.near).push(s); if (q.kind === 'hair') this.hair.add(s); return s; }
  /** A stiff mesh on a bone. */
  private fix(n: string, mat: THREE.Material, bone: string, l: 0 | 1) { const g = this.b.geo.get(n); if (!g) return null; const o = new THREE.Mesh(g, mat); o.scale.setScalar(HALF); o.frustumCulled = false; o.receiveShadow = n !== 'lens'; this.bones[bone].add(o); (l ? this.far : this.near).push(o); return o; }
  private shape(k: string, v: number) { for (const { m, i } of this.morphs) if (k in i) m.morphTargetInfluences![i[k]] = v; }
  private show() {
    for (const o of this.near) o.visible = !this.level && !(this.under && this.hair.has(o)); for (const o of this.far) o.visible = !!this.level && !(this.under && this.hair.has(o)); const old = this.held; this.held = []; const { tier, pics } = this.b;
    if (!this.level && !this.gone && this.near.length) for (const n of [`h_${this.p.head}`, `o_${this.p.head}`, `b_${this.p.wear}`, `e_${this.p.wear}`, ...(INFO['b_' + this.p.wear]?.legs ? ['b_' + INFO['b_' + this.p.wear].legs] : []), 'iris', ...(this.p.weave ?? ['poplin', 'twill']).map(w => 'weave_' + w)]) for (const s of ['_c', '_n']) { const z = fileFor(n + s, tier, this.who, desk(), this.b.fine); if (z) this.held.push(pics.hold(n + s, z)); }
    for (const f of old) f();
  }
  private hair = new Set<THREE.Object3D>(); private under = false; /** a closed helmet is on: no lock comes through it */ set helmet(v: boolean) { this.under = v; this.show(); }
  /** 0 = all details, 1 = for a figure in the distance. */
  setLevel(l: 0 | 1) { if (l === this.level) return; this.level = l; this.show(); }
  private play(c: string, fade = .4) { if (c === this.clip) return; const clips = this.b.rig[this.p.body].clips, many = MORE[c]?.filter(k => clips.has(k)), g = clips.get(many?.length ? many[Math.floor(this.rnd() * many.length)] : c); if (!g) return; const a = this.fit(g); this.clip = c; const n = this.mixer.clipAction(a); n.reset(); n.time = c === 'handshake' || c === 'wave' ? 0 : this.rnd() * a.duration; this.lag = /^(dance|dj)/.test(c) ? Math.floor(this.rnd() * 4) : -1; n.setEffectiveWeight(1).setEffectiveTimeScale(c === 'walk' || this.lag >= 0 ? 1 : .94 + this.rnd() * .12).play(); if (this.act && this.act !== n) this.act.crossFadeTo(n, fade, false); this.act = n; }
  /** Plays a clip by its name, without a chair or a phone, until the next setPose. at = seconds to start from, speed for dances that follow a beat. */
  motion(name: string, fade = .3, at?: number, speed = 1) { for (const q of this.props) q.o.removeFromParent(); this.props = []; this.fixed = true; this.play(name, fade); if (at !== undefined && this.act) { this.act.time = at % this.act.getClip().duration; this.act.setEffectiveTimeScale(speed); } } private fixed = false;
  /** Puts a thing into a hand or on another bone. */
  hang(bone: string, o: THREE.Object3D) { this.bones[bone].add(o); return o; }
  setPose(p: Pose, chair = true) { this.pose = p; this.fixed = false; this.met = 0; const want = ({ phone: ['phone'], text: ['phone'], clipboard: ['clipboard', 'pen'], luggage: ['luggage'], sit: chair ? ['chair'] : [], bar: ['glass'], cup: ['finjan'], pour: ['pot', 'finjan'], photo: ['phone'] } as Partial<Record<Pose, string[]>>)[p] ?? []; for (const q of this.props) q.o.removeFromParent(); this.props = want.map(name => ({ name, o: this.hold(name, p) })); this.clipFor(); }
  /** Seconds since a greeting began. Below 0 = it is over, and an ordinary talk follows. */ private met = 0;
  /** Seconds behind the first dancer, whole bars. -1 = this clip has no beat */ private lag = -1;
  private clipFor() { if (this.fixed) return; const p: Pose = this.met < 0 ? 'talk' : this.pose; this.play(p === 'talk' || p === 'stand' || p === 'listen' ? (this.speaks ? 'talk' : p === 'talk' ? 'stand' : p) : p); }
  private hold(name: string, p: Pose) {
    const o = PROPS[name](), g = new THREE.Group(), b = this.p.body === 'a' ? 1 : .9; g.add(o);
    if (name === 'chair') { this.root.add(g); g.scale.setScalar(1 / (this.p.tall ?? 1)); return g; } if (name === 'luggage') { this.root.add(g); g.position.set(-.292 * b, 0, .02); g.scale.setScalar(b * .97); return g; }
    const left = name === 'clipboard' || name === 'pot', s = left ? -1 : 1; this.bones[left ? 'handL' : 'handR'].add(g); g.quaternion.setFromRotationMatrix(handFrame(this.p.body, left ? 'L' : 'R')); g.scale.setScalar(b);
    if (name === 'glass' || name === 'finjan' || name === 'pot') { o.position.set(s * .040, -.085, name === 'pot' ? .02 : 0); o.rotation.x = s * Math.PI / 2; if (name === 'pot') { o.rotation.set(-Math.PI / 2 - .35, 0, 0); o.position.set(-.075, -.10, .03); } } else if (name === 'phone') { o.position.set(s * .030, -.082, .008); o.rotation.set(p === 'phone' ? -.35 : -.5, p === 'phone' ? Math.PI : 0, 0); } else if (name === 'pen') { o.position.set(.028, -.082, .045); o.rotation.set(1.05, 0, .55); } else { o.position.set(-.024, -.115, .04); o.rotation.set(1.25, Math.PI, 0); }
    return g;
  }
  /** World place of the eyes, in the space of the parent. */
  eyeAt(o: THREE.Vector3) { return this.bones.head.getWorldPosition(o).add(v0.set(0, UP[this.p.body], 0)); }
  update(dt: number, still = false) {
    this.t += dt; if (!this.fixed && this.met >= 0 && (this.pose === 'wave' || this.pose === 'handshake') && (this.met += dt) > (this.act?.getClip().duration ?? 0) - .45) { this.met = -1; this.clipFor(); } if (this.speaks !== this.spoke) { this.spoke = this.speaks; this.clipFor(); } for (const [o, q] of this.base) o.quaternion.copy(q); if (this.lag >= 0 && this.act) this.act.time = (beat.t + this.lag + 99 * this.act.getClip().duration - dt) % this.act.getClip().duration; if (this.mover) this.mover(dt); else { const l = this.idle ??= new Idle(this.bones, this.root, this.rnd); l.before(); this.mixer.update(dt); l.after(dt, !still && !this.fixed && this.pose === 'stand' && !this.speaks && this.free); } this.stamp(); for (const [o, q] of this.base) q.copy(o.quaternion); if (still) return;
    // look at the target with neck, head and eyes
    let y = 0, p = 0; if (this.looks) { this.root.updateWorldMatrix(true, false); this.bones.head.getWorldPosition(v0); const s = v0.y + .07; v0.copy(this.look).sub(v0); const up = this.look.y - s; const a = this.root.getWorldQuaternion(q0).invert(); v0.y = 0; v0.applyQuaternion(a); const d = Math.hypot(v0.x, v0.z); y = Math.atan2(v0.x, v0.z); p = -Math.atan2(up, Math.max(.3, d)); if (Math.abs(y) > 2.2) y = p = 0; else { this.bones.head.updateWorldMatrix(true, false); C.set(0, 0, 1).applyQuaternion(this.bones.head.getWorldQuaternion(q1)).applyQuaternion(a); y -= Math.atan2(C.x, C.z) * .9; p += Math.asin(clamp(C.y, -1, 1)) * .9; } }
    { const i = this.idle, g = i && !this.mover ? i.glance : 0; if (i && g > .001 && this.free !== false) { y += (i.aside - y) * g; p *= 1 - g * .6; } }
    // a recorded head may lean, but not more than five degrees
    { const a = this.root.getWorldQuaternion(q0).invert(); this.bones.head.updateWorldMatrix(true, false); C.set(1, 0, 0).applyQuaternion(this.bones.head.getWorldQuaternion(q1)).applyQuaternion(a); const roll = Math.asin(clamp(C.y, -1, 1)), over = roll - clamp(roll, -.07, .07); if (over && this.pose !== 'phone') { this.bones.neck.quaternion.premultiply(q2.setFromAxisAngle(FRONT, -over * .5)); this.bones.head.quaternion.premultiply(q2.setFromAxisAngle(FRONT, -over * .5)); } }
    const f = (FREE[this.pose] ?? 0); const wy = clamp(y, -1.25, 1.25) * f, wp = clamp(p * .75, -.24, .24) * f; this.yaw = ease(this.yaw, wy, 4.5, dt); this.pitch = ease(this.pitch, wp, 4.5, dt);
    const S0 = this.speech ??= new Speech(this.rnd); S0.step(dt, this.speaks, this.hears, HANDS.has(this.pose)); if (Math.abs(S0.hand) > .01) this.beatHand(S0);
    this.turn('neck', this.yaw * .42, this.pitch * .4 + S0.nod * .5); this.turn('head', this.yaw * .52 + S0.aside * .55, this.pitch * .55 + (this.speaks ? Math.sin(this.t * 2.3) * .02 : 0) + S0.nod);
    const D = this.dart; if ((D[0] -= dt) < 0) { D[0] = .5 + this.rnd() * 2.2; D[1] = (this.rnd() - .5) * (this.rnd() < .2 ? .5 : .1); D[2] = (this.rnd() - .5) * .08; }
    let ey = 0, ep = 0; if (this.looks && f > .2 && y && (this.idle?.glance ?? 0) < .4) { this.bones.head.updateWorldMatrix(true, false); this.bones.head.worldToLocal(v0.copy(this.look)); v0.y -= UP[this.p.body]; v0.z -= .08; ey = Math.atan2(v0.x, Math.max(.05, v0.z)); ep = -Math.atan2(v0.y, Math.max(.3, Math.hypot(v0.x, v0.z))); }
    this.eyeY = ease(this.eyeY, clamp(ey + D[1] + this.gaze + S0.aside * .5, -.38, .38), 28, dt); this.eyeP = ease(this.eyeP, clamp(ep + D[2] + (this.pose === 'text' ? .28 : 0), -.2, .32), 28, dt); for (const n of ['eyeL', 'eyeR']) this.bones[n].quaternion.setFromEuler(e0.set(this.eyeP, this.eyeY, 0));
    this.grab('L', dt); this.grab('R', dt); (this.cloth ??= new Cloth(this.root)).step(dt, still_.on);
    // blink, mouth, brows
    this.blinkAt -= dt; if (this.blinkAt < -.17) this.blinkAt = this.rnd() < .12 ? .12 : 1.6 + this.rnd() * 3.8; const u = this.blinkAt < 0 ? 1 - Math.abs(-this.blinkAt / .085 - 1) : 0, lid = clamp(u * 1.3, 0, 1); for (const k of ['blinkL', 'blinkR']) this.shape(k, Math.max(lid, clamp(.09 + this.eyeP * 1.1, .04, .4)));
    const S = this.speech!; for (const [k, v] of S.mouth) this.shape(k, v); this.shape('jaw', this.pose === 'cheer' ? .3 : S.jaw);
    this.smile = ease(this.smile, this.pose === 'cheer' ? .8 : this.pose === 'wave' || this.pose === 'handshake' ? .6 : this.speaks ? (this.p.smile ?? .16) * .8 + .06 * S.warm : this.p.smile ?? (this.b.fine ? .6 : .16), 6, dt); this.brow = ease(this.brow, this.pose === 'cheer' ? .7 : S.brow, 14, dt); this.shape('smile', this.smile); this.shape('brow', this.brow);
  }
  /** The spots follow the feet and fade when a foot leaves the ground. */
  private stamp() { if (!this.soles.length) return; this.root.updateWorldMatrix(true, true); m1.copy(this.root.matrixWorld).invert(); for (const [o, b] of this.soles) { b.getWorldPosition(v0).applyMatrix4(m1); const up = clamp((v0.y - .09) * 6, 0, 1); b.getWorldQuaternion(q1).premultiply(q0.setFromRotationMatrix(m1)); C.set(0, 0, 1).applyQuaternion(q1); o.rotation.y = Math.atan2(C.x, C.z); const h = Math.hypot(C.x, C.z) || 1; o.position.set(v0.x + C.x / h * .06, .006, v0.z + C.z / h * .06); o.visible = up < .95 && !this.off; } }
  private off = false; /** weight, breath and looks of somebody who waits */ private idle: Idle | null = null;
  private spoke = false;
  private grips: Partial<Record<'L' | 'R', { g: Grip; k: number; want: number }>> = {};
  /** Moves a hand to a place and keeps it there. null lets it go. */
  reach(side: 'L' | 'R', g: Grip | null) { const o = this.grips[side]; if (g) this.grips[side] = { g, k: o?.k ?? 0, want: 1 }; else if (o) o.want = 0; }
  /** Two bones and a wrist: the elbow stays on its side, the hand turns as the grip says. */
  private grab(side: 'L' | 'R', dt: number) {
    const o = this.grips[side]; if (!o) return; o.k = o.want > o.k ? Math.min(1, o.k + dt * 1.25) : Math.max(0, o.k - dt * 1.4); if (!o.k) { delete this.grips[side]; return; } const u = o.k * o.k * (3 - 2 * o.k), { ['arm' + side]: a, ['fore' + side]: f, ['twist' + side]: t, ['hand' + side]: h } = this.bones;
    this.root.updateWorldMatrix(true, true); a.getWorldPosition(A); f.getWorldPosition(B); h.getWorldPosition(C); D3.copy(C).lerp(o.g.to, u); if (u < 1) D3.y += Math.sin(u * Math.PI) * .05; const l1 = A.distanceTo(B), l2 = B.distanceTo(C); E3.copy(D3).sub(A); let d = E3.length(); E3.divideScalar(d); d = Math.min(d, (l1 + l2) * .995); D3.copy(A).addScaledVector(E3, d);
    // elbow: on the circle around the line from shoulder to hand, down and a little outside
    H3.set(side === 'L' ? .55 : -.55, -1, -.25).applyQuaternion(this.root.getWorldQuaternion(q0)); H3.addScaledVector(E3, -H3.dot(E3)).normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), r = Math.sqrt(Math.max(0, l1 * l1 - x * x)), el = A.clone().addScaledVector(E3, x).addScaledVector(H3, r); q3.setFromUnitVectors(B.clone().sub(A).normalize(), el.clone().sub(A).normalize()); a.getWorldQuaternion(q1).premultiply(q3); a.quaternion.copy(a.parent!.getWorldQuaternion(q2).invert().multiply(q1));
    a.updateWorldMatrix(false, true); h.getWorldPosition(C); f.getWorldPosition(B); q3.setFromUnitVectors(C.sub(B).normalize(), D3.clone().sub(B).normalize()); f.getWorldQuaternion(q1).premultiply(q3); f.quaternion.copy(f.parent!.getWorldQuaternion(q2).invert().multiply(q1)); f.updateWorldMatrix(false, true);
    // wrist: the forearm bone takes a part of the roll, so the skin does not wring
    const F = handFrame(this.p.body, side), rest = frameOf(new THREE.Vector3().setFromMatrixColumn(F, 1).negate(), new THREE.Vector3().setFromMatrixColumn(F, 0).multiplyScalar(side === 'L' ? -1 : 1), m0).invert(), want = q3.setFromRotationMatrix(frameOf(o.g.fingers, o.g.palm, m1).multiply(rest)).clone(); t.quaternion.identity(); t.updateWorldMatrix(false, true); const loc = t.getWorldQuaternion(q1).invert().multiply(want), ax = h.position.clone().normalize(), p = ax.dot(v0.set(loc.x, loc.y, loc.z)), roll = 2 * Math.atan2(p, loc.w), rr = Math.atan2(Math.sin(roll), Math.cos(roll)); t.quaternion.setFromAxisAngle(ax, rr * .6 * u); h.quaternion.slerp(q2.copy(t.quaternion).invert().multiply(loc), u);
  }
  private speech: Speech | null = null; /** loose cloth, when the model has bones for it */ private cloth: Cloth | null = null;
  /** The hand comes down with the syllable, on top of the recorded gesture. A hand that holds something stays. */
  private beatHand(S: Speech) { for (const s of ['L', 'R'] as const) { if (this.grips[s]) continue; const a = S.hand * (S.left === (s === 'L') ? .30 : .11); for (const [n, k] of [['arm', .25], ['fore', 1], ['hand', .6]] as const) this.bones[n + s].quaternion.premultiply(q0.setFromAxisAngle(SIDE, -a * k)); } }
  private turn(b: string, y: number, p: number) { this.bones[b].quaternion.premultiply(q0.setFromEuler(e0.set(p, y, 0))); }
  dispose() { this.gone = true; for (const q of [...this.held, ...this.files]) q(); this.held = []; this.files = []; this.root.removeFromParent(); this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root); this.skel.dispose(); }
}
/** Place between the eyes of a figure at rest. */
/** middle and radius of the ball of the left eye, cm */ const BALL: Record<Body, readonly [number, number, number, number]> = { a: [3.094, 163.6, 8.6, 1.75], b: [2.832, 152.2, 7.9, 1.47] };
const SEAT: Record<Body, THREE.Vector3> = { a: new THREE.Vector3(0, 1.636, .086), b: new THREE.Vector3(0, 1.522, .079) }; /** height of the eyes above the joint of the head */ const UP: Record<Body, number> = { a: .064, b: .064 };
function rest(r: Rig, i: number) { const o = new THREE.Vector3(); for (; i >= 0; i = r.parent[i]) o.add(r.at[i]); return o; }

// ---- the scene ---------------------------------------------------------------------------------------------------
interface Placed { f: Figure; m: CastMember; r: number; a: number; turn: number }
/** Tone curve of the game (ACES, as in three.js) and sRGB, for a picture that never goes to the screen. */
function develop(c: number[]) { const v = c.map(q => q / .6), a = [.59719 * v[0] + .35458 * v[1] + .04823 * v[2], .076 * v[0] + .90834 * v[1] + .01566 * v[2], .0284 * v[0] + .13383 * v[1] + .83777 * v[2]].map(q => (q * (q + .0245786) - .000090537) / (q * (.983729 * q + .432951) + .238081)); return [1.60475 * a[0] - .53108 * a[1] - .07367 * a[2], -.10208 * a[0] + 1.10813 * a[1] - .00605 * a[2], -.00327 * a[0] - .07276 * a[1] + 1.07602 * a[2]].map(q => { q = clamp(q, 0, 1); return 255 * (q < .0031308 ? 12.92 * q : 1.055 * q ** (1 / 2.4) - .055); }); }
/** Two pictures, before black and before white, give the colour and the coverage of every hair. */
function picture(r: THREE.WebGLRenderer, f: Figure, S: number, /** the clothes from the neck to the hip, not the face */ wear = false) {
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(17, 1, .1, 10), key = new THREE.DirectionalLight(0xfff0e0, 2.7), back = new THREE.DirectionalLight(0xe8f0ff, 1.6), h = f.height; key.position.set(-1.1, 1.3, 2); back.position.set(1.4, 1.2, -1.6); s.add(f.root, key, back, new THREE.HemisphereLight(0xe6edf2, 0x9a8a78, 1.7)); f.root.rotation.y = .32; f.looks = true; f.free = false; f.grounded = false; cam.position.set(0, h + .02, 1.62); f.look.copy(cam.position); for (let i = 0; i < 60; i++) f.update(1 / 30); f.eyeAt(B); if (wear) { cam.position.set(0, h * .74, 2.6); cam.lookAt(0, h * .695, 0); } else cam.lookAt(B.x * .8, B.y - .045, 0);
  const t = new THREE.WebGLRenderTarget(S, S, { type: THREE.HalfFloatType, samples: 4 }), was = r.getRenderTarget(), auto = r.autoClear, tm = r.toneMapping, k = lamp.uKey.value.clone(), rim = lamp.uRim.value.clone(), half = new Uint16Array(S * S * 4), px = [0, 1].map(() => new Float32Array(S * S * 4)); lamp.uKey.value.set(0); lamp.uRim.value.setRGB(.10, .10, .10); r.autoClear = true; r.toneMapping = THREE.NoToneMapping;
  try { for (const i of [0, 1]) { s.background = new THREE.Color(i, i, i); r.setRenderTarget(t); r.render(s, cam); r.readRenderTargetPixels(t, 0, 0, S, S, half); for (let j = 0; j < half.length; j++) px[i][j] = THREE.DataUtils.fromHalfFloat(half[j]); } } finally { r.setRenderTarget(was); r.autoClear = auto; r.toneMapping = tm; lamp.uKey.value.copy(k); lamp.uRim.value.copy(rim); t.dispose(); s.remove(f.root); }
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, out = g.createImageData(S, S), [K, W] = px; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = ((S - 1 - y) * S + x) * 4, o = (y * S + x) * 4, a = clamp(1 - (W[i] - K[i] + W[i + 1] - K[i + 1] + W[i + 2] - K[i + 2]) / 3, 0, 1), d = a > .004 ? develop([K[i] / a, K[i + 1] / a, K[i + 2] / a]) : [0, 0, 0]; out.data[o] = d[0]; out.data[o + 1] = d[1]; out.data[o + 2] = d[2]; out.data[o + 3] = a * 255; } g.putImageData(out, 0, 0); return c;
}
export class Cast {
  private bank: Bank | null = null; private list: Placed[] = []; private loose: Figure[] = []; private at = { x: 0, y: 0, z: 0, h: 0 }; private t = 0; private other: Who | null = null; private lastSpoke: Who | null = null; private eye: V = [0, 0, 0]; private key = '';
  constructor(readonly parent: THREE.Object3D, readonly place: (x: number, y: number, z: number, out: THREE.Vector3) => void) {}
  async load() { this.bank = await (bank ??= Bank.open().catch(e => { bank = null; throw e; })); }
  set(members: CastMember[], spot: { x: number; y: number; z: number; h: number }, look: Look) {
    if (!this.bank) return; const key = JSON.stringify([members, spot]), same = key === this.key; if (!same) this.clear(); this.key = key; this.at = { ...spot };
    if (same) { this.list = this.list.map(q => { if (q.m.who !== 'hero') return q; const n = this.add(q.m, look); void n.f.ready.then(() => q.f.dispose()); return n; }); return; } this.list = members.map(m => this.add(m, look)); this.update(0, null, 0); this.bank.sweep();
  }
  private add(m: CastMember, look: Look): Placed { const p = whoIs(m, look, this.room), f = new Figure(this.bank!, m.who, p, (m.seed ?? 0) * 3 + m.who.length * 11 + (m.who.charCodeAt(0) || 1)); f.setPose(m.pose, !this.seats); f.grounded = !this.seats; this.parent.add(f.root); return { f, m, r: m.right, a: m.ahead, turn: m.turn * Math.PI / 180 }; }
  /** Adds clips from another file to the skeletons, see src/render/outings/clips.ts. */
  addClips(c: Record<Body, Map<string, THREE.AnimationClip>>) { if (this.bank) for (const b of ['a', 'b'] as const) for (const [k, v] of c[b]) this.bank.rig[b].clips.set(k, v); }
  /** All who stand here have their head and body, and the large pictures are there. */
  async ready() { await Promise.all([...this.list.map(q => q.f), ...this.loose].map(f => f.ready)); while (this.bank?.pics.busy) await new Promise(f => setTimeout(f, 60)); }
  /** Name of the room, for people who work there. */ get room() { return room.value ?? undefined; } set room(v: string | undefined) { room.set(v ?? null); }
  /** The renderer of the game takes portraits between two frames. */ studio(r: THREE.WebGLRenderer) { openStudio(k => { const l = JSON.parse(k) as Look & { part?: 'wear' }; return this.portrait(r, fromLook(l), 320, !!l.part).then(c => c?.toDataURL('image/webp', .9) ?? null); }); }
  /** Head and shoulders of a person on a clear ground, with the light of a photo studio. */
  async portrait(r: THREE.WebGLRenderer, p: Person, size = 320, wear = false): Promise<HTMLCanvasElement | null> { const b = this.bank; if (!b) return null; const f = new Figure(b, 'extra', p, 5); try { await f.ready; while (b.pics.busy) await new Promise(q => setTimeout(q, 40)); return b === this.bank ? picture(r, f, size, wear) : null; } finally { f.dispose(); b.pics.sweep(); } }
  /** A single person outside a scene. The caller moves it, calls update() and dispose() of the figure. */
  person(p: Person, seed = 1, who: Who | 'extra' = 'extra'): Figure { if (!this.bank) throw new Error('load() first'); const f = new Figure(this.bank, who, p, seed); this.parent.add(f.root); return f; }
  /** The light on faces at night, in render space. */
  /** Lamplight of the street on somebody who walks there: from over the shoulder of the camera, so that a face stays readable. dark = 0 by day, 1 at night. */
  street(eye: THREE.Vector3, at: THREE.Vector3, dark: number) { const x = eye.x - at.x, z = eye.z - at.z, n = Math.hypot(x, z) || 1; lamp.uKeyDir.value.set(x / n * .8 - z / n * .4, .62, z / n * .8 + x / n * .4).normalize(); lamp.uKey.value.setRGB(1, .86, .70).multiplyScalar(dark * LAMP * .85); lamp.uRim.value.setRGB(1, .93, .84).multiplyScalar(dark * .05); }
  faces(dir: THREE.Vector3, colour: THREE.Color) { lamp.uKeyDir.value.copy(dir).normalize(); lamp.uKey.value.copy(colour); }
  pose(who: Who, pose: Pose) { for (const q of this.list) if (q.m.who === who) q.f.setPose(pose, !this.seats); }
  /** A person takes another place and pose, for example sits down. */ go(who: Who, right: number, ahead: number, turn: number, pose: Pose) { for (const q of this.list) if (q.m.who === who) { q.m = { ...q.m, right, ahead, turn, pose }; q.r = right; q.a = ahead; q.turn = turn * Math.PI / 180; q.f.setPose(pose, !this.seats); } }
  /** One person alone on the screen: the best model and pictures on every device. Set it before set(). */ get fine() { return !!this.bank?.fine; } set fine(v: boolean) { if (this.bank) this.bank.fine = v; }
  /** true = the place has real seats, so nobody brings a chair */ seats = false;
  /** Tells the people where the camera is, in map coordinates. */ watch(eye: V) { this.eye = eye; }
  /** A hand of a person goes to a place, in render space. null lets it go. */ reach(who: Who, side: 'L' | 'R', g: Grip | null) { for (const q of this.list) if (q.m.who === who) q.f.reach(side, g); }
  private stares = new Map<string, THREE.Vector3>(); /** A person looks at a place, in render space, for example into a lens. null = at people again. */ stare(who: Who, at: THREE.Vector3 | null) { if (at) this.stares.set(who, at); else this.stares.delete(who); }
  /** Place between the eyes of a person, in render space. */ head(who: Who, out: THREE.Vector3) { const q = this.list.find(k => k.m.who === who); if (!q) return false; q.f.eyeAt(out); return true; }
  /** A person for the character screen. update() of this class moves it. */
  figure(look: Look): THREE.Object3D { if (!this.bank) throw new Error('load() first'); const f = new Figure(this.bank, 'hero', fromLook(look), 5); this.loose.push(f); f.root.userData.dispose = () => { f.dispose(); this.loose = this.loose.filter(q => q !== f); }; return f.root; }
  /** Map place of a point beside the spot. */
  private map(r: number, a: number, z: number): V { const { x, y, z: g, h } = this.at, c = Math.cos(h), s = Math.sin(h); return [x + c * a + s * r, y + s * a - c * r, g + z]; }
  private night = 0;
  update(dt: number, speaking: Who | null, night: number) {
    this.t += dt; this.night = night; if (speaking && speaking !== this.lastSpoke) { this.other = this.lastSpoke; this.lastSpoke = speaking; } const main = this.list.filter(q => q.m.who !== 'extra'), talker = main.find(q => q.m.who === speaking);
    for (const q of this.list) {
      let a = q.a, r = q.r, t = q.turn; if (q.m.pose === 'walk') { const u = (this.t * 1.3 + 6) % 36, d = (u < 18 ? u : 36 - u) - 6; a += Math.cos(t) * d; r -= Math.sin(t) * d; t += Math.PI * (u < 1.4 ? 1 - u / 1.4 : u < 18 ? 0 : u < 19.4 ? (u - 18) / 1.4 : 1); }
      const p = this.map(r, a, 0), o = q.f.root; this.place(p[0], p[1], p[2], o.position); o.rotation.y = this.at.h + t + Math.PI / 2; const far = Math.hypot(p[0] - this.eye[0], p[1] - this.eye[1]); q.f.setLevel(q.m.who === 'extra' && far > 4.5 ? 1 : 0);
      // the speaker looks at the one who spoke before, all others at the speaker
      const to = q === talker ? main.find(k => k !== q && k.m.who === this.other) ?? main.find(k => k !== q) : q.m.who === 'extra' ? undefined : talker ?? main.find(k => k !== q); q.f.speaks = q === talker; q.f.hears = !!talker && q !== talker && q.m.who !== 'extra'; q.f.looks = !!to || (main.length === 1 && q === main[0]); if (to) to.f.eyeAt(q.f.look); else if (q.f.looks) { this.place(this.eye[0], this.eye[1], this.eye[2], q.f.look); }
      const g = this.stares.get(q.m.who); q.f.free = !g; if (g) { q.f.looks = true; q.f.look.copy(g); } q.f.update(dt);
    }
    for (const f of this.loose) f.update(dt); const c = this.at, dx = this.eye[0] - c.x, dy = this.eye[1] - c.y, n = Math.hypot(dx, dy) || 1; lamp.uKeyDir.value.set(dx / n * .7 - dy / n * .35, .5, -(dy / n) * .7 - dx / n * .35).normalize(); lamp.uKey.value.setRGB(1, .86, .70).multiplyScalar(this.seats ? .55 : .2 + night * (LAMP - .2)); lamp.uRim.value.setRGB(1, .93, .84).multiplyScalar(this.seats ? .16 : .02 + night * .05);
  }
  /** Eye and aim of the camera. It stays over the pavement or the road and never goes to the side of the buildings, which is on the right. */
  shot(kind: 'wide' | 'two' | 'close', who?: Who): { eye: V; aim: V } {
    const main = this.list.filter(q => q.m.who !== 'extra'), me = main.find(q => q.m.who === who) ?? main[0]; let e: V, aim: V;
    const block = (r: number, a: number, r2: number, a2: number, skip?: Placed) => { let c = 0; for (const q of this.list) { if (q === skip) continue; const dr = r2 - r, da = a2 - a, l = dr * dr + da * da, u = clamp(((q.r - r) * dr + (q.a - a) * da) / l, 0, 1), d = Math.hypot(q.r - r - dr * u, q.a - a - da * u); c += Math.max(0, .42 - d) * 9 + Math.max(0, .7 - Math.hypot(q.r - r, q.a - a)) * 8; } return c; };
    const side = (r: number) => Math.max(0, r - 1.1) * 9 + Math.max(0, -r - 2.7) * 6;
    if (!me) { e = this.map(-1.5, -5, 1.6); aim = this.map(0, 0, 1.2); }
    else if (kind === 'wide') {
      const cr = main.reduce((s, q) => s + q.r, 0) / main.length, ca = main.reduce((s, q) => s + q.a, 0) / main.length, ext = Math.max(...main.map(q => Math.hypot(q.r - cr, q.a - ca))), D = 3.9 + ext * 1.5; let best = 1e9, br = 0, ba = 0;
      for (const s of [-1, 1]) for (const g of [.42, .28, .6, .14]) { const r = cr - Math.sin(g) * D, a = ca + s * Math.cos(g) * D, c = side(r) + main.reduce((k, q) => k + block(r, a, q.r, q.a, q), 0) + Math.abs(g - .42) + (s > 0 ? .3 : 0); if (c < best) { best = c; br = r; ba = a; } } e = this.map(br, ba, 1.55); aim = this.map(cr, ca, 1.12);
    } else {
      const z = me.m.pose === 'sit' ? 1.19 : me.f.height, close = kind === 'close', solo = main.length === 1; let best = 1e9, br = 0, ba = 0;
      for (const k of close ? [1, .85, .72] : [1, .85]) for (const s of [1, -1]) for (const g of close ? [.5, .7, .32, .95] : [.42, .3, .6, .85]) { const D = (close ? 1.75 : solo ? 4.4 : 2.9) * k, t = me.turn + s * g, r = me.r - Math.sin(t) * D, a = me.a + Math.cos(t) * D, c = side(r) + block(r, a, me.r, me.a, me) * (close ? 1 : .5) + Math.abs(g - .5) + (1 - k) * 2; if (c < best) { best = c; br = r; ba = a; } }
      e = this.map(br, ba, z + (close ? .02 : -.05)); aim = this.map(me.r - Math.sin(me.turn) * .05, me.a + Math.cos(me.turn) * .05, close ? z - .13 : solo ? .92 : z - .36);
    }
    this.eye = e; return { eye: e, aim };
  }
  clear() { for (const q of this.list) q.f.dispose(); this.list = []; this.stares.clear(); this.key = ''; this.other = this.lastSpoke = null; }
  dispose() { openStudio(null); this.clear(); for (const f of this.loose) f.dispose(); this.loose = []; dropMaterials(); spot?.[1].map?.dispose(); spot = null; for (const g of boxes.values()) g.dispose(); boxes.clear(); this.bank?.dispose(); this.bank = null; bank = null; }
  /** For tests: triangles and draw calls of what stands in the scene. */
  count() { let tris = 0, calls = 0; for (const q of [...this.list.map(k => k.f), ...this.loose]) q.root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && m.visible) { calls++; tris += (m.geometry.index?.count ?? 0) / 3; } }); return { tris, calls, people: this.list.length + this.loose.length, night: this.night }; }
}
const LAMP = 1.1;
