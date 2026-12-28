import * as THREE from 'three';
import { AR, EN, HEAD_H, LARGE, PAD, ROW, SHIELD, TAB_H, planApproach, refWidth, thin, wayAr, type Arrow, type Guide, type Names, type Panel, type Ref, type Spot, type Theme } from '../core/guideSigns';
import type { SignBoard } from '../core/types';
import { env } from './materials';
import { guidePosts } from '../core/standing';
import type { Scene3 } from './scene';

/** Text, border and ground of a board. Blue for the E routes, green for the D routes, white for local streets, brown for sights. */
const INK: Record<Theme, [ground: string, ink: string]> = { blue: ['#10489c', '#f7f8f6'], green: ['#0a6b3a', '#f7f8f6'], white: ['#eeeeea', '#14181c'], brown: ['#5b3420', '#f7f4ee'] };
const FONT = '"Readex Pro Variable", "Noto Sans Arabic", Arial, sans-serif', FACE = -.44, PPM = 48;
/** How far boards are built, how many at once, texture pixels per metre. */
const CAP = { low: [330, 6, 32], medium: [430, 9, 40], high: [560, 14, PPM], ultra: [700, 20, 56] } as const;

// Pictures --------------------------------------------------------------------------------------------------------------
type Ctx = CanvasRenderingContext2D;
const type = (c: Ctx, px: number, weight = 500) => { c.font = `${weight} ${px}px ${FONT}`; };
/** One line of text, shrunk until it fits. y is the middle of the line. */
function put(c: Ctx, s: string, x: number, y: number, px: number, wide: number, align: CanvasTextAlign, weight = 500) { const ar = /[\u0600-\u06ff]/.test(s); type(c, px, weight); const w = c.measureText(s).width; if (w > wide) type(c, px * wide / w, weight); c.direction = ar ? 'rtl' : 'ltr'; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y); }

/** Road number shields, our own drawing: a dark blue badge on white for the E routes, a green one with a toothed white top for the D routes. */
function shield(c: Ctx, r: Ref, x: number, y: number, u: number) {
  const w = u * (r.num.length > 2 ? 1.12 : 1), h = u, d = r.net === 'D', e = r.net === 'E', b = u * .07; c.save(); c.translate(x, y);
  c.fillStyle = '#fbfbf8'; c.beginPath(); c.roundRect(0, 0, w, h, u * .05); c.fill();
  c.fillStyle = d ? '#0c7a42' : e ? '#173a7c' : '#2b3034'; c.beginPath();
  if (d) { c.rect(b, b * 2.2, w - b * 2, h - b * 3.2); for (let i = 0; i < 6; i++) c.rect(b + (w - b * 2) * (i + .22) / 6, b, (w - b * 2) / 11, b * 1.4); }
  else { const m = w / 2; c.moveTo(b * 1.6, h * .16); c.lineTo(m - b, h * .16); c.lineTo(m, b); c.lineTo(m + b, h * .16); c.lineTo(w - b * 1.6, h * .16); c.lineTo(w - b * 1.6, h * .74); c.quadraticCurveTo(w - b * 1.8, h * .88, m, h - b); c.quadraticCurveTo(b * 1.8, h * .88, b * 1.6, h * .74); c.closePath(); }
  c.fill(); c.fillStyle = '#fbfbf8'; const top = h * .265; put(c, r.net, w * .3, top, u * .23, w, 'center', 600); if (d || e) put(c, d ? 'د' : 'إ', w * .7, top - u * .02, u * .25, w, 'center', 600);
  c.fillStyle = '#ffd21c'; put(c, r.num, w / 2, h * .62, u * .68, w - b * 3.2, 'center', 700); c.restore(); return w;
}
/** Arrow in a box of size u, centre x, y. */
function arrow(c: Ctx, a: Arrow | 'down', x: number, y: number, u: number, ink: string) {
  c.save(); c.translate(x, y); c.strokeStyle = c.fillStyle = ink; c.lineWidth = u * .17; c.lineJoin = 'miter'; if (a === 'left' || a === 'slight_left' || a === 'uturn') c.scale(-1, 1); if (a === 'down') c.rotate(Math.PI); if (a === 'slight_left' || a === 'slight_right') c.rotate(Math.PI / 4);
  const head = (hx: number, hy: number, t: number) => { c.save(); c.translate(hx, hy); c.rotate(t); c.beginPath(); c.moveTo(0, -u * .36); c.lineTo(u * .33, u * .06); c.lineTo(u * .085, -u * .06); c.lineTo(-u * .085, -u * .06); c.lineTo(-u * .33, u * .06); c.closePath(); c.fill(); c.restore(); };
  c.beginPath();
  if (a === 'left' || a === 'right') { c.moveTo(-u * .26, u * .44); c.lineTo(-u * .26, -u * .16); c.lineTo(u * .16, -u * .16); c.stroke(); head(u * .12, -u * .16, Math.PI / 2); }
  else if (a === 'uturn') { c.moveTo(-u * .24, u * .44); c.lineTo(-u * .24, -u * .1); c.arc(0, -u * .1, u * .24, Math.PI, 0); c.lineTo(u * .24, u * .1); c.stroke(); head(u * .24, u * .1, Math.PI); }
  else { c.moveTo(0, u * .46); c.lineTo(0, -u * .1); c.stroke(); head(0, -u * .1, 0); }
  c.restore();
}
const km = (d: number): [string, string] => d < 1000 ? [`${d} m`, `${d} م`] : [`${d / 1000} km`, `${d / 1000} كم`];
function frame(c: Ctx, w: number, h: number, k: number, t: Theme) { const [bg, ink] = INK[t]; c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = ink; c.lineWidth = k * .07; c.beginPath(); c.roundRect(k * .08, k * .08, w - k * .16, h - k * .16, k * .16); c.stroke(); c.fillStyle = ink; }

