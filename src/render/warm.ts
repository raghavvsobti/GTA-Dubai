import * as THREE from 'three';

/** A shader is linked before the picture that first draws it, one link at a time, and the object is left out until then.
 *  Without this the first picture of the city links dozens of them in one task of several seconds, and no press is answered.
 *  compile() and isReady() are the two halves of compileAsync; here a program that is known already shows in the same picture, so a new piece of ground never waits. */
interface Program { isReady(): boolean; getUniforms(): unknown }
type Drawn = THREE.Object3D & { material?: THREE.Material | THREE.Material[]; isInstancedMesh?: boolean; isBatchedMesh?: boolean; isSkinnedMesh?: boolean; instanceColor?: unknown; customDepthMaterial?: THREE.Material };
type Renderer = Pick<THREE.WebGLRenderer, 'compile' | 'getRenderTarget' | 'setRenderTarget'> & { properties: { get(m: THREE.Material): unknown }; extensions: { has(name: string): boolean } };
const list = (o: Drawn) => Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
const key = (o: Drawn, m: THREE.Material) => `${m.id}.${m.version}.${o.isBatchedMesh ? 2 : o.isInstancedMesh ? 1 : o.isSkinnedMesh ? 3 : 0}${o.instanceColor ? 'c' : ''}`;
/** The material that three.js draws an object with in a shadow picture, see getDepthMaterial in WebGLShadowMap. Its own ones cannot be reached, but a program belongs to all materials with the same switches. */
const BACK = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide } as Record<number, THREE.Side>;
type Cut = THREE.Material & { map?: THREE.Texture | null; alphaMap?: THREE.Texture | null; displacementMap?: THREE.Texture | null };
const shade = (o: Drawn, m: Cut) => {
  const d = (o.customDepthMaterial ?? new THREE.MeshDepthMaterial()) as THREE.MeshDepthMaterial; d.side = m.shadowSide ?? BACK[m.side]; d.alphaMap = m.alphaMap ?? null; d.alphaTest = m.alphaToCoverage ? .5 : m.alphaTest; d.map = m.map ?? null; return d;
};
/** Stands for the object in compile(), with another material and without its children. */
const as = (o: Drawn, m: THREE.Material): Drawn => Object.defineProperties(Object.create(o), { material: { value: m }, children: { value: [] } }) as Drawn;
/** What was linked and drawn under one look: lights, shadows and target decide the programs, so another look needs them all again. */
interface Look { ready: Set<string>; drawn: WeakSet<THREE.Object3D>; /** linked, but not shown yet */ spare: WeakSet<THREE.Object3D> }
/** The person or thing that an object is a part of, when it may only be seen whole: userData.whole on its root. */
export const wholeOf = (o: THREE.Object3D): THREE.Object3D | null => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.userData.whole) return p; return null; };
/** Milliseconds of one picture for programs that are linked already. */
export const BUDGET = 30;
/** The same while somebody drives. */ export const DRIVING = 4;

