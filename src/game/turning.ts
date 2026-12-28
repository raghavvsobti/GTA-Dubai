/** A new tier needs other programs (more or fewer lights). They are linked a few at a time while the last picture stays on the screen.
 *  Without this all of them, about 60, were linked inside the first picture of the tier. */
export interface Turning { /** the governor chose the tier, so it can wait for the next rest */ own: boolean; /** after that the picture goes on without what is still missing */ end: number }
export const MOST = 30000;
/** go: draw. wait: keep the last picture. undo: somebody drives on before the governor's own step is ready, so it is taken back.
 *  A tier that the player chose stays, and the car stands until the city is there: a road with holes in it is worse than a short wait. */
export function turn(t: Turning, missing: number, now: number, driving: boolean): 'go' | 'wait' | 'undo' { return !missing || now > t.end ? 'go' : driving && t.own ? 'undo' : 'wait'; }
