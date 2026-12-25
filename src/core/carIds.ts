/** Cars of older versions and the real car that took the place of each. Saves and accounts still hold the old ids. No imports: the server reads this file too. */
export const OLD_CARS: Record<string, string> = { mina: 'mini', sahra: 'camry', jabal: 'hilux', wadi: 'fortuner', barq: 'modely', noor: 'sclass', saqr: 'p911' };
export const carId = (id: string): string => Object.hasOwn(OLD_CARS, id) ? OLD_CARS[id] : id;
