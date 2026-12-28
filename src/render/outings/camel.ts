import * as THREE from 'three';
import type { LiveId, Look, Who } from '../../game/story/types';
import type { Room } from '../rooms';
import { env } from '../materials';
import { gltfLoader } from '../models/load';
import type { Desert } from './desert';
import { DUNES, FLATS, type Field } from './dunes';
import { Eye, Folk, type LiveOptions, type LiveStage } from './live';

/** Walking speed in m/s, seconds for one stride, and the part of it with the foot on the ground. */
export const GAIT = { v: 1, T: 1.7, duty: .62 } as const;
/** How far the body sinks so that the legs reach: deep while all feet stand, less when one side swings. */
export const sinkAt = (u: number) => .078 + .045 * Math.cos(4 * Math.PI * (u - .06));
/** Joints of a leg in the side view, metres: shoulder or hip, knee or hock, ankle. */
export interface Joints { a: [number, number]; b: [number, number]; c: [number, number] }
/** Angles of the three joints of a leg at a point of the stride. u = 0 when the foot comes down, up = lift of the ground under this foot. Camels move both legs of a side together. */
export function legAt(J: Joints, u: number, up = 0, out: [number, number, number] = [0, 0, 0]) {
  u -= Math.floor(u); const { v, T, duty } = GAIT, half = v * T * duty / 2, on = u < duty, w = on ? u / duty : (u - duty) / (1 - duty), e = w * w * (3 - 2 * w), x = J.c[0] + (on ? half - 2 * half * w : -half + 2 * half * e), y = J.c[1] + sinkAt(u) + up + (on ? 0 : .16 * Math.sin(Math.PI * w) ** 2);
  // two bones: shoulder to knee, knee to ankle, bent to the side of the rest pose
  const l1 = Math.hypot(J.b[0] - J.a[0], J.b[1] - J.a[1]), l2 = Math.hypot(J.c[0] - J.b[0], J.c[1] - J.b[1]), dx = x - J.a[0], dy = y - J.a[1], d = Math.min(l1 + l2 - 1e-4, Math.hypot(dx, dy)), front = J.b[0] >= J.a[0] ? 1 : -1, bend = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))), dir = Math.atan2(dy, dx), t1 = dir + front * bend, kx = J.a[0] + Math.cos(t1) * l1, ky = J.a[1] + Math.sin(t1) * l1, px = J.a[0] + dx / Math.hypot(dx, dy) * d, py = J.a[1] + dy / Math.hypot(dx, dy) * d, t2 = Math.atan2(py - ky, px - kx);
  const r1 = Math.atan2(J.b[1] - J.a[1], J.b[0] - J.a[0]), r2 = Math.atan2(J.c[1] - J.b[1], J.c[0] - J.b[0]), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)); out[0] = wrap(t1 - r1); out[1] = wrap(t2 - r2) - out[0];
  const lift = on ? 0 : Math.sin(Math.PI * w); out[2] = -(out[0] + out[1]) * (1 - .45 * lift) - .62 * lift; return out;
}
/** A round walk over the dunes near the photo stop: the loop with the softest slopes that keeps away from cars and camp. */
export function loop(F: Field, near: { x: number; y: number }, keep: { x: number; y: number }[], len = 230) {
  let best = 1e9, out: { x: number; y: number; r: number; k: number } = { x: near.x, y: near.y, r: len / 2 / Math.PI, k: 1 }; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) for (const r of [27, 34]) for (const k of [1, .72]) {
    const c = { x: near.x + i * 34, y: near.y + j * 34, r, k }; if (Math.max(Math.abs(c.x), Math.abs(c.y)) > DUNES.half - 150 || keep.some(q => Math.abs(Math.hypot(q.x - c.x, q.y - c.y) - r) < 22 && Math.hypot(q.x - c.x, q.y - c.y) < 90)) continue; let steep = 0, sum = 0, z = 0; const n = 40;
    for (let a = 0; a < n; a++) { const p = onLoop(c, a / n * loopLen(c)), [sx, sy] = F.slope(p.x, p.y, 1.2), g = Math.hypot(sx, sy); steep = Math.max(steep, Math.abs(sx * Math.cos(p.h) + sy * Math.sin(p.h)), g * .8); sum += g; z += F.at(p.x, p.y); } const s = steep * 3 + sum / n * 2 - z / n * .03; if (s < best) { best = s; out = c; }
  } return out;
}
type Loop = ReturnType<typeof loop>;
export const loopLen = (c: Loop) => 2 * Math.PI * c.r * Math.sqrt((1 + c.k * c.k) / 2);
export function onLoop(c: Loop, s: number) { const a = s / loopLen(c) * 2 * Math.PI, vx = -Math.sin(a), vy = Math.cos(a) * c.k; return { x: c.x + Math.cos(a) * c.r, y: c.y + Math.sin(a) * c.r * c.k, h: Math.atan2(vy, vx) }; }