/** One panel, drawn from its top left corner. k is pixels per metre. */
function drawPanel(c: Ctx, p: Panel, em: number, k: number, theme: Theme, post: boolean) {
  const ink = INK[theme][1], u = em * k, w = p.w * k, pad = PAD * u, right = p.arrow === 'right' || p.arrow === 'slight_right', refs = (x: number, y: number, f = 1) => { const q = u * f, z = SHIELD * q; for (const r of p.refs) { const all = refWidth(r, em * f) * k, v = shield(c, r, x, y, z), m = x + v + (all - v) / 2 - .06 * q, room = all - v - .1 * q; c.fillStyle = ink; if (r.way) { put(c, `(${wayAr(r.way)})`, m, y + z * .24, q * .64, room, 'center'); put(c, `(${r.way})`, m, y + z * .78, q * .62, room, 'center'); } x += all; } }, wide = p.refs.reduce((a, r) => a + refWidth(r, em), 0) * k;
  const lines = (x0: number, x1: number, y: number, mid: boolean) => { c.fillStyle = ink; for (const l of p.lines) if (l.ar) { put(c, l.ar, mid ? (x0 + x1) / 2 : x1, y + AR * u / 2, u, x1 - x0, mid ? 'center' : 'right'); y += AR * u; } for (const l of p.lines) if (l.en) { put(c, l.en, mid ? (x0 + x1) / 2 : x0, y + EN * u / 2, u, x1 - x0, mid ? 'center' : 'left'); y += EN * u; } };
  if (post) { arrow(c, p.arrow, right ? w - pad - .55 * u : pad + .55 * u, p.h * k / 2, 1.15 * u, ink); const x = right ? pad : pad + 1.6 * u; refs(x, p.h * k / 2 - SHIELD * u / 2); const ls = p.lines.reduce((a, l) => a + (l.ar ? AR : 0) + (l.en ? EN : 0), 0) * u; lines(x + wide, right ? w - pad - 1.4 * u : w - pad, p.h * k / 2 - ls / 2, false); return; }
  if (p.down.length) { const foot = .95 * u, body = p.h * k - foot, ls = p.lines.reduce((a, l) => a + (l.ar ? AR : 0) + (l.en ? EN : 0), 0) * u; refs(pad * 1.2, (body + pad * .5) / 2 - SHIELD * LARGE * u / 2, LARGE); lines(pad * 1.6 + wide * LARGE, w - pad * 1.2, (body + pad * .5 - ls) / 2, true); for (const l of p.down) arrow(c, 'down', (l - p.lat + p.w / 2) * k, p.h * k - foot / 2 - pad * .4, .85 * u, ink); return; }
  const y = pad * .8; arrow(c, p.arrow, right ? w - pad - .55 * u : pad + .55 * u, y + HEAD_H * u / 2, 1.2 * u, ink);
  const x = right ? pad : w - pad - wide; refs(x, y + (HEAD_H - SHIELD) * u / 2); c.fillStyle = ink;
  if (p.dist) { const [en, ar] = km(p.dist), m = right ? (x + wide + w - pad - 1.2 * u) / 2 : (pad + 1.2 * u + x) / 2; put(c, ar, m, y + HEAD_H * u * .26, u * .74, 2 * u, 'center', 600); put(c, en, m, y + HEAD_H * u * .74, u * .74, 2 * u, 'center', 600); }
  lines(pad, w - pad, y + HEAD_H * u, false);
}

