/**
 * A part of the story on a bad connection. A room or a street that does not load is tried again twice after a short wait.
 * When it still does not come, the part plays in front of a calm still picture of the area. The steps stay playable.
 */
export const AGAIN = { times: 2, wait: [700, 1500] };

/** Runs the job, and again up to two times when it throws. Stops at once when the part is no longer on show. The last error goes on to the caller. */
export async function tried<T>(job: (n: number) => Promise<T>, live: () => boolean = () => true, sleep: (ms: number) => Promise<void> = ms => new Promise(f => setTimeout(f, ms))): Promise<T> {
  for (let n = 0; ; n++) {
    try { return await job(n); } catch (e) { if (n >= AGAIN.times || !live()) throw e; await sleep(AGAIN.wait[n] ?? AGAIN.wait[AGAIN.wait.length - 1]); if (!live()) throw e; }
  }
}

/** The well known place whose photo suits a point: the nearest of the list, 0 when none is within 4 km. */
export function near(list: readonly { n: number; x: number; y: number; r: number }[], at: { x: number; y: number }, far = 4000): number {
  let best = far, n = 0; for (const s of list) { const d = Math.max(0, Math.hypot(s.x - at.x, s.y - at.y) - s.r); if (d < best) { best = d; n = s.n; } } return n;
}

/** Seconds a load may stay silent, in ms. */
export const QUIET = 12000;
/**
 * A load that hangs counts as a load that failed. The job calls `sign` with every piece of a file that arrives.
 * After 12 s without a sign the promise is rejected, and `tried` asks again. What the job brings later is dropped: the job itself has to see that it is late.
 */
export function alive<T>(job: (sign: () => void) => Promise<T>, quiet = QUIET): Promise<T> {
  return new Promise<T>((ok, no) => {
    let last = Date.now(), over = false; const end = () => { over = true; clearInterval(id); };
    const id = setInterval(() => { if (Date.now() - last >= quiet) { end(); no(new Error(`nothing arrived for ${Math.round(quiet / 1000)} s`)); } }, Math.min(500, quiet / 4));
    job(() => { last = Date.now(); }).then(v => { if (!over) { end(); ok(v); } }, e => { if (!over) { end(); no(e); } });
  });
}
