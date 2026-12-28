/**
 * The markers of the things to do, in the street: a slim post with a round sign on top that stays readable from far away, a ring on the ground,
 * and what waits there: a person who waves, parcels, a cup, the lines of a parking bay. Flat colours, no glow.
 */
import * as THREE from 'three';
import type { Scene3 } from './scene';

export type MarkKind = 'fare' | 'parcel' | 'park' | 'cup' | 'stamp' | 'goal' | 'caper';
export const MARK_COLOUR: Record<MarkKind, string> = { fare: '#14806f', parcel: '#a8651f', park: '#2c5f8a', cup: '#7a4a36', stamp: '#a8322a', goal: '#c58a12', caper: '#7a3f7a' };
/** x, y = point of the road or middle of the bay; px, py = where the person or the thing stands */
export interface Mark { id: string; kind: MarkKind; x: number; y: number; px: number; py: number; h: number; active: boolean; w?: number; l?: number }

/** The picture of a kind, in a square of 100 by 100. */
export function drawIcon(g: CanvasRenderingContext2D, k: MarkKind) {
  g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; g.beginPath();
  if (k === 'fare') { g.arc(50, 30, 11, 0, 7); g.fill(); g.beginPath(); g.moveTo(32, 78); g.quadraticCurveTo(33, 46, 50, 46); g.quadraticCurveTo(67, 46, 68, 78); g.closePath(); g.fill(); }
  else if (k === 'parcel') { g.rect(28, 34, 44, 38); g.stroke(); g.beginPath(); g.moveTo(50, 34); g.lineTo(50, 72); g.moveTo(28, 48); g.lineTo(72, 48); g.stroke(); }
  else if (k === 'park') { g.font = '700 62px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 50, 54); }
  else if (k === 'cup') { g.moveTo(30, 40); g.lineTo(62, 40); g.lineTo(58, 74); g.lineTo(34, 74); g.closePath(); g.fill(); g.beginPath(); g.arc(64, 53, 10, -1.4, 1.6); g.stroke(); g.beginPath(); g.moveTo(40, 32); g.lineTo(40, 24); g.moveTo(52, 32); g.lineTo(52, 24); g.stroke(); }
  else if (k === 'stamp') { g.rect(27, 40, 46, 32); g.moveTo(39, 40); g.lineTo(43, 31); g.lineTo(57, 31); g.lineTo(61, 40); g.stroke(); g.beginPath(); g.arc(50, 56, 9, 0, 7); g.stroke(); }
  else if (k === 'caper') { /* a phone that rings */ g.save(); g.translate(50, 52); g.rotate(-.3); g.beginPath(); g.roundRect(-13, -23, 26, 46, 6); g.fill(); g.restore(); for (const r of [22, 32]) { g.beginPath(); g.arc(56, 36, r, -1.05, .1); g.stroke(); } }
  else { g.moveTo(36, 78); g.lineTo(36, 24); g.lineTo(70, 36); g.lineTo(36, 50); g.fill(); g.stroke(); }
}
function sign(k: MarkKind): THREE.SpriteMaterial {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
  g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fillStyle = MARK_COLOUR[k]; g.fill(); g.lineWidth = 9; g.strokeStyle = '#fbfaf4'; g.stroke(); g.save(); g.translate(14, 14); drawIcon(g, k); g.restore();
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map, fog: false, toneMapped: false, transparent: true });
}

interface One { key: string; group: THREE.Group; post: THREE.Mesh; top: THREE.Sprite; arm: THREE.Object3D | null; z: number | null; mark: Mark }