// Shapes ----------------------------------------------------------------------------------------------------------------
/** What a vertex belongs to: 0 steel, 1 lit board, 2 lamp, 3 board without lamps, 4 concrete. */
class Build {
  p: number[] = []; n: number[] = []; t: number[] = []; k: number[] = []; i: number[] = [];
  private v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, k: number) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.t.push(u, v); this.k.push(k); return this.k.length - 1; }
  /** Board face, seen by a driver who looks along +x. */
  face(z0: number, z1: number, y0: number, y1: number, x: number, uv: number[], k: number) { const a = this.v(x, y0, z0, -1, 0, 0, uv[0], uv[1], k), b = this.v(x, y0, z1, -1, 0, 0, uv[2], uv[1], k), c = this.v(x, y1, z1, -1, 0, 0, uv[2], uv[3], k), d = this.v(x, y1, z0, -1, 0, 0, uv[0], uv[3], k); this.i.push(a, b, c, a, c, d); }
  /** Flat strip that only shows from behind. Thin boxes here shine through the board on some drivers. */
  back(z0: number, z1: number, y0: number, y1: number, x: number) { const q = [[y0, z0], [y1, z0], [y1, z1], [y0, z1]].map(([y, z]) => this.v(x, y, z, 1, 0, 0, 0, 0, 0)); this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, k = 0) {
    for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]] as const) { const h = [sx / 2, sy / 2, sz / 2], b = (ax + 1) % 3, c = (ax + 2) % 3, q: number[] = []; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const o = [0, 0, 0], n = [0, 0, 0]; o[ax] = s * h[ax]; o[b] = i * h[b]; o[c] = j * h[c]; n[ax] = s; q.push(this.v(x + o[0], y + o[1], z + o[2], n[0], n[1], n[2], 0, 0, k)); } s > 0 ? this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]) : this.i.push(q[0], q[2], q[1], q[0], q[3], q[2]); }
  }
  /** Round pipe along points in the plane across the road. */
  pipe(l: [z: number, y: number][], r: number, seg = 10) {
    let last = -1; l.forEach((q, m) => { const a = l[Math.max(0, m - 1)], b = l[Math.min(l.length - 1, m + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tz = (b[0] - a[0]) / d, ty = (b[1] - a[1]) / d, at = this.k.length; for (let s = 0; s <= seg; s++) { const w = s / seg * 2 * Math.PI, cx = Math.cos(w), cn = Math.sin(w), ny = cn * -tz, nz = cn * ty; this.v(cx * r, q[1] + ny * r, q[0] + nz * r, cx, ny, nz, 0, 0, 0); } if (last >= 0) for (let s = 0; s < seg; s++) { const p = last + s, o = at + s; this.i.push(p, p + 1, o, p + 1, o + 1, o); } last = at; });
  }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(this.k, 1)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}

function material(map: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: .42, metalness: 0 }); m.customProgramCacheKey = () => 'dd-guide';
  m.onBeforeCompile = s => {
    s.uniforms.uNight = env.uNight; s.uniforms.uWet = env.uWet; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKind;varying float vKind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind=aKind;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vKind;uniform float uNight,uWet;float K;vec3 gSign;')
      // A sharper mip level than usual: the letters have to be read from far away.
      .replace('#include <map_fragment>', 'K=floor(vKind+.5);bool face=K==1.||K==3.;gSign=texture2D(map,vMapUv,-.7).rgb;diffuseColor.rgb=face?gSign:K==4.?vec3(.42,.40,.36):K==2.?vec3(.5):vec3(.33,.345,.35);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=face?.5:K==4.?.9:.46;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=K==0.?.35:0.;')
      // At night: lamps under the gantry light the board from below, and the sheeting throws the headlights back to the driver.
      .replace('#include <emissivemap_fragment>', 'if(face)totalEmissiveRadiance+=gSign*uNight*((K==1.?.2:.04)+.28*smoothstep(150.,18.,length(vViewPosition)));if(K==2.)totalEmissiveRadiance+=vec3(1.,.93,.8)*uNight*2.2;');
  }; return m;
}

