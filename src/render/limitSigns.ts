import { usual } from './usual';
import * as THREE from 'three';
import { apart, LIMITS, limitSteps, MIN_SIZE, MINS, Mount, type LimitSign } from '../core/limitSigns';
import { limitPosts } from '../core/standing';
import type { Tile } from '../core/types';
import { env } from './materials';
import type { Scene3 } from './scene';

/** How far a street board of 0.6 m is drawn, metres. Larger boards reach further. */
const REACH: Record<Scene3['tier']['name'], number> = { low: 130, medium: 190, high: 260, ultra: 340 };
/** Boards at once, metres of travel before it looks again, milliseconds per frame for laying out tiles. */
const CAP = 384, MOVE = 12, BUDGET = .7;
/** The shared picture: four cells of 256 by five rows. The last cell is the plate. */
const COLS = 4, ROWS = 5, PLATE = 19, BLUE = LIMITS.length;
interface Kept { t: Tile; /** neighbours that were there when it was laid out */ sig: number; raw: LimitSign[]; own: LimitSign[] }

/** Speed limit boards beside every road. One draw call. The layout comes from src/core/limitSigns.ts, one tile at a time in the pauses between frames. */
export class LimitSigns {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.Material>; private kept = new Map<string, Kept>(); private job: { t: Tile; sig: number; g: Generator<void, LimitSign[], void> } | null = null; private a: THREE.InstancedBufferAttribute[]; private px = 1e9; private py = 0; private ox = 0; private oy = 0; private dirty = true; private look = true; private reach: number;
  /** for the performance report: milliseconds of the last refill and of the slowest frame of layout */ readonly stats = { boards: 0, fill: 0, slice: 0 };
  constructor(private s: Scene3) {
    this.reach = REACH[s.tier.name]; const g = shape(), attr = (k: string, n: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * n), n).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.a = [attr('iA', 4), attr('iB', 4), attr('iC', 2)]; g.instanceCount = 0;
    const m = this.mesh = new THREE.Mesh(g, material(picture(s.tier.aniso))); m.customDepthMaterial = depth(); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.visible = false; m.name = 'limits'; s.scene.add(m);
    s.onTile.push(() => { this.look = true; }); s.onDrop.push(k => { this.kept.delete(k); if (this.job?.t.key === k) this.job = null; this.dirty = this.look = true; });
  }
  /** Which of the eight neighbours are in the world, as bits. */
  private near(t: Tile) { let b = 0, i = 0; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) if (this.s.world.tiles.has(`${t.tx + x}_${t.ty + y}`)) b |= 1 << i++; else i++; return b; }

  update() {
    const s = this.s, c = s.camera.position, x = c.x + s.ox, y = s.oy - c.z; this.work(x, y);
    const down = s.world.standing.down, now = performance.now(); DOWN.value.forEach((v, i) => { const q = down[i]; if (q) v.set(q.x - s.ox, s.oy - q.y, q.dir, 1.45 * Math.min(1, ((now - q.at) / 650) ** 2) + 1e-3); else v.set(0, 0, 0, 0); });
    if (this.dirty || this.ox !== s.ox || this.oy !== s.oy || Math.hypot(x - this.px, y - this.py) > MOVE) this.fill(x, y);
  }
  /** Lays out the nearest tile that is new or got a new neighbour. The old boards stay until the new ones are ready. */
  private work(x: number, y: number) {
    // At 60 frames per second a slice is 0.7 ms. A slow device has fewer frames, so it may use a larger part of each.
    const t0 = performance.now(), limit = Math.min(40, Math.max(BUDGET, usual.ms / 20)); if (!this.job) {
      if (!this.look) return; let best: Tile | null = null, bd = this.reach * 2 + 200, sig = 0; for (const t of this.s.world.tiles.values()) { const d = Math.hypot(Math.max(t.ox - x, 0, x - t.ox - 1000), Math.max(t.oy - y, 0, y - t.oy - 1000)); if (d >= bd) continue; const n = this.near(t); if (this.kept.get(t.key)?.t === t && !(n & ~this.kept.get(t.key)!.sig)) continue; bd = d; best = t; sig = n; }
      if (!best) { this.look = false; return; } this.job = { t: best, sig, g: limitSteps(this.s.world, best) };
    }
    const j = this.job; let r; do r = j.g.next(); while (!r.done && performance.now() - t0 < limit); this.stats.slice = Math.max(this.stats.slice, performance.now() - t0); if (!r.done) return;
    this.job = null; if (this.s.world.tiles.get(j.t.key) !== j.t) return; this.kept.set(j.t.key, { t: j.t, sig: j.sig, raw: r.value, own: r.value }); this.dirty = true;
    for (const k of this.kept.values()) if (Math.abs(k.t.tx - j.t.tx) < 2 && Math.abs(k.t.ty - j.t.ty) < 2) k.own = apart(k.raw, [...this.kept.values()].filter(q => q !== k && Math.abs(q.t.tx - k.t.tx) < 2 && Math.abs(q.t.ty - k.t.ty) < 2).flatMap(q => q.raw));
    this.s.world.standing.set('limits', limitPosts([...this.kept.values()].flatMap(q => q.own)));
  }
  private fill(x: number, y: number) {
    const t0 = performance.now(), s = this.s, R = this.reach, [A, B, C] = this.a.map(a => a.array as Float32Array); this.dirty = false; this.look = true; this.px = x; this.py = y; this.ox = s.ox; this.oy = s.oy; let n = 0; const list: [number, LimitSign][] = [];
    for (const k of this.kept.values()) { if (Math.max(k.t.ox - x, 0, x - k.t.ox - 1000) > R * 2 || Math.max(k.t.oy - y, 0, y - k.t.oy - 1000) > R * 2) continue; for (const b of k.own) { const d = Math.hypot(b.x - x, b.y - y) / b.size * .6; if (d < R) list.push([d, b]); } }
    if (list.length > CAP) { list.sort((a, b) => a[0] - b[0]); list.length = CAP; }
    for (const [, b] of list) { const cell = LIMITS.indexOf(b.limit); if (cell < 0) continue; A.set([b.x - s.ox, b.z, s.oy - b.y, b.heading], n * 4); const top = b.up + b.size * .42; B.set(b.mount === Mount.CEILING ? [b.size, b.up, b.up, .02] : [b.size, b.up, b.mount === Mount.PARAPET ? -.55 : -.5, top], n * 4); C.set([cell, (b.estimated ? 1 : 0) + (b.mount === Mount.CEILING ? 2 : 0)], n * 2); n++;
      // The minimum speed hangs below the limit on the same post, and beside it under a tunnel ceiling.
      const low = b.min ? MINS.indexOf(b.min) : -1; if (low < 0 || n >= CAP) continue; const roof = b.mount === Mount.CEILING, q = b.size * MIN_SIZE, aside = roof ? b.size : 0, up = roof ? b.up : b.up - b.size * (.5 + MIN_SIZE / 2 + .03 + (b.estimated ? .32 : 0));
      A.set([b.x + Math.sin(b.heading) * aside - s.ox, b.z, s.oy - b.y + Math.cos(b.heading) * aside, b.heading], n * 4); B.set([q, up, up, roof ? .02 : up], n * 4); C.set([BLUE + low, roof ? 2 : 0], n * 2); n++; }
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; for (const a of this.a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } this.stats.boards = n; this.stats.fill = performance.now() - t0;
  }
}

