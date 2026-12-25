/**
 * Street props: ids, sizes, lamp positions, and a very small fallback built in code for when props.glb is missing.
 * Axes: x forward, y up, z right, metres, origin on the ground under the centre. "Forward" is the direction of traffic
 * for a prop that stands at the right hand kerb: the signal arm reaches to -z and its lenses face -x, shelters and guardrails
 * face -z. Street lamps are the exception, their arm points along +x, because tiles store the direction to the road.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const PROP_IDS = ['palm', 'ghaf', 'lampSingle', 'lampDouble', 'lampShort', 'signal', 'busShelter', 'bollard', 'parkingMeter', 'guardrail', 'jersey', 'radar', 'tollGantry', 'signGantry', 'metroPier', 'metroDeck', 'metroCar', 'petrolCanopy', 'crane', 'acCluster', 'waterTank', 'cone'] as const;
export type PropId = typeof PROP_IDS[number];
export interface PropLods { near: THREE.BufferGeometry; far: THREE.BufferGeometry }

/** Centre of every lens of the traffic signal. The lenses face -x. `state` is the aState value that lights it. */
export const SIGNAL_LAMPS: readonly { head: 'overhead' | 'side'; colour: 'red' | 'amber' | 'green'; state: 1 | 2 | 3; position: readonly [number, number, number] }[] =
  ([['overhead', -.282, 6.12, -5.3], ['side', -.432, 3, 0]] as const).flatMap(([head, x, y, z]) => (['red', 'amber', 'green'] as const).map((colour, i) => ({ head, colour, state: (i + 1) as 1 | 2 | 3, position: [x, y + .32 - .32 * i, z] as const })));
/** The gantries span z and are this wide. Scale z by width / GANTRY_SPAN. */
export const GANTRY_SPAN = 20;
/** Underside of the deck sits at PIER_HEIGHT on an unscaled pier. The deck and the train have their own origin at y 0. */
export const PIER_HEIGHT = 8, DECK_LENGTH = 20, DECK_RAIL = 1, DECK_TRACKS: readonly number[] = [-1.9, 1.9], METRO_CAR_PITCH = 17.86;

