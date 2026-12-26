import * as THREE from 'three';
import type { LandmarkRow } from './models/landmarks';
import type { Scene3 } from './scene';
import { BIG_SHADOW } from './sun';

interface Spot { row: LandmarkRow; reach: number; busy: boolean; o: THREE.Object3D | null; z: number; tick: ((t: number, night: number, hour: number) => void) | null }

/** Sights with their own model. Towers load at once, because you see them from anywhere. The rest load as you come near and hide behind you. */
export class Sights {
  readonly group = new THREE.Group(); private spots: Spot[] = []; private t = 0; private at = 0; private lib: typeof import('./models/landmarks') | null = null; private wait: Promise<void>[] = [];
  constructor(private s: Scene3) { this.group.name = 'sights'; s.onRebase.push(() => { for (const p of this.spots) if (p.o) this.put(p); }); s.onTile.push(() => { this.at = 0; }); }
  /** Resolves when the towers stand. */
  async set(rows: LandmarkRow[]) {
    this.lib = await import('./models/landmarks');
    this.spots = rows.map(row => { const h = row.height ?? 10, w = Math.max(...(row.size ?? [20])); return { row, reach: h >= 100 ? 1e9 : Math.max(1200, Math.min(6000, Math.max(h * 40, w * 6))), busy: false, o: null, z: 0, tick: null }; });
    this.near(1e9); await Promise.all(this.wait);
  }
  private put(p: Spot) { const { x, y } = p.row; p.z = p.row.base ?? this.s.world.terrain(x, y); this.s.p(x, y, p.z, p.o!.position); }
  private near(d0: number, x = 0, y = 0) {
    for (const p of this.spots) {
      const d = d0 < 1e9 ? Math.hypot(p.row.x - x, p.row.y - y) : p.reach === 1e9 ? 0 : 1e8; if (p.o) { p.o.visible = d < p.reach * 1.15; continue; } if (p.busy || d > p.reach) continue; p.busy = true;
      this.wait.push((async () => {
        const L = this.lib!, o = await L.loadLandmark(p.row.id, p.row), root = new THREE.Group(); root.name = 'sight_' + p.row.id; root.add(o); root.rotation.y = p.row.rot * Math.PI / 180; o.traverse(q => { if (q.castShadow) q.layers.enable(BIG_SHADOW); });
        try { p.tick = (await L.sightGroup(p.row.group)).extra?.(p.row.model ?? p.row.id, root) ?? null; } catch (e) { console.warn('[sights]', p.row.id, e); }
        p.o = root; this.put(p); this.group.add(root);
      })().catch(e => console.warn('[sights]', p.row.id, e)));
    }
  }
  update(x: number, y: number, dt: number, night: number) {
    if (!this.lib) return; this.t += dt; this.at -= dt; if (this.at <= 0) { this.at = 1; this.wait = []; this.near(0, x, y); for (const p of this.spots) if (p.o && p.row.base === undefined && Math.hypot(p.row.x - x, p.row.y - y) < 2500) this.put(p); }
    for (const p of this.spots) if (p.tick && p.o?.visible && Math.hypot(p.row.x - x, p.row.y - y) < 1500) p.tick(this.t, night, this.s.hour);
  }
  /** For tests and photo tools: what stands and what is shown. */
  get stats() { return { all: this.spots.length, loaded: this.spots.filter(p => p.o).length, shown: this.spots.filter(p => p.o?.visible).length }; }
}