const HEAD = `attribute vec4 aLeg;attribute float aCloth;varying float vCloth;uniform vec2 uJ[12];uniform vec3 uA[4];uniform float uNod;varying vec3 vRest;
void turn(inout vec3 p,inout vec3 n,vec2 o,float a){float c=cos(a),s=sin(a);mat2 m=mat2(c,s,-s,c);p.xy=o+m*(p.xy-o);n.xy=m*n.xy;}
void walk(inout vec3 p,inout vec3 n){int i=int(aLeg.x+.5);if(i<4){vec3 a=uA[i];turn(p,n,uJ[i*3+2],a.z*aLeg.w);turn(p,n,uJ[i*3+1],a.y*aLeg.z);turn(p,n,uJ[i*3],a.x*aLeg.y);}else turn(p,n,vec2(.62,1.30),uNod*aLeg.y);}
`;
export interface Beast { shade: THREE.Mesh; root: THREE.Group; body: THREE.Group; A: THREE.Vector3[]; nod: { value: number }; phase: number; back: number; mats: THREE.Material[] }

/** One thin rope between two points, hanging a little. */
class Rope {
  readonly mesh: THREE.Mesh; private pos: Float32Array; private static N = 14; constructor() { const N = Rope.N, g = new THREE.BufferGeometry(), idx: number[] = []; this.pos = new Float32Array(N * 4 * 3); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 12), 3)); for (let i = 0; i < N - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; idx.push(a, a + 4, b, b, a + 4, b + 4); } g.setIndex(idx); this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x8a1c24, roughness: .95, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; }
  set(a: THREE.Vector3, b: THREE.Vector3, sag: number) { const N = Rope.N, P = this.pos, G = this.mesh.geometry, n = G.attributes.normal.array as Float32Array, l = Math.hypot(b.x - a.x, b.z - a.z) || 1, sx = (b.z - a.z) / l, sz = -(b.x - a.x) / l, r = .008; for (let i = 0; i < N; i++) { const t = i / (N - 1), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), z = a.z + (b.z - a.z) * t; for (let k = 0; k < 4; k++) { const u = k === 0 ? 1 : k === 2 ? -1 : 0, v = k === 1 ? 1 : k === 3 ? -1 : 0, o = (i * 4 + k) * 3; n[o] = sx * u; n[o + 1] = v; n[o + 2] = sz * u; P[o] = x + sx * u * r; P[o + 1] = y + v * r; P[o + 2] = z + sz * u * r; } } G.attributes.position.needsUpdate = G.attributes.normal.needsUpdate = true; }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}

