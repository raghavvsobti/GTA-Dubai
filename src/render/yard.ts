import * as THREE from 'three';
import { again } from '../core/again';
import { bayState, type Bay } from '../game/drive';
import { HILL, hillAt, LANE, TASK_TEXT, toWorld, YARD, YARD_TEXT, type YardRun } from '../game/yard';
import { env } from './materials';
import type { Scene3 } from './scene';

const FONT = '"Readex Pro Variable", "Noto Sans Arabic", Arial, sans-serif', W = 1024, H = 1024, KERB = .14, X = YARD.length / 2, Y = YARD.width / 2;
/** Cells of the shared picture: the sign over the gate, one board per area, words on the ground, plain white. */
const CELL = { sign: [0, 0, 1024, 208], angle: [0, 212, 508, 200], garage: [512, 212, 508, 200], parallel: [0, 416, 508, 200], hill: [512, 416, 508, 200], brake: [0, 620, 508, 200], wait: [512, 620, 508, 200], stop: [0, 824, 300, 196], forty: [304, 824, 300, 196], white: [700, 860, 120, 120] } as const;
type Cell = keyof typeof CELL;
/** Heads of the flood lights, yard metres. */
const LAMPS: [number, number, number][] = [[-22, 12.9, 8.4], [22, 12.9, 8.4], [-9, -25.6, 8.4], [15, -25.6, 8.4], [38, -25.6, 8.4], [-33, -25.8, 8.4]];
const PALMS: [number, number, number][] = [[-31, 13.4, .9], [-11, 12.4, 1], [0, 13.6, .85], [11, 12.3, .95], [31, 13.2, 1], [-29, -2.6, .8], [30, -2.2, .85], [2, -25.8, .8], [27, -25.8, .9]];

