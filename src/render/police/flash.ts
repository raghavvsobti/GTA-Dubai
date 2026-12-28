/** The rhythm of every blue and red light bar of the city. One clock for all cars: bars that flash each in their own time add up to a flicker. */
/** Red and blue take turns. Turns a second for each of them: both together stay under three flashes a second. */
export const TURNS = 1.2, /** the same with reduced motion: a slow change of colour, nothing goes dark */ CALM_TURNS = .4;
const step = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** One lamp in its turn, u from 0 to 1: up in 30 ms, full, down a little slower. */
const lamp = (u: number) => step(0, .036, u) * (1 - step(.34, .44, u));
/** How bright red (x) and blue (y) are at a time in seconds, 0 to 1. */
export function flash(t: number, calm: boolean, out: { x: number; y: number }) {
  if (calm) { const s = Math.sin(t * CALM_TURNS * Math.PI * 2); out.x = .45 + .3 * s; out.y = .45 - .3 * s; return out; }
  const u = t * TURNS % 1; out.x = lamp(u); out.y = lamp((u + .5) % 1); return out;
}