const V = new THREE.Vector3(), W = new THREE.Vector3(), smooth = THREE.MathUtils.smoothstep;
/** Joints, seat and mouth of the model. */
export function jointsOf(model: THREE.Object3D) { const X = model.userData as { joints: Record<'front' | 'back', [number, number, number][]>; seat: number[]; mouth: number[] }, two = (q: number[]): [number, number] => [q[0], q[1]], J = (k: 'front' | 'back'): Joints => ({ a: two(X.joints[k][0]), b: two(X.joints[k][2]), c: two(X.joints[k][3]) }); return { X, joints: [J('front'), J('back')] }; }
  /** Which leg each point of the skin belongs to, and how much each joint moves it. */
export function legsOf(m: THREE.Mesh, joints: Joints[]) {
    m.updateMatrix(); const g = m.geometry.clone(), p = g.attributes.position, n = p.count, P = new Float32Array(n * 3), L = new Float32Array(n * 4); for (let i = 0; i < n; i++) {
      V.fromBufferAttribute(p, i).applyMatrix4(m.matrix); V.toArray(P, i * 3); const front = V.x > -.05, J = joints[front ? 0 : 1], k = Math.max(0, Math.min(1, (J.a[1] - V.y) / (J.a[1] - J.b[1]))), ax = J.a[0] + (J.b[0] - J.a[0]) * k, side = Math.abs(V.z), tail = V.x < -.74 && side < .06, near = V.y < .93 ? 1 : (1 - smooth(Math.abs(V.x - ax), .13, .36)) * smooth(side, .04, .13), w = tail ? 0 : near * (1 - smooth(V.y, 1.02, J.a[1] + .06));
      if (V.x > .62 && V.y > 1.0) { L[i * 4] = 4; L[i * 4 + 1] = smooth(V.x, .7, 1.3); continue; } L[i * 4] = (front ? 0 : 2) + (V.z > 0 ? 1 : 0); L[i * 4 + 1] = w; L[i * 4 + 2] = tail ? 0 : 1 - smooth(V.y, J.b[1] - .075, J.b[1] + .075); L[i * 4 + 3] = tail ? 0 : 1 - smooth(V.y, J.c[1] - .035, J.c[1] + .03);
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aLeg', new THREE.BufferAttribute(L, 4)); const K = new Float32Array(n), C = (m.userData as { cloth?: Record<'rug' | 'pad', [number, number]> }).cloth; if (C) { K.fill(1, C.rug[0], C.rug[0] + C.rug[1]); K.fill(2, C.pad[0], C.pad[0] + C.pad[1]); } g.setAttribute('aCloth', new THREE.BufferAttribute(K, 1)); g.computeBoundingSphere(); return g;
  }
export function beastOf(geo: THREE.BufferGeometry, joints: Joints[], i: number, shade: THREE.Mesh): Beast {
    const A = [0, 1, 2, 3].map(() => new THREE.Vector3()), nod = { value: 0 }, J: THREE.Vector2[] = []; for (const k of [0, 0, 1, 1]) for (const q of ['a', 'b', 'c'] as const) J.push(new THREE.Vector2(...joints[k][q])); const U = { uJ: { value: J }, uA: { value: A }, uNod: nod, uTone: { value: i ? 1.22 : .94 } }, wire = (q: THREE.WebGLProgramParametersWithUniforms, lit: boolean) => { Object.assign(q.uniforms, U); q.vertexShader = HEAD + q.vertexShader; if (lit) q.vertexShader = q.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 wp=position;vRest=position;vCloth=aCloth;walk(wp,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=wp;'); else q.vertexShader = q.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position,wn=vec3(0.,1.,0.);vRest=position;vCloth=aCloth;walk(transformed,wn);'); };
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93 }); m.name = 'camel'; m.onBeforeCompile = q => { wire(q, true); q.fragmentShader = `varying vec3 vRest;varying float vCloth;uniform float uTone;
/* Woven bands with small triangles and a hem. u runs along the stripes, v across them, in metres. */
float st(float a,float b,float x){float w=fwidth(x)+1e-4;return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
vec3 weave(float u,float v,float kind,float near){vec3 red=vec3(.20,.010,.018),ink=vec3(.012,.011,.020),cream=vec3(.62,.50,.33),gold=vec3(.44,.20,.030),blue=vec3(.018,.040,.115);float p=kind>1.5?.115:.155,x=fract(v/p),y=fract(u/.034);vec3 c=kind>1.5?blue:red;c=mix(c,ink,st(.10,.34,x));float tri=st(0.,1.,(x-.13)/(.18*(1.-abs(y*2.-1.))+.002));c=mix(c,cream,tri*st(.12,.32,x));c=mix(c,cream,st(.38,.41,x)+st(.03,.06,x));c=mix(c,gold,st(.50,.60,x));c=mix(c,ink,st(.535,.565,x)*step(.5,y));c=mix(c,cream,st(.72,.75,x)+st(.86,.88,x));c=mix(c,kind>1.5?red:blue,st(.76,.85,x));float th=.86+.14*sin(u*2100.)*near*sin(v*2100.);return c*th;}
float hh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float hn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}\n` + q.fragmentShader.replace('#include <color_fragment>', `float fur=hn(vRest*vec3(95.,34.,95.))*.6+hn(vRest*vec3(230.,80.,230.))*.4,near=1.-smoothstep(3.,14.,length(vViewPosition));diffuseColor.rgb*=vColor.rgb*vColor.rgb*(vCloth>.5?1.:uTone)*(1.+(fur-.5)*(vCloth>.5?.2:.62)*near);if(vCloth>.5){float dn=atan(vRest.z,vRest.y-1.45)*.42;diffuseColor.rgb*=vCloth>1.5?weave(vRest.x,dn+.5,2.,near):weave(dn,vRest.x+.5,1.,near);}diffuseColor.a=1.;float skyOpen=vColor.a;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);float hx=dFdx(fur)*.0032*near,hy=dFdy(fur)*.0032*near;vec3 r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1);normal=normalize(abs(det)*normal-sign(det)*(hx*r1+hy*r2));}`).replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=skyOpen;reflectedLight.indirectSpecular*=skyOpen;reflectedLight.directDiffuse*=mix(1.,skyOpen,.35);'); }; m.customProgramCacheKey = () => 'camel';
    const z = new THREE.MeshDepthMaterial(); z.onBeforeCompile = q => wire(q, false); z.customProgramCacheKey = () => 'camel-depth'; const mesh = new THREE.Mesh(geo, m); mesh.customDepthMaterial = z; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; const root = new THREE.Group(), body = new THREE.Group(); root.rotation.order = 'YZX'; body.add(mesh); root.add(body); if (i) mesh.scale.setScalar(.97); return { shade, root, body, A, nod, phase: i * .37, back: 2.6 + i * 4.6, mats: [m, z] };
  }
