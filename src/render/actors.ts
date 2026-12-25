import * as THREE from 'three';
import { light } from '../core/signals';
import type { Agent, Kind, Traffic } from '../core/traffic';
import { EF, type Edge, type Tile } from '../core/types';
import type { Library, PropKey } from './library';
import type { Scene3 } from './scene';
import { Lawn } from './lawn';
import { LimitSigns } from './limitSigns';
import { Salik } from './salik';
import { Street } from './street';

const PAINTS = [0xf4f4f2, 0xf4f4f2, 0xe8e8e6, 0x1b1c1e, 0x2a2d30, 0x9aa0a4, 0xb9bcbd, 0x5c6165, 0x7a1417, 0x1d3557, 0x6b5b45, 0x274b3b].map(c => new THREE.Color(c));
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number, cast: boolean) => { const o = new THREE.InstancedMesh(g, m, n); o.count = 0; o.frustumCulled = false; o.castShadow = cast; o.receiveShadow = cast; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return o; };
interface Set { near: THREE.InstancedMesh; far: THREE.InstancedMesh; lampN: THREE.InstancedBufferAttribute; lampF: THREE.InstancedBufferAttribute }

/** Moving things and street furniture, drawn with instancing. Positions come from the simulation, never from here. */
export class Actors {
  private group = new THREE.Group(); private cars = new Map<Kind, Set>(); private peds: THREE.InstancedMesh[] = []; private props = new Map<PropKey, { near: THREE.InstancedMesh; far: THREE.InstancedMesh }>(); private sig!: THREE.InstancedMesh; private sigState!: THREE.InstancedBufferAttribute; private sigs: { x: number; y: number; z: number; h: number; c: any; phase: number }[] = [];
  private dirty = true; private px = 1e9; private py = 0; private skyline: THREE.InstancedMesh | null = null; private skyData: number[][] = []; private signs = new Map<string, THREE.Group>(); private landmarks: { o: THREE.Object3D; x: number; y: number; z: number }[] = [];
  /** plants, parked cars, bays and furniture */ readonly street: Street; readonly lawn: Lawn;
  /** speed limit boards */ readonly limits: LimitSigns;
  /** toll gates */ readonly salik: Salik;
  constructor(private s: Scene3, private lib: Library, private seed = 1) { this.street = new Street(s); this.lawn = new Lawn(s); this.limits = new LimitSigns(s); this.salik = new Salik(s); s.scene.add(this.group); s.onTile.push(() => { this.dirty = true; }); s.onDrop.push(k => { this.dirty = true; void k; }); s.onRebase.push(() => { this.dirty = true; for (const l of this.landmarks) s.p(l.x, l.y, l.z, l.o.position); this.sky(); }); this.build(); }

