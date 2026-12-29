/** What other people of this mode carry: a pistol or a short long gun low in the hand, or a pistol in its holster at the right hip. Two shapes that repeat, there from the loading picture on. The metal is light, so it stands out from dark trousers at 15 m. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Brawl } from '../../game/gang/brawl';
import type { Scene3 } from '../scene';

const HANDS = 10, BELTS = 10, FAR = 55, M = new THREE.Matrix4(), P = new THREE.Vector3(), F = new THREE.Vector3(), D = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3();
const box = (l: number, h: number, w: number, x: number, y: number, z: number, colour: number, turn = 0) => { const g = new THREE.BoxGeometry(l, h, w).rotateZ(turn).translate(x, y, z), c = new THREE.Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const DARK = 0x2b2f36, METAL = 0x969ca4, WOOD = 0x8a5a30;
/** forward +x, up +y, the hand at 0 */
const pistol = () => [box(.215, .036, .032, .06, .052, 0, METAL), box(.18, .022, .028, .05, .024, 0, DARK), box(.05, .115, .032, -.014, -.026, 0, WOOD, -.24), box(.05, .009, .012, .046, -.004, 0, DARK), box(.03, .018, .018, .18, .052, 0, DARK)];
const long = () => [box(.34, .062, .046, .1, .045, 0, METAL), box(.16, .026, .026, .34, .052, 0, DARK), box(.05, .115, .034, -.014, -.028, 0, WOOD, -.2), box(.036, .19, .03, .13, -.07, 0, DARK, .12), box(.17, .024, .026, -.15, .055, 0, DARK), box(.024, .115, .036, -.235, .03, 0, DARK)];
/** Points down in its case, the grip looks out behind. Here +x is ahead of the person, +y up, the belt at 0. */
const worn = () => [box(.085, .2, .05, 0, -.09, 0, 0x7a5230), box(.095, .03, .056, 0, -.01, 0, 0xc89b3c), box(.05, .075, .036, -.004, .04, 0, METAL), box(.115, .042, .036, -.055, .07, 0, WOOD, .25)];

export class Theirs {
  private a: THREE.InstancedMesh; private b: THREE.InstancedMesh; private c: THREE.InstancedMesh;
  constructor(group: THREE.Group) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .25, emissive: 0xffffff, emissiveIntensity: .035 }), make = (l: THREE.BufferGeometry[], n: number, name: string) => { const o = new THREE.InstancedMesh(mergeGeometries(l)!, m, n); o.frustumCulled = false; o.castShadow = true; o.name = name; o.visible = false; group.add(o); return o; };
    this.a = make(pistol(), HANDS, 'theirs'); this.b = make(long(), HANDS, 'theirs long'); this.c = make(worn(), BELTS, 'theirs belt');
  }
  warm() { for (const o of [this.a, this.b, this.c]) { o.visible = true; o.count = 1; o.setMatrixAt(0, M.makeTranslation(0, -500, 0)); o.instanceMatrix.needsUpdate = true; } }
  frame(s: Scene3, b: Brawl) {
    let i = 0, j = 0, k = 0; const eye = s.camera.position;
    for (const c of b.cases) { const d = c.q.doll; if (c.state !== 'aim' && c.state !== 'armed' || !d) continue; const two = c.ped?.gun === 2, o = two ? this.b : this.a; if ((two ? j : i) >= HANDS) continue; s.p(d[24], d[25], d[26], P); s.p(d[21], d[22], d[23], F); D.copy(P).sub(F).normalize(); P.addScaledVector(D, .06); /* the wrist turns it: aimed it points at you, low it points ahead and down */ const h = c.q.h, up = c.state === 'aim' || c.pose === 'aim'; D.set(Math.cos(h) * (up ? 1 : .72), up ? .02 : -.7, -Math.sin(h) * (up ? 1 : .72)).normalize(); o.setMatrixAt(two ? j++ : i++, M.compose(P, Q.setFromEuler(E.set(0, Math.atan2(-D.z, D.x), Math.asin(Math.max(-1, Math.min(1, D.y))))), S.setScalar(1.12))); }
    for (const q of b.s.peds) { if (!q.gun || k >= BELTS || q.gun === 2 && !q.doll) continue; const c = q.down ? b.of(q) : undefined; if (c && c.state !== 'run') continue; const C = Math.cos(q.h), Z = Math.sin(q.h); s.p(q.x + C * .165 + Z * .115, q.y + Z * .165 - C * .115, q.z + .97, P); if (Math.abs(P.x - eye.x) + Math.abs(P.z - eye.z) > FAR) continue; this.c.setMatrixAt(k++, M.compose(P, Q.setFromEuler(E.set(0, q.h, .12)), S.setScalar(1.1))); }
    this.sent(this.a, i); this.sent(this.b, j); this.sent(this.c, k);
  }
  private sent(o: THREE.InstancedMesh, n: number) { o.visible = n > 0; o.count = n; if (n) o.instanceMatrix.needsUpdate = true; }
}
