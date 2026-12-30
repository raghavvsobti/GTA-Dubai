import * as THREE from 'three';
import { setLive } from './models/finish';

/** Walls and road swallow light, so the picture of a street is darker than the open sky that lights everything else. This keeps the car as bright as the things round it. */
const LIFT = 1.75;

/** Live reflections: a small cube picture of the street around the car, one side at a time, filtered for rough and smooth paint. */
export class Probe {
  private rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false }); private cam = new THREE.CubeCamera(.4, 420, this.rt); private pm: THREE.PMREMGenerator; private out: THREE.WebGLRenderTarget | null = null; private side = 0; private n = 0; private primed = false; private mats: THREE.MeshStandardMaterial[] = []; private owner: THREE.Object3D | null = null; private light = 1; private at = new THREE.Vector3(); private here = new THREE.Vector3();
  constructor(private r: THREE.WebGLRenderer, private scene: THREE.Scene) { this.pm = new THREE.PMREMGenerator(r); this.cam.coordinateSystem = r.coordinateSystem; this.cam.updateCoordinateSystem(); }
  /** Collects paint, glass and trim of the car. The cabin keeps the open sky light. */
  private bind(car: THREE.Object3D, skip: THREE.Object3D | null) {
    this.owner = car; this.mats = []; const walk = (o: THREE.Object3D) => { if (o === skip) return; const m = (o as THREE.Mesh).material; for (const q of Array.isArray(m) ? m : m ? [m] : []) if ((q as THREE.MeshStandardMaterial).isMeshStandardMaterial && !this.mats.includes(q as THREE.MeshStandardMaterial)) this.mats.push(q as THREE.MeshStandardMaterial); o.children.forEach(walk); }; walk(car);
  }
  /** every is the number of frames between two sides. */
  update(car: THREE.Object3D, skip: THREE.Object3D | null, height: number, every: number) {
    if (this.owner !== car) this.bind(car, skip); car.getWorldPosition(this.here);
    // After a jump in time or place the old picture is wrong on all sides.
    const e = this.r.toneMappingExposure; if (Math.abs(Math.log(e / this.light)) > .25 || this.here.distanceToSquared(this.at) > 2500) { this.primed = false; this.side = 0; this.light = e; } this.at.copy(this.here);
    if (this.primed && this.n++ % every) return; const r = this.r, sh = r.shadowMap.autoUpdate, tone = r.toneMapping, old = r.getRenderTarget(), vis = car.visible, clear = r.autoClear;
    this.cam.position.copy(this.here); this.cam.position.y += height; this.cam.updateMatrixWorld(true); car.visible = false; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.autoClear = true;
    do { r.setRenderTarget(this.rt, this.side); r.render(this.scene, this.cam.children[this.side] as THREE.Camera); this.side = (this.side + 1) % 6; } while (!this.primed && this.side);
    if (!this.side) { this.primed = true; this.bind(car, skip); /* another car, or new materials after a dent: the holder stays the same, so its parts are looked up again for every finished picture */ this.out = this.pm.fromCubemap(this.rt.texture, this.out as never); for (const m of this.mats) if (m.envMap !== this.out.texture) { m.envMap = this.out.texture; m.needsUpdate = true; m.userData.gain ??= m.envMapIntensity; if (!m.transparent) m.envMapIntensity = m.userData.gain * LIFT; setLive(m, true); } }
    car.visible = vis; r.shadowMap.autoUpdate = sh; r.toneMapping = tone; r.autoClear = clear; r.setRenderTarget(old);
  }
  /** Back to the light of the open sky, for the view from the seat. An old picture of the night would keep the cabin black by day. */
  release() { if (!this.owner) return; for (const m of this.mats) { m.envMap = null; m.needsUpdate = true; if (m.userData.gain !== undefined) m.envMapIntensity = m.userData.gain; setLive(m, false); } this.owner = null; this.mats = []; this.primed = false; this.side = 0; }
  dispose() { this.release(); this.rt.dispose(); this.out?.dispose(); this.pm.dispose(); }
}
