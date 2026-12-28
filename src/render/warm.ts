import * as THREE from 'three';

/** A shader is linked before the picture that first draws it, one link at a time, and the object is left out until then.
 *  Without this the first picture of the city links dozens of them in one task of several seconds, and no press is answered.
 *  compile() and isReady() are the two halves of compileAsync; here a program that is known already shows in the same picture, so a new piece of ground never waits. */
interface Program { isReady(): boolean; getUniforms(): unknown }
type Drawn = THREE.Object3D & { material?: THREE.Material | THREE.Material[]; isInstancedMesh?: boolean; isBatchedMesh?: boolean; isSkinnedMesh?: boolean; instanceColor?: unknown };
type Renderer = Pick<THREE.WebGLRenderer, 'compile' | 'getRenderTarget' | 'setRenderTarget'> & { properties: { get(m: THREE.Material): unknown }; extensions: { has(name: string): boolean } };
const list = (o: Drawn) => Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
const key = (o: Drawn, m: THREE.Material) => `${m.id}.${m.version}.${o.isBatchedMesh ? 2 : o.isInstancedMesh ? 1 : o.isSkinnedMesh ? 3 : 0}${o.instanceColor ? 'c' : ''}`;
/** Milliseconds of one picture for programs that are linked already. */
export const BUDGET = 30;
/** The same while somebody drives. */ export const DRIVING = 4;

export class Warm {
  private ready = new Set<string>(); private linked = new WeakSet<Program>(); private drawn = new WeakSet<THREE.Object3D>(); private waiting: { want: THREE.Object3D[]; ok: () => void }[] = [];
  private parallel: boolean;
  /** When the last step ended. */ private left = NaN;
  /** into: the target that the scene is drawn into, because the program of the screen and of a target differ. */
  constructor(private r: Renderer, private scene: THREE.Scene, private camera: THREE.Camera, private into: () => THREE.WebGLRenderTarget | null, private now = () => performance.now()) { this.parallel = r.extensions.has('KHR_parallel_shader_compile'); }
  /** Objects that stand in the scene and were never drawn. */
  private pending() {
    const l: Drawn[] = []; this.scene.traverseVisible(o => { if (!this.drawn.has(o) && list(o as Drawn).length) l.push(o); }); return l;
  }
  private unready(o: Drawn) { return list(o).filter(m => !this.ready.has(key(o, m))); }
  /** Once a picture. driving: somebody plays, so a picture that came late must not give more time to the next one. */
  step(driving = false) {
    const open = this.pending(), now = new Set<THREE.Object3D>(open);
    this.waiting = this.waiting.filter(w => { w.want = w.want.filter(o => now.has(o)); if (!w.want.length) w.ok(); return !!w.want.length; });
    const t = this.now(), rest = t - this.left; this.left = t; const todo = open.filter(o => this.unready(o).length); if (!todo.length) return;
    /* A slow device needs seconds for one picture. One link a picture would then take minutes, so the links get as much time as the picture took, up to a second. */ const most = driving ? DRIVING : Math.max(BUDGET, Math.min(rest || 0, 1000)), end = t + most, old = this.r.getRenderTarget(); this.r.setRenderTarget(this.into());
    try {
      for (const o of todo) {
        const mats = this.unready(o); if (!mats.length) continue; /* a shared material was done just now */
        this.r.compile(o, this.camera, this.scene); let linked = false;
        for (const m of mats) {
          const p = (this.r.properties.get(m) as { currentProgram?: Program }).currentProgram;
          if (p && !this.linked.has(p)) { if (this.parallel && !p.isReady()) continue; p.getUniforms(); /* waits for the link */ this.linked.add(p); linked = true; }
          this.ready.add(key(o, m));
        }
        if (this.now() > end || linked && !this.parallel && most <= BUDGET) break;
      }
    } finally { this.r.setRenderTarget(old); this.left = this.now(); }
  }
  /** Draws the picture without what is not ready. most: how many materials may be new in this picture. The first draw of each costs
   *  the card an upload and more, so a picture that nobody sees takes a few at a time. */
  hold(draw: () => void, most = Infinity) {
    const off: THREE.Object3D[] = [], fresh = new Set<THREE.Material>(); let count = 0; this.more = false;
    this.scene.traverseVisible(o => {
      const mats = list(o as Drawn); if (this.drawn.has(o) || !mats.length) return; if (!mats.every(m => this.ready.has(key(o, m)))) { off.push(o); return; }
      if (count >= most * 8 || mats.some(m => !fresh.has(m)) && fresh.size >= most) { this.more = true; off.push(o); return; }
      mats.forEach(m => fresh.add(m)); count++; this.drawn.add(o);
    });
    for (const o of off) o.visible = false;
    try { draw(); } finally { for (const o of off) o.visible = true; }
  }
  /** The last picture left out ready objects because of `most`. */
  more = false;
  get idle() { return !this.pending().length; }
  /** Resolves when all that stands in the scene now is linked and drawn. What comes later does not hold it up.
   *  It gives up after `most` ms: a late shader is better than no city. */
  done(most = 45000) { return new Promise<void>(ok => { const want = this.pending(); if (!want.length) { ok(); return; } const w = { want: want as THREE.Object3D[], ok: () => { clearTimeout(t); ok(); } }, t = setTimeout(ok, most); this.waiting.push(w); }); }
}