/** A short walk with camels while the light goes: the guide on foot, the hero on the first camel. */
export class CamelStage implements LiveStage {
  readonly id: LiveId = 'camel'; readonly flow = false; readonly inside = null; readonly traffic = null; readonly room: Room | null = null; free: LiveStage['free'] = null; readonly focus: { x: number; y: number } = { x: DUNES.x, y: DUNES.y };
  private folk: Folk; private eye: Eye; private beasts: Beast[] = []; private ropes: Rope[] = []; private s = 0; private t = 0; private cut = 0; private who: Who | null = null; private n = 0; private joints!: Joints[]; private mouth = new THREE.Vector3(); private L: Loop; private hand: THREE.Object3D | null = null; private foot: THREE.Mesh | null = null;
  static async open(d: Desert, o: LiveOptions, file: string) { const g = await gltfLoader().loadAsync(file); return new CamelStage(d, o, g.scene.getObjectByName('camel') as THREE.Mesh); }
  private constructor(readonly d: Desert, private o: LiveOptions, model: THREE.Mesh) {
    d.jump(d.way.stop); this.L = loop(d.field, FLATS.crest, [...d.cars.map(c => ({ x: c.holder.position.x, y: -c.holder.position.z })), FLATS.camp]); this.eye = new Eye(o.s); this.folk = new Folk(o.cast, d.root, o.look);
    const names = o.members.map(m => m.who).filter((q): q is Who => q !== 'extra' && q !== 'system'), riders: (Who | 'extra')[] = ['hero', ...names.filter(q => q !== 'hero' && q !== 'guide').slice(0, 1)]; if (riders.length < 2) riders.push('extra');
    const { X, joints } = jointsOf(model); this.joints = joints; this.mouth.fromArray(X.mouth);
    const geo = legsOf(model, joints); this.start(); riders.forEach((who, i) => {
      const b = beastOf(geo, joints, i, this.dark(3.5, 1.9, .46)); d.root.add(b.root); this.beasts.push(b); const one = this.folk.put(who, { x: 0, y: 0, z: 0, h: 0, clip: 'saddle' }, 52 + i), r = one.f.root; one.ride = true; r.removeFromParent(); r.position.set(X.seat[0] - .02, X.seat[1] - .29, 0); r.rotation.set(0, Math.PI / 2, 0); b.body.add(r); const q = new Rope(); d.root.add(q.mesh); this.ropes.push(q);
    });
    const g = this.folk.put('guide', { x: 0, y: 0, z: 0, h: 0, clip: 'lead', talk: 'lead' }); g.ride = true; g.f.root.traverse(q => { if (/^handR/.test(q.name)) this.hand = q; }); this.pose(0);
  }
  /** Soft shade under a body: after sunset there is no hard shadow, only less sky. */
  private dark(w: number, d: number, k: number) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12, vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 q;void main(){float r=dot(q,q);gl_FragColor=vec4(.045,.024,.016,${k.toFixed(2)}*pow(max(0.,1.-r),1.6));}` })); m.renderOrder = 2; this.d.root.add(m); this.shades.push(m); return m; }
  private shades: THREE.Mesh[] = []; private under(m: THREE.Mesh, x: number, y: number, h: number) { const F = this.d.field, [a, b] = F.slope(x, y, .7), c = Math.cos(h), n = Math.sin(h); m.position.set(x, F.at(x, y) + .03, -y); m.rotation.order = 'YZX'; m.rotation.set(Math.atan(-a * n + b * c), h, Math.atan(a * c + b * n)); }
  /** The walk begins where the low sun stands ahead and to the side. */
  private start() { const sun = env.uSunDir.value, west = Math.atan2(-sun.z, sun.x), len = loopLen(this.L); let best = -9; for (let s = 0; s < len; s += 6) { const c = Math.cos(onLoop(this.L, s + 12).h - west - .7); if (c > best) { best = c; this.s = s; } } }
  private pose(dt: number) {
    const F = this.d.field, { v, T, duty } = GAIT; this.s += v * dt; const phase = this.s / (v * T); for (const [i, b] of this.beasts.entries()) {
      const p = onLoop(this.L, this.s - b.back), c = Math.cos(p.h), n = Math.sin(p.h), z = (f: number, r = 0) => F.at(p.x + c * f + n * r, p.y + n * f - c * r), zf = z(.47), zb = z(-.60), pitch = Math.atan2(zf - zb, 1.07), z0 = zb + (zf - zb) * .56, u = phase + b.phase; b.root.position.set(p.x, z0, -p.y); b.root.rotation.set(0, p.h, pitch); this.under(b.shade, p.x, p.y, p.h);
      // both legs of a side go together, the hind one a little earlier
      for (let k = 0; k < 4; k++) { const front = k < 2, right = k % 2 === 1, f = front ? .47 : -.60, up = z(f, right ? .17 : -.17) - (z0 + Math.tan(pitch) * f), a = legAt(this.joints[front ? 0 : 1], u + (right ? .5 : 0) - (front ? .10 : 0), Math.max(-.02, Math.min(.12, up))); b.A[k].set(a[0], a[1], a[2]); }
      const w = u * 2 * Math.PI; const sf = sinkAt(u - .10), sb = sinkAt(u), rock = (sb - sf) / 1.07; b.body.position.set(0, -sb + rock * .60, Math.sin(w - 1.1) * .022); b.body.rotation.set(Math.sin(w - 1.1) * .030, Math.sin(w + .4) * .018, rock); b.nod.value = Math.sin(w * 2 + 1.5) * .035 + (i ? -.03 : .02); void duty;
    }
    const g = this.folk.list.find(o => o.who === 'guide')!, p = onLoop(this.L, this.s + .5); g.f.root.position.set(p.x, F.at(p.x, p.y), -p.y); g.f.root.rotation.y = p.h + Math.PI / 2; this.under(this.foot ??= this.dark(1.2, .9, .42), p.x, p.y, p.h); this.focus.x = DUNES.x + p.x; this.focus.y = DUNES.y + p.y;
  }
  private rope() { const P = this.d.root; this.beasts.forEach((b, i) => { b.body.updateWorldMatrix(true, false); const a = b.body.localToWorld(V.copy(this.mouth)).sub(P.position).clone(); let e: THREE.Vector3; if (i === 0) { if (this.hand) { this.hand.getWorldPosition(W); e = W.sub(P.position).clone(); } else return; } else { const q = this.beasts[i - 1]; e = q.body.localToWorld(W.set(-.5, 1.72, 0)).sub(P.position).clone(); } this.ropes[i].set(a, e, i ? .42 : .20); }); }
  dress(l: Look) { this.folk.dress(l); }
  speak(who: Who | null) { this.folk.speak(who); if (who === this.who && this.cut) return; this.who = who; this.n = this.cut++; }
  act() {} rest() {} view() {}
  orbit(dx: number, dy: number, zoom = 0) { this.eye.orbit(dx, dy, zoom, { az: 1.1, el: .10, dist: 8 }); }
  step(dt: number, _night: number, still: boolean) {
    dt = Math.min(dt, .05); this.t += dt; this.d.step(dt, still); this.pose(dt); const cam = this.o.s.camera; this.d.root.updateMatrixWorld(true); this.folk.update(dt, cam.position, still); this.rope();
    const b = this.beasts[0], h = onLoop(this.L, this.s - b.back).h, G = b.root.getWorldPosition(new THREE.Vector3()); G.y += 1.75; const S = LOOKS[this.n % LOOKS.length], near = this.who && this.n % 3 === 1 && !this.eye.hand ? this.folk.list.find(o => o.who === this.who) : null; if (near) { near.f.eyeAt(G); G.y -= .16; this.eye.around(G, h, dt, this.free, this.d.floor, { az: Math.PI - .55, el: near.who === 'guide' ? .05 : -.06, dist: 2.7, fov: 36 }); return; }
    if (this.eye.hand > 0) this.eye.around(G, h, dt, this.free, this.d.floor); else this.eye.around(G, h, dt, this.free, this.d.floor, { ...S, az: S.az + (still ? 0 : Math.sin(this.t * .1) * .12) });
  }
  close() { this.folk.clear(); for (const b of this.beasts) { b.root.removeFromParent(); for (const m of b.mats) m.dispose(); } (this.beasts[0]?.body.children[0] as THREE.Mesh | undefined)?.geometry.dispose(); for (const r of this.ropes) r.dispose(); for (const m of this.shades) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); } if (this.o.s.camera.view) this.o.s.camera.clearViewOffset(); }
}
/** Pictures of the walk. az 0 = behind the first camel. */
const LOOKS = [{ az: 2.0, el: .04, dist: 9.2, fov: 42 }, { az: 2.45, el: .02, dist: 7.5, fov: 38 }, { az: .45, el: .12, dist: 12, fov: 38 }, { az: -1.7, el: -.01, dist: 16, fov: 30 }];
