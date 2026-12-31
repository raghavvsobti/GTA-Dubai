import type { Controls } from '../core/vehicle';
import type { Mode } from './api';

/** Optional assists on personal drives. Lessons and challenges always use
 * the player's controls. The caller checks active jobs and interruptions. */
export const personalDrive = (mode: Mode) =>
  mode === 'free' || mode === 'explore' || mode === 'navigate' || mode === 'commute';

export function takeover(hand: Controls, manualSteering: boolean) {
  return manualSteering || hand.handbrake || hand.brake > .02 || hand.throttle > .05;
}

/** Holds a speed, never steers or follows a vehicle. A little integral
 * correction compensates for drag, rolling resistance and changing slopes.
 * A held accelerator can pass another car without winding the controller up. */
export class Cruise {
  kmh = 0;
  private trim = 0;
  cancel() { this.kmh = this.trim = 0; }
  engage(vx: number, pedals: Controls) {
    if (!Number.isFinite(vx) || vx * 3.6 < 20 || pedals.brake > .02 || pedals.handbrake) return false;
    this.kmh = Math.round(vx * 3.6);
    this.trim = .075;
    return true;
  }
  step(vx: number, hand: Controls, dt: number): Controls {
    if (!this.kmh) return hand;
    if (!Number.isFinite(vx) || vx < 4 || hand.handbrake || hand.brake > .02) {
      this.cancel();
      return hand;
    }
    const error = this.kmh / 3.6 - vx;
    if (hand.throttle < .05 && Math.abs(error) < 3) {
      this.trim = Math.max(0, Math.min(1, this.trim + error * .12 * Math.min(.1, dt)));
    }
    const throttle = Math.max(hand.throttle, Math.min(1, this.trim + error * .32));
    const brake = throttle > 0 ? 0 : Math.max(0, Math.min(.2, (-error - .4) * .10));
    return { ...hand, throttle, brake };
  }
}
