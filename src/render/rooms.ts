/** Rooms of the story: a clinic, a flat, a club. A room is a scene of its own, so the city sleeps while it is open. Rules for the models: docs/ROOMS.md. */
import * as THREE from 'three';
import { again } from '../core/again';
import { unpacker } from './ktx';
import type { Pose, RoomId, Who } from '../game/story/types';
import { gltfLoader } from './models/load';
import type { Scene3, Tier } from './scene';
import type { Grip } from './cast';
import type { RoomScript } from './roomActs';

type V = [number, number, number];
/** Coordinates of a room: x east, y north, z up, in metres, the same as in Blender. h = heading in radians, counter-clockwise from east. */
export interface Mark { x: number; y: number; z: number; h: number }
export interface RoomShot { eye: V; aim: V; /** vertical degrees on a 16:9 screen */ fov: number }
export interface RoomExtra { x: number; y: number; z: number; h: number; pose: 'sit' | 'stand' | 'text' | 'phone' | 'listen'; seed: number }
/** Custom properties of the node `mark`. */
interface MarkInfo { box: number[]; range: number; exposure: number; bloom: number; env: number; key: { dir: V; color: V; power: number }; light: ('day' | 'night')[]; /** side of the light map as baked */ side?: number; probe?: V }
interface MatInfo { set?: string; size?: number; mean?: V; rough?: number; bump?: number; macro?: number; max?: number; mirror?: number; pic?: string; power?: number; flat?: number }