  setLibrary(l: Library) { if (l.source === 'glb') void this.street.load('./').then(() => { this.dirty = true; }, e => console.warn('street models not used', e)); this.group.clear(); this.cars.clear(); this.props.clear(); this.peds = []; this.lib = l; this.build(); this.dirty = true; if (this.skyline) this.group.add(this.skyline); for (const q of this.landmarks) this.group.add(q.o); for (const g of this.signs.values()) this.group.add(g); }
  private build() {
    const L = this.lib, near = 40, far = 110; for (const k of Object.keys(L.traffic) as Kind[]) { const g = L.traffic[k], lamp = (n: number, q: THREE.BufferGeometry) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); const c = q.clone(); c.setAttribute('aLamp', a); return [c, a] as const; }, [gn, ln] = lamp(near, g.near), [gf, lf] = lamp(far, g.mid ?? g.far), a = inst(gn, L.trafficMat, near, true), b = inst(gf, L.trafficMat, far, false); this.group.add(a, b); this.cars.set(k, { near: a, far: b, lampN: ln, lampF: lf }); }
    this.peds = L.peds.map(g => { const c = g.clone(); c.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(48), 1)); const o = inst(c, L.pedMat, 48, true); this.group.add(o); return o; });
    const cap = this.s.tier.props; for (const k of ['palm', 'lamp', 'lampShort', 'busStop'] as PropKey[]) { const g = L.props[k], st = (q: THREE.BufferGeometry, n: number) => { const c = q.clone(); c.setAttribute('aState', new THREE.InstancedBufferAttribute(new Float32Array(n), 1)); return c; }, a = inst(st(g.near, cap), L.propMat, cap, true), b = inst(st(g.far, cap * 4), L.propMat, cap * 4, false); this.group.add(a, b); this.props.set(k, { near: a, far: b }); }
    const g = L.props.signal.near.clone(); this.sigState = new THREE.InstancedBufferAttribute(new Float32Array(160), 1); this.sigState.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aState', this.sigState); this.sig = inst(g, L.propMat, 160, true); this.group.add(this.sig);
  }
  addLandmark(o: THREE.Object3D, x: number, y: number, rot: number) { const z = this.s.world.terrain(x, y); o.rotation.y = rot * Math.PI / 180; const l = { o, x, y, z }; this.landmarks.push(l); this.s.p(x, y, z, o.position); this.group.add(o); }
  setSkyline(rows: number[][], mat: THREE.Material) { this.skyData = rows; const g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0); this.skyline = inst(g, mat, rows.length, false); this.group.add(this.skyline); this.sky(); }
  /** Towers outside the loaded tiles, as boxes, so the skyline never ends at the streaming edge. */
  private sky() { const o = this.skyline; if (!o) return; let n = 0; const W = this.s.world.tiles; for (const [x, y, l, w, a, h, sd] of this.skyData) { if (W.has(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`)) continue; Q.setFromEuler(E.set(0, a / 100, 0)); M.compose(this.s.p(x, y, -2, V), Q, new THREE.Vector3(l, h + 2, w)); o.setMatrixAt(n, M); o.setColorAt(n, C.setHSL(.08 + (sd % 7) * .07, .12, .34 + (sd % 13) * .02)); n++; } o.count = n; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }

  private mat(x: number, y: number, z: number, h: number, pitch = 0, roll = 0) { E.set(roll, h, pitch); return M.compose(this.s.p(x, y, z, V), Q.setFromEuler(E), ONE); }

  update(tr: Traffic | null, camX: number, camY: number, dt: number) {
    void dt; this.street.update(); this.lawn.update(); this.limits.update(); this.salik.update(camX, camY); if (this.dirty || Math.hypot(camX - this.px, camY - this.py) > 40) { this.dirty = false; this.px = camX; this.py = camY; this.place(camX, camY); this.sky(); }
    const n = new Map<Kind, [number, number]>(), blink = performance.now() % 700 < 350 ? 1 : 0, night = this.lib.night[0]?.value ?? 0;
    for (const a of tr?.agents ?? []) {
      const s = this.cars.get(a.kind)!, c = n.get(a.kind) ?? n.set(a.kind, [0, 0]).get(a.kind)!, d = Math.hypot(a.x - camX, a.y - camY), near = d < 85 && c[0] < s.near.instanceMatrix.count, o = near ? s.near : s.far, i = near ? c[0]++ : c[1]++; if (i >= o.instanceMatrix.count) continue;
      o.setMatrixAt(i, this.mat(a.x, a.y, a.z, a.h, a.pitch)); o.setColorAt(i, PAINTS[a.colour % PAINTS.length]); const hz = a.crashed > 0 || a.siren ? 1 : 0; (near ? s.lampN : s.lampF).setXYZW(i, a.braking ? 1 : 0, (a.ind === -1 || hz) && blink ? 1 : 0, (a.ind === 1 || hz) && (a.siren ? !blink : blink) ? 1 : 0, Math.max(.05, night));
    }
    for (const [k, s] of this.cars) { const c = n.get(k) ?? [0, 0]; for (const [o, l, m] of [[s.near, s.lampN, c[0]], [s.far, s.lampF, c[1]]] as const) { o.count = Math.min(m, o.instanceMatrix.count); if (o.count) { o.instanceMatrix.needsUpdate = true; l.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; } } }
    const pc = [0, 0, 0, 0]; for (const p of tr?.peds ?? []) { const v = p.variant % 4, o = this.peds[v], i = pc[v]; if (i >= 48) continue; pc[v]++; o.setMatrixAt(i, this.mat(p.x, p.y, p.z, p.h)); (o.geometry.attributes.aPhase as THREE.InstancedBufferAttribute).setX(i, p.v > .1 ? p.phase : 0); } this.peds.forEach((o, i) => { o.count = pc[i]; o.instanceMatrix.needsUpdate = true; o.geometry.attributes.aPhase.needsUpdate = true; });
    if (tr) { this.sigs.forEach((q, i) => { const l = light(q.c, q.phase, tr.time).state; this.sigState.setX(i, l === 'red' ? 1 : l === 'amber' ? 2 : 3); }); this.sigState.needsUpdate = true; }
  }

  private place(cx: number, cy: number) {
    const S = this.s, R = Math.min(S.tier.radius, 1500), lists: Record<string, [number, number, number, number, number][]> = { palm: [], lamp: [], lampShort: [], busStop: [] }, w = S.world; this.sigs = [];
    for (const t of w.tiles.values()) {
      if (Math.max(Math.abs(t.ox + 500 - cx), Math.abs(t.oy + 500 - cy)) > R + 500) continue; const add = (k: string, l: Tile['lamps']) => { for (const p of l) { const x = p.x + t.ox, y = p.y + t.oy, d = Math.hypot(x - cx, y - cy); if (d < R * (k === 'busStop' ? .5 : 1)) lists[k === 'lamp' && p.k ? 'lampShort' : k].push([d, x, y, w.terrain(x, y) + p.o, p.h]); } }; if (!this.street.ready) add('palm', t.palms); add('lamp', t.lamps); add('busStop', t.bus);
      for (const c of t.signals) for (const a of c.ap) { const e = w.edges.get(a.edge); if (!e || this.sigs.length >= 160) continue; const p = w.at(e, a.dir, a.s, e.hw + .9), d = Math.hypot(p.x - cx, p.y - cy); if (d < 500) this.sigs.push({ x: p.x, y: p.y, z: w.surface(p.x, p.y, p.z).z, h: p.h, c, phase: a.phase }); }
    }
    for (const [k, l] of Object.entries(lists)) { l.sort((a, b) => a[0] - b[0]); const o = this.props.get(k as PropKey)!, cap = o.near.instanceMatrix.count, fc = o.far.instanceMatrix.count; let i = 0, j = 0; for (const [d, x, y, z, h] of l) { const m = this.mat(x, y, z, h + (k === 'palm' ? x * 7 : 0)); if (k === 'palm') { const q = .8 + ((x * 13.7 + y * 3.1) % 1 + 1) % 1 * .45; m.scale(new THREE.Vector3(q, q, q)); } if (d < 170 && i < cap) o.near.setMatrixAt(i++, m); else if (j < fc) o.far.setMatrixAt(j++, m); } o.near.count = i; o.far.count = j; o.near.instanceMatrix.needsUpdate = o.far.instanceMatrix.needsUpdate = true; }
    this.sigs.forEach((q, i) => this.sig.setMatrixAt(i, this.mat(q.x, q.y, q.z, q.h))); this.sig.count = this.sigs.length; this.sig.instanceMatrix.needsUpdate = true; void HIDE; void this.seed;
    this.boards(cx, cy);
  }

  /** Overhead direction boards and signs from reviewed corrections. Text comes from mapped signs. The board position is ours: real gantry positions are not in the data. */
  private boards(cx: number, cy: number) {
    const w = this.s.world, want = new Set<string>();
    for (const t of w.tiles.values()) for (const b of t.signs) {
      const e = w.edges.get(b.from), to = w.edges.get(b.to); if (!e || !to || e.cls > 4 || e.flags & EF.TUNNEL || !b.labels.length) continue; const dir = e.b === b.node ? 1 : -1, s = Math.max(2, e.len - (e.cls < 2 ? 90 : 35)), p = w.at(e, dir as 1 | -1, s, 0), d = Math.hypot(p.x - cx, p.y - cy); if (d > 520) continue;
      const key = `${b.from}_${b.to}`; want.add(key); let g = this.signs.get(key); if (!g) { if (this.signs.size > 26) continue; g = this.board(b, e, to); const o = w.at(e, dir as 1 | -1, s, 0); g.userData.at = [o.x, o.y, w.surface(o.x, o.y, o.z).z, o.h]; g.rotation.y = o.h; this.signs.set(key, g); this.group.add(g); } const a = g.userData.at; this.s.p(a[0], a[1], a[2], g.position);
    }
    for (const t of w.tiles.values()) for (const q of t.posts ?? []) {
      if (Math.hypot(q.x - cx, q.y - cy) > 260) continue; const key = `p${q.x}_${q.y}_${q.kind}`; want.add(key); let g = this.signs.get(key);
      if (!g) { if (this.signs.size > 40) continue; g = signPost(q.kind, q.text); g.userData.at = [q.x, q.y, w.surface(q.x, q.y, w.terrain(q.x, q.y)).z]; g.rotation.y = q.heading; this.signs.set(key, g); this.group.add(g); } const a = g.userData.at; this.s.p(a[0], a[1], a[2], g.position);
    }
    for (const [k, g] of this.signs) if (!want.has(k)) { this.group.remove(g); g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const q = m.material as THREE.MeshStandardMaterial; q.map?.dispose(); q.dispose(); } }); this.signs.delete(k); }
  }
  private board(b: Tile['signs'][0], e: Edge, to: Edge) {
    const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!, hi = e.cls < 2 || to.cls < 2; x.fillStyle = hi ? '#0b5d3b' : '#0f4c8a'; x.fillRect(0, 0, W, H); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(9, 9, W - 18, H - 18); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const isAr = (s: string) => /[\u0600-\u06ff]/.test(s), L = [...new Set(b.labels)].slice(0, 4), step = (H - 40) / Math.max(L.length, 2); L.forEach((s, i) => { let f = Math.min(54, step * .7); const font = () => { x.font = `600 ${f}px "Readex Pro Variable", Arial, sans-serif`; }; font(); while (x.measureText(s).width > W - 60 && f > 16) { f -= 2; font(); } x.direction = isAr(s) ? 'rtl' : 'ltr'; x.fillText(s, W / 2, 20 + step * (i + .5)); });
    if (b.exit) { x.fillStyle = '#ffd400'; x.fillRect(W - 130, 0, 130, 46); x.fillStyle = '#111'; x.font = '700 30px Arial'; x.fillText(b.exit, W - 65, 24); }
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const g = new THREE.Group(), pole = new THREE.MeshStandardMaterial({ color: 0x8b9297, roughness: .5, metalness: .6 }), half = e.hw + .8, right = to.x.length > 1 && Math.abs(e.hw) > 0 ? this.side(e, to, b.node) : 0;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), new THREE.MeshStandardMaterial({ map: tx, roughness: .45, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: .12 })); face.rotation.y = -Math.PI / 2; face.position.set(-.12, 7.6, right * Math.max(0, half - 3.6)); const back = new THREE.Mesh(new THREE.BoxGeometry(.08, 2.8, 5.6), pole); back.position.set(0, 7.6, face.position.z); g.add(face, back);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.28, .28, half * 2), pole); arm.position.y = 9.1; const p1 = new THREE.Mesh(new THREE.BoxGeometry(.32, 9.2, .32), pole), p2 = p1.clone(); p1.position.set(0, 4.6, half); p2.position.set(0, 4.6, -half); p1.castShadow = p2.castShadow = back.castShadow = true; g.add(arm, p1, p2); return g;
  }
  private side(e: Edge, to: Edge, node: number) { const end = e.b === node, n = e.x.length, h = end ? Math.atan2(e.y[n - 1] - e.y[n - 2], e.x[n - 1] - e.x[n - 2]) : Math.atan2(e.y[0] - e.y[1], e.x[0] - e.x[1]), s = to.a === node, m = to.x.length, k = Math.min(m - 1, 4), q = s ? Math.atan2(to.y[k] - to.y[0], to.x[k] - to.x[0]) : Math.atan2(to.y[m - 1 - k] - to.y[m - 1], to.x[m - 1 - k] - to.x[m - 1]), d = Math.atan2(Math.sin(q - h), Math.cos(q - h)); return d < -.04 ? 1 : d > .04 ? -1 : 0; }
}
const C = new THREE.Color(); export type { Agent };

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
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0x8b9297, roughness: .5, metalness: .6 }), post = new THREE.Mesh(new THREE.CylinderGeometry(.038, .038, 2.8, 10), steel), size = round ? .75 : .85;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: tx, roughness: .45, alphaTest: .5, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: .1 })), back = new THREE.Mesh(round || kind === 'warning' ? new THREE.CircleGeometry(size / 2, kind === 'warning' ? 3 : 28, kind === 'warning' ? Math.PI / 2 : 0) : new THREE.PlaneGeometry(size, size), steel);
  post.position.y = 1.4; face.position.set(-.055, 2.5, 0); face.rotation.y = -Math.PI / 2; back.position.set(-.045, 2.5, 0); back.rotation.y = Math.PI / 2; post.castShadow = face.castShadow = true; g.add(post, face, back); return g;
}
