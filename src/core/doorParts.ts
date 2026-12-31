/** The driver's door of a car as hands need it. A car model that has a real door tells it here (`provideDoors`), every other car gets points from its size, so a hand always finds a place.
 *  All points are metres in the frame of the car: [ahead of its middle, to its left, above the ground under it]. No renderer. */
import { MODELS } from './models';
import { bikeOf } from './bike';

export type Point = readonly [ahead: number, left: number, up: number];
/** Where the parts of the closed door are. */
export interface DoorPoints { /** middle of the outer handle */ handle: Point; /** rear edge of the door frame at the height of a hand */ edge: Point; /** the hips of the driver on the seat */ seat: Point; /** the upright line that the door turns about */ hinge: Point }
/** The door of one car that is there now. set: 0 = shut, 1 = as far as it opens. The points stay those of the shut door, `swung` turns them. */
export interface DoorParts extends DoorPoints { set(open: number): void }
/** Which car: its number in MODELS, the side of the door (1 = left), and the thing of the street itself (an agent, a parked car), if there is one. */
export interface DoorCar { model: number; side?: 1 | -1; of?: object | null }

/** Radians of a door that is wide open. */ export const WIDE = 1.12;
type From = (car: DoorCar) => DoorParts | null;
const from: From[] = [];
/** The picture of the cars tells here which doors move. Returns the way to take it back. */
export function provideDoors(f: From): () => void { from.push(f); return () => { const i = from.indexOf(f); if (i >= 0) from.splice(i, 1); }; }
/** The moving door of this car, or null: then the shape has none and `doorPoints` still says where hands go. */
export function doorOf(car: DoorCar): DoorParts | null { for (let i = from.length - 1; i >= 0; i--) { const d = from[i](car); if (d) return d; } return null; }

/** 'low' = a car with a door beside the seat, 'high' = the seat is above the hips of who stands beside it, 'bike' = no door at all. */
export type Cab = 'low' | 'high' | 'bike';
export function cabOf(model: number): Cab { const m = MODELS[model]; if (!m) return 'low'; if (bikeOf(m.id) || m.kind === 'cyclist') return 'bike'; return m.h > 2.3 || m.len > 6.6 ? 'high' : 'low'; }
/** Points from the size of the vehicle. */
export function doorPoints(model: number, side: 1 | -1 = 1): DoorPoints {
  const m = MODELS[model] ?? { len: 4.7, wid: 1.84, h: 1.5 }, cab = cabOf(model), len = ('hinge' in m && m.hinge) || m.len, w = m.wid / 2, h = m.h;
  if (cab === 'bike') return { handle: [.28, side * .3, h * .86], edge: [-.2, side * .16, .8], seat: [-.12, 0, .82], hinge: [.4, side * .2, .8] };
  if (cab === 'high') { const a = len / 2 - (len > 6.6 ? 1.15 : 1.55), up = Math.min(1.5, h * .42); return { handle: [a - .42, side * (w + .03), up], edge: [a - .5, side * w, Math.min(1.75, up + .45)], seat: [a - .35, side * w * .55, Math.min(1.35, h * .36)], hinge: [a + .5, side * w, up] }; }
  /* the seat of a car is a little behind its middle, the hinge between the front wheel and the screen */ const a = len * .165, up = Math.min(1.12, h * .6); return { handle: [a - .94, side * (w + .02), up], edge: [a - 1.06, side * (w - .06), h * .66], seat: [a - .98, side * w * .42, h * .36], hinge: [a, side * (w - .02), up] };
}
/** Where a point of the door is when it stands open. */
export function swung(d: DoorPoints, p: Point, open: number, wide = WIDE): Point { const s = d.hinge[1] < 0 ? -1 : 1, a = -s * open * wide, x = p[0] - d.hinge[0], y = p[1] - d.hinge[1], c = Math.cos(a), k = Math.sin(a); return [d.hinge[0] + x * c - y * k, d.hinge[1] + x * k + y * c, p[2]]; }
/** From the frame of a car to the map. */
export const onMap = (c: { x: number; y: number; z: number; h: number }, p: Point): [number, number, number] => { const k = Math.cos(c.h), s = Math.sin(c.h); return [c.x + p[0] * k - p[1] * s, c.y + p[0] * s + p[1] * k, c.z + p[2]]; };
