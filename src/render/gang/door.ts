/** A driver's door for cars whose shape has none that moves: the same skin once more, hinged, and a dark opening behind it. Two shapes, there from the loading picture on. A car with a real door tells it in core/doorParts.ts, then nothing of this is drawn. */
import * as THREE from 'three';
import { cabOf, doorOf, doorPoints, WIDE, type DoorPoints } from '../../core/doorParts';
import { MODELS } from '../../core/models';
import type { Scene3 } from '../scene';

/** rows from the sill to the roof: height 0 to 1, how far in 0 to 1, front edge, rear edge (0 = hinge, 1 = the whole length) */
const ROWS = [[0, .16, .03, .97], [.10, .02, 0, 1], [.34, -.02, 0, 1], [.56, .02, .02, 1], [.62, .10, .07, 1], [.96, .92, .40, .99], [1, 1, .46, .97]] as const;
type V = [number, number, number]; const PAINT = 0xffffff, TRIM = 0x191b1e, GLASS = 0x0a0e12;
/** Outward is -z, the hinge at 0, the rear edge at x = -1. */
function skin(solid: boolean) {
  const pos: number[] = [], col: number[] = [], c = new THREE.Color(), quad = (a: V, b: V, d: V, e: V, hex: number) => { c.set(hex); for (const v of [a, b, d, a, d, e]) { pos.push(...v); col.push(c.r, c.g, c.b); } }, at = (i: number, u: number, deep = 0): V => { const [h, inn, f, r] = ROWS[i]; return [-(f + (r - f) * u), h, inn + deep]; };
  for (let i = 0; i < ROWS.length - 1; i++) { const pane = i === 4; if (!solid) { quad(at(i, 0), at(i, 1), at(i + 1, 1), at(i + 1, 0), 0xffffff); continue; } if (!pane) { quad(at(i, 0), at(i, 1), at(i + 1, 1), at(i + 1, 0), PAINT); } else { quad(at(i, 0), at(i, .08), at(i + 1, .10), at(i + 1, 0), PAINT); quad(at(i, .08), at(i, .93), at(i + 1, .90), at(i + 1, .10), GLASS); quad(at(i, .93), at(i, 1), at(i + 1, 1), at(i + 1, .90), PAINT); }
    const k = pane || i === 5 ? .16 : .34; quad(at(i, 0, k), at(i, 1, k), at(i + 1, 1, pane ? k : i === 3 ? .16 + .02 : k), at(i + 1, 0, k), pane ? GLASS : TRIM); quad(at(i, 1), at(i, 1, k), at(i + 1, 1, k), at(i + 1, 1), PAINT); quad(at(i, 0), at(i, 0, k), at(i + 1, 0, k), at(i + 1, 0), PAINT); }
  if (solid) { const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, hex: number) => { const p = (x: number, y: number, z: number): V => [x, y, z]; quad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y1, z0), p(x0, y1, z0), hex); quad(p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1), hex); quad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), hex); }; box(-.97, -.79, .50, .525, -.13, 0, 0x9a9da2); box(-.86, -.5, .40, .47, .34, .56, 0x2c2f34); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
export class DoorShow {
  private door: THREE.Mesh; private hole: THREE.Mesh; private open = 0; private car: { x: number; y: number; z: number; h: number; model: number } | null = null; private side: 1 | -1 = 1; private p: DoorPoints | null = null;
  constructor(private s: Scene3, group: THREE.Group) {
    this.door = new THREE.Mesh(skin(true), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .15, side: THREE.DoubleSide })); this.hole = new THREE.Mesh(skin(false), new THREE.MeshBasicMaterial({ color: 0x050607, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); this.door.castShadow = this.door.receiveShadow = true; this.door.name = 'door'; this.hole.name = 'opening'; for (const o of [this.door, this.hole]) { o.frustumCulled = false; o.visible = false; o.rotation.order = 'YXZ'; group.add(o); }
  }
  warm() { for (const o of [this.door, this.hole]) { o.visible = true; o.position.set(0, -500, 0); } }
  show(q: { car: { x: number; y: number; z: number; h: number; model: number }; side: 1 | -1; open: number } | null, paint: string, dt: number) {
    if (q && (q.open > 0 || this.car === q.car)) { if (this.car !== q.car) { this.car = q.car; this.side = q.side; this.p = cabOf(q.car.model) === 'bike' ? null : doorPoints(q.car.model, q.side); this.open = 0; (this.door.material as THREE.MeshStandardMaterial).color.set(paint); } /* let go of, it falls shut by its weight */ this.open = q.open > 0 ? q.open : Math.max(0, this.open - dt * 2.4); } else this.open = 0;
    const real = this.car && doorOf({ model: this.car.model, side: this.side, of: this.car }), on = this.open > .004 && !!this.p && !real; real?.set(this.open); if (!on && this.open <= .004) this.open = 0; this.door.visible = this.hole.visible = on; if (!on) return;
    const c = this.car!, d = this.p!, m = MODELS[c.model], high = cabOf(c.model) === 'high', long = Math.abs(d.hinge[0] - d.edge[0]), low = high ? Math.max(.3, d.seat[2] - .55) : .23, top = high ? Math.min(m.h - .12, d.seat[2] + 1.05) : m.h - .07, inn = high ? .06 : m.wid / 2 * .27, k = Math.cos(c.h), s = Math.sin(c.h), out = d.hinge[1]; this.s.p(c.x + d.hinge[0] * k - out * s, c.y + d.hinge[0] * s + out * k, c.z + low, this.door.position); this.hole.position.copy(this.door.position); this.hole.position.x += -s * .012 * this.side; this.hole.position.z += -k * .012 * this.side; for (const o of [this.door, this.hole]) o.scale.set(long, top - low, inn * this.side); this.hole.rotation.set(0, c.h, 0); this.door.rotation.set(0, c.h - this.side * this.open * WIDE, 0);
  }
}