/** Shape rows: [kind, centre x y z, size x y z, colour, roughness, metalness, glow]. A cylinder uses size x as its diameter. */
type Row = ['b' | 'c' | 's', number, number, number, number, number, number, number, number, number, number?];
const G = 0x9ea4a6, K = 0x222426, C = 0xb9b3a6, W = 0xe4e6e4, L = 0xfff1d6;
const lamp = (h: number, sides: number[], r = 2.1): Row[] => [['c', 0, h / 2, 0, .18, h, .18, G, .4, .75], ...sides.flatMap(s => [['b', s * r / 2, h, 0, r, .08, .08, G, .4, .75], ['b', s * (r + .4), h, 0, .85, .1, .3, G, .4, .75], ['b', s * (r + .4), h - .06, 0, .6, .02, .24, L, .3, 0, 1]] as Row[])];
const head = (x: number, y: number, z: number): Row[] => [['b', x + .1, y, z, .18, 1.24, .6, K, .6, 0], ...[0x5a1512, 0x5c3c0c, 0x0d4a30].map((c, i) => ['b', x, y + .32 - .32 * i, z, .024, .22, .22, c, .3, 0, i + 2] as Row)];
const beam = (h: number, t: number, x: number): Row[] => [['c', 0, h / 2, -10, .4, h, .4, G, .4, .6], ['c', 0, h / 2, 10, .4, h, .4, G, .4, .6], ['b', 0, h - t / 2, 0, x, t, 20.4, G, .4, .5]];
const ROWS: Record<PropId, Row[]> = {
  palm: [['c', 0, 3.5, 0, .45, 7, .45, 0x6b5946, .95, 0], ['s', 0, 7.4, 0, 6, 1.8, 6, 0x56693f, .7, 0]], ghaf: [['c', 0, 1.5, 0, .4, 3, .4, 0x6e5b48, .95, 0], ['s', 0, 4.4, 0, 5.4, 3.4, 5.4, 0x6f7d4c, .8, 0]],
  lampSingle: lamp(10, [1]), lampDouble: lamp(12, [-1, 1]), lampShort: [['c', 0, 2.75, 0, .14, 5.5, .14, G, .4, .75], ['c', 0, 5.75, 0, .6, .5, .6, L, .3, 0, 1]],
  signal: [['c', 0, 3.2, 0, .24, 6.4, .24, G, .4, .75], ['b', 0, 6.1, -2.95, .13, .13, 5.9, G, .4, .75], ...head(-.27, 6.12, -5.3), ...head(-.42, 3, 0)],
  busShelter: [['b', 0, .06, 0, 5.5, .12, 2.2, C, .9, 0], ['b', 0, 2.88, 0, 5.8, .26, 2.6, W, .4, .5], ['b', 0, 1.4, .9, 5.1, 2.5, .06, 0x45606a, .1, 0], ['b', -2.6, 1.4, 0, .16, 2.3, 1.75, 0xb9c7cc, .3, 0, 1]],
  bollard: [['c', 0, .45, 0, .15, .9, .15, G, .4, .75]], parkingMeter: [['b', 0, .88, 0, .27, 1.76, .36, 0x4d5a62, .5, .3], ['b', 0, 2.12, 0, .34, .04, .5, 0x10182c, .2, 0]],
  guardrail: [['b', 0, .59, -.17, 4, .31, .08, G, .4, .75], ['b', -1, .37, .02, .08, .76, .14, G, .4, .75], ['b', 1, .37, .02, .08, .76, .14, G, .4, .75]], jersey: [['b', 0, .17, 0, 3.98, .34, .5, C, .9, 0], ['b', 0, .57, 0, 3.98, .48, .25, C, .9, 0]],
  radar: [['b', 0, 1.25, 0, .48, 2.5, .52, 0x6a7276, .4, .5], ['b', -.24, 1.75, 0, .03, 1.1, .38, K, .1, 0]], tollGantry: beam(7.45, 1.1, 1.2), signGantry: beam(7.4, 1.3, 1.1),
  metroPier: [['c', 0, 3.4, 0, 1.9, 6.8, 1.9, C, .9, 0], ['b', 0, 7.4, 0, 2.3, 1.2, 5, C, .9, 0]], metroDeck: [['b', 0, .38, 0, 19.96, .75, 7.4, C, .9, 0], ['b', 0, 1.35, -4.3, 19.96, 2, .6, C, .9, 0], ['b', 0, 1.35, 4.3, 19.96, 2, .6, C, .9, 0]],
  metroCar: [['b', 0, 2.1, 0, 17.4, 2.9, 2.7, 0xdfe5e6, .3, .25], ['b', 0, 2.2, 0, 16.7, .9, 2.72, 0x32464e, .1, 0, 1]], petrolCanopy: [['b', 0, 5.75, 0, 22, .85, 13, W, .4, 0], ...[-6.5, 6.5].flatMap(x => [-3.2, 3.2].map(z => ['c', x, 2.7, z, .48, 5.4, .48, W, .4, .4] as Row)), ['b', 0, 5.31, 0, 16, .02, 8, L, .3, 0, 1]],
  crane: [['b', 0, 23, 0, 1.6, 46, 1.6, 0xd79a17, .5, .2], ['b', 14.5, 47.8, 0, 55, 1, 1, 0xd79a17, .5, .2], ['b', -11, 46.5, 0, 3.6, 2.6, 1.2, C, .9, 0]], acCluster: [['b', -.4, .9, .8, 4.2, 1.75, 1.5, W, .5, .2], ['b', -.4, 1, -1.25, 3.6, 2, 1.4, W, .5, .2]],
  waterTank: [['c', 0, 1.6, 0, 2.15, 2.6, 2.15, 0xe2dfd4, .6, 0]], cone: [['b', 0, .02, 0, .4, .04, .4, K, .9, 0], ['c', 0, .4, 0, .2, .72, .2, 0xe04a12, .6, 0]],
};
/** Give a plain geometry the prop attributes with one constant surface. */
export function dress(g: THREE.BufferGeometry, colour: number, rough: number, metal: number, glow: number): THREE.BufferGeometry {
  const n = g.attributes.position.count, c = new THREE.Color(colour), col = new Float32Array(n * 3), orm = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b], i * 3); orm.set([1, rough, metal], i * 3); }
  g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aORM', new THREE.BufferAttribute(orm, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1)); return g;
}
export function fallbackProp(id: PropId): PropLods {
  const g = mergeGeometries(ROWS[id].map(([k, x, y, z, sx, sy, sz, c, r, m, e]) => dress((k === 'b' ? new THREE.BoxGeometry(sx, sy, sz) : k === 'c' ? new THREE.CylinderGeometry(.5, .5, 1, 6).scale(sx, sy, sz) : new THREE.SphereGeometry(.5, 7, 4).scale(sx, sy, sz)).translate(x, y, z), c, r, m, e ?? 0)))!;
  g.name = id; g.computeBoundingSphere(); return { near: g, far: g };
}