export class FunMarks {
  private root = new THREE.Group(); private have = new Map<string, One>(); private t = 0;
  private signs = new Map<MarkKind, THREE.SpriteMaterial>(); private mats = new Map<string, THREE.MeshStandardMaterial>(); private shapes = new Map<string, THREE.BufferGeometry>();
  constructor(private s: Scene3) { s.scene.add(this.root); }
  private mat(c: string) { let m = this.mats.get(c); if (!m) this.mats.set(c, m = new THREE.MeshStandardMaterial({ color: c, roughness: .7, polygonOffset: true, polygonOffsetFactor: -3 })); return m; }
  private geo(k: string, make: () => THREE.BufferGeometry) { let g = this.shapes.get(k); if (!g) this.shapes.set(k, g = make()); return g; }
  private mesh(k: string, make: () => THREE.BufferGeometry, c: string, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(this.geo(k, make), this.mat(c)); m.position.set(x, y, z); return m; }
  private build(m: Mark): One {
    const group = new THREE.Group(), colour = MARK_COLOUR[m.kind], post = this.mesh('post', () => new THREE.CylinderGeometry(.06, .06, 1, 8).translate(0, .5, 0), colour);
    let mat = this.signs.get(m.kind); if (!mat) this.signs.set(m.kind, mat = sign(m.kind)); const top = new THREE.Sprite(mat.clone()); top.renderOrder = 8;
    const stand = new THREE.Group(); let arm: THREE.Object3D | null = null; group.add(stand, post, top);
    if (m.kind === 'park') {
      // The lines of the bay: its sides and its back, on the ground. Local x runs along the bay.
      const l = m.l!, w = m.w!; for (const [x, z, a, b] of [[0, -w / 2, l, .14], [0, w / 2, l, .14], [-l / 2, 0, .14, w], [l / 2, 0, .14, w]]) stand.add(this.mesh(`line${a},${b}`, () => new THREE.BoxGeometry(a, .03, b), '#e9f1f6', x, .06, z));
      stand.rotation.y = m.h;
    } else {
      const ring = this.mesh('ring', () => new THREE.RingGeometry(1.5, 1.8, 40).rotateX(-Math.PI / 2), colour, 0, .12, 0); group.add(ring);
      if (m.kind === 'fare' || m.kind === 'caper') {
        stand.add(this.mesh('legs', () => new THREE.CylinderGeometry(.17, .13, .85, 10), '#2e3a46', 0, .45, 0), this.mesh('body', () => new THREE.CapsuleGeometry(.24, .42, 4, 12), '#d8a13a', 0, 1.18, 0), this.mesh('head', () => new THREE.SphereGeometry(.17, 16, 12), '#a9764f', 0, 1.68, 0));
        arm = new THREE.Group(); arm.position.set(.24, 1.36, 0); arm.add(this.mesh('arm', () => new THREE.CapsuleGeometry(.065, .45, 3, 8).translate(0, .26, 0), '#d8a13a')); stand.add(arm);
      } else if (m.kind === 'parcel') stand.add(this.mesh('box', () => new THREE.BoxGeometry(.8, .55, .6), '#b98a55', 0, .28, 0), this.mesh('box2', () => new THREE.BoxGeometry(.55, .4, .45), '#c99c66', .05, .76, 0), this.mesh('tape', () => new THREE.BoxGeometry(.82, .1, .62), '#7b5a35', 0, .36, 0));
      else if (m.kind === 'cup') stand.add(this.mesh('table', () => new THREE.CylinderGeometry(.45, .08, .9, 20), '#d7d2c4', 0, .45, 0), this.mesh('cup', () => new THREE.CylinderGeometry(.2, .14, .42, 20), '#fbfaf4', 0, 1.12, 0), this.mesh('band', () => new THREE.CylinderGeometry(.19, .165, .16, 20), '#7a4a36', 0, 1.1, 0), this.mesh('lid', () => new THREE.CylinderGeometry(.21, .21, .06, 20), '#4a3328', 0, 1.36, 0));
    }
    this.root.add(group); return { key: '', group, post, top, arm, z: null, mark: m };
  }
  /** eye = the car. z(x, y) = height of the road surface, null while the streets are not loaded. */
  update(list: Mark[], eye: { x: number; y: number }, z: (x: number, y: number) => number | null, dt: number, still: boolean) {
    this.t += dt; const want = new Set<string>(); const v = new THREE.Vector3();
    for (const m of list) {
      const key = `${m.id}|${m.kind}|${m.active}`; want.add(m.id); let o = this.have.get(m.id); if (o && o.key !== key) { this.drop(o); o = undefined; } if (!o) { o = this.build(m); o.key = key; this.have.set(m.id, o); }
      o.mark = m; const d = Math.hypot(m.x - eye.x, m.y - eye.y), base = z(m.x, m.y) ?? o.z ?? z(eye.x, eye.y) ?? 0; o.z = base; this.s.p(m.x, m.y, base, o.group.position);
      // The person, the parcels and the cup stand beside the road, the sign over them.
      this.s.p(m.px, m.py, z(m.px, m.py) ?? base, v).sub(o.group.position); const stand = o.group.children[0]; stand.position.copy(v); if (m.kind !== 'park') stand.rotation.y = Math.atan2(eye.y - m.py, eye.x - m.px) + Math.PI / 2;
      // The nearer the car, the smaller and lower the sign, so it never stands in the way of the view.
      const size = Math.max(m.active ? 1.5 : 1.1, Math.min(16, d * (m.active ? .045 : .032))), high = Math.max(3.4, Math.min(m.active ? 26 : 13, d * .07));
      o.post.position.copy(v); o.post.scale.set(1, high, 1); o.top.position.set(v.x, v.y + high + size * .45, v.z); o.top.scale.set(size, size, 1); o.top.material.depthTest = !(m.active && d > 60); o.top.material.opacity = d < 14 ? .75 : 1;
      // In the bay the sign would stand through the car: the lines are enough there.
      o.post.visible = o.top.visible = !(m.kind === 'park' && d < 14);
      if (o.arm) o.arm.rotation.z = still ? -.5 : -.35 - Math.sin(this.t * 5) * .35;
    }
    for (const [id, o] of this.have) if (!want.has(id)) { this.drop(o); this.have.delete(id); }
  }
  private drop(o: One) { o.top.material.dispose(); this.root.remove(o.group); }
  dispose() { for (const o of this.have.values()) this.drop(o); this.have.clear(); this.s.scene.remove(this.root); for (const m of this.signs.values()) { m.map?.dispose(); m.dispose(); } for (const m of this.mats.values()) m.dispose(); for (const g of this.shapes.values()) g.dispose(); this.signs.clear(); this.mats.clear(); this.shapes.clear(); }
}
