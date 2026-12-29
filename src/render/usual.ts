/** Milliseconds between two pictures as they usually are. Work that is spread over many pictures takes a part of it, so that a slow device gets on too.
 *  One late picture hardly counts: if every kind of work took its part of that gap, the next pictures would be late as well. */
export const usual = { ms: 16 };
/** Once a picture, before the work. gap: time since the picture before. covered: nobody sees or steers it, so the whole gap counts. */
export function passed(gap: number, covered = false) { usual.ms = covered ? gap : Math.min(gap, usual.ms * 1.08 + .5); }