/** Post, disc, back of the disc and the plate below it, in units of the disc size. aPart: 0 post, 1 disc face, 2 back and rim, 3 plate face, 4 plate back. */
function shape() {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], part: number[] = [], idx: number[] = [], v = (x: number, y: number, z: number, n: number[], p: number, a = 0, b = 0) => { pos.push(x, y, z); nor.push(...n); uv.push(a, b); part.push(p); return part.length - 1; };
  // Post: y runs from 0 to 1, stretched to its real length. x and z are a radius of one.
  const N = 8; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); v(c, 0, q, [c, 0, q], 0); v(c, 1, q, [c, 0, q], 0); if (i) { const k = part.length; idx.push(k - 4, k - 3, k - 2, k - 2, k - 3, k - 1); } }
  const cap = v(0, 1, 0, [0, 1, 0], 0); for (let i = 0; i < N; i++) idx.push(cap, (i + 1) % N * 2 + 1, i * 2 + 1);
  // The face looks at the drivers, along -x. The driver's right is +z.
  const D = 36, F = -1, K = 1, ring = (p: number, x: number, n: number) => { const m = v(x, 0, 0, [n, 0, 0], p, .5, .5), f = part.length; for (let i = 0; i <= D; i++) { const a = i / D * Math.PI * 2, z = Math.cos(a) / 2, y = Math.sin(a) / 2; v(x, y, z, [n, 0, 0], p, .5 + z * .97, .5 + y * .97); if (i) n < 0 ? idx.push(m, f + i - 1, f + i) : idx.push(m, f + i, f + i - 1); } };
  ring(1, F, -1); ring(2, K, 1); { const f = part.length; for (let i = 0; i <= D; i++) { const a = i / D * Math.PI * 2, z = Math.cos(a), y = Math.sin(a); v(F, y / 2, z / 2, [0, y, z], 2); v(K, y / 2, z / 2, [0, y, z], 2); if (i) { const k = f + i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); } } }
  // Plate: 0.75 wide, 0.25 high, just below the disc.
  const w = .375, h0 = -.8, h1 = -.55; for (const [p, x, n] of [[3, F, -1], [4, K, 1]]) { const q = [v(x, h0, -w, [n, 0, 0], p, 0, 0), v(x, h0, w, [n, 0, 0], p, 1, 0), v(x, h1, w, [n, 0, 0], p, 1, 1), v(x, h1, -w, [n, 0, 0], p, 0, 1)]; idx.push(...(n < 0 ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]])); }
  // Foot plate and collar of the post, and two clamps that hold the disc. x of the clamps runs in units of 12 mm from the disc back to the post.
  const lathe = [[3., 0], [3., .005], [1.5, .0052], [1.35, .03], [1, .036]]; for (let k = 0; k < lathe.length - 1; k++) { const [r0, y0] = lathe[k], [r1, y1] = lathe[k + 1], flat = Math.abs(y1 - y0) < .001; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), n = flat ? [0, 1, 0] : [c, 0, q]; v(c * r0, y0, q * r0, n, 0); v(c * r1, y1, q * r1, n, 0); if (i) { const m = part.length; idx.push(m - 4, m - 3, m - 2, m - 2, m - 3, m - 1); } } }
  for (const y of [-.24, .24]) for (const [n, c] of [[[0, 1, 0], [[1, 1, -1], [1, 1, 1], [5, 1, 1], [5, 1, -1]]], [[0, -1, 0], [[1, -1, -1], [5, -1, -1], [5, -1, 1], [1, -1, 1]]], [[0, 0, 1], [[1, -1, 1], [5, -1, 1], [5, 1, 1], [1, 1, 1]]], [[0, 0, -1], [[1, -1, -1], [1, 1, -1], [5, 1, -1], [5, -1, -1]]], [[1, 0, 0], [[5, -1, -1], [5, 1, -1], [5, 1, 1], [5, -1, 1]]]] as [number[], number[][]][]) { const m = part.length; for (const [x, e, z] of c) v(x, y + e * .035, z * .095, n, 2); idx.push(m, m + 1, m + 2, m, m + 2, m + 3); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx); return g;
}

