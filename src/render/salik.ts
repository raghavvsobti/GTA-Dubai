import * as THREE from 'three';
import { layoutPortal, placeNotice, type Gantry, type Gate, type Notice, type Portal } from '../core/salik';
import type { RoadGraph } from '../core/graph';
import { env } from './materials';
import type { Scene3 } from './scene';

const FONT = '"Readex Pro Variable", "Noto Sans Arabic", Arial, sans-serif', FAR = 900, NOTICE = [3.6, 2.3] as const;
/** Lowest part of the beam above the highest lane, metres. Readers hang 0.5 m lower. */
export const BEAM = 6.35, LOWEST = 5.8;
/** Vertex kinds: 0 painted steel, 1 dark housing, 2 concrete, 3 lit board, 4 board without lamps, 5 light bar, 6 lens, 7 status lamp. */
const enum K { STEEL, DARK, CONC, SIGN, BOARD, BAR, LENS, LAMP }

// Pictures: one sheet for all gates. Our own lettering, no logo. ----------------------------------------------------------
const W = 1024, H = 1024, CELL: Record<string, [x: number, y: number, w: number, h: number]> = { name: [0, 0, 1024, 200], a1000: [0, 208, 636, 404], a500: [0, 616, 636, 404], a0: [640, 208, 384, 245] };
function sheet() {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { alpha: false })!; c.fillStyle = '#123c6b'; c.fillRect(0, 0, W, H);
  const put = (s: string, x: number, y: number, px: number, wide: number, weight = 600) => { c.font = `${weight} ${px}px ${FONT}`; const w = c.measureText(s).width; if (w > wide) c.font = `${weight} ${px * wide / w}px ${FONT}`; c.direction = /[\u0600-\u06ff]/.test(s) ? 'rtl' : 'ltr'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); };
  c.fillStyle = '#f6f8f8'; put('Salik', 300, 104, 150, 420, 700); put('سالك', 730, 92, 160, 420, 700);
  for (const [k, ar, en] of [['a1000', '1 كم', '1 km'], ['a500', '500 م', '500 m'], ['a0', '', '']]) {
    const [x, y, w, h] = CELL[k], u = w / 636; c.fillStyle = '#0f4c8a'; c.fillRect(x, y, w, h); c.strokeStyle = '#f6f8f8'; c.lineWidth = 8 * u; c.beginPath(); c.roundRect(x + 11 * u, y + 11 * u, w - 22 * u, h - 22 * u, 20 * u); c.stroke(); c.fillStyle = '#f6f8f8'; const m = x + w / 2, r = w - 70 * u;
    if (en) { put('بوابة رسوم سالك أمامك', m, y + 84 * u, 62 * u, r); put('Salik toll gate ahead', m, y + 176 * u, 56 * u, r); c.fillRect(x + 34 * u, y + 232 * u, w - 68 * u, 6 * u); put(en, m - 145 * u, y + 316 * u, 92 * u, 260 * u, 700); put(ar, m + 145 * u, y + 310 * u, 92 * u, 260 * u, 700); }
    else { put('آخر مخرج قبل', m, y + 78 * u, 62 * u, r); put('بوابة سالك', m, y + 152 * u, 62 * u, r); put('Last exit before', m, y + 246 * u, 56 * u, r); put('Salik toll gate', m, y + 320 * u, 56 * u, r); }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function material(map: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: .42, metalness: 0 }); m.customProgramCacheKey = () => 'dd-salik';
  m.onBeforeCompile = s => {
    s.uniforms.uNight = env.uNight; s.uniforms.uWet = env.uWet; s.uniforms.uDust = env.uDust; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKind;varying float vKind;varying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind=aKind;vUp=position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vKind;varying float vUp;uniform float uNight,uWet,uDust;float K;')
      // A sharper mip level than usual: the letters have to be read from far away. Dust gathers near the ground.
      .replace('#include <map_fragment>', 'K=floor(vKind+.5);bool face=K==3.||K==4.;vec3 tx=texture2D(map,vMapUv,-.7).rgb;diffuseColor.rgb=face?tx:K==1.?vec3(.035,.038,.042):K==2.?vec3(.42,.40,.36):K==5.?vec3(.75):K==6.?vec3(.02,.02,.03):K==7.?vec3(.05,.35,.12):vec3(.62,.64,.65);if(K==0.||K==2.)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.33,.24),smoothstep(1.4,0.,vUp)*.35+uDust*.2);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=K==6.?.08:K==2.?.9:K==1.?.55:.38;roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.3),uWet*.6);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=K==0.?.25:0.;')
      // The bar over each lane always burns. At night it lights the beam too, and the boards throw the headlights back.
      .replace('#include <emissivemap_fragment>', 'if(face)totalEmissiveRadiance+=tx*uNight*((K==3.?.5:.05)+.42*smoothstep(150.,18.,length(vViewPosition)));if(K==5.)totalEmissiveRadiance+=vec3(.86,.95,1.)*mix(.5,3.2,uNight);if(K==7.)totalEmissiveRadiance+=vec3(.05,1.,.3)*mix(1.,1.6,uNight);if(K==0.)totalEmissiveRadiance+=vec3(.085,.098,.108)*uNight*smoothstep(4.8,6.4,vUp)*(1.-smoothstep(6.4,7.4,vUp)*.97);');
  }; return m;
}

