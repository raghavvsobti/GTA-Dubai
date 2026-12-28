/** How long the player is away from the wheel: an estimate for each part of the script, for tests/pace.test.ts. No DOM. */
import type { Beat, Line, Text } from './types';

/** Seconds: reading speed as in tests/storyScript.test.ts, the load of a part with 3D, the screen of the hero's face, one theory question. */
export const PACE = { load: 5, create: 15, question: 5, pick: 6, shift: 45, drive: 60 };
export const read = (t: Text) => 1 + t.en.length / 15;
const said = (l: readonly Line[]) => l.reduce((a, q) => a + read(q.text), 0);
/** Seconds for the hands. A toy (src/game/story/toys.ts) is play, not waiting. */
export const TOYS = { grab: 9, find: 14, pour: 9, rock: 10, line: 18, serve: 30, snap: 6 } as const;
const HANDS = { press: 1.5, fingers: 4, look: 2.5, sign: 2.5, ...TOYS };
/** The player works the car: any drive of their own and any run in a yard. A ride is watched. */
export const atWheel = (b: Beat) => b.t === 'drive' || b.t === 'yard';
/** The player plays: the wheel, or a toy. */
export const plays = (b: Beat) => atWheel(b) || b.t === 'task' && b.steps.some(q => q.do in TOYS);
export const loads = (b: Beat) => ['scene', 'task', 'drive', 'ride', 'yard'].includes(b.t);
/** Seconds of a part without the wheel, 0 for a part at the wheel. ride = seconds of a ride. */
export function idle(b: Beat, ride: (l: Line[]) => number): number {
  switch (b.t) {
    case 'card': return read(b.text);
    case 'scene': case 'chat': return said(b.lines);
    case 'call': return 2 + said(b.lines);
    case 'ride': return ride(b.lines);
    case 'choice': return read(b.ask) + PACE.pick + Math.max(...b.options.map(o => said(o.reply ?? [])));
    case 'task': return b.steps.reduce((a, q) => a + (q.do === 'hold' ? q.sec! + 1 : HANDS[q.do]) + (q.say ? read(q.say.text) : 0) + (q.after ? read(q.after.text) : 0), 0);
    case 'theory': return 10 * PACE.question + PACE.pick; // the short paper and the practice round have ten questions
    default: return 0;
  }
}
export interface Gap { after: string; before: string; seconds: number; parts: string[] }
/** The stretches without the wheel and without a toy on a way through the parts, from the start to the last part given. */
export function gaps(beats: readonly Beat[], ride: (l: Line[]) => number): Gap[] {
  const out: Gap[] = []; let last = 'start', sec = 0, parts: string[] = [];
  for (const b of beats) {
    if (plays(b)) { out.push({ after: last, before: b.id, seconds: sec + PACE.load, parts }); last = b.id; sec = 0; parts = []; if (b.t === 'drive' && b.ahead) sec = PACE.create; continue; }
    sec += idle(b, ride) + (loads(b) ? PACE.load : 0); parts.push(b.id);
  }
  return out;
}
