/** Work in small steps, so that a picture never waits for all of it. Each step takes far less than a millisecond or two. */
export type Steps = Generator<void, void, void>;
/** All of it at once. */
export const finish = (s: Steps) => { while (!s.next().done); };
/** Steps until the time is up, at least one. Says if the work is done. */
export function work(s: Steps, ms: number): boolean { const t = performance.now(); for (;;) { if (s.next().done) return true; if (performance.now() - t >= ms) return false; } }