// Shapes. x is the travel direction, y is up, z is to the right. ------------------------------------------------------------
class Build {
  private p: number[] = []; private n: number[] = []; private t: number[] = []; private k: number[] = [];
  private quad(a: number[], b: number[], c: number[], d: number[], k: K, uv?: number[]) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, T = uv ?? [0, 0, 0, 0], q: [number[], number, number][] = [[a, T[0], T[1]], [b, T[2], T[1]], [c, T[2], T[3]], [d, T[0], T[3]]];
    for (const i of [0, 1, 2, 0, 2, 3]) { const [w, x, y] = q[i]; this.p.push(...w); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.t.push(x, y); this.k.push(k); }
  }
  /** Rings with the same number of corners, joined to a closed body. */
  loft(rings: number[][][], k: K) { for (let i = 1; i < rings.length; i++) { const a = rings[i - 1], b = rings[i]; for (let j = 0; j < a.length; j++) { const m = (j + 1) % a.length; this.quad(a[j], a[m], b[m], b[j], k); } } this.cap(rings[0].slice().reverse(), k); this.cap(rings[rings.length - 1], k); }
  private cap(r: number[][], k: K) { for (let i = 1; i + 1 < r.length; i += 2) this.quad(r[0], r[i], r[i + 1], r[Math.min(i + 2, r.length - 1)], k); }
  /** Box with cut corners along one axis: 0 x, 1 y, 2 z. */
  bar(axis: 0 | 1 | 2, x: number, y: number, z: number, sx: number, sy: number, sz: number, k: K, cut = 0) {
    const c = [x, y, z], s = [sx / 2, sy / 2, sz / 2], u = (axis + 1) % 3, v = (axis + 2) % 3, g = Math.min(cut, s[u] * .9, s[v] * .9), P = g ? [[-s[u] + g, -s[v]], [s[u] - g, -s[v]], [s[u], -s[v] + g], [s[u], s[v] - g], [s[u] - g, s[v]], [-s[u] + g, s[v]], [-s[u], s[v] - g], [-s[u], -s[v] + g]] : [[-s[u], -s[v]], [s[u], -s[v]], [s[u], s[v]], [-s[u], s[v]]];
    this.loft([-1, 1].map(e => P.map(q => { const o = [...c]; o[axis] += e * s[axis]; o[u] += q[0]; o[v] += q[1]; return o; })), k);
  }
  /** Board seen by a driver who looks along +x. */
  face(x: number, y: number, z: number, w: number, h: number, cell: string, k: K) { const [cx, cy, cw, ch] = CELL[cell]; this.quad([x, y - h / 2, z - w / 2], [x, y - h / 2, z + w / 2], [x, y + h / 2, z + w / 2], [x, y + h / 2, z - w / 2], k, [cx / W, 1 - (cy + ch) / H, (cx + cw) / W, 1 - cy / H]); }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(this.k, 1)); g.computeBoundingSphere(); return g; }
}

