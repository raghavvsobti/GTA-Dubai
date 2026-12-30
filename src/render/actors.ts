import { nearShade } from './nearShade';
import { skylineRows } from '../core/towers';
import { posterMesh } from './posters';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAMP_UP } from '../core/tile';
import { light, signalPost } from '../core/signals';
import type { Agent, Traffic } from '../core/traffic';
import type { Tile } from '../core/types';
import type { Library, PropKey } from './library';
import { type Mover, Fleet, U_FEET, U_MOVE, U_PARK } from './fleet';
import type { Scene3 } from './scene';
import { sent } from './send';
import { Lawn } from './lawn';
import { Rubble } from './rubble';
import { Contact } from './contact';
import { Mounds } from './mounds';
import { Tracks } from './tracks';
import { Camels } from './camels';
import { Strollers } from '../core/strollers';
import { areaOf } from '../core/areas';
import { GROUND, groundOf } from '../core/ground';
import { Glare } from './glare';
import { Halo } from './halo';
import { makeRoom } from './room';
import { Tables } from './tables';
import { Crowd, type Walker } from './models/peds';
import { LimitSigns } from './limitSigns';
import { GarageLook } from './garage';
import { Gantries } from './gantries';
import { PlotLook } from './plots';
import { Roadside } from './roadside';
import { AdBoards } from './boardsAds';
import { Salik } from './salik';
import { Sights } from './sights';
import { Street } from './street';
import { Transit } from './transit';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
/** Where people look: at your face when you are on foot, a few of them at your car. */
const you = (t: Traffic, x: number, y: number) => t.eye ? { x: t.eye.x, y: t.eye.y, z: t.guests.body.z + 1.6 } : { x, y, z: NaN };
const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number, cast: boolean) => { const o = new THREE.InstancedMesh(g, m, n); o.count = 0; o.frustumCulled = false; o.castShadow = cast; o.receiveShadow = cast; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return o; };

type Folk = Parameters<Crowd['update']>[0][number];
/** Moving things and street furniture, drawn with instancing. Positions come from the simulation, never from here. */
export class Actors {
  readonly crowd = new Crowd(); /** people in the covered lanes of the souks */ private strolls = new Strollers();
  private group = new THREE.Group(); private peds: THREE.InstancedMesh[] = []; private props = new Map<PropKey, { near: THREE.InstancedMesh; far: THREE.InstancedMesh }>(); private sig!: THREE.InstancedMesh; private sigState!: THREE.InstancedBufferAttribute; private sigs: { x: number; y: number; z: number; h: number; c: any; phase: number }[] = [];
  private dirty = true; private wasFeet = 0; private px = 1e9; private py = 0; private skyline: THREE.InstancedMesh | null = null; private skyData: number[][] = []; private signs = new Map<string, THREE.Group>();
  /** plants, bays and furniture */ readonly street: Street; /** every vehicle, moving or parked */ readonly fleet: Fleet; readonly lawn: Lawn; readonly rubble: Rubble; readonly contact: Contact; readonly mounds: Mounds; /** direction boards */ readonly guides: Gantries;
  /** speed limit boards */ readonly limits: LimitSigns;
  /** toll gates */ readonly salik: Salik; /** billboards */ readonly ads: AdBoards; /** landmarks and other places with their own model */ readonly sights: Sights; /** car parks to drive into */ readonly parks: GarageLook; /** metro, tram and monorail */ readonly transit: Transit; /** guard rails and masts of the motorways */ readonly roadside: Roadside; /** fences and tyre tracks on bare plots */ readonly plots: PlotLook;
  /** cars and people of a running caper, drawn like the others */ extra: { cars: Mover[]; folk: Walker[] } | null = null; /** the same of the police, see render/police/look.ts */ police: { cars: Mover[]; folk: Walker[] } | null = null; private movers: Mover[] = [];
  private all(tr: Traffic | null): Mover[] { const a = tr?.agents ?? [], b = this.extra?.cars, c = this.police?.cars; if (!b?.length && !c?.length) return a; const o = this.movers; o.length = 0; for (const q of a) o.push(q); if (b) for (const q of b) o.push(q); if (c) for (const q of c) o.push(q); return o; }
  private camels: Camels;
  /** Seen from a deck far above, the street is hidden and only towers, landmarks and trees are left. Nothing else is moved or drawn. */
  private mine: THREE.Object3D[] = []; private put: THREE.Object3D[] | null = null; private news = true;
  get aloft() { return !!this.put; } /** what may stand behind a tower */ get tall(): THREE.Object3D[] { return this.skyline ? [this.sights.group, this.skyline] : [this.sights.group]; }
  set aloft(on: boolean) {
    if (on === !!this.put) return; if (!on) { for (const o of this.put!) o.visible = true; this.put = null; this.dirty = true; return; }
    this.put = []; for (const o of [...this.mine, ...this.group.children]) if (o.visible && o !== this.group && (!this.street.ready || o !== this.street.group) && o !== this.sights.group && o !== this.skyline) { o.visible = false; this.put.push(o); }
  }
  constructor(private s: Scene3, private lib: Library, private seed = 1) { const before = new Set(s.scene.children); this.street = new Street(s); this.tables = new Tables(s); this.glare = new Glare(s); this.halo = new Halo(s); this.plots = new PlotLook(s); this.fleet = new Fleet(s); this.lawn = new Lawn(s); this.rubble = new Rubble(s); this.contact = new Contact(s); this.mounds = new Mounds(s); new Tracks(s); this.camels = new Camels(s); this.guides = new Gantries(s, () => this.street.names, () => this.salik['sites']); this.limits = new LimitSigns(s); this.salik = new Salik(s); this.ads = new AdBoards(s); this.sights = new Sights(s); this.parks = new GarageLook(s); this.transit = new Transit(s); this.roadside = new Roadside(s); this.group.add(this.sights.group); s.scene.add(this.group); s.onTile.push(() => { this.dirty = this.news = true; }); s.onDrop.push(k => { this.dirty = this.news = true; void k; }); s.onRebase.push(() => { this.dirty = true; this.sky(); }); this.build(); this.mine = s.scene.children.filter(o => !before.has(o) && !(o as THREE.Light).isLight); }

