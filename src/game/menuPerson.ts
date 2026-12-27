import type { Look } from './story/types';
import type { CastLike } from './story/director';

type At = { x: number; y: number; z: number; h: number };
/** What the player beside the car needs from the game. */
export interface MenuHost { people(): Promise<CastLike>; /** height of the ground */ ground(x: number, y: number, z: number): number; /** from this point to the eye of the camera, metres to the east and north and the height of the eye */ toEye(x: number, y: number, z: number): [number, number, number]; look(): Look; night(): number }

/** Where the player stands: beside the front wing, on the side of the car that the menu shows, half turned to the camera. right and ahead in metres from the middle of the car. */
export function besideCar(car: At, right = 1.75, ahead = 1.3) { return { x: car.x + Math.cos(car.h) * ahead + Math.sin(car.h) * right, y: car.y + Math.sin(car.h) * ahead - Math.cos(car.h) * right }; }

/** The own person beside the own car on the menu. Comes in when the street stands, and leaves the shared cast to whoever needs it next. */
export class MenuPerson {
  private on = false; private busy = false; private cast: CastLike | null = null; private wait = .4;
  constructor(private host: MenuHost) {}
  /** car = the car on the menu, null = another screen. */
  frame(dt: number, car: At | null, still = false) {
    if (!car) { if (this.on) { this.on = false; this.cast?.clear(); } this.wait = Math.max(this.wait, .2); return; }
    if (this.on) { if (!still || (this.wait += dt) < 2) this.cast!.update(dt, null, this.host.night()); return; }
    if (this.busy || (this.wait -= dt) > 0) return;
    if (!this.cast) { this.busy = true; this.host.people().then(c => { this.cast = c; }, () => { this.wait = 30; }).finally(() => { this.busy = false; }); return; }
    const p = besideCar(car), z = this.host.ground(p.x, p.y, car.z), [ex, ey, ez] = this.host.toEye(p.x, p.y, z);
    this.cast.set([{ who: 'hero', pose: 'stand', right: 0, ahead: 0, turn: 0 }], { ...p, z, h: Math.atan2(ey, ex) }, this.host.look()); this.cast.watch?.([p.x + ex, p.y + ey, ez]); this.on = true; this.wait = 0;
  }
}