/** Slim portal: legs that widen into a flat beam, one light bar per lane, readers and cameras towards the traffic, a second camera for the rear plate. y 0 is the highest road surface below. */
export function portalGeometry(p: Portal): THREE.BufferGeometry {
  const b = new Build(), y0 = BEAM, y1 = BEAM + .95, L = p.legs[0].lat, R = p.legs[p.legs.length - 1].lat, ring = (z: number, y: number, dx: number, dz: number) => { const c = .07; return [[-dx + c, y, z - dz], [-dx, y, z - dz + c], [-dx, y, z + dz - c], [-dx + c, y, z + dz], [dx - c, y, z + dz], [dx, y, z + dz - c], [dx, y, z - dz + c], [dx - c, y, z - dz]]; };
  for (const l of p.legs) { const g = l.z - p.hi, foot = l.deck ? g + .95 : g + .55; b.loft([ring(l.lat, foot - .1, .3, .2), ring(l.lat, foot + 2.2, .24, .17), ring(l.lat, y0 - .9, .28, .17), ring(l.lat, y0 + .05, .5, .2)], K.STEEL); if (l.deck) b.bar(1, 0, g + .87, l.lat, 1.1, .16, .5, K.STEEL); else b.bar(1, 0, g + .1, l.lat, 1.3, .9, .56, K.CONC, .08); }
  // Beam: six-sided, thin at the front so it reads as one line. Ends reach just past the legs.
  const prof = [[-.55, y0 + .12], [-.4, y0], [.42, y0], [.55, y0 + .3], [.4, y1], [-.46, y1]]; b.loft([L - .3, R + .3].map(z => prof.map(([x, y]) => [x, y, z])), K.STEEL); b.bar(2, -.53, y1 - .06, (L + R) / 2, .08, .07, R - L + .6, K.DARK);
  for (const l of p.lanes) {
    const z = l.lat, w = Math.min(l.w, 3.6); b.bar(2, -.5, y0 - .03, z, .16, .07, w * .62, K.DARK); b.bar(2, -.5, y0 - .075, z, .1, .035, w * .58, K.BAR);
    // Reader: flat aerial on a short arm, tilted to the driver. Camera with lens and hood beside it, a second one looks back.
    b.bar(0, -.92, y0 + .2, z, .9, .07, .07, K.STEEL); b.loft([-.36, .36].map(o => [[-1.52, y0 - .1], [-1.1, y0 - .28], [-1.1, y0 - .2], [-1.52, y0 - .02]].map(([x, y]) => [x, y, z + o])), K.STEEL);
    b.bar(0, -.8, y0 + .02, z + .95, .5, .17, .17, K.DARK, .03); b.bar(0, -1.06, y0 + .02, z + .95, .03, .11, .11, K.LENS, .03); b.bar(0, -.86, y0 + .12, z + .95, .62, .02, .22, K.STEEL); b.bar(0, .8, y0 + .1, z - .85, .5, .17, .17, K.DARK, .03); b.bar(0, 1.06, y0 + .1, z - .85, .03, .11, .11, K.LENS, .03); b.bar(0, -.58, y0 + .28, z - .8, .06, .11, .11, K.LAMP, .03);
  }
  // Name panel over the middle of each paved strip.
  const spans = p.spans.slice().sort((a, c) => a[0] - c[0]).reduce<[number, number][]>((o, s) => { const q = o[o.length - 1]; if (q && s[0] - q[1] < 2) q[1] = Math.max(q[1], s[1]); else o.push([...s]); return o; }, []);
  for (const [a, c] of spans) { const w = Math.min(7.2, (c - a) * .8), h = w * .2, m = (a + c) / 2, y = y1 + .1 + h / 2; b.bar(2, -.5, y, m, .1, h + .1, w + .12, K.STEEL, .02); b.face(-.556, y, m, w, h, 'name', K.SIGN); for (const o of [-.32, .32]) b.bar(1, -.36, y - .1, m + o * w, .1, h, .1, K.STEEL); }
  return b.geometry();
}
export function noticeGeometry(ahead: number, deck: boolean, k = 1): THREE.BufferGeometry {
  const b = new Build(), [w, h] = NOTICE.map(q => q * k), y = deck ? 3.4 : 3.75; for (const z of deck ? [-w / 2 - .32] : [-w * .32, w * .32]) { b.bar(1, .1, (y + h / 2) / 2 + (deck ? .4 : -.1), z, .12, y + h / 2 - (deck ? .8 : 0), .12, K.STEEL, .02); if (!deck) b.bar(1, .1, .06, z, .45, .3, .45, K.CONC, .04); }
  if (deck) for (const o of [-.6, .6]) b.bar(2, .1, y + o, -.15, .08, .1, w + .5, K.STEEL); b.bar(2, 0, y, 0, .06, h, w, K.STEEL, .01); b.face(-.036, y, 0, w, h, ahead >= 900 ? 'a1000' : ahead ? 'a500' : 'a0', K.BOARD); return b.geometry();
}

