/** Paid shifts and the car they pay for. Plain functions, no DOM, no three.js. The pay follows the care of the driver, never the speed. */
import type { Profile } from './api';

/** A paid shift in a closed yard. base for finishing, care on top for clean work. car = the company car, without it the school car. AED. */
export interface Job { base: number; care: number; car?: string }
export const JOB: Job = { base: 300, care: 100 };
/** The short shifts of the menu pay more for each leg than the parcel round, so that one of them counts about as much as a yard shift. */
export const SHORT_RATES = { per: 150, smooth: 50, wide: 1.6, must: true };
/** A quarter of the care money goes with each fault (belt, mirror, signal, kerb, cone, line, late or early brake) and with each extra try. Time is not counted. */
export function yardPay(job: Job, r: { passed: boolean; tasks: { attempts: number; faults: readonly unknown[] }[] }): number {
  if (!r.passed) return 0; const slips = r.tasks.reduce((n, t) => n + t.faults.length + t.attempts - 1, 0); return job.base + Math.round(job.care * Math.max(0, 1 - slips / 4) / 5) * 5;
}

/** The used car the shifts pay for: the down payment comes from the car fund, the monthly rate is in the living costs of life.ts. */
export const USED = { down: 1500, spec: 'sunny', colour: '#e9e7e2', odometer: 212000e3, damage: 12 };
/** profile.shifts holds one entry for each movement of the fund, "id|AED". A list of strings merges between devices by itself. */
const fund = (p: Profile) => (p.shifts ?? []).map(e => +e.slice(e.lastIndexOf('|') + 1) || 0);
export const saved = (p: Profile) => Math.max(0, fund(p).reduce((a, b) => a + b, 0));
export const bought = (p: Profile) => (p.shifts ?? []).some(e => e.startsWith('car'));
/** A shift paid: the fund grows. The money of the account is counted by the caller. */
export const paid = (p: Profile, aed: number, id = `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`): Profile => aed > 0 ? { ...p, shifts: [...p.shifts ?? [], `${id}|${Math.round(aed)}`] } : p;
/** What the bar shows: how much is saved, what is missing and about how many shifts that is, at the pay of the shifts so far. */
export function carGoal(p: Profile) {
  const pays = fund(p).filter(n => n > 0), avg = pays.length ? pays.reduce((a, b) => a + b, 0) / pays.length : JOB.base + JOB.care / 2, have = Math.min(USED.down, saved(p)), left = USED.down - have;
  return { have, of: USED.down, left, shifts: Math.ceil(left / avg) };
}
/** The profile with the used car, null when it is not possible: not saved yet, no licence, no money or no parking space. */
export function buyUsed(p: Profile, spaces = 2): Profile | null {
  if (bought(p) || carGoal(p).left || p.money < USED.down || p.cars.length >= spaces || p.story && p.story.licence !== 'full') return null;
  return { ...p, money: p.money - USED.down, cars: [...p.cars, { spec: USED.spec, colour: USED.colour, odometer: USED.odometer, damage: USED.damage }], activeCar: p.cars.length, shifts: [...p.shifts ?? [], `car|${-USED.down}`] };
}