function sheet() {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d')!; c.textBaseline = 'middle'; c.textAlign = 'center';
  const put = (s: string, x: number, y: number, px: number, wide: number, weight = 600) => { c.font = `${weight} ${px}px ${FONT}`; const w = c.measureText(s).width; if (w > wide) c.font = `${weight} ${px * wide / w}px ${FONT}`; c.direction = /[\u0600-\u06ff]/.test(s) ? 'rtl' : 'ltr'; c.fillText(s, x, y); };
  { const [x, y, w, h] = CELL.sign; c.fillStyle = '#0d5c63'; c.fillRect(x, y, w, h); c.fillStyle = '#e8b04a'; c.fillRect(x, h - 14, w, 14); /* three dunes, our own mark */ c.beginPath(); c.moveTo(30, 150); c.quadraticCurveTo(80, 40, 120, 92); c.quadraticCurveTo(150, 60, 190, 150); c.fill(); c.fillStyle = '#f7f5ee'; c.beginPath(); c.moveTo(70, 150); c.quadraticCurveTo(130, 86, 214, 150); c.fill(); put(YARD_TEXT.name.ar, 620, 62, 78, 760, 700); put(YARD_TEXT.name.en, 620, 146, 66, 760); }
  for (const k of ['angle', 'garage', 'parallel', 'hill', 'brake', 'wait'] as const) { const [x, y, w, h] = CELL[k], q = k === 'wait' ? { ar: 'منطقة الانتظار', en: 'Waiting area' } : TASK_TEXT[k]; c.fillStyle = '#0d5c63'; c.fillRect(x, y, w, h); c.strokeStyle = '#f7f5ee'; c.lineWidth = 7; c.beginPath(); c.roundRect(x + 10, y + 10, w - 20, h - 20, 16); c.stroke(); c.fillStyle = '#f7f5ee'; put(q.ar, x + w / 2, y + 66, 62, w - 60, 700); put(q.en, x + w / 2, y + 138, 50, w - 60); }
  c.fillStyle = '#fff'; { const [x, y, w] = CELL.stop; put('قف', x + w / 2, y + 48, 92, w - 20, 700); put('STOP', x + w / 2, y + 146, 96, w - 20, 700); } { const [x, y, w, h] = CELL.forty; put('40', x + w / 2, y + h / 2 + 8, 200, w - 20, 700); } { const [x, y, w, h] = CELL.white; c.fillRect(x, y, w, h); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Light of the masts, added to the colour of every surface of the yard. Real lamps would change the shaders of the whole city. */
const POOL = `uniform vec3 uAt,uLamp[${LAMPS.length}];vec3 pool(vec3 w,vec3 n){vec3 p=w-uAt;float s=.05;for(int i=0;i<${LAMPS.length};i++){vec3 d=uLamp[i]-p;float q=dot(d,d);s+=(.25+.75*max(0.,dot(n,d)/sqrt(q)))/(1.+q*.012+q*q*.00006);}return vec3(1.,.93,.80)*s*1.45;}\n`;

/** Triangles in the axes of the city, metres from the middle of the yard, so the shaders of the city fit. */
class Shape {
  p: number[] = []; n: number[] = []; c: number[] = []; u: number[] = []; k: number[] = []; g: number[] = []; colour = new THREE.Color(1, 1, 1); kind = 0; glow = 0;
  constructor(private cos: number, private sin: number) {}
  tri(...v: number[][]) { const a = v.map(q => [q[0] * this.cos - q[1] * this.sin, q[2], -(q[0] * this.sin + q[1] * this.cos)]), U = [a[1][0] - a[0][0], a[1][1] - a[0][1], a[1][2] - a[0][2]], V = [a[2][0] - a[0][0], a[2][1] - a[0][1], a[2][2] - a[0][2]], n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], l = Math.hypot(...n) || 1; a.forEach((q, i) => { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(this.colour.r, this.colour.g, this.colour.b); this.u.push(v[i][3] ?? 0, v[i][4] ?? 0); this.k.push(this.kind); this.g.push(this.glow); }); }
  /** Corners run counter-clockwise when you look at the face. */
  quad(a: number[], b: number[], c: number[], d: number[]) { this.tri(a, b, c); this.tri(a, c, d); }
  as(c: number, glow = 0) { this.colour.set(c); this.glow = glow; return this; }
  /** Upright box. h turns it, tilt lifts the far end of l. */
  box(x: number, y: number, z: number, l: number, w: number, t: number, h = 0, bottom = false) { const c = Math.cos(h), s = Math.sin(h), q = (f: number, g: number, e: number) => [x + c * f * l / 2 - s * g * w / 2, y + s * f * l / 2 + c * g * w / 2, z + e * t], A = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; this.quad(...A.map(([f, g]) => q(f, g, 1)) as [number[], number[], number[], number[]]); if (bottom) this.quad(...[...A].reverse().map(([f, g]) => q(f, g, 0)) as [number[], number[], number[], number[]]); for (let i = 0; i < 4; i++) { const [a, b] = A[i], [d, e] = A[(i + 1) % 4]; this.quad(q(a, b, 0), q(d, e, 0), q(d, e, 1), q(a, b, 1)); } }
  /** Round post between two heights. */
  post(x: number, y: number, z0: number, z1: number, r0: number, r1 = r0, n = 8) { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, P = (t: number, r: number, z: number) => [x + Math.cos(t) * r, y + Math.sin(t) * r, z]; this.quad(P(a, r0, z0), P(b, r0, z0), P(b, r1, z1), P(a, r1, z1)); this.tri(P(a, r1, z1), P(b, r1, z1), [x, y, z1]); } }
  /** Flat outline with a kerb around it. */
  pad(o: [number, number][], z: number, top: number, side: number) { const mx = o.reduce((s, q) => s + q[0], 0) / o.length, my = o.reduce((s, q) => s + q[1], 0) / o.length, inr = o.map(([x, y]) => { const l = Math.hypot(mx - x, my - y); return [x + (mx - x) / l * .16, y + (my - y) / l * .16]; }); for (let i = 0; i < o.length; i++) { const j = (i + 1) % o.length, a = o[i], b = o[j], c = inr[i], d = inr[j]; this.kind = side; this.quad([...a, 0], [...b, 0], [...b, z], [...a, z]); this.quad([...a, z], [...b, z], [...d, z], [...c, z]); this.kind = top; this.tri([mx, my, z], [...c, z], [...d, z]); } }
  /** Mark on the ground that follows the hill. */
  mark(x: number, y: number, l: number, w: number, h = 0, cell: Cell = 'white', up = .012) {
    const n = Math.abs(y - HILL.y) < 3 ? Math.max(1, Math.ceil(l * Math.abs(Math.cos(h)) / .5 + w * Math.abs(Math.sin(h)) / .5)) : 1, c = Math.cos(h), s = Math.sin(h), [cx, cy, cw, ch] = CELL[cell], pl = cell === 'white', u0 = pl ? .74 : cx / W, u1 = pl ? .74 : (cx + cw) / W, v0 = pl ? .11 : 1 - (cy + ch) / H, v1 = pl ? .11 : 1 - cy / H;
    const q = (f: number, g: number) => { const px = x + c * f * l - s * g * w, py = y + s * f * l + c * g * w; return [px, py, hillAt(px, py) + up, u1 - (g + .5) * (u1 - u0), v0 + (f + .5) * (v1 - v0)]; }; for (let i = 0; i < n; i++) { const a = i / n - .5, b = (i + 1) / n - .5; this.quad(q(a, -.5), q(b, -.5), q(b, .5), q(a, .5)); }
  }
  /** Arrow along h. */
  arrow(x: number, y: number, h: number) { const c = Math.cos(h), s = Math.sin(h), P = (f: number, g: number) => { const px = x + c * f - s * g, py = y + s * f + c * g; return [px, py, hillAt(px, py) + .012, .74, .11]; }; this.quad(P(-1.6, -.09), P(.3, -.09), P(.3, .09), P(-1.6, .09)); this.tri(P(.3, -.42), P(1.6, 0), P(.3, .42)); }
  bay(b: Bay, w = .1) { const c = Math.cos(b.h), s = Math.sin(b.h), at = (f: number, g: number) => [b.x + c * f - s * g, b.y + s * f + c * g] as const; for (const k of [-1, 1]) this.mark(...at(0, k * b.w / 2), b.l, w, b.h); }
  get empty() { return !this.p.length; }
  geometry() { const g = new THREE.BufferGeometry(), a = (k: string, v: number[], n: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); a('position', this.p, 3); a('normal', this.n, 3); a('color', this.c, 3); a('uv', this.u, 2); a('aKind', this.k, 1); a('aGlow', this.g, 1); a('aWall', this.k.flatMap(k => [k, 0]), 2); g.computeBoundingSphere(); return g; }
}
const rounded = (x0: number, x1: number, y0: number, y1: number, r: number) => { const o: [number, number][] = []; for (const [cx, cy, a] of [[x1 - r, y0 + r, -Math.PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI]]) for (let i = 0; i <= 5; i++) { const b = a + i / 5 * Math.PI / 2; o.push([cx + Math.cos(b) * r, cy + Math.sin(b) * r]); } return o; };