/** All limits side by side: red ring, white face, black numerals. The corners stay red so that small copies get no fringe. */
function picture(aniso: number) {
  const N = 256, c = document.createElement('canvas'); c.width = COLS * N; c.height = ROWS * N; const g = c.getContext('2d')!; g.fillStyle = '#b5121b'; g.fillRect(0, 0, c.width, c.height); g.textAlign = 'center';
  const text = (s: string, x: number, y: number, px: number, wide: number, font: string) => { g.font = `${px}px ${font}`; g.font = `700 ${px}px ${font}`; const k = Math.min(1, wide / g.measureText(s).width); g.save(); g.translate(x, y); g.scale(k, 1); g.fillText(s, 0, 0); g.restore(); };
  LIMITS.forEach((l, i) => { const x = (i % COLS + .5) * N, y = (Math.floor(i / COLS) + .5) * N; g.fillStyle = '#f7f7f4'; g.beginPath(); g.arc(x, y, 97, 0, 7); g.fill(); g.fillStyle = '#101112'; const s = String(l), px = s.length > 2 ? 122 : 138; g.textBaseline = 'alphabetic'; text(s, x, y + px * .36, px, s.length > 2 ? 160 : 140, 'Arial, "Liberation Sans", Helvetica, sans-serif'); });
  // Minimum speed: white numerals on blue, Arabic above Latin, as in dashcam picture 1834522793.
  MINS.forEach((l, i) => { const k = BLUE + i, x = (k % COLS + .5) * N, y = (Math.floor(k / COLS) + .5) * N; g.fillStyle = '#0b4da2'; g.fillRect(x - N / 2, y - N / 2, N, N); g.strokeStyle = '#f2f4f6'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 117, 0, 7); g.stroke(); g.fillStyle = '#f7f7f4'; g.textBaseline = 'alphabetic'; text(String(l).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]), x, y - 14, 92, 130, 'Arial, "Liberation Sans", "Noto Sans Arabic", sans-serif'); text(String(l), x, y + 78, 100, 130, 'Arial, "Liberation Sans", Helvetica, sans-serif'); });
  // The plate is three times as wide as high, so the text is squeezed here and stretched back on the board.
  const x = PLATE % COLS * N, y = Math.floor(PLATE / COLS) * N; g.fillStyle = '#f7f7f4'; g.fillRect(x, y, N, N); g.fillStyle = '#101112'; g.textBaseline = 'middle'; for (const [s, dy, px, dir] of [['تقديري', 72, 40, 'rtl'], ['estimate', 182, 38, 'ltr']] as const) { g.save(); g.translate(x + N / 2, y + dy); g.scale(1, 3); g.direction = dir; g.font = `700 ${px}px Arial, "Liberation Sans", "Noto Sans Arabic", sans-serif`; const k = Math.min(1.35, 226 / g.measureText(s).width); g.scale(k, 1); g.fillText(s, 0, 0); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}

