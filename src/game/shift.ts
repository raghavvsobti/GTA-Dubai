import type { Profile } from './api';
import { homeOf, homes, lifeOf, moveCost } from './life';
import { NEAR, SideStop } from './story/stop';
import type { Text } from './story/types';

/**
 * A delivery shift: parcels to a few doors inside a wide time window.
 * The pay is the reason to play: a fixed sum for each parcel handed over in time, and a bonus for each leg driven without a finding.
 * Nothing is paid for being early, and a leg with speeding or any other finding loses its bonus. The window is the route time of a calm driver times 1.6.
 */
/** Metres behind the car at which a door that waits counts as passed. */ const PASSED = 60;
export const SHIFT = { /** AED for a parcel handed over in time */ per: 45, /** AED more for a leg without a finding */ smooth: 15, /** the window, as a multiple of the route time */ wide: 1.6 };
export interface ShiftPay { delivered: number; of: number; /** parcels handed over after the window closed: they pay nothing */ late: number; /** legs without a finding, of the parcels paid */ smooth: number; base: number; bonus: number; pay: number }

export class Shift {
  /** one entry for each parcel handed over */ readonly legs: { late: boolean; smooth: boolean }[] = []; t = 0; private stop: SideStop | null; private spoilt = false;
  /** stops = the doors on the way, in order. The last door is the end of the route: arrive() hands over its parcel. window in seconds. */
  constructor(private stops: { x: number; y: number }[], readonly window: number, private rates: { per: number; smooth: number; /** every door has to be served: one that is passed waits, and without it there is no pay */ must?: boolean } = SHIFT) { this.stop = stops.length ? new SideStop(stops[0]) : null; }
  get of() { return this.stops.length + 1; }
  get must() { return !!this.rates.must; }
  /** True for one step after the car passed a door that waits for it. */ missed = false; private near = false;
  /** Number of the parcel on board, from 1. */ get now() { return Math.min(this.legs.length + 1, this.of); }
  /** The door the parcel on board goes to, null on the last leg: its door is the end of the route. */ get door() { return this.stop?.at ?? null; }
  /** Seconds left in the window, never below zero. */ get left() { return Math.max(0, this.window - this.t); }
  /** A finding of the coach in this leg: the bonus of the leg is gone. */ spoil() { this.spoilt = true; }
  private hand() { this.legs.push({ late: this.t > this.window, smooth: !this.spoilt }); this.spoilt = false; }
  /** True once for each door on the way: the car stood there and the parcel is handed over. A door that the car passes is skipped, its parcel stays on board. */
  step(dt: number, x: number, y: number, v: number): boolean {
    this.t += dt; this.missed = false; const s = this.stop; if (!s) return false; const done = s.step(dt, x, y, v);
    if (this.must && !done) { const d = Math.hypot(x - s.at.x, y - s.at.y); if (d < NEAR) this.near = true; else if (this.near && d > PASSED) { this.near = false; this.missed = true; this.stop = new SideStop(s.at); } return false; }
    this.near = false;
    if (done || s.state === 'gone') { if (done) this.hand(); else this.spoilt = false; const i = this.stops.indexOf(s.at as { x: number; y: number }) + 1; this.stop = i < this.stops.length ? new SideStop(this.stops[i]) : null; }
    return done;
  }
  /** The car stands at the end of the route: the last parcel. */ arrive() { if (this.must && this.stop) return; if (this.legs.length < this.of) this.hand(); this.stop = null; }
  pay(): ShiftPay { const paid = this.must && this.stop ? [] : this.legs.filter(l => !l.late), smooth = paid.filter(l => l.smooth).length, base = paid.length * this.rates.per, bonus = smooth * this.rates.smooth; return { delivered: this.legs.length, of: this.of, late: this.legs.length - paid.length, smooth, base, bonus, pay: base + bonus }; }
}
/** The window of a shift in seconds, from the time a calm driver needs for the route. Whole minutes. */
export const windowFor = (routeSeconds: number, doors: number) => Math.ceil((routeSeconds * SHIFT.wide + doors * 20) / 60) * 60;

/** The next home up from the one you live in: the cheapest of the next step, and what is still missing for it (first rent, deposit and two months in reserve, or the price). null when nothing is above. */
export function nextHome(p: Profile): { id: string; name: Text; left: number } | null {
  // Somebody who owns a home and rents none looks at the homes to buy.
  const cur = homeOf(lifeOf(p).home)?.step ?? (p.properties.length ? 4 : 0), cost = (h: { rent: number; price?: number }) => h.rent || h.price || 0;
  const up = homes().filter(h => h.step > cur && !p.properties.includes(h.id)).sort((a, b) => a.step - b.step || cost(a) - cost(b))[0]; return up ? { id: up.id, name: up.name, left: moveCost(p, up.id).short } : null;
}