interface Live { g: Guide; sig: string; o: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> }
/** Direction boards over and beside the road. One mesh, one picture and one draw call for each gantry. The layout is in src/core/guideSigns.ts. */
export class Gantries {
  readonly group = new THREE.Group(); private live = new Map<string, Live>(); private plans: Guide[] = []; private want: Guide[] = []; private held = new Set<string>();
  private dirty = true; private work: SignBoard[][] | null = null; private next: Guide[] = []; private x = 1e9; private y = 0; private sx = 1e9; private sy = 0; private font = false; private last = 0; private gates = 0;
  readonly stats = { plan: 0, build: 0, boards: 0 };
  /** avoid: toll gates and other things across the road */
  constructor(private s: Scene3, private names: () => Names, private avoid: () => readonly Spot[] = () => []) {
    s.scene.add(this.group); s.onTile.push(() => { this.dirty = true; }); s.onDrop.push(() => { this.dirty = true; }); s.onRebase.push(() => { for (const l of this.live.values()) s.p(l.g.x, l.g.y, l.g.z, l.o.position); });
    const ok = () => { this.font = true; }; Promise.all([500, 700].map(w => document.fonts.load(`${w} 40px "Readex Pro Variable"`, 'Aأ5'))).then(ok, ok); setTimeout(ok, 4000);
  }

  /** x, y: where the camera is. Plans in small steps after the map changed, builds at most one gantry per frame. */
  update(x: number, y: number) {
    const w = this.s.world, jump = Math.hypot(x - this.x, y - this.y) > 700, gates = this.avoid().length; if (gates !== this.gates) { this.gates = gates; this.dirty = true; }
    if (!this.work && (this.dirty || Math.hypot(x - this.x, y - this.y) > 450)) {
      this.dirty = false; if (jump) this.plans = []; this.x = x; this.y = y; const m = new Map<string, SignBoard[]>();
      for (const t of w.tiles.values()) if (Math.max(Math.abs(t.ox + 500 - x), Math.abs(t.oy + 500 - y)) < 3400) for (const q of t.signs) { const k = `${q.from}_${q.node}`; (m.get(k) ?? m.set(k, []).get(k)!).push(q); }
      this.work = [...m.values()]; this.next = [];
    }
    const t0 = performance.now(), slice = Math.max(1.2, Math.min(60, (t0 - this.last) * .05)); this.last = t0; // 5 % of a frame
    if (this.work) {
      const all = !this.plans.length; while (this.work.length && (all || performance.now() - t0 < slice)) this.next.push(...planApproach(w, this.work.pop()!, this.names(), this.avoid())); this.stats.plan = Math.max(this.stats.plan * .98, performance.now() - t0);
      if (!this.work.length) {
        this.work = null; const old = new Set(this.plans.map(g => g.key)); this.plans = thin(this.next); w.standing.set('guides', guidePosts(this.plans)); this.sx = 1e9;
        // An advance board whose exit was not loaded yet must not pop up in front of the car.
        if (!all) for (const g of this.plans) if (g.dist && !old.has(g.key) && Math.hypot(g.x - x, g.y - y) < 280) this.held.add(g.key);
      }
    }
    if (!this.font) return; const [far, cap, ppm] = CAP[this.s.tier.name];
    if (Math.hypot(x - this.sx, y - this.sy) > 20) { this.sx = x; this.sy = y; const d = (g: Guide) => Math.hypot(g.x - x, g.y - y); for (const k of this.held) { const g = this.plans.find(q => q.key === k); if (!g || d(g) > 300) this.held.delete(k); } this.want = this.plans.filter(g => !this.held.has(g.key) && d(g) < (g.kind === 'post' ? far * .5 : far)).sort((a, b) => d(a) - d(b)).slice(0, cap); const keep = new Set(this.want.map(g => g.key)); for (const [k, l] of this.live) if (!keep.has(k)) this.drop(k, l); this.stats.boards = this.want.length; }
    for (const g of this.want) { const l = this.live.get(g.key); if (l?.g === g) continue; const sig = JSON.stringify(g); if (l) { if (l.sig === sig) { l.g = g; continue; } this.drop(g.key, l); } const t1 = performance.now(); this.live.set(g.key, { g, sig, o: this.make(g, ppm) }); this.stats.build = Math.max(this.stats.build * .9, performance.now() - t1); break; }
  }
  private drop(k: string, l: Live) { this.group.remove(l.o); l.o.geometry.dispose(); l.o.material.map!.dispose(); l.o.material.dispose(); this.live.delete(k); }

