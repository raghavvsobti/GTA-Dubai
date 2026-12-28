/** The toys of the story: rules without 3D and without DOM. The interface and the stage in the picture share the numbers in `toy`, so a toy works without its picture too. */

// The baggage belt ---------------------------------------------------------------------------------------------------
export const BAGS = ['red', 'sack', 'stroller', 'blue', 'blue2', 'green', 'cooler', 'box', 'gold'] as const;
export type Bag = (typeof BAGS)[number];
/** Seconds between two cases, and how long one lies in reach of the hand. */
export const BAG_GAP = 1.9, BAG_REACH = 1.15;
/** How far case i is past the hand after t seconds, in seconds: 0 = right in front, negative = still on its way. The loop comes round again. */
export const bagAt = (i: number, t: number) => { const n = BAGS.length * BAG_GAP, d = (t - 2.6 - i * BAG_GAP) % n; return d > n / 2 ? d - n : d < -n / 2 ? d + n : d; };
/** The case in front of the hand, null between two. */
export const inReach = (t: number): Bag | null => BAGS.find((_, i) => Math.abs(bagAt(i, t)) < BAG_REACH / 2 + .28) ?? null;

// Three seconds ------------------------------------------------------------------------------------------------------
/** "Count to three when you pour." Within .4 s is right. */
export const POUR = 3, POUR_OK = .4;
export type Poured = 'short' | 'right' | 'long';
export const poured = (sec: number): Poured => sec < POUR - POUR_OK ? 'short' : sec > POUR + POUR_OK ? 'long' : 'right';

// The old picture ----------------------------------------------------------------------------------------------------
/** How far off the picture lies: 0 = exact, under 1 = the shutter works. yaw and pitch in radians, zoom 1 = right, side in metres. */
export const lineOff = (yaw: number, pitch: number, zoom: number, side = 0) => Math.max(Math.hypot(yaw / .05, pitch / .045, (zoom - 1) / .09), Math.abs(side) / 2);
/** What helps next. "Wait" comes only when the aim is right and the boat alone is wrong: then waiting is all there is to do. */
export const lineHint = (yaw: number, pitch: number, zoom: number, side = 0): 'left' | 'right' | 'up' | 'down' | 'nearer' | 'wider' | 'wait' | 'now' => {
  if (lineOff(yaw, pitch, zoom) < 1) return Math.abs(side) < 2 ? 'now' : 'wait'; const l: [number, 'left' | 'right' | 'up' | 'down' | 'nearer' | 'wider'][] = [[Math.abs(yaw) / .05, yaw > 0 ? 'right' : 'left'], [Math.abs(pitch) / .045, pitch > 0 ? 'down' : 'up'], [Math.abs(zoom - 1) / .09, zoom > 1 ? 'nearer' : 'wider']]; return l.sort((a, b) => b[0] - a[0])[0][1];
};

// The tray in red light ----------------------------------------------------------------------------------------------
/** Share of the picture that has come out after a swing of this size (0..1) over dt seconds. Slow and even wins, wild waves bring nothing more. */
export const develop = (swing: number, dt: number) => Math.min(.9, Math.max(0, swing)) * dt / 4.2;

/** What the hands and the picture tell each other. */
export const toy = {
  belt: { t: 0, took: null as Bag | null },
  pour: { /** the glass is on show */ live: false, on: false, sec: 0, cups: 0 },
  line: { /** the stage draws the place of today */ live: false, yaw: 0, pitch: 0, zoom: 1, side: 0, help: false, snap: false, /** part of the screen under the old picture, in shares of 1 */ frame: null as null | { x: number; y: number; w: number; h: number } },
  /** places of things on the screen, in shares of 1 */ spots: {} as Record<string, { x: number; y: number }>, found: [] as string[],
  serve: { guest: 0, happy: 0 }, /** everybody stands for the picture */ group: false,
};
export function resetToy() { Object.assign(toy.belt, { t: 0, took: null }); Object.assign(toy.pour, { live: false, on: false, sec: 0, cups: 0 }); Object.assign(toy.line, { live: false, yaw: 0, pitch: 0, zoom: 1, side: 0, help: false, snap: false, frame: null }); toy.spots = {}; toy.found = []; Object.assign(toy.serve, { guest: 0, happy: 0 }); toy.group = false; }
