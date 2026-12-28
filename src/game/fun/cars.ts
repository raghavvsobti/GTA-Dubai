/** How the cars differ, for the choice before a drive in Explore: all from the data sheets and the numbers of the physics, none made up for the screen. */
import { SAND } from '../../core/ground';
import type { VehicleSpec } from '../../core/vehicle';
import type { CarSpec } from '../api';

export const FILTERS = ['all', 'small', 'family', '4x4', 'pickup', 'sport', 'luxury', 'electric'] as const;
export type CarKind = Exclude<(typeof FILTERS)[number], 'all'> | 'bike';
/** The kinds of a car, the one that says it best first. */
export function kindOf(c: CarSpec, s: VehicleSpec): CarKind[] {
  if (c.bike) return ['bike']; const k: CarKind[] = [];
  if (s.ev) k.push('electric');
  if (c.category === 'sports') k.push('sport');
  if (c.category === 'luxury') k.push('luxury');
  if (c.category === 'pickup') k.push('pickup');
  if (c.category === 'suv' && s.drive === 'awd' && s.mass >= 1850) k.push('4x4');
  if (c.category === 'compact' || s.mass < 1400) k.push('small');
  if (c.category === 'sedan' || c.category === 'suv' || c.category === 'ev') k.push('family');
  return k.length ? k : ['family'];
}
/** Better on sand is higher: what the sand takes from a standing car, turned round. */
export const onSand = (s: VehicleSpec) => 1 / ((SAND[s.drive].drag + SAND[s.drive].soft) * s.sandy);
/** Six bars from 0 to 1, each against the best of all cars. */
export function pickBars(cars: readonly CarSpec[], specs: Record<string, VehicleSpec>, id: string): [string, number][] {
  const of: [string, (c: CarSpec) => number][] = [['speed', c => c.topSpeed], ['quick', c => 1 / c.zeroTo100], ['pull', c => specs[c.id].torque], ['strength', c => specs[c.id].strength], ['sand', c => onSand(specs[c.id])], ['grip', c => specs[c.id].grip]];
  const me = cars.find(c => c.id === id) ?? cars[0];
  return of.map(([k, f]) => [k, f(me) / Math.max(...cars.map(f))]);
}
