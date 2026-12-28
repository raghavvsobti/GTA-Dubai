import * as THREE from 'three';
import type { LandmarkRow } from './models/landmarks';
import type { Scene3 } from './scene';
import { BIG_SHADOW } from './sun';
import { shoalOf } from '../core/shoal';
import { waterAt } from '../core/shore';

interface Spot { row: LandmarkRow; reach: number; busy: boolean; o: THREE.Object3D | null; z: number; sand: boolean; tick: ((t: number, night: number, hour: number) => void) | null }

type Lib = Pick<typeof import('./models/landmarks'), 'loadLandmark' | 'sightGroup'>;
/** Models in the making at one time. */
export const AT_ONCE = 3;
/** Fog density times distance, where a thing keeps half a percent of its own light: 1 - exp(-SEEN^2). Lit windows are many times brighter than the night air, so the usual two percent are not enough. */
export const SEEN = 2.3;

/** Sights with their own model. Towers stand as far as you can see them. The rest load as you come near and hide behind you. */
export class Sights {
  readonly group = new THREE.Group(); private spots: Spot[] = []; private t = 0; private at = 0; private lib: Lib | null = null; private queue: Spot[] = []; private open = 0;
  constructor(private s: Scene3) { this.group.name = 'sights'; s.onRebase.push(() => { for (const p of this.spots) if (p.o) this.put(p); }); s.onTile.push(() => { this.at = 0; }); }
  /** Nothing is built here. update() does it, the nearest first. */
  async set(rows: LandmarkRow[], lib?: Lib) {
    this.lib = lib ?? await import('./models/landmarks'); this.at = 0;
    this.spots = rows.map(row => { const h = row.height ?? 10, w = Math.max(...(row.size ?? [20])); return { row, reach: h >= 100 ? 1e9 : Math.max(1200, Math.min(6000, Math.max(h * 40, w * 6))), busy: false, o: null, z: 0, tick: null, sand: false }; });
  }
  private put(p: Spot) { const { x, y } = p.row; p.z = p.row.base ?? this.s.world.terrain(x, y); this.s.p(x, y, p.z, p.o!.position); }
  private build(p: Spot) {
    p.busy = true; this.open++;
    void (async () => {
      const L = this.lib!, o = await L.loadLandmark(p.row.id, p.row), root = new THREE.Group(); root.name = 'sight_' + p.row.id; root.add(o); root.rotation.y = p.row.rot * Math.PI / 180; o.traverse(q => { if (q.castShadow) q.layers.enable(BIG_SHADOW); });
      try { p.tick = (await L.sightGroup(p.row.group)).extra?.(p.row.model ?? p.row.id, root) ?? null; } catch (e) { console.warn('[sights]', p.row.id, e); }
      p.o = root; this.put(p); this.group.add(root);
    })().catch(e => console.warn('[sights]', p.row.id, e)).finally(() => { this.open--; });
  }
  /** Shows and hides what stands, and lines up what has to be built: all within its own reach that the air lets you see. A tower behind the haze waits until you come nearer or the air clears. */
  private near(x: number, y: number) {
    const air = (this.s.scene.fog as THREE.FogExp2 | null)?.density, seen = air ? SEEN / air : 1e9, l: [number, Spot][] = [];
    for (const p of this.spots) {
      const d = Math.hypot(p.row.x - x, p.row.y - y); if (p.o) p.o.visible = p.reach === 1e9 || d < p.reach * 1.15; else if (!p.busy && d <= Math.min(p.reach, seen)) l.push([d, p]);
    }
    this.queue = l.sort((a, b) => a[0] - b[0]).map(q => q[1]);
  }
  /** The ground of a model near the player that reaches into the water, one at a time. */
  private ground(x: number, y: number) {
    const w = this.s.world; if (!w.bed) return; if (this.sands !== w.shoals) { this.sands = w.shoals; for (const p of this.spots) p.sand = false; }
    for (const p of this.spots) { const r = Math.max(...(p.row.size ?? [20])) * .75; if (!p.o || p.sand || (p.row.height ?? 10) > 60 || Math.hypot(p.row.x - x, p.row.y - y) > r + 250) continue; p.sand = true; let sea = false; for (let i = 0; i < 40 && !sea; i++) { const k = r * (.35 + .65 * (i % 4) / 3), a = i * .628; sea = waterAt(w.tiles, p.row.x + Math.cos(a) * k, p.row.y + Math.sin(a) * k); } if (!sea) continue;
      const lod = p.o.children[0] as THREE.LOD, g = (lod?.levels?.[0]?.object as THREE.Mesh | undefined)?.geometry, q = g?.attributes.position; if (!q || !q.count) continue; const P = new Float64Array(q.count * 3), t = p.row.rot * Math.PI / 180, c = Math.cos(t), s = Math.sin(t); for (let i = 0; i < q.count; i++) { const X = q.getX(i), Z = q.getZ(i); P[i * 3] = p.row.x + X * c + Z * s; P[i * 3 + 1] = p.row.y + X * s - Z * c; P[i * 3 + 2] = p.z + q.getY(i); }
      const l = shoalOf(p.row.id, P, g!.index?.array ?? null, p.z - 3.2, p.z + .55); if (l) w.shoals.push(l); return; }
  }
  private sands: unknown = null;
  update(x: number, y: number, dt: number, night: number) {
    if (!this.lib) return; this.t += dt; this.at -= dt; if (this.at <= 0) { this.at = 1; this.near(x, y); this.ground(x, y); for (const p of this.spots) if (p.o && p.row.base === undefined && Math.hypot(p.row.x - x, p.row.y - y) < 2500) this.put(p); }
    while (this.open < AT_ONCE && this.queue.length) this.build(this.queue.shift()!);
    for (const p of this.spots) if (p.tick && p.o?.visible && Math.hypot(p.row.x - x, p.row.y - y) < 1500) p.tick(this.t, night, this.s.hour);
  }
  /** For tests and photo tools: what stands and what is shown. */
  get stats() { return { all: this.spots.length, loaded: this.spots.filter(p => p.o).length, shown: this.spots.filter(p => p.o?.visible).length }; }
}
