/** The paints of the garage. The number of a paint is part of the file name of the car pictures, so new ones go to the end. */
export const PAINTS = ['#eef1ee', '#a9b4b5', '#1c2326', '#c9b48a', '#12666a', '#2c5f8a', '#a8322a', '#d98e1f'];
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** What a car wears on a tile when nobody chose a colour. */
const LOOK: Record<string, number> = { sunny: 5, corolla: 0, civic: 6, pajero: 1, tucson: 4, camry: 2, sportage: 7, hilux: 0, mini: 4, jetour: 3, fortuner: 0, modely: 6, f150: 5, mustang: 7, yukon: 2, patrol: 3, lc300: 0, x5: 5, p911: 6, lx600: 1, sclass: 2, rangerover: 4, gclass: 2, bike_sport: 6, bike_tour: 5, bike_scooter: 7 };
/** The colour of a car that the player has not painted: the same on its tile, in the showroom and on the road in Explore. */
export const ownLook = (id: string) => PAINTS[LOOK[id] ?? 0];
const nearest = (id: string, colour?: string) => { let n = LOOK[id] ?? 0; if (colour && /^#[0-9a-f]{6}$/i.test(colour)) { const c = rgb(colour); let best = 1e9; PAINTS.forEach((p, i) => { const d = rgb(p).reduce((s, v, k) => s + (v - c[k]) ** 2, 0); if (d < best) { best = d; n = i; } }); } return n; };
/** The same car from the side, all cars in one scale: tools/carPhotos.mjs --side. */
export const carSide = (id: string, colour?: string) => `./assets/cars/side/${id}-${nearest(id, colour)}.webp`;
/** The studio picture of a car, in the paint that is nearest to the colour. tools/carPhotos.mjs takes them. */
export const carPhoto = (id: string, colour?: string) => `./assets/cars/${id}-${nearest(id, colour)}.webp`;
