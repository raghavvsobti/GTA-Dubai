import type { Screen } from '../game/api';

/** Pages that open only after a drive has ended. "Back" must not lead from there into the pause of a drive that is gone. */
const OVER = new Set<Screen>(['gang', 'race', 'track', 'garage', 'showroom', 'property']);
/** The screens behind this one. "Back" goes to the last but one. */
export function step(t: Screen[], now: Screen) {
  /* the wait between two screens is no place to go back to */ if (now === 'loading' || now === 'download') return;
  if (now === 'menu') t.length = 0;
  else if (OVER.has(now) && t.some(s => s === 'paused' || s === 'driving')) { const i = t.findIndex(s => s === 'paused' || s === 'driving' || s === now); t.length = i; }
  if (t[t.length - 1] !== now) { if (t[t.length - 2] === now) t.pop(); else t.push(now); }
}
/** The screen before this one. */
export const before = (t: Screen[]): Screen | undefined => t[t.length - 2];