export const ROOM_TEX: Record<Tier['name'], number> = { low: 1024, medium: 2048, high: 4096, ultra: 4096 };
/** The sky over a room without a roof, for its reflections. turn = heading of the x axis of the room. */
export interface Sky { map: THREE.Texture | null; turn: number }
/** Side of the reflection cube. */
const CUBE: Record<Tier['name'], number> = { low: 128, medium: 256, high: 512, ultra: 512 };
const base = () => (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
const file = (f: string) => new URL(`${base()}assets/${f}`, document.baseURI).href;
export const isNight = (hour: number) => hour > 18.3 || hour < 6.1;

/** Uniforms that every material of one room shares. */
interface Shared { uBoxA: { value: THREE.Vector3 }; uBoxB: { value: THREE.Vector3 }; uProbe: { value: THREE.Vector3 }; uLamp: { value: THREE.Vector3 }; uMirror: { value: THREE.Texture | null }; uMirrorOn: { value: number }; uRes: { value: THREE.Vector2 }; uFeet: { value: THREE.Vector4[] }; uDim: { value: number } }
const FEET = 8;

const PARS = /* glsl */`
uniform vec3 uBoxA,uBoxB,uProbe,uLamp;uniform vec4 uFeet[${FEET}];uniform float uDim;
#ifdef MIRROR
uniform sampler2D uMirror;uniform float uMirrorOn,uGloss;uniform vec2 uRes;
#endif
#ifdef TILED
uniform vec3 uMean;uniform float uRough,uMacro;
#endif
vec3 rWorld;vec4 nra=vec4(.5,.5,1.,1.);
/* The reflection cube was taken in one point. Bending the ray at the walls puts lamps and windows where they belong. */
vec3 inBox(vec3 d){vec3 a=(uBoxA-rWorld)/d,b=(uBoxB-rWorld)/d,m=max(a,b);float t=max(min(min(m.x,m.y),m.z),.05);return rWorld+d*t-uProbe;}
float grey(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
`;
/** Shadow of the people on what the light map lit: a wide disc of samples, because lamps in a room are large. */
const SHADE = /* glsl */`
float shade=1.;
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
if(receiveShadow){vec4 q=vDirectionalShadowCoord[0];q.xyz/=q.w;
#ifdef USE_REVERSED_DEPTH_BUFFER
q.z-=directionalLightShadows[0].shadowBias;
#else
q.z+=directionalLightShadows[0].shadowBias;
#endif
if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&q.z<=1.&&q.z>=0.){vec2 px=1./directionalLightShadows[0].shadowMapSize;float phi=interleavedGradientNoise(gl_FragCoord.xy)*PI2,s=0.;for(int i=0;i<14;i++)s+=texture(directionalShadowMap[0],vec3(q.xy+vogelDiskSample(i,14,phi)*px*(i<5?7.:26.),q.z));shade=s/14.;}}
#endif
{float c=1.;for(int i=0;i<${FEET};i++){vec3 d=rWorld-uFeet[i].xyz;float k=uFeet[i].w;if(k>0.)c*=1.-.42*k*exp(-dot(d.xz,d.xz)*26.)*smoothstep(.25,0.,abs(d.y));}shade*=c;}
`;
const LIGHTS = /* glsl */`
{
 vec3 lm=vec3(0.);
#ifdef USE_LIGHTMAP
 lm=texture2D(lightMap,vLightMapUv).rgb*lightMapIntensity;
#else
 lm=PI*textureLod(envMap,transformNormalByInverseViewMatrix(normal,viewMatrix),ENVMAP_MAX_LOD).rgb;
#endif
 /* The light map knows no bumps. The lamps hang above, so a bump that turns to them gets more of the light. */
 vec3 kd=normalize((viewMatrix*vec4(uLamp-rWorld,0.)).xyz);float b0=dot(nonPerturbedNormal,kd)*.5+.62,b1=dot(normal,kd)*.5+.62;lm*=clamp(b1/b0,.4,1.8);
 float lit=grey(lm);lm*=mix(1.,shade,.62);irradiance+=lm*uDim;
 vec3 rv=reflect(-geometryViewDir,normal);rv=normalize(mix(rv,normal,pow4(material.roughness)));rv=transformDirectionByInverseViewMatrix(rv,viewMatrix);
 vec3 ib=textureLod(envMap,inBox(rv),roughnessToMip(material.roughness)).rgb;
 /* What lies in the dark, such as the floor under a bench, does not mirror the bright ceiling. */
 ib*=mix(1.,smoothstep(0.,.55,lit),.85)*mix(1.,shade,.35);
#ifdef MIRROR
 if(uMirrorOn>.5){vec2 su=gl_FragCoord.xy/uRes;su.y=1.-su.y;vec3 wn=transformNormalByInverseViewMatrix(normal,viewMatrix);float lod=clamp(uGloss*9.,0.,6.);vec2 o=wn.xz*.05,q=vec2(.0016,.0022)*exp2(lod)*.5;
  vec3 mr=textureLod(uMirror,su+o,lod).rgb*.4+(textureLod(uMirror,su+o+q,lod).rgb+textureLod(uMirror,su+o-q,lod).rgb+textureLod(uMirror,su+o+vec2(q.x,-q.y),lod).rgb+textureLod(uMirror,su+o-vec2(q.x,-q.y),lod).rgb)*.15;ib=mix(ib,mr,.92);}
#endif
 radiance+=ib;
}
`;
interface Kind { tiled: boolean; mirror: boolean }
/** Turns a standard material into one that lives from the light map and the reflection cube of its room. */
function patch(m: THREE.MeshStandardMaterial, k: Kind, u: Record<string, { value: unknown }>, alpha = false) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); let f = s.fragmentShader; const put = (a: string, b: string) => { if (!f.includes(a)) throw new Error('three.js changed its shader: ' + a); f = f.replace(a, () => b); };
    put('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + PARS); put('#include <logdepthbuf_fragment>', '#include <logdepthbuf_fragment>\nrWorld=((vec4(-vViewPosition,1.)-viewMatrix[3])*viewMatrix).xyz;');
    if (k.tiled) {
      put('#include <map_fragment>', 'nra=texture2D(normalMap,vNormalMapUv);diffuseColor.rgb*=texture2D(map,vMapUv).rgb/uMean;if(uMacro>0.){float big=grey(textureLod(map,vMapUv.yx*.173+.37,4.5).rgb/uMean);diffuseColor.rgb*=mix(1.,big,uMacro);}');
      put('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness*nra.b/uRough,.03,1.);'); put('#include <normal_fragment_maps>', 'vec3 mapN=vec3((nra.xy*2.-1.)*normalScale,0.);mapN.z=sqrt(max(0.,1.-dot(mapN.xy,mapN.xy)));normal=normalize(tbn*mapN);');
      put('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=nra.a;reflectedLight.indirectSpecular*=nra.a;');
    }
    put('#include <lights_fragment_begin>', '#undef RE_Direct\n#include <lights_fragment_begin>\n' + SHADE); put('#include <lights_fragment_maps>', LIGHTS);
    if (alpha) { put('#include <opaque_fragment>', 'float gA=diffuseColor.a;outgoingLight=totalDiffuse*gA+totalSpecular+totalEmissiveRadiance;gA=clamp(gA+(1.-gA)*min(.9,grey(totalSpecular)*.3),0.,1.);gl_FragColor=vec4(outgoingLight,gA);'); put('#include <premultiplied_alpha_fragment>', ''); }
    s.fragmentShader = f;
  };
  m.defines = { ...m.defines, ...(k.tiled ? { TILED: '' } : {}), ...(k.mirror ? { MIRROR: '' } : {}) }; m.customProgramCacheKey = () => `room ${k.tiled} ${k.mirror} ${alpha}`; return m;
}