interface Site { x: number; y: number; gantry?: Gantry; notice?: Notice; mesh: THREE.Mesh | null; z: number }
/** Salik toll gates and the boards before them. One mesh and one draw call each, one material for all. */
export class Salik {
  readonly group = new THREE.Group(); private sites: Site[] = []; private mat: THREE.MeshStandardMaterial | null = null; private px = 1e9; private py = 0; private dirty = false;
  constructor(private s: Scene3) { s.scene.add(this.group); s.onTile.push(t => { /* a new neighbour may bring a road next to a post */ for (const q of this.sites) if (q.x > t.ox - 80 && q.x < t.ox + 1080 && q.y > t.oy - 80 && q.y < t.oy + 1080) this.drop(q); this.dirty = true; }); s.onDrop.push(() => { this.dirty = true; }); s.onRebase.push(() => { for (const q of this.sites) if (q.mesh) this.put(q); }); }
  setGates(gates: Gate[], g: RoadGraph) { const at = (n: Notice) => { const p = g.poly(n.edge * 2 + (n.dir === 1 ? 0 : 1)); let s = n.s, i = 2; for (; i < p.length - 2; i += 2) { const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); if (s <= l) break; s -= l; } const l = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) || 1; return { x: p[i - 2] + (p[i] - p[i - 2]) * s / l, y: p[i - 1] + (p[i + 1] - p[i - 1]) * s / l }; }; for (const q of this.sites) this.drop(q); this.sites = gates.flatMap(g => [...(g.gantries ?? []).map(q => ({ x: q.x, y: q.y, z: 0, mesh: null, gantry: { ...q, gate: g.name } })), ...(g.boards ?? []).map(n => ({ ...at(n), z: 0, mesh: null, notice: n }))]); this.dirty = true; }
  update(x: number, y: number) {
    if (!this.dirty && Math.hypot(x - this.px, y - this.py) < 25) return; this.dirty = false; this.px = x; this.py = y;
    for (const q of this.sites) { const d = Math.hypot(q.x - x, q.y - y); if (d > FAR + 80) this.drop(q); else if (!q.mesh && d < FAR) this.make(q); }
  }
  private put(q: Site) { this.s.p(q.x, q.y, q.z, q.mesh!.position); }
  private make(q: Site) {
    const w = this.s.world; let g: THREE.BufferGeometry, h: number;
    if (q.gantry) { const p = layoutPortal(w, q.gantry); if (!p) return; q.z = p.hi; h = q.gantry.h; g = portalGeometry(p); }
    else { const p = placeNotice(w, q.notice!, NOTICE[0] / 2); if (!p) return; q.x = p.x; q.y = p.y; q.z = p.z; h = p.h; g = noticeGeometry(q.notice!.ahead, p.deck, p.k); }
    this.mat ??= this.paint(); q.mesh = new THREE.Mesh(g, this.mat); q.mesh.castShadow = q.mesh.receiveShadow = true; q.mesh.rotation.y = h; this.put(q); this.group.add(q.mesh);
  }
  private drop(q: Site) { if (!q.mesh) return; this.group.remove(q.mesh); q.mesh.geometry.dispose(); q.mesh = null; }
  /** Draws the sheet again when the typeface has arrived. */
  private paint() { const t = sheet(); t.anisotropy = this.s.tier.aniso; const m = material(t); void Promise.all([600, 700].map(w => document.fonts.load(`${w} 40px "Readex Pro Variable"`, 'Aأ5'))).then(() => { m.map!.dispose(); m.map = sheet(); m.map.anisotropy = this.s.tier.aniso; }, () => { /* the system typeface stays */ }); return m; }
}
