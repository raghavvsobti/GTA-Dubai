/** Files that wait to be loaded, most important first. Several travel at the same time. A file that does not come is asked for again after a pause, and when all tries are used it waits in `lost` until somebody calls again(). */
export interface Job { key: string; /** small numbers first */ rank: number; /** size of the file in bytes, for the progress bar */ bytes?: number; /** loads and shows the file; got() reports bytes that arrived */ run: (got: (bytes: number) => void) => Promise<void> }
export interface QueueOptions { /** requests at once, by rank of the next job */ lanes: (rank: number) => number; tries?: number; /** pause before try n in ms */ pause?: (n: number) => number; wait?: (ms: number) => Promise<void> }
export class TextureQueue {
  private list: Job[] = []; private busy = new Map<Job, number>(); private resting = 0; private ears: (() => void)[] = []; readonly lost = new Map<string, Job>(); private done = new Map<string, { rank: number; bytes: number }>(); private dead = false;
  constructor(private o: QueueOptions) {}
  add(...jobs: Job[]) { this.list.push(...jobs); this.list.sort((a, b) => a.rank - b.rank); this.pump(); }
  /** Asks once more for all files that never came. */
  again() { const l = [...this.lost.values()]; this.lost.clear(); if (l.length) this.add(...l); }
  stop() { this.dead = true; this.list = []; this.lost.clear(); this.tell(); }
  /** True when no file up to this rank is waiting or on its way. Lost files do not hold anybody up. */
  idle(rank = Infinity): boolean { return this.dead || !this.list.some(j => j.rank <= rank) && ![...this.busy.keys()].some(j => j.rank <= rank); }
  /** Resolves when idle(rank) is true. */
  settled(rank = Infinity): Promise<void> { return new Promise(ok => { const look = () => { if (this.idle(rank)) ok(); else this.ears.push(look); }; look(); }); }
  /** Bytes that are here and bytes in total, up to a rank. */
  progress(rank = Infinity): { got: number; of: number } {
    let got = 0, of = 0; for (const d of this.done.values()) if (d.rank <= rank) { got += d.bytes; of += d.bytes; } for (const j of [...this.list, ...this.lost.values()]) if (j.rank <= rank) of += j.bytes ?? 0;
    for (const [j, n] of this.busy) if (j.rank <= rank) { of += j.bytes ?? 0; got += Math.min(n, j.bytes ?? 0); } return { got, of };
  }
  private tell() { const e = this.ears; this.ears = []; for (const f of e) f(); }
  private pump() { while (!this.dead && this.list.length && this.busy.size - this.resting < this.o.lanes(this.list[0].rank)) void this.work(this.list.shift()!); }
  private async work(j: Job) {
    const tries = this.o.tries ?? 3, pause = this.o.pause ?? (n => 1000 * 3 ** (n - 1)), wait = this.o.wait ?? (ms => new Promise<void>(f => setTimeout(f, ms))); this.busy.set(j, 0); let ok = false;
    for (let n = 1; n <= tries && !ok && !this.dead; n++) {
      try { await j.run(b => { this.busy.set(j, b); }); ok = true; } catch (e) { console.debug('texture', j.key, 'try', n, e); if (n < tries && !this.dead) { this.busy.set(j, 0); this.resting++; this.pump(); await wait(pause(n)); this.resting--; } }
    }
    this.busy.delete(j); if (ok) this.done.set(j.key, { rank: j.rank, bytes: j.bytes ?? 0 }); else if (!this.dead) this.lost.set(j.key, j); this.pump(); this.tell();
  }
}