const blank = (r: number, g: number, b: number, a: number) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };

/** A picture that code draws, on the meshes with the material `screen_<name>`. */
export interface Panel { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D; /** upload after drawing */ show(): void }

/** The part that wanted this is no longer on show. */ export class Late extends Error { constructor(what: string) { super('late: ' + what); } }
export class Room {
  readonly scene = new THREE.Scene(); mark: Mark = { x: 0, y: 0, z: 0, h: 0 }; readonly shots = new Map<string, RoomShot>(); readonly extras: RoomExtra[] = []; readonly nodes = new Map<string, THREE.Object3D>(); info!: MarkInfo; /** width, depth, height */ size: V = [0, 0, 0];
  readonly night: boolean; /** material name -> material, for scripts that change light */ readonly mats = new Map<string, THREE.Material>(); key!: THREE.DirectionalLight;
  /** where hands go while a step runs */ readonly grips: (Grip & { step: string; side: 'L' | 'R'; who: Who })[] = [];
  /** a screen asks the stage to move the hands for a part of a step */ cue: ((step: string) => void) | null = null;
  /** what people look at while a step runs */ readonly gazes: { step: string; who: Who; to: THREE.Vector3 }[] = [];
  /** where people go when a step starts */ readonly goes: { step: string; who: Who; x: number; y: number; h: number; pose: Pose }[] = [];
  private tex: THREE.Texture[] = []; private rts: { dispose(): void }[] = []; private mixer: THREE.AnimationMixer | null = null; private clips = new Map<string, THREE.AnimationAction>(); private script: RoomScript | null = null; private open = true; private floors: THREE.Mesh[] = [];
  private mirror: THREE.WebGLRenderTarget | null = null; private eye2 = new THREE.PerspectiveCamera(); private root: THREE.Group | null = null; private u: Shared = { uBoxA: { value: new THREE.Vector3() }, uBoxB: { value: new THREE.Vector3() }, uProbe: { value: new THREE.Vector3() }, uLamp: { value: new THREE.Vector3() }, uMirror: { value: null }, uMirrorOn: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uFeet: { value: Array.from({ length: FEET }, () => new THREE.Vector4()) }, uDim: { value: 1 } };
  /** brightness of the baked light, 1 = as built */ get dim() { return this.u.uDim.value; } set dim(v: number) { this.u.uDim.value = v; }

  private constructor(readonly id: RoomId, private s3: Scene3, readonly tier: Tier['name'], readonly hour: number, private sky: Sky | null, private place = '') { this.night = isNight(hour); }

