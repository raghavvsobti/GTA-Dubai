/** What a phone does by itself: the standard settings, the belt, and the vibration. */
import type { Settings } from './api';
import type { DriveEvent } from './drive';

export type PhoneSettings = Pick<Settings, 'touchScreen' | 'touchAuto' | 'vibrate' | 'tiltAsked'>;
export const phoneDefaults = (): PhoneSettings => ({ touchScreen: 'clean', touchAuto: true, vibrate: true, tiltAsked: false });
/** Saves from before: arrows or tilt were chosen by hand and stay. The wheel was the standard, so it does not count as a choice. */
export const readPhoneWish = (v: Partial<Settings>): Pick<Settings, 'touchAuto'> => ({ touchAuto: v.touchAuto ?? !(v.touchLayout === 'buttons' || v.touchLayout === 'tilt') });

/** On a phone with the clean screen the belt goes on by itself. Not where the belt is a task: lessons, the test and the practice yard. */
export const buckles = (mode: string, yard: boolean, s: Pick<Settings, 'touchScreen'>, finger = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches): boolean =>
  finger && s.touchScreen === 'clean' && !yard && mode !== 'school' && mode !== 'assessment';

/** Faults of the lane: the wrong side of the road, or across a solid line. */
const LANE = new Set(['wrong_way', 'solid_line_cross']);
const CONTACT = 70, KERB = 30, WRONG = [35, 70, 35];

/** Short shakes for a contact, a kerb and a wrong lane, where the device can. */
export class Buzz {
  private off = 0; private until = 0;
  constructor(private shake: (p: number | number[]) => void = p => { try { navigator.vibrate?.(p); } catch { /* not allowed here */ } }) {}
  /** now in milliseconds, off = wheels off the paved road, speed in m/s. */
  step(events: readonly DriveEvent[], off: number, speed: number, on: boolean, now: number) {
    const kerb = off > this.off && Math.abs(speed) > 2; this.off = off; if (!on) return;
    let hit = 0, lane = false; for (const e of events) if (e.t === 'impact') hit = Math.max(hit, e.speed); else if (e.t === 'finding' && LANE.has(e.f.det)) lane = true;
    const p = hit ? Math.min(220, CONTACT + Math.round(hit * 12)) : lane ? WRONG : kerb ? KERB : 0;
    if (p && (hit || now >= this.until)) { this.until = now + 500; this.shake(p); }
  }
}