  setLibrary(l: Library) { if (l.source === 'glb') void this.fleet.load().catch(e => console.warn('vehicles not used', e)); if (l.source === 'glb') this.crowd.use(this.s.renderer, this.s.tier.name === 'low', './', this.s.tier.name === 'high' || this.s.tier.name === 'ultra'); if (l.source === 'glb') void this.street.load('./').then(() => { this.dirty = true; }, e => console.warn('street models not used', e)); if (l.source === 'glb') void this.roadside.load('./').catch(e => console.warn('rails not drawn', e)); this.group.clear(); this.props.clear(); this.peds = []; this.lib = l; this.group.add(this.crowd.group); /* working clothes beside building sites */ this.crowd.area = (x, y) => [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]].some(([a, b]) => groundOf(this.s.world.tiles, x + a, y + b) === GROUND.construction) ? 'works' : areaOf(x, y); this.build(); this.dirty = true; if (this.skyline) this.group.add(this.skyline); this.group.add(this.sights.group); for (const g of this.signs.values()) this.group.add(g); if (this.put) { this.aloft = false; this.aloft = true; } }
  private build() {
    const L = this.lib;
    this.peds = L.peds.map(g => { const c = g.clone(); c.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(48), 1)); const o = inst(c, L.pedMat, 48, true); this.group.add(o); return o; });
    const cap = this.s.tier.props; for (const k of ['palm', 'lamp', 'lampShort', 'busStop'] as PropKey[]) { const g = L.props[k], st = (q: THREE.BufferGeometry, n: number) => { const c = q.clone(); c.setAttribute('aState', new THREE.InstancedBufferAttribute(new Float32Array(n), 1)); return c; }, a = nearShade(inst(st(g.near, cap), L.propMat, cap, true)), b = inst(st(g.far, cap * 4), L.propMat, cap * 4, false); this.group.add(a, b); this.props.set(k, { near: a, far: b }); if (k === 'busStop' && this.s.tier.name !== 'low') { this.posters = posterMesh(cap); this.posters.instanceMatrix = a.instanceMatrix; this.group.add(this.posters); } }
    const g = L.props.signal.near.clone(); this.sigState = new THREE.InstancedBufferAttribute(new Float32Array(160), 1); this.sigState.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aState', this.sigState); this.sig = nearShade(inst(g, L.propMat, 160, true)); this.group.add(this.sig);
  }
  setSkyline(all: number[][], mat: THREE.Material) { const rows = skylineRows(all); this.skyData = rows; const g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0); this.skyline = inst(g, mat, rows.length, false); this.group.add(this.skyline); this.sky(); }
  /** Towers outside the loaded tiles, as boxes, so the skyline never ends at the streaming edge. */
  private sky() { const o = this.skyline; if (!o) return; let n = 0; const W = this.s.world.tiles; for (const [x, y, l, w, a, h, sd] of this.skyData) { if (W.has(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`)) continue; Q.setFromEuler(E.set(0, a / 100, 0)); M.compose(this.s.p(x, y, -2, V), Q, new THREE.Vector3(l, h + 2, w)); o.setMatrixAt(n, M); o.setColorAt(n, C.setHSL(.08 + (sd % 7) * .07, .12, .34 + (sd % 13) * .02)); n++; } o.count = n; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }

  private mat(x: number, y: number, z: number, h: number, pitch = 0, roll = 0) { E.set(roll, h, pitch); return M.compose(this.s.p(x, y, z, V), Q.setFromEuler(E), ONE); }

  private pose = (x: number, y: number, z: number, h: number) => this.mat(x, y, z, h); private folk: Folk[] = [];
  /** Everybody on foot in one list. */
  private walkers(tr: Traffic | null, souk: readonly Folk[], more: readonly Folk[] = NOBODY, law: readonly Folk[] = NOBODY): readonly Folk[] { const l: readonly Folk[] = tr?.peds ?? NOBODY; if (!souk.length && !more.length && !law.length) return l; const o = this.folk; o.length = 0; for (const q of l) o.push(q); for (const q of souk) o.push(q); for (const q of more) o.push(q); for (const q of law) o.push(q); return o; }
  private tables: Tables; private glare: Glare; private halo: Halo;
  update(tr: Traffic | null, camX: number, camY: number, dt: number) {
    if (this.put) { this.sights.update(camX, camY, dt, this.lib.night[0]?.value ?? 0); this.street.update(); if (this.street.ready) for (const o of this.street.group.children) if (o.visible && o !== this.street.far) { o.visible = false; if (!this.put.includes(o)) this.put.push(o); } if (this.news) { this.news = false; this.sky(); } return; }
    this.tables.update(tr?.walkers.daily?.tables ?? NOBODY); this.glare.update(tr?.agents, performance.now()); this.halo.update(tr?.agents);    this.camels.update(camX, camY); this.sights.update(camX, camY, dt, this.lib.night[0]?.value ?? 0); this.street.update(); this.roadside.update(); this.plots.update(); this.lawn.update(); this.rubble.update(); this.contact.update(); this.mounds.update(); this.guides.update(camX, camY); this.limits.update(); this.salik.update(camX, camY); this.ads.update(camX, camY); this.parks.update(camX, camY, dt); if (this.dirty || Math.hypot(camX - this.px, camY - this.py) > 40) { this.dirty = false; this.px = camX; this.py = camY; this.place(camX, camY); this.sky(); }
    const more = this.extra; this.fleet.update(this.all(tr), camX, camY, this.lib.night[0]?.value ?? 0); this.transit.update(camX, camY, dt, this.s.hour, this.lib.night[0]?.value ?? 0);
    const souk = this.strolls.step(Math.min(dt, .1), camX, camY, Math.round(this.s.tier.people * .5)); if (tr) makeRoom(tr.peds, this.crowd.side, camX, camY, Math.min(dt, .1)); this.crowd.update(
this.walkers(tr, souk, more?.folk, this.police?.folk), this.s.camera.position, this.pose, dt, this.lib.night[0]?.value ?? 0, tr ? you(tr, camX, camY) : null); if (tr) tr.families = this.crowd.fine; if (this.crowd.ready || this.crowd.coming) { for (const o of this.peds) o.count = 0; } else { const pc = [0, 0, 0, 0]; for (const p of tr?.peds ?? []) { const v = p.variant % 4, o = this.peds[v], i = pc[v]; if (i >= 48) continue; pc[v]++; o.setMatrixAt(i, this.mat(p.x, p.y, p.z, p.h)); (o.geometry.attributes.aPhase as THREE.InstancedBufferAttribute).setX(i, p.v > .1 ? p.phase : 0); } this.peds.forEach((o, i) => { o.count = pc[i]; o.instanceMatrix.needsUpdate = true; o.geometry.attributes.aPhase.needsUpdate = true; }); }
    { const U = this.fleet.under, at = U_MOVE + U_PARK; U.night.value = Math.min(1, this.lib.night[0]?.value ?? 0); let n = 0; for (const q of this.walkers(tr, souk, more?.folk, this.police?.folk)) { if (n >= U_FEET) break; if ((q as { seat?: string }).seat || Math.hypot(q.x - camX, q.y - camY) > 60) continue; const o = this.crowd.side(q); U.feet(at + n++, this.s.p(q.x + (o?.ox ?? 0), q.y + (o?.oy ?? 0), q.z, V), .32, true); } U.clear(at + n, at + this.wasFeet); this.wasFeet = n; U.sent(); /* the dark under the feet, in the draw call of the cars */ }
    if (tr) { let news = false; for (let i = 0; i < this.sigs.length; i++) { const q = this.sigs[i], l = light(q.c, q.phase, tr.time).state, v = l === 'red' ? 1 : l === 'amber' ? 2 : 3; if (this.sigState.getX(i) !== v) { this.sigState.setX(i, v); news = true; } } if (news) this.sigState.needsUpdate = true; }
  }

  private posters: THREE.InstancedMesh | null = null;
  /** places of the signal posts, found again when a tile comes or goes */ private stood = new WeakMap<object, [number, ReturnType<typeof signalPost>]>();
  private place(cx: number, cy: number) {
    const S = this.s, R = Math.min(S.tier.radius, 1500), lists: Record<string, [number, number, number, number, number, number][]> = { palm: [], lamp: [], lampShort: [], busStop: [] }, w = S.world; this.sigs = [];
    for (const t of w.tiles.values()) {
      if (Math.max(Math.abs(t.ox + 500 - cx), Math.abs(t.oy + 500 - cy)) > R + 500) continue; const add = (k: string, l: Tile['lamps']) => { for (const p of l) { if (k === 'lamp' && w.side.replaced(p, t.ox, t.oy)) continue; const x = p.x + t.ox, y = p.y + t.oy, d = Math.hypot(x - cx, y - cy); if (d < R * (k === 'busStop' ? .5 : 1)) lists[k === 'lamp' && p.k === 2 ? 'lampShort' : k].push([d, x, y, w.terrain(x, y) + p.o, p.h, k === 'lamp' && !p.k ? LAMP_UP[0] / LAMP_UP[1] : 1]); } }; if (!this.street.ready) add('palm', t.palms); add('lamp', t.lamps); add('busStop', t.bus);
      for (const c of t.signals) for (const a of c.ap) { const e = w.edges.get(a.edge); if (!e || this.sigs.length >= 160) continue; let c0 = this.stood.get(a); /* it stands beside the roads near it: only a change there can move it */ if (!c0 || c0[0] !== w.parked.rev && w.parked.since(c0[0], c0[1].x, c0[1].y, 60)) c0 = [w.parked.rev, signalPost(w, e, a.dir, a.s)]; else c0[0] = w.parked.rev; this.stood.set(a, c0); const p = c0[1], d = Math.hypot(p.x - cx, p.y - cy); if (d < 500) this.sigs.push({ x: p.x, y: p.y, z: w.surface(p.x, p.y, p.z).z, h: p.h, c, phase: a.phase }); }
    }
    for (const [k, l] of Object.entries(lists)) { l.sort((a, b) => a[0] - b[0]); const o = this.props.get(k as PropKey)!, cap = o.near.instanceMatrix.count, fc = o.far.instanceMatrix.count; let i = 0, j = 0; for (const [d, x, y, z, h, up] of l) { const m = this.mat(x, y, z, h + (k === 'palm' ? x * 7 : 0)); if (k === 'palm') { const q = .8 + ((x * 13.7 + y * 3.1) % 1 + 1) % 1 * .45; m.scale(new THREE.Vector3(q, q, q)); } else if (up < 1) m.scale(new THREE.Vector3(1, up, 1)); if (d < 170 && i < cap) o.near.setMatrixAt(i++, m); else if (j < fc) o.far.setMatrixAt(j++, m); } o.near.count = i; o.far.count = j; if (k === 'busStop' && this.posters) this.posters.count = i; sent(o.near.instanceMatrix, i); sent(o.far.instanceMatrix, j); }
    /* the nearest first, for the shadows */ this.sigs.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy)); this.sigs.forEach((q, i) => this.sig.setMatrixAt(i, this.mat(q.x, q.y, q.z, q.h))); this.sig.count = this.sigs.length; this.sig.instanceMatrix.needsUpdate = true; void HIDE; void this.seed;
    this.boards(cx, cy);
  }

  /** Signs from reviewed corrections. The direction boards are in gantries.ts. */
  private boards(cx: number, cy: number) {
    const w = this.s.world, want = new Set<string>();
    for (const t of w.tiles.values()) for (const q of t.posts ?? []) {
      if (Math.hypot(q.x - cx, q.y - cy) > 260) continue; const key = `p${q.x}_${q.y}_${q.kind}`; want.add(key); let g = this.signs.get(key);
      if (!g) { if (this.signs.size > 40) continue; g = signPost(q.kind, q.text); g.userData.at = [q.x, q.y, w.surface(q.x, q.y, w.terrain(q.x, q.y)).z]; g.rotation.y = q.heading; this.signs.set(key, g); this.group.add(g); } const a = g.userData.at; this.s.p(a[0], a[1], a[2], g.position);
    }
    for (const [k, g] of this.signs) if (!want.has(k)) { this.group.remove(g); { const m = g.children[0] as THREE.Mesh; m.geometry.dispose(); (m.material as THREE.MeshStandardMaterial).map?.dispose(); } /* steel is shared; the material of the face stays undisposed, so its shader is not built again for the next sign */ this.signs.delete(k); }
  }
}
const C = new THREE.Color(), NOBODY: Folk[] = []; export type { Agent };

const STEEL = new THREE.MeshStandardMaterial({ color: 0x8b9297, roughness: .5, metalness: .6 }), steelParts = new Map<string, THREE.BufferGeometry>();
/** Everything of a sign but its face, one mesh per outline and shared by all signs: folded rim and back, two clamps, post with cap, collar and a foot plate on four bolts. */
function signSteel(shape: 'round' | 'triangle' | 'square', size: number): THREE.BufferGeometry {
  const old = steelParts.get(shape); if (old) return old; const h = size / 2, o = new THREE.Shape(), l: THREE.BufferGeometry[] = [], put = (q: THREE.BufferGeometry, x: number, y: number, z: number) => { l.push((q.index ? q.toNonIndexed() : q).translate(x, y, z)); };
  if (shape === 'round') o.absarc(0, 0, h * .985, 0, Math.PI * 2, false); else if (shape === 'triangle') { o.moveTo(0, h * .92); o.lineTo(-h * .97, -h * .81); o.lineTo(h * .97, -h * .81); o.closePath(); } else { const r = .04, q = h; o.moveTo(-q + r, -q); o.lineTo(q - r, -q); o.quadraticCurveTo(q, -q, q, -q + r); o.lineTo(q, q - r); o.quadraticCurveTo(q, q, q - r, q); o.lineTo(-q + r, q); o.quadraticCurveTo(-q, q, -q, q - r); o.lineTo(-q, -q + r); o.quadraticCurveTo(-q, -q, -q + r, -q); }
  put(new THREE.ExtrudeGeometry(o, { depth: .014, bevelEnabled: false, curveSegments: 20 }).rotateY(Math.PI / 2), -.060, 2.5, 0); // the sheet with its folded edge
  for (const y of [-.2, .2]) { put(new THREE.BoxGeometry(.012, .045, shape === 'triangle' && y > 0 ? .2 : size * .62), -.040, 2.5 + y * (size / .8), 0); put(new THREE.BoxGeometry(.088, .04, .10), .004, 2.5 + y * (size / .8), 0); }
  put(new THREE.CylinderGeometry(.038, .038, 2.86, 14, 1, true), 0, 1.43, 0); put(new THREE.SphereGeometry(.039, 14, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .45, 1), 0, 2.86, 0); put(new THREE.CylinderGeometry(.046, .060, .07, 14, 1, true), 0, .055, 0); put(new THREE.BoxGeometry(.20, .02, .20), 0, .01, 0); for (const x of [-.07, .07]) for (const z of [-.07, .07]) put(new THREE.CylinderGeometry(.012, .012, .02, 6), x, .03, z);
  const g = mergeGeometries(l)!; steelParts.set(shape, g); return g;
}

/** One sign on a post at the roadside. The face looks at the drivers who come towards it, along -x. Shapes follow the UAE signs: red ring, blue square, warning triangle. */
export function signPost(kind: string, text: string): THREE.Group {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d')!, round = ['speed_limit', 'no_entry', 'no_u_turn', 'no_parking'].includes(kind), write = (s: string, y: number, size: number, wide: number, col: string) => { x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = size; const font = () => { x.font = `700 ${f}px "Readex Pro Variable", Arial, sans-serif`; }; font(); while (x.measureText(s).width > wide && f > 12) { f -= 2; font(); } x.fillText(s, N / 2, y); };
  const disc = (r: number, col: string) => { x.fillStyle = col; x.beginPath(); x.arc(N / 2, N / 2, r, 0, 7); x.fill(); }, bar = (a: number) => { x.save(); x.translate(N / 2, N / 2); x.rotate(a); x.fillStyle = '#c4161c'; x.fillRect(-104, -13, 208, 26); x.restore(); };
  if (kind === 'speed_limit') { disc(126, '#c4161c'); disc(98, '#fff'); write(text || '?', 134, 110, 160, '#111'); }
  else if (kind === 'no_entry') { disc(126, '#c4161c'); x.fillStyle = '#fff'; x.fillRect(38, 106, 180, 44); }
  else if (kind === 'no_u_turn') { disc(126, '#c4161c'); disc(98, '#fff'); x.strokeStyle = '#111'; x.lineWidth = 22; x.beginPath(); x.moveTo(162, 190); x.lineTo(162, 116); x.arc(128, 116, 34, 0, Math.PI, true); x.lineTo(94, 150); x.stroke(); x.fillStyle = '#111'; x.beginPath(); x.moveTo(64, 146); x.lineTo(124, 146); x.lineTo(94, 188); x.fill(); bar(Math.PI / 4); }
  else if (kind === 'no_parking') { disc(126, '#c4161c'); disc(98, '#0f4c8a'); bar(Math.PI / 4); }
  else if (kind === 'warning') { x.fillStyle = '#c4161c'; x.beginPath(); x.moveTo(128, 10); x.lineTo(252, 232); x.lineTo(4, 232); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(128, 58); x.lineTo(212, 208); x.lineTo(44, 208); x.fill(); write(text || '!', 168, text ? 34 : 110, 110, '#111'); }
  else { x.fillStyle = '#0f4c8a'; x.fillRect(0, 0, N, N); x.strokeStyle = '#fff'; x.lineWidth = 8; x.strokeRect(10, 10, N - 20, N - 20); if (kind === 'parking') write('P', text ? 104 : 134, text ? 130 : 180, 200, '#fff'); const l = text.split(/[;\n]/).map(s => s.trim()).filter(Boolean).slice(0, 3); l.forEach((s, i) => write(s, kind === 'parking' ? 208 : 128 + (i - (l.length - 1) / 2) * 62, 52, 216, '#fff')); }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const g = new THREE.Group(), size = round ? .75 : .85, face = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: tx, roughness: .45, alphaTest: .5, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: .1 })), back = new THREE.Mesh(signSteel(round ? 'round' : kind === 'warning' ? 'triangle' : 'square', size), STEEL);
  face.position.set(-.062, 2.5, 0); face.rotation.y = -Math.PI / 2; back.castShadow = face.castShadow = true; g.add(face, back); return g;
}