  /** Loads the model, its pictures and its light, and warms up the shaders. Nothing of the city changes. */
  /** place = what lies behind the windows of a home, see homeView() in src/game/life.ts. */
  /** sign: called with every piece of a file that arrives and with every finished file, so the caller sees a load that hangs */
  static async open(id: RoomId, s3: Scene3, tier: Tier['name'], hour = 12, sky: Sky | null = null, place = '', sign: () => void = () => {}, /** false = another screen came first, the work ends at the next step */ live: () => boolean = () => true): Promise<Room> { const r = new Room(id, s3, tier, hour, sky, place); try { await r.load(sign, live); return r; } catch (e) { r.close(); throw e; } }

  private async load(sign: () => void = () => {}, live: () => boolean = () => true) {
    const on = () => { if (!live()) throw new Late(this.id); }, g = await gltfLoader().loadAsync(file(`models/room_${this.id}.glb`), sign), root = this.root = g.scene, R = this.s3.renderer; on(); root.updateMatrixWorld(true); this.scene.add(root); this.scene.background = this.sky?.map ?? new THREE.Color(0); if (this.sky) this.scene.backgroundRotation.y = -this.sky.turn;
    const P = new THREE.Vector3(), X = new THREE.Vector3(), at = (o: THREE.Object3D): V => { o.getWorldPosition(P); return [P.x, -P.z, P.y]; }, turn = (o: THREE.Object3D) => { X.set(1, 0, 0).transformDirection(o.matrixWorld); return Math.atan2(-X.z, X.x); };
    root.traverse(o => {
      const n = o.name, d = o.userData; if (!this.nodes.has(n)) this.nodes.set(n, o); if (n === 'mark') { const p = at(o); this.mark = { x: p[0], y: p[1], z: p[2], h: turn(o) }; this.info = { range: 4, exposure: 1, bloom: 0, env: 1, light: ['day'], key: { dir: [.3, .2, 1], color: [1, 1, 1], power: 1 }, ...d } as MarkInfo; }
      else if (n.startsWith('cam_')) this.shots.set(n.slice(4), { eye: at(o), aim: d.aim, fov: d.fov ?? 50 }); else if (n.startsWith('extra_')) { const p = at(o); this.extras.push({ x: p[0], y: p[1], z: p[2], h: turn(o), pose: d.pose ?? 'stand', seed: d.seed ?? 1 }); }
      else if (n.startsWith('go_')) { const p = at(o); this.goes.push({ step: d.step, who: d.who, x: p[0], y: p[1], h: turn(o), pose: d.pose }); }
      else if (n.startsWith('gaze_')) this.gazes.push({ step: d.step, who: d.who, to: o.getWorldPosition(new THREE.Vector3()) });
      else if (n.startsWith('hand_')) { const v = (q: V) => new THREE.Vector3(q[0], q[2], -q[1]).normalize(); this.grips.push({ step: d.step, side: d.side, who: d.who ?? 'hero', to: o.getWorldPosition(new THREE.Vector3()), fingers: v(d.fingers), palm: v(d.palm) }); }
    });
    if (!this.info?.box) throw new Error(`room ${this.id}: the node mark or its box is missing`); const b = this.info.box; this.size = [b[3] - b[0], b[4] - b[1], b[5] - b[2]]; this.u.uBoxA.value.set(b[0], b[2], -b[4]); this.u.uBoxB.value.set(b[3], b[5], -b[1]);
    const c = this.info.probe ?? [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, Math.min(b[2] + 1.6, b[5])]; this.u.uProbe.value.set(c[0], c[2], -c[1]); this.u.uLamp.value.set((b[0] + b[3]) / 2, b[5] + 1.5, -(b[1] + b[4]) / 2);
    await this.dress(root, sign); on(); if (g.animations.length) { this.mixer = new THREE.AnimationMixer(root); for (const a of g.animations) { const act = this.mixer.clipAction(a); if (a.name.startsWith('loop')) act.play(); else { act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; this.clips.set(a.name.replace(/^act_/, ''), act); } } }
    const k = this.info.key, L = this.key = new THREE.DirectionalLight(new THREE.Color(...k.color), k.power), m = this.mark, t = this.tier; L.position.set(m.x + k.dir[0] * 6, m.z + k.dir[2] * 6, -(m.y + k.dir[1] * 6)); L.target.position.set(m.x, m.z, -m.y); this.scene.add(L, L.target);
    if (R.shadowMap.enabled) { L.castShadow = true; const s = L.shadow, q = s.camera; q.left = q.bottom = -4.5; q.right = q.top = 4.5; q.near = .5; q.far = 14; s.mapSize.setScalar(t === 'high' || t === 'ultra' ? 2048 : 1024); s.bias = -.0012; s.normalBias = .012; s.radius = 3.5; }
    await this.send(on); await this.capture(on); const { ROOM_ACTS } = await again(() => import('./roomActs')); on(); this.script = ROOM_ACTS[this.id]?.(this) ?? null; await this.link();
  }

