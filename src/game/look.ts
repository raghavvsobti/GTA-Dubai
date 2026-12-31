/** The look of the player. It belongs to the profile, so every mode shows the same person, with a story or without. */
import type { Profile } from './api';
import { FIRST, LOOK, type Look } from './story/types';

const TOP = { skin: 5, hair: 7, hairColour: 3, beard: 2, outfit: 7, colour: 5 } as const;
/** Every key of a look, for a comparison that does not care about their order. */
const PARTS = ['body', 'skin', 'hair', 'hairColour', 'beard', 'outfit', 'colour', 'glasses'] as const satisfies readonly (keyof Look)[];

/** What only body a has goes to the nearest of the others, and swept back hair comes with its beard. */
export const forBody = (l: Look): Look => l.body === 'a' ? l.hair >= 6 && l.beard !== 2 ? { ...l, beard: 2 } : l : { ...l, beard: l.hair >= 6 ? 0 : l.beard, hair: l.hair >= 6 ? 1 : l.hair, outfit: l.outfit >= 6 ? 4 : l.outfit };
/** A look out of a save, or undefined when a part is missing or unknown. */
export function readLook(v: unknown): Look | undefined {
  if (!v || typeof v !== 'object') return undefined; const o = v as Record<string, unknown>; if (o.body !== 'a' && o.body !== 'b' || typeof o.glasses !== 'boolean') return undefined;
  for (const [k, max] of Object.entries(TOP)) { const n = o[k]; if (!Number.isInteger(n) || (n as number) < 0 || (n as number) > max) return undefined; }
  return forBody(Object.fromEntries(PARTS.map(k => [k, o[k]])) as unknown as Look);
}
/** How the player looks now. */
export const lookOf = (p: Pick<Profile, 'look' | 'story'>): Look => p.look ?? p.story?.look ?? LOOK;
/** Who still has the first standard look gets the new one, once. After that the old one can be chosen like any other. */
export const renewed = (l: Look): Look => sameLook(l, FIRST) ? { ...LOOK } : l;
export const sameLook = (a: Look, b: Look) => PARTS.every(k => a[k] === b[k]);