/** posts a car has knocked over: place in the scene, the way it fell, how far */
const DOWN = { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) };
const VERT = 'attribute vec4 iA,iB;attribute vec2 iC;attribute float aPart;uniform vec4 uDown[4];\n';
/** Turns the shared shape into one board. iA: foot and heading, iB: disc size, height of its middle, ends of the post, iC: cell, 1 for an estimate plus 2 under a tunnel ceiling. */
const PLACE = /* glsl */`{float q=iB.x,k=cos(iA.w),j=sin(iA.w),e=step(2.5,aPart);vec3 p;
if(aPart<.5){float r=.026+q*.026;p=vec3(position.x*r,mix(iB.z,iB.w,position.y),position.z*r);}
else p=vec3(-(.038+q*.026)+position.x*.012,iB.y+position.y*q,position.z*q)*(e>.5&&mod(iC.y,2.)<.5?0.:1.);
transformed=vec3(p.x*k+p.z*j,p.y,p.z*k-p.x*j)+iA.xyz;
for(int i=0;i<4;i++)if(uDown[i].w>0.&&distance(iA.xz,uDown[i].xy)<.2){vec3 r=transformed-iA.xyz,f=vec3(cos(uDown[i].z),0.,-sin(uDown[i].z));float a=uDown[i].w,o=dot(r,f),y=r.y;r+=f*(o*cos(a)+y*sin(a)-o);r.y=y*cos(a)-o*sin(a)+.04;transformed=iA.xyz+r;}}`;
const TURN = 'objectNormal=vec3(normal.x*cos(iA.w)+normal.z*sin(iA.w),normal.y,normal.z*cos(iA.w)-normal.x*sin(iA.w));';
const FOG = /* glsl */`
#ifdef USE_FOG
{float q=fogDensity*vFogDepth;vec3 f=1.-exp(-q*q-q*exp(-q)*(1.-uNight)*vec3(.20,.36,.58));vec3 vd=normalize(vW-cameraPosition);float s=max(dot(vd,uSunDir),0.);outgoingLight=mix(min(outgoingLight,vec3(14.)),uFogC+uFogSun*(s*s*s*.35+pow(s,24.)*.65),f);}
#endif
`;
/** Beads in the sheeting send the light of the own headlights straight back, far more than paint does. */
const RETRO = /* glsl */`
#if NUM_SPOT_LIGHTS>0
if(vP.x>.5){IncidentLight q;vec3 back=vec3(0.);for(int i=0;i<NUM_SPOT_LIGHTS;i++){vec3 l=spotLights[i].position-geometryPosition;float d=length(l),c=dot(l/d,spotLights[i].direction);back+=spotLights[i].color*smoothstep(spotLights[i].coneCos-.12,spotLights[i].penumbraCos,c)*max(0.,dot(l/d,normal))/pow(max(d,18.),1.1);}back=back/(1.+.25*back);totalEmissiveRadiance+=diffuseColor.rgb*back*.32;}
#endif
`;
function material(map: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: .5 }); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, env, { uDown: DOWN }); const put = (src: string, p: Record<string, string>) => { for (const k in p) { const c = `#include <${k}>`; if (!src.includes(c)) throw new Error(`limit signs: no ${c}`); src = src.replace(c, () => p[k]); } return src; };
    s.vertexShader = `${VERT}varying vec3 vW;varying vec2 vP;\n` + put(s.vertexShader, { beginnormal_vertex: `#include <beginnormal_vertex>\n${TURN}`, begin_vertex: `#include <begin_vertex>\n${PLACE}vW=transformed;vP=vec2(abs(aPart-1.)<.5||abs(aPart-3.)<.5?1.:0.,step(1.5,iC.y));`, uv_vertex: `#include <uv_vertex>\n{float c=aPart>2.5?${PLATE}.:iC.x;vMapUv=vec2((mod(c,${COLS}.)+uv.x)/${COLS}.,1.-(floor(c/${COLS}.)+1.-uv.y)/${ROWS}.);}` });
    s.fragmentShader = 'uniform float uNight,uWet,uDust;uniform vec3 uSunDir,uFogSun,uFogC;varying vec3 vW;varying vec2 vP;\n' + put(s.fragmentShader, {
      map_fragment: `if(vP.x>.5){diffuseColor=texture2D(map,vMapUv);diffuseColor.rgb*=.82;}else diffuseColor.rgb=vec3(.40,.42,.43);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.32,.22),.05+uDust*.25);`,
      roughnessmap_fragment: 'float roughnessFactor=mix(vP.x>.5?.48:.42,.25,uWet*.5);', metalnessmap_fragment: 'float metalnessFactor=vP.x>.5?0.:.55;',
      lights_fragment_begin: `#include <lights_fragment_begin>\nif(vP.x>.5)reflectedLight.directSpecular*=.2; /* sheeting has no hot spot that hides the number */${RETRO}`, emissivemap_fragment: '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(vP.x>.5?.10:.05)*max(uNight,vP.y*4.);', opaque_fragment: `if(vP.x>.5){vec3 d=max(diffuseColor.rgb,vec3(.015)),o=outgoingLight/d;outgoingLight/=1.+max(o.r,max(o.g,o.b))*max(1.8*uNight,.8*vP.y);} /* close headlights dim to what the eye can read, ink and paper by the same share */${FOG}#include <opaque_fragment>`, fog_fragment: '',
    });
  };
  m.customProgramCacheKey = () => 'dd-limits'; return m;
}
function depth() { const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uDown = DOWN; s.vertexShader = VERT + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${PLACE}`); }; m.customProgramCacheKey = () => 'dd-limits-depth'; return m; }
