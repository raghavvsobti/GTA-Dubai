// Stub by main so that the game compiles. The character agent replaces this file.
import * as THREE from 'three';
import type { CastMember, Look, Pose, Who } from '../game/story/types';
type V = [number, number, number];
export class Cast {
  constructor(readonly parent: THREE.Object3D, readonly place: (x: number, y: number, z: number, out: THREE.Vector3) => void) {}
  async load() {} set(_m: CastMember[], spot: { x: number; y: number; z: number; h: number }, _l: Look) { this.at = spot; } private at = { x: 0, y: 0, z: 0, h: 0 }; pose(_w: Who, _p: Pose) {} update(_dt: number, _s: Who | null, _n: number) {}
  shot(_k: 'wide' | 'two' | 'close', _w?: Who): { eye: V; aim: V } { const p = this.at; return { eye: [p.x - Math.cos(p.h) * 6, p.y - Math.sin(p.h) * 6, p.z + 1.7], aim: [p.x, p.y, p.z + 1.2] }; } clear() {} dispose() {}
}