export class Warm {
  private looks = new Map<string, Look>(); private at = ''; private ready!: Set<string>; private drawn!: WeakSet<THREE.Object3D>; private spare!: WeakSet<THREE.Object3D>; private linked = new WeakSet<Program>(); private waiting: { want: THREE.Object3D[]; ok: () => void }[] = [];
  private parallel: boolean;
  /** When the last step ended. */ private left = NaN;
  /** into: the target that the scene is drawn into, because the program of the screen and of a target differ. */
  constructor(private r: Renderer, private scene: THREE.Scene, private camera: THREE.Camera, private into: () => THREE.WebGLRenderTarget | null, private now = () => performance.now(), /** the look of the scene in a word, see Look */ private look = () => '', /** a target like that of the shadows, null without shadows */ private shadow: () => THREE.WebGLRenderTarget | null = () => null) { this.turn(); this.parallel = r.extensions.has('KHR_parallel_shader_compile'); }
  /** Each look keeps its own list, so a step back finds all of it ready. */
  private turn() { const k = this.look(); let l = this.looks.get(k); if (!l) this.looks.set(k, l = { ready: new Set(), drawn: new WeakSet(), spare: new WeakSet() }); this.at = k; this.ready = l.ready; this.drawn = l.drawn; this.spare = l.spare; }
  /** Objects that stand in the picture and whose programs are not there yet. */
  get missing() { if (this.look() !== this.at) this.turn(); return this.pending().filter(o => this.unready(o).length).length; }
  /** Objects that stand in the scene and were never drawn. */
  private pending() {
    const l: Drawn[] = []; this.scene.traverseVisible(o => { if (!this.drawn.has(o) && list(o as Drawn).length) l.push(o); }); return l;
  }
  /** The same key with the shadow in it. */
  private shadeKey(o: Drawn, m: Cut) { return o.castShadow && this.shadow() ? `shade ${o.customDepthMaterial?.id ?? ''} ${m.shadowSide ?? BACK[m.side]} ${m.alphaTest > 0 || m.alphaToCoverage ? m.id : ''} ${key(o, m).split('.')[2]}` : ''; }
  private unready(o: Drawn) { return list(o).filter(m => { const k = this.shadeKey(o, m); return !this.ready.has(key(o, m)) || !!k && !this.ready.has(k); }); }
  /** Objects that are not shown now but stand ready for the moment they are needed: rain, fire, pieces of a crash. */
  private hidden(open: Set<THREE.Object3D>) { const l: Drawn[] = []; this.scene.traverse(o => { if (open.has(o) || this.drawn.has(o) || this.spare.has(o) || !list(o as Drawn).length) return; if (this.unready(o as Drawn).length) l.push(o); else this.spare.add(o); }); return l; }
  /** Once a picture. driving: somebody plays, so a picture that came late must not give more time to the next one. */
  step(driving = false) {
    if (this.look() !== this.at) this.turn(); const open = this.pending(), now = new Set<THREE.Object3D>(open), more = driving ? [] : this.hidden(now); for (const o of more) now.add(o);
    this.waiting = this.waiting.filter(w => { w.want = w.want.filter(o => now.has(o)); if (!w.want.length) w.ok(); return !!w.want.length; });
    const t = this.now(), rest = t - this.left; this.left = t; const wait = open.filter(o => this.unready(o).length), todo = [/* people first: the player looks at them */ ...wait.filter(o => wholeOf(o)), ...wait.filter(o => !wholeOf(o)), ...more]; if (!todo.length) return;
    /* A slow device needs seconds for one picture. One link a picture would then take minutes, so the links get as much time as the picture took, up to a second. */ const most = driving ? DRIVING : Math.max(BUDGET, Math.min(rest || 0, 1000)), end = t + most, old = this.r.getRenderTarget();
    try {
      for (const o of todo) {
        const mats = this.unready(o); if (!mats.length) continue; /* a shared material was done just now */ let linked = false;
        // compile() leaves the program with the material. True when it can be used without a wait.
        const link = (m: THREE.Material) => { const p = (this.r.properties.get(m) as { currentProgram?: Program }).currentProgram; if (p && !this.linked.has(p)) { if (this.parallel && !p.isReady()) return false; p.getUniforms(); /* waits for the link */ this.linked.add(p); linked = true; } return true; };
        this.r.setRenderTarget(this.into()); this.r.compile(o.children.length ? as(o, o.material as THREE.Material) : o, this.camera, this.scene); for (const m of mats) if (link(m)) this.ready.add(key(o, m));
        const into = this.shadow(); if (into) for (const m of mats as Cut[]) { const k = this.shadeKey(o, m); if (!k || this.ready.has(k)) continue; const d = shade(o, m); this.r.setRenderTarget(into); this.r.compile(as(o, d), this.camera, this.scene); if (link(d)) this.ready.add(k); }
        if (this.now() > end || linked && !this.parallel && most <= BUDGET) break;
      }
    } finally { this.r.setRenderTarget(old); this.left = this.now(); }
  }
  /** Draws the picture without what is not ready. most: how many materials may be new in this picture. The first draw of each costs
   *  the card an upload and more, so a picture that nobody sees takes a few at a time. */
  hold(draw: () => void, most = Infinity) {
    if (this.look() !== this.at) this.turn(); const off: THREE.Object3D[] = [], fresh = new Set<THREE.Material>(); let count = 0; this.more = false;
    /* Nobody appears in parts: while one piece of a person is missing, the rest of it waits too. Who was seen already stays. */ const parts = new Map<THREE.Object3D, THREE.Object3D[]>(), seen = new Set<THREE.Object3D>(), short = new Set<THREE.Object3D>();
    this.scene.traverseVisible(o => {
      const mats = list(o as Drawn); if (!mats.length) return; const w = wholeOf(o); if (this.drawn.has(o)) { if (w) seen.add(w); return; } if (w) { const l = parts.get(w); if (l) l.push(o); else parts.set(w, [o]); }
      if (this.unready(o as Drawn).length) { off.push(o); if (w) short.add(w); return; }
      if (/* a person that began goes on to the end */ !(w && parts.get(w)!.length > 1 && !short.has(w)) && (count >= most * 8 || mats.some(m => !fresh.has(m)) && fresh.size >= most)) { this.more = true; off.push(o); if (w) short.add(w); return; }
      mats.forEach(m => fresh.add(m)); count++; this.drawn.add(o);
    });
    for (const w of short) if (!seen.has(w)) for (const o of parts.get(w)!) { this.drawn.delete(o); if (!off.includes(o)) off.push(o); }
    for (const o of off) o.visible = false;
    try { draw(); } finally { for (const o of off) o.visible = true; }
  }
  /** The last picture left out ready objects because of `most`. */
  more = false;
  get idle() { return !this.pending().length; }
  /** Resolves when all that stands in the scene now is linked and drawn. What comes later does not hold it up.
   *  It gives up after `most` ms: a late shader is better than no city. */
  done(most = 45000) { return new Promise<void>(ok => { const want = this.pending(); want.push(...this.hidden(new Set(want))); if (!want.length) { ok(); return; } const w = { want: want as THREE.Object3D[], ok: () => { clearTimeout(t); ok(); } }, t = setTimeout(ok, most); this.waiting.push(w); }); }
}