  /** Pictures and materials for every mesh. */
  private async dress(root: THREE.Group, sign: () => void = () => {}) {
    const R = this.s3.renderer, T = this.tier, wait: Promise<unknown>[] = [], sets = new Map<string, Promise<THREE.Texture>>(), any = R.capabilities.getMaxAnisotropy(), full = T === 'high' || T === 'ultra', aniso = Math.min(any, { low: 2, medium: 4, high: 8, ultra: 16 }[T]);
    const packed = (set: string, kind: 'albedo' | 'nra', max: number) => { const n = Math.min(ROOM_TEX[T], max), k = `rooms/${n}/${set}_${kind}.ktx2`; let p = sets.get(k); if (!p) sets.set(k, p = unpacker(R, file('textures/basis/')).loadAsync(file(k), sign).then(t => { sign(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = kind === 'albedo' ? THREE.SRGBColorSpace : THREE.NoColorSpace; this.tex.push(t); return t; })); return p; };
    const picture = (f: string) => new THREE.TextureLoader().loadAsync(file(f)).then(t => { sign(); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; this.tex.push(t); return t; });
    const now = this.info.light.includes(this.night ? 'night' : 'day') ? this.night ? 'night' : 'day' : this.info.light[0], light = await picture(`rooms/${Math.min(ROOM_TEX[T], this.info.side ?? 4096)}/${this.id}_${now}.webp`); light.channel = 1; light.generateMipmaps = false; light.minFilter = THREE.LinearFilter; light.anisotropy = 1;
    const made = new Map<THREE.Material, THREE.Material | null>(), make = (src: THREE.MeshStandardMaterial): THREE.Material | null => {
      const n = src.name, i = { ...src.userData } as MatInfo, col = src.color.clone(); if (/_(day|night)/.test(n) && !n.includes('_' + now)) return null; if (this.place && n.startsWith('view_')) i.pic = `homes_${this.place}_${now}`;
      if (n.startsWith('emit') || n.startsWith('view') || n.startsWith('screen')) { const m = new THREE.MeshBasicMaterial({ color: col.multiplyScalar(i.power ?? 1), side: n.startsWith('view') ? THREE.DoubleSide : THREE.FrontSide }); if (i.pic) wait.push(picture(`rooms/${Math.min(ROOM_TEX[T], i.max ?? 2048)}/${i.pic}.webp`).then(t => { m.map = t; })); return m; }
      if (n.startsWith('glass')) return patch(new THREE.MeshStandardMaterial({ color: col, roughness: src.roughness, metalness: 0, transparent: true, opacity: src.opacity, depthWrite: false, premultipliedAlpha: true }), { tiled: false, mirror: false }, this.u as never, true);
      const mirror = !!i.mirror && full, m = new THREE.MeshStandardMaterial({ color: col, roughness: src.roughness, metalness: src.metalness, side: src.side }), u = { ...this.u } as unknown as Record<string, { value: unknown }>; if (!i.flat) { m.lightMap = light; m.lightMapIntensity = Math.PI * this.info.range; } if (mirror) u.uGloss = { value: src.roughness };
      if (i.set) { const size = i.size ?? 1; u.uMean = { value: new THREE.Vector3(...i.mean ?? [.5, .5, .5]) }; u.uRough = { value: i.rough ?? .5 }; u.uMacro = { value: i.macro ?? 0 }; m.normalScale.setScalar(i.bump ?? 1); m.normalScale.y *= -1; wait.push(Promise.all([packed(i.set, 'albedo', i.max ?? 4096), packed(i.set, 'nra', i.max ?? 4096)]).then(([a, b]) => { const fit = (t: THREE.Texture) => { const q = t.clone(); q.repeat.setScalar(1 / size); this.tex.push(q); return q; }; m.map = fit(a); m.normalMap = fit(b); })); }
      if (i.pic && !i.set) wait.push(picture(`rooms/${Math.min(ROOM_TEX[T], i.max ?? 2048)}/${i.pic}.webp`).then(t => { m.map = t; }));
      return patch(m, { tiled: !!i.set, mirror }, u);
    };
    root.traverse(o => {
      const q = o as THREE.Mesh; if (!q.isMesh) return; const src = q.material as THREE.MeshStandardMaterial; if (!made.has(src)) { const m = make(src); if (m) { m.name = src.name; this.mats.set(src.name, m); } made.set(src, m); }
      const m = made.get(src); if (!m) { q.visible = false; return; } q.material = m; q.receiveShadow = true; q.castShadow = false; if (m.transparent) q.renderOrder = 2; if (m.defines?.MIRROR !== undefined) this.floors.push(q);
    });
    for (const src of made.keys()) src.dispose(); await Promise.all(wait);
  }

  /** The pictures go to the card one at a time. All in the first draw is a hundred megabytes and more at once. */
  private async send(on: () => void = () => {}) {
    const all = new Set<THREE.Texture>(); for (const m of this.mats.values()) { const q = m as THREE.MeshStandardMaterial; for (const t of [q.map, q.normalMap, q.lightMap]) if (t?.image) all.add(t); }
    for (const t of all) { this.s3.renderer.initTexture(t); await new Promise(f => setTimeout(f, 8)); on(); }
  }
  /** Links all that stands in the room now, for the picture and for its mirror image, beside the pictures of the city. */
  async link() {
    const r = this.s3.renderer, cam = this.s3.camera, jobs = [r.compileAsync(this.scene, cam)]; if (this.floors.length) { const old = r.getRenderTarget(); r.setRenderTarget(this.glossy()); jobs.push(r.compileAsync(this.scene, cam)); r.setRenderTarget(old); } await Promise.all(jobs);
  }
  /** One look around from the middle of the room feeds all reflections. Two rounds, so that metal shows metal.
   *  The programs of each round are linked beside the pictures before it draws, for the city can still be in view. */
  private async capture(on: () => void = () => {}) {
    const r = this.s3.renderer, n = CUBE[this.tier], pm = new THREE.PMREMGenerator(r), plain = <T>(f: () => T): T => { const tone = r.toneMapping, clear = r.autoClear, old = r.getRenderTarget(); r.toneMapping = THREE.NoToneMapping; r.autoClear = true; try { return f(); } finally { r.toneMapping = tone; r.autoClear = clear; r.setRenderTarget(old); } };
    let last = plain(() => pm.fromScene(new THREE.Scene(), 0, .1, 10)); this.wear(last.texture);
    try {
      for (const side of [Math.min(128, n), n]) {
        const rt = new THREE.WebGLCubeRenderTarget(side, { type: THREE.HalfFloatType, generateMipmaps: false }), cam = new THREE.CubeCamera(.05, 200, rt); cam.position.copy(this.u.uProbe.value); cam.updateMatrixWorld(true);
        await plain(() => { r.setRenderTarget(rt); return r.compileAsync(this.scene, cam.children[0] as THREE.PerspectiveCamera); }); try { on(); } catch (e) { rt.dispose(); throw e; }
        const out = plain(() => { cam.update(r, this.scene); return pm.fromCubemap(rt.texture); }); this.wear(out.texture); last.dispose(); last = out; rt.dispose();
      }
    } finally { this.rts.push(last); pm.dispose(); }
    this.scene.environment = last.texture; this.scene.environmentIntensity = .8 * this.info.env;
  }
  private wear(t: THREE.Texture) { for (const m of this.mats.values()) if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) { const q = m as THREE.MeshStandardMaterial, n = !q.envMap; q.envMap = t; if (n) q.needsUpdate = true; } }