  private make(g: Guide, ppm: number) {
    const post = g.kind === 'post', em = g.em, ps = post ? g.panels.slice().sort((a, b) => ROW[a.arrow] - ROW[b.arrow]) : g.panels, wide = post ? ps[0].w : ps.reduce((a, p) => a + p.w, 0), tall = post ? ps.reduce((a, p) => a + p.h, 0) : g.top - g.under, tab = ps.some(p => p.exit) ? TAB_H * em : 0;
    const k = Math.min(post ? ppm * 2.4 : ppm, 2044 / wide), W = Math.ceil(wide * k), H = Math.ceil((tall + tab) * k), cv = document.createElement('canvas'), b = new Build(); cv.width = W; cv.height = H; const c = cv.getContext('2d', { alpha: false })!; c.fillStyle = INK[g.theme][0]; c.fillRect(0, 0, W, H);
    const uv = (x: number, y: number, w: number, h: number) => [x * k / W, 1 - (y + h) * k / H, (x + w) * k / W, 1 - y * k / H], stay = 1.1 * em, y0 = g.under;
    if (post) {
      c.save(); frame(c, wide * k, tall * k, k * .45, g.theme); let y = 0; ps.forEach((p, i) => { c.save(); c.translate(0, y * k); if (i) { c.fillStyle = INK[g.theme][1]; c.fillRect(k * .04, -k * .015, wide * k - k * .08, k * .03); } drawPanel(c, p, em, k, g.theme, true); c.restore(); y += p.h; }); c.restore();
      const z = ps[0].lat; b.face(z - wide / 2, z + wide / 2, y0, y0 + tall, -.12, uv(0, 0, wide, tall), 3); b.box(-.09, y0 + tall / 2, z, .05, tall, wide); for (const q of g.posts) { const f = q.z - g.z; b.pipe([[q.lat, f], [q.lat, y0 + tall - .1]], .065, 8); b.box(0, f + .22, q.lat, .4, .16, .4, 4); }
      if (tab) { /* roadside boards of a motorway without room for a gantry */ const p = ps.find(q => q.exit)!, w = Math.min(2.6 * em, wide); c.save(); c.translate(0, tall * k); this.exit(c, p.exit, w * k, tab * k, k * .45); c.restore(); b.face(z + wide / 2 - w, z + wide / 2, y0 + tall + .03, y0 + tall + .03 + tab, -.12, uv(0, tall, w, tab), 3); b.box(-.09, y0 + tall + .03 + tab / 2, z + wide / 2 - w / 2, .05, tab, w); }
    } else {
      let x = 0; for (const p of ps) {
        const l = p.lat - p.w / 2, r = p.lat + p.w / 2; c.save(); c.translate(x * k, 0); if (!g.joined) frame(c, p.w * k, p.h * k, k, g.theme); else if (x) { c.fillStyle = INK[g.theme][1]; c.fillRect(-k * .035, k * .1, k * .07, p.h * k - k * .2); } drawPanel(c, p, em, k, g.theme, false); c.restore();
        b.face(l, r, y0, y0 + p.h, FACE, uv(x, 0, p.w, p.h), 1); b.box(FACE + .05, y0 + p.h / 2, p.lat, .08, p.h, p.w - .01);
        if (p.exit) { const w = Math.min(2.6 * em, p.w), z = p.turn > 0 && p.arrow.includes('left') ? l : r - w; c.save(); c.translate(x * k, (tall) * k); this.exit(c, p.exit, w * k, tab * k, k); c.restore(); b.face(z, z + w, y0 + p.h + .04, y0 + p.h + .04 + tab, FACE, uv(x, tall, w, tab), 1); b.box(FACE + .05, y0 + p.h + .04 + tab / 2, z + w / 2, .06, tab, w); }
        // stiffeners behind the board, and the lamps under it
        for (let n = Math.max(2, Math.round(p.w / 2.4)), i = 0; i < n; i++) { const z = l + p.w * (i + .5) / n; b.back(z - .05, z + .05, y0 - .05, y0 + p.h + .05, FACE + .16); b.box(FACE - .42, y0 - .1, z, 1.05, .06, .07); b.box(FACE - .92, y0 - .16, z, .16, .1, .46, 0); b.box(FACE - .9, y0 - .1, z, .1, .03, .4, 2); }
        b.box(FACE + .04, y0 - .1, p.lat, .07, .07, p.w); x += p.w;
      }
      if (g.joined) { c.save(); c.strokeStyle = INK[g.theme][1]; c.lineWidth = k * .07; c.beginPath(); c.roundRect(k * .08, k * .08, wide * k - k * .16, tall * k - k * .16, k * .16); c.stroke(); c.restore(); }
      const lo = Math.min(...ps.map(p => p.h)), by = y0 + Math.max(1.1, lo * .52), rad = g.kind === 'arm' ? .25 : wide > 14 ? .29 : .24, q = 1.7, bend = (z: number, side: number): [number, number][] => Array.from({ length: 7 }, (_, i) => { const a = i / 6 * Math.PI / 2; return [z - side * q * (1 - Math.cos(a)), by - q + q * Math.sin(a)]; });
      const L = g.posts.find(p => p.lat < 0), R = g.posts.find(p => p.lat > 0), line: [number, number][] = []; if (L) line.push([L.lat, L.z - g.z], [L.lat, (by + L.z - g.z) / 2], ...bend(L.lat, -1)); else line.push([ps[0].lat - ps[0].w / 2 + .15, by]); if (R) line.push(...bend(R.lat, 1).reverse(), [R.lat, (by + R.z - g.z) / 2], [R.lat, R.z - g.z]); else { const p = ps[ps.length - 1]; line.push([p.lat + p.w / 2 - .15, by]); } b.pipe(line, rad, 12);
      for (const p of g.posts) b.box(0, p.z - g.z + .35, p.lat, stay, .5, stay, 4);
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.s.tier.aniso; const o = new THREE.Mesh(b.geometry(), material(t)); o.castShadow = true; o.receiveShadow = true; o.rotation.y = g.h; this.s.p(g.x, g.y, g.z, o.position); this.group.add(o); return o;
  }
  /** White tab with dark text on every board: EXIT in two languages, one above the other, and a large number. Proportions of picture 1721944329. */
  private exit(c: Ctx, n: string, w: number, h: number, k: number) { frame(c, w, h, k * .8, 'white'); put(c, 'مخرج', w * .28, h * .30, h * .40, w * .42, 'center', 600); put(c, 'EXIT', w * .28, h * .70, h * .34, w * .42, 'center', 600); put(c, n, w * .72, h * .53, h * .78, w * .42, 'center', 700); }
}