/** The yard of the institute, drawn from the layout of a run. Seven draw calls and the palms. Create it once per session, call update every frame, dispose at the end. */
export class YardView {
  readonly group = new THREE.Group(); private own: { dispose(): void }[] = []; private uni = { uAt: { value: new THREE.Vector3() }, uLamp: { value: [] as THREE.Vector3[] } }; private cones!: THREE.InstancedMesh; private marks: THREE.Mesh; private marksMat: THREE.MeshBasicMaterial; private rev = -1; private state = ''; private dead = false; private cos: number; private sin: number;
  constructor(private s: Scene3, private run: YardRun) {
    const h = run.site.h, c = this.cos = Math.cos(h), n = this.sin = Math.sin(h); this.uni.uLamp.value = LAMPS.map(([x, y, z]) => new THREE.Vector3(x * c - y * n, z, -(x * n + y * c))); this.group.name = 'yard'; s.scene.add(this.group);
    const tex = this.sheet(), add = (g: THREE.BufferGeometry, m: THREE.Material, cast: boolean, order = 0) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; o.renderOrder = order; o.matrixAutoUpdate = false; this.group.add(o); this.own.push(g, m); return o; };
    add(this.ground(), this.ground0(), false, 1); add(this.walls(), this.borrow(s.mats.wall, 'yard-wall', { side: THREE.DoubleSide }), true); const solid = this.lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .1, side: THREE.DoubleSide }), 'yard-solid', 0, .6); add(this.things(), solid, true);
    add(this.boards(), this.lit(new THREE.MeshStandardMaterial({ map: tex, roughness: .5 }), 'yard-board', .35, .4), true); add(this.paint(), this.lit(new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: .62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 }), 'yard-paint'), false, 2);
    const cone = this.cone(); this.cones = new THREE.InstancedMesh(cone, solid, run.layout.cones.length); this.cones.castShadow = this.cones.receiveShadow = true; this.cones.frustumCulled = false; this.group.add(this.cones); this.own.push(cone, this.cones);
    this.marksMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .5, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -6 }); this.marks = new THREE.Mesh(new THREE.BufferGeometry(), this.marksMat); this.marks.renderOrder = 3; this.marks.frustumCulled = false; this.group.add(this.marks); this.own.push(this.marksMat); void this.palms(); this.update(0);
  }
  private shape() { return new Shape(this.cos, this.sin); }
  private sheet() { const t = sheet(); t.anisotropy = this.s.tier.aniso; this.own.push(t); void Promise.all([600, 700].map(w => document.fonts.load(`${w} 40px "Readex Pro Variable"`, 'Aأ5'))).then(() => { if (this.dead) return; const q = sheet(); t.image = q.image; t.needsUpdate = true; q.dispose(); }, () => { /* the system typeface stays */ }); return t; }

  // Materials ----------------------------------------------------------------------------------------------------------------
  /** A material of the city with the lamps of the yard instead of street lamps. */
  private borrow(base: THREE.MeshStandardMaterial, key: string, p: THREE.MeshStandardMaterialParameters = {}) {
    const m = new THREE.MeshStandardMaterial({ roughness: .9, ...p }); m.onBeforeCompile = (sh, r) => { base.onBeforeCompile(sh, r); Object.assign(sh.uniforms, this.uni); sh.fragmentShader = POOL + sh.fragmentShader.replace(/totalEmissiveRadiance\+=diffuseColor\.rgb\*vec3\(1\.,\.74,\.44\)\*\.\d+\*uNight;/, 'totalEmissiveRadiance+=diffuseColor.rgb*pool(vW,normalize(vWN))*uNight;'); }; m.onBeforeRender = base.onBeforeRender; m.customProgramCacheKey = () => `${key}${base.customProgramCacheKey()}`; return m;
  }
  private ground0() { return this.borrow(this.s.mats.walk, 'yard-ground'); }
  private lit(m: THREE.MeshStandardMaterial, key: string, own = 0, lamp = 1) {
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, this.uni); sh.uniforms.uNight = env.uNight; sh.uniforms.uWet = env.uWet; sh.uniforms.uDust = env.uDust; const inst = '#ifdef USE_INSTANCING\nvYp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;vYn=mat3(instanceMatrix)*normal;\n#else\nvYp=(modelMatrix*vec4(position,1.)).xyz;vYn=normal;\n#endif\n';
      sh.vertexShader = 'attribute float aGlow;varying vec3 vYp,vYn;varying float vGl;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${inst}vGl=aGlow;`);
      sh.fragmentShader = `${POOL}uniform float uNight,uWet,uDust;varying vec3 vYp,vYn;varying float vGl;\n` + sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.3,uWet*.5);diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.2*uWet),vec3(.40,.32,.22),uDust*.2);').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(pool(vYp,normalize(vYn))*${lamp.toFixed(2)}+${own.toFixed(2)})*uNight+diffuseColor.rgb*vGl*mix(.15,1.,uNight);`); };
    m.customProgramCacheKey = () => key; return m;
  }

  // Shapes -------------------------------------------------------------------------------------------------------------------
  private ground() {
    const g = this.shape(), L = this.run.layout, P = (x: number, y: number, z = 0) => [x, y, z]; g.kind = 2; for (let x = -X; x < X; x += 5) for (let y = -Y; y < Y; y += 5.5) g.quad(P(x, y), P(x + 5, y), P(x + 5, y + 5.5), P(x, y + 5.5));
    // Hill and the edge of the slab.
    const y0 = HILL.y - HILL.w / 2, y1 = HILL.y + HILL.w / 2; for (let x = HILL.x3; x < HILL.x0; x += .5) g.quad(P(x, y0, hillAt(x, HILL.y) + .004), P(x + .5, y0, hillAt(x + .5, HILL.y) + .004), P(x + .5, y1, hillAt(x + .5, HILL.y) + .004), P(x, y1, hillAt(x, HILL.y) + .004));
    g.kind = 3; for (const [ax, ay, bx, by] of [[-X, -Y, X, -Y], [X, -Y, X, Y], [X, Y, -X, Y], [-X, Y, -X, -Y]]) g.quad(P(ax, ay, -.6), P(bx, by, -.6), P(bx, by), P(ax, ay));
    for (const [i, q] of L.islands.entries()) g.pad(rounded(q.x0, q.x1, q.y0, q.y1, 1.2), KERB, i ? 1 : 0, 3);
    // Verges behind the fence line, the pad of the waiting area, and the kerbs at the back of two bays.
    for (const [x0, x1, b0, b1, k] of [[-X, X, 25, Y, 1], [43.8, X, -Y, 25, 1], [-X, -43.8, -Y, 25, 1], [-32.7, -23.3, -26.5, -16.5, 0], [-33, 43.8, -Y, -24, 1]] as const) g.pad([[x0, b0], [x1, b0], [x1, b1], [x0, b1]], KERB + (k ? 0 : .012), k, 3);
    g.kind = 3; for (const b of L.blocks) if (b.kind === 'kerb' && b.w === .3) g.box(b.x, b.y, 0, b.l, b.w, KERB);
    // Drive from the gate to the street.
    const { site } = this.run, w = this.s.world, len = site.gap + .6, at = (x: number, t: number) => { const [a, b] = toWorld(site, x, -Y - len * t); return P(x, -Y - len * t, t === 0 ? 0 : t === 1 ? -.1 : w.terrain(a, b) - site.z + .2); }; g.kind = 2; for (let x: number = LANE.gate[0]; x < LANE.gate[1]; x += 2) for (let i = 0; i < 4; i++) g.quad(at(x, (i + 1) / 4), at(x + 2, (i + 1) / 4), at(x + 2, i / 4), at(x, i / 4));
    return g.geometry();
  }
  private walls() {
    const g = this.shape(); g.kind = 3; for (const k of [-1, 1]) { const y = HILL.y + k * (HILL.w / 2 + .1); for (let x = HILL.x3; x < HILL.x0; x += 1) { const a = hillAt(x, HILL.y) + .34, b = hillAt(x + 1, HILL.y) + .34, i = y - .1, o = y + .1; g.quad([x, i, 0], [x + 1, i, 0], [x + 1, i, b], [x, i, a]); g.quad([x + 1, o, 0], [x, o, 0], [x, o, a], [x + 1, o, b]); g.quad([x, i, a], [x + 1, i, b], [x + 1, o, b], [x, o, a]); } for (const x of [HILL.x3, HILL.x0]) g.box(x, y, 0, .2, .2, .4); }
    // Plinth of the fence with an opening for the gate.
    g.kind = 1; const t = .22, r = .6; g.box(0, Y - .15, 0, 2 * X, t, r); for (const k of [-1, 1]) g.box(k * (X - .15), 0, 0, t, 2 * Y, r); const [a, b] = LANE.gate; g.box((-X + a) / 2, -Y + .15, 0, a + X, t, r); g.box((b + X) / 2, -Y + .15, 0, X - b, t, r);
    // Office
    g.kind = 1; g.box(-28, -25, KERB, 5.2, 2.4, 2.8); return g.geometry();
  }
  private things() {
    const g = this.shape(), steel = 0x9aa3a6, teal = 0x0d5c63, [g0, g1] = LANE.gate, rail = (x0: number, y0: number, x1: number, y1: number) => { const l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(l / 3)), h = Math.atan2(y1 - y0, x1 - x0); g.as(teal); for (let i = 0; i <= n; i++) g.box(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, .6, .07, .07, 1.45, h); g.as(steel); for (const z of [.82, 1.1, 1.38, 1.66, 1.94]) g.box((x0 + x1) / 2, (y0 + y1) / 2, z, l, .035, .045, h, true); };
    const y = Y - .15, x = X - .15; rail(-x, y, x, y); rail(-x, -y, -x, y); rail(x, -y, x, y); rail(-x, -y, g0, -y); rail(g1, -y, x, -y);
    // Gate: two posts, a beam for the sign, a closed barrier.
    for (const k of [g0 - .2, g1 + .2]) g.as(teal).box(k, -y, 0, .42, .42, 5.6); g.as(teal).box((g0 + g1) / 2, -y, 5.3, g1 - g0 + .8, .3, .3, 0, true); g.as(0x2c3236).box(g1 - .3, -y + .1, 0, .4, .4, 1.05); for (let i = 0; i < 12; i++) g.as(i % 2 ? 0xf2f2ee : 0xc0281f).box(g1 - .7 - i * .78, -y + .1, .92, .78, .07, .1, 0, true);
    for (const [lx, ly, lz] of LAMPS) { g.as(0x7d878b); g.post(lx, ly, KERB, lz - .1, .11, .06); g.box(lx, ly, KERB, .5, .5, .1); g.box(lx, ly, lz - .16, 1.7, .08, .08, 0, true); for (const k of [-.62, .62]) { g.as(0x3a4246).box(lx + k, ly, lz - .08, .5, .42, .1, 0, true); g.as(0xfff1d2, 7).box(lx + k, ly, lz - .1, .42, .34, .02, 0, true); } }
    // Shade over the waiting area: four posts and a sail with two high corners.
    const cx = -28, cy = -20.2, ax = 4.2, ay = 3, hi = (u: number, v: number) => 3.05 + .75 * u * v - .28 * (1 - u * u) * (1 - v * v) * .8; g.as(steel); for (const u of [-1, 1]) for (const v of [-1, 1]) g.post(cx + u * ax, cy + v * ay, KERB, hi(u, v) + .06, .06, .05); g.as(0xe6d8bb); const N = 8, q = (i: number, j: number) => { const u = i / N * 2 - 1, v = j / N * 2 - 1, e = 1 - .10 * (1 - v * v), f = 1 - .12 * (1 - u * u); return [cx + u * ax * e, cy + v * ay * f, hi(u, v)]; }; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) g.quad(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1));
    for (const bx of [-30.2, -26]) { for (let i = 0; i < 4; i++) g.as(0x9b6b3f).box(bx, cy - .26 + i * .14, KERB + .43, 2, .11, .04, 0, true); g.as(0x9b6b3f).box(bx, cy - .42, KERB + .66, 2, .04, .3, 0, true); g.as(0x3a4246); for (const k of [-.8, .8]) g.box(bx + k, cy - .08, KERB, .06, .5, .43); }
    // Office: roof, window, door.
    g.as(0xd8d2c4).box(-28, -25, KERB + 2.8, 5.6, 2.8, .16, 0, true); g.as(0x27414a, .9).box(-27.1, -23.78, KERB + 1, 2.4, .05, 1.1, 0, true); g.as(teal).box(-29.7, -23.78, KERB, .95, .06, 2.1); g.as(steel); for (const k of [-28.35, -27.1, -25.85]) g.box(k, -23.75, KERB + 1, .05, .05, 1.1);
    for (const [bx, by, w] of BOARDS) { g.as(steel); for (const k of [-w * .3, w * .3]) g.box(bx + k, by, KERB, .06, .06, 2.25); } return g.geometry();
  }
  private boards() {
    const g = this.shape(), face = (x: number, y: number, z: number, w: number, h: number, cell: Cell, flip = false) => { const [cx, cy, cw, ch] = CELL[cell], u0 = cx / W, u1 = (cx + cw) / W, v0 = 1 - (cy + ch) / H, v1 = 1 - cy / H, k = flip ? -1 : 1; g.quad([x - k * w / 2, y, z, u0, v0], [x + k * w / 2, y, z, u1, v0], [x + k * w / 2, y, z + h, u1, v1], [x - k * w / 2, y, z + h, u0, v1]); };
    const m = (LANE.gate[0] + LANE.gate[1]) / 2, y = -Y + .15; for (const f of [false, true]) face(m, y + (f ? .2 : -.2), 4.05, 9.3, 1.89, 'sign', f); for (const [x, by, w, cell, f] of BOARDS) { face(x, by + (f ? .05 : -.05), KERB + 1.5, w, w * .394, cell, f); face(x, by + (f ? -.05 : .05), KERB + 1.5, w, w * .394, cell, !f); } return g.geometry();
  }
  private paint() {
    const g = this.shape(), L = this.run.layout, A = L.areas, white = 0xe9e7df, yellow = 0xd9a21c, blue = 0x2f7fc4, line = (x0: number, y0: number, x1: number, y1: number, w = .1) => g.mark((x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0), w, Math.atan2(y1 - y0, x1 - x0));
    g.as(yellow); const E = .3; for (const [y0, y1, x0, x1] of [[LANE.north[0] + E, LANE.north[1] - E, -34, 34], [HILL.y - HILL.w / 2 + .15, HILL.y + HILL.w / 2 - .15, -34, 34]]) for (const y of [y0, y1]) line(x0, y, x1, y); line(-34, LANE.south[1] - E, 34, LANE.south[1] - E); for (const k of [-1, 1]) { line(k * (LANE.side[1] - E), -15.5, k * (LANE.side[1] - E), 23.5); for (const [a, b] of [[-4.5, 0], [8, 17.5]]) line(k * (LANE.side[0] - 1.6), a, k * (LANE.side[0] - 1.6), b); }
    g.as(white); for (const b of [A.garage.bay!, A.parallel.bay!]) for (const [ax, ay, bx, by] of b.lines) line(ax, ay, bx, by); { const b = A.angle.bay!; for (const q of [b, ...A.angle.spare]) { g.bay(q); g.mark(q.x + Math.cos(q.h) * q.l / 2, q.y + Math.sin(q.h) * q.l / 2, q.w, .1, q.h + Math.PI / 2); } }
    // Edge of the loop lane beside the bays.
    for (const [a, b] of [[-22.2, A.angle.bay!.x - 99], [-7.5, -A.garage.bay!.w / 2 - .4], [A.garage.bay!.w / 2 + .4, A.parallel.bay!.x - A.parallel.bay!.l / 2 - .5]]) if (b > a) for (let x = a; x < b - .5; x += 2) line(x, LANE.south[0], Math.min(b, x + 1.1), LANE.south[0]);
    for (const [x, y, h] of [[-20, -11, 0], [-1, -11.6, 0], [12, -11, 0], [40, -6, 1.5708], [40, 11, 1.5708], [18, 22, Math.PI], [2, 22, Math.PI], [-20, 22, Math.PI], [30, 4, Math.PI], [-26, 4, Math.PI], [-40, 14, -1.5708], [-40, -1, -1.5708], [-35.4, -21, 1.5708], [-40.6, -21, -1.5708]]) g.arrow(x, y, h);
    g.mark(HILL.line, HILL.y, .4, HILL.w - .5); g.mark(HILL.line + 3.6, HILL.y, 2.2, 2.6, Math.PI, 'stop'); g.mark(12, 22, 2.6, 3.2, Math.PI, 'forty'); for (let x = 5; x >= -30; x -= 5) for (const y of [20.1, 23.9]) g.mark(x, y, .12, .9); for (const y of [-26.9, -26.3, -25.7]) g.mark(-38, y, .3, 9.4);
    g.as(blue); for (const k of ['angle', 'garage', 'parallel', 'hill', 'brake'] as const) { const { x, y, h } = A[k].start, l = L.car.length + 1.6, w = 2.6; for (const s of [-1, 1]) g.mark(x, y + s * w / 2, l, .12, 0); for (const s of [-1, 1]) g.mark(x + s * l / 2, y, .12, w, 0); g.arrow(x, y, h); }
    return g.geometry();
  }
  private cone() { const g = new Shape(1, 0), red = 0xe2461b; g.as(0x1d1f20).box(0, 0, 0, .38, .38, .035); const r = (z: number) => .135 - (z - .035) / .68 * .108, b: [number, number, number][] = [[.035, .24, red], [.24, .38, 0xf1f1ea], [.38, .5, red], [.5, .6, 0xf1f1ea], [.6, .715, red]]; for (const [a, c, k] of b) g.as(k).post(0, 0, a, c, r(a), r(c), 12); return g.geometry(); }
  /** Date palms of the city, when their model has arrived. */
  private async palms() { try { const { loadProps, propMaterial } = await again(() => import('./city')), lib = await loadProps(); if (this.dead) return; const low = this.s.tier.name === 'low', o = new THREE.InstancedMesh(low ? lib.palm.far : lib.palm.near, propMaterial(), PALMS.length), m = new THREE.Matrix4(); PALMS.forEach(([x, y, k], i) => { m.makeRotationY(i * 2.4).scale(new THREE.Vector3(k, k, k)).setPosition(x * this.cos - y * this.sin, KERB, -(x * this.sin + y * this.cos)); o.setMatrixAt(i, m); }); o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); this.group.add(o); this.own.push(o); } catch (e) { console.warn('palms', e); } }

  // Frame --------------------------------------------------------------------------------------------------------------------
  /** Cones that fell, and the marks for the next step: blue box to wait in, green bay, dashed way in practice. */
  private redraw() {
    const r = this.run, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1); r.layout.cones.forEach((c, i) => { const x = c.x * this.cos - c.y * this.sin, z = -(c.x * this.sin + c.y * this.cos); if (c.down === null) q.identity(); else { const a = c.down + r.site.h, axis = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)); q.setFromAxisAngle(up.clone().cross(axis).normalize(), 1.42); } this.cones.setMatrixAt(i, m.compose(p.set(x, hillAt(c.x, c.y) + (c.down === null ? 0 : .17), z), q, one)); }); this.cones.instanceMatrix.needsUpdate = true;
    const g = this.shape(), a = r.area, l = r.layout.car.length; if (r.state === 'go') g.as(0x3f9be8).mark(a.start.x, a.start.y, l + 1.5, 2.5); else if (r.state === 'run') { if (a.bay) g.as(0x2fbf83).mark(a.bay.x, a.bay.y, a.bay.l - .4, a.bay.w - .5, a.bay.h); else if (a.task === 'hill') g.as(0x2fbf83).mark(HILL.line + .2 + l / 2 + .7, HILL.y, l + 1.1, 2.4); if (!r.test) for (const k of r.guide()) { g.as(k.dir > 0 ? 0xffffff : 0xffc233); let left = 0; for (let i = 1; i < k.p.length; i++) { const [x0, y0] = k.p[i - 1], [x1, y1] = k.p[i], d = Math.hypot(x1 - x0, y1 - y0); for (let s = left; s < d; s += .9) g.mark(x0 + (x1 - x0) * s / d, y0 + (y1 - y0) * s / d, .5, .11, Math.atan2(y1 - y0, x1 - x0), 'white', .02); left = (Math.ceil((d - left) / .9) * .9 + left - d); } } }
    this.marks.geometry.dispose(); this.marks.geometry = g.geometry(); this.marks.visible = !g.empty;
  }
  update(dt: number) {
    const r = this.run; this.s.p(r.site.x, r.site.y, r.site.z, this.group.position); this.uni.uAt.value.copy(this.group.position); const key = r.state + r.task; if (r.rev !== this.rev || key !== this.state) { this.rev = r.rev; this.state = key; this.redraw(); for (const o of this.group.children) if (!o.matrixAutoUpdate) o.updateMatrix(); }
    this.phase = (this.phase + dt) % 2; let k = .45 + .12 * Math.sin(this.phase * Math.PI); if (r.state === 'run' && r.area.bay) { const [x, y, h] = r.local(), c = r.o.drive.car.spec; if (bayState(r.area.bay, x, y, h, c.length, c.width).inside) k = .8; } this.marksMat.opacity = k * (1 - .35 * env.uNight.value);
  }
  private phase = 0;
  dispose() { this.dead = true; this.s.scene.remove(this.group); this.marks.geometry.dispose(); for (const o of this.own) o.dispose(); this.own = []; }
}
/** x, y, width, picture, reads from the north side. */
const BOARDS: [number, number, number, Cell, boolean][] = [[-9.2, -24.7, 2.6, 'angle', true], [3.6, -24.7, 2.6, 'garage', true], [22, -24.7, 2.6, 'parallel', true], [20, .4, 2.6, 'hill', true], [31, 18.2, 2.6, 'brake', true], [-24.6, -17.2, 1.9, 'wait', true]];