  /** A thing the hands of the player do. Unknown names do nothing. */
  act(step: string) { const c = this.clips.get(step); if (c) c.reset().play(); this.script?.act?.(step); }
  /** The material `screen_<name>` shows this canvas. */
  panel(name: string, w: number, h: number): Panel | null {
    const m = this.mats.get('screen_' + name) as THREE.MeshBasicMaterial | undefined; if (!m) return null; const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; const g = canvas.getContext('2d')!, t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; this.tex.push(t); m.map = t; m.needsUpdate = true; return { canvas, g, show: () => { t.needsUpdate = true; } };
  }
  /** Where people stand, for the dark spot under their feet. Render space, y up. */
  feet(p: { x: number; y: number; z: number }[]) { this.u.uFeet.value.forEach((v, i) => { const q = p[i]; if (q) v.set(q.x, q.y, q.z, 1); else v.w = 0; }); }
  /** Moves clips and screens. */
  step(dt: number) { if (!this.open) return; this.mixer?.update(dt); this.script?.step?.(dt); }
  /** the target of the mirror image, as large as half the picture */
  private glossy(): THREE.WebGLRenderTarget {
    const W = Math.max(64, this.s3.view.x >> 1), H = Math.max(64, this.s3.view.y >> 1); if (!this.mirror || this.mirror.width !== W || this.mirror.height !== H) { this.mirror?.dispose(); this.mirror = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.u.uMirror.value = this.mirror.texture; } return this.mirror;
  }
  /** Call when the camera stands, right before the picture: draws the mirror image for glossy floors. */
  before(cam: THREE.PerspectiveCamera) {
    const r = this.s3.renderer, w = this.s3.view.x, h = this.s3.view.y; r.toneMappingExposure = this.info.exposure; this.u.uRes.value.set(w, h); if (!this.floors.length) return;
    const into = this.glossy();
    // The view from below the floor. Camera and projection are both turned upside down, so the triangles keep their winding and the picture stands on its head.
    const e = this.eye2 as THREE.PerspectiveCamera & { _reversedDepth: boolean }, z = this.mark.z; cam.updateMatrixWorld(); e.matrixAutoUpdate = e.matrixWorldAutoUpdate = false; F.makeScale(1, -1, 1).setPosition(0, 2 * z, 0); G.makeScale(1, -1, 1); e.matrixWorld.copy(cam.matrixWorld).premultiply(F).multiply(G); e.matrix.copy(e.matrixWorld); e.matrixWorldInverse.copy(e.matrixWorld).invert(); e.projectionMatrix.copy(cam.projectionMatrix).premultiply(G).multiply(G); e.projectionMatrixInverse.copy(e.projectionMatrix).invert(); e._reversedDepth = (cam as unknown as { reversedDepth: boolean }).reversedDepth; e.coordinateSystem = cam.coordinateSystem; e.near = cam.near; e.far = cam.far;
    const old = r.getRenderTarget(), on = this.u.uMirrorOn, clear = r.autoClear; on.value = 0; for (const f of this.floors) f.visible = false; r.autoClear = true; r.setRenderTarget(into); r.render(this.scene, e); r.setRenderTarget(old); r.autoClear = clear; for (const f of this.floors) f.visible = true; on.value = 1;
  }
  close() {
    this.open = false; this.script?.close?.(); this.mixer?.stopAllAction(); this.root?.traverse(o => { (o as THREE.Mesh).geometry?.dispose(); }); for (const m of this.mats.values()) m.dispose(); for (const t of this.tex) { t.dispose(); (t.image as ImageBitmap | undefined)?.close?.(); } for (const t of this.rts) t.dispose(); this.mirror?.dispose(); this.key?.dispose(); this.scene.clear(); this.scene.environment = null; this.tex = []; this.rts = []; this.mats.clear();
  }
}
const F = new THREE.Matrix4(), G = new THREE.Matrix4();
