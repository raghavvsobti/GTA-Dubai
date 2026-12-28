/** The motorbikes of the car choice in Explore Dubai. They are not for sale and not in the garage. */
import { BIKES, CHOICE } from '../../core/bike';
import type { CarSpec } from '../api';

const ABOUT: Record<string, string> = { bike_sport: 'Light and very quick. The front wheel comes up if you ask for everything.', bike_tour: 'Upright, calm, with room for bags.', bike_scooter: 'Slips through every gap. Not made for the motorway.' };
export const BIKE_CARS: CarSpec[] = CHOICE.map(id => BIKES.find(b => b.id === id)!).map(b => ({ id: b.id, name: b.name, category: 'compact', bike: true, price: b.price, power: b.hp, mass: b.spec.mass, topSpeed: b.spec.vmax, zeroTo100: b.zeroTo100, drive: 'rwd', blurb: ABOUT[b.id] }));
