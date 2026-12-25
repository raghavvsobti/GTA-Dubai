import type { Clip, Incident } from './api';
import { FRAME } from './drive';

/** Recorded frames per second. */
const HZ = 10;
/** A mistake starts to build before it is counted, so a jump lands this many seconds early. */
export const LEAD = 6;
/** Two frames further apart than this are a reset, not a movement. */
const JUMP = 15;
/** After this many seconds without map tiles the replay goes on. */
const PATIENCE = 12;

export interface Shot { x: number; y: number; z: number; h: number; pitch: number; steer: number; /** m/s */ v: number; braking: boolean }

/** The recording of one drive, with a play head. Holds no renderer. */
export class Tape {
  readonly clip: Clip = { at: 0, len: 0, playing: false, speed: 1, loading: false, marks: [] };
  private f: number[] = []; private waited = 0;

  /** t is the length of the drive. A very long drive loses its first part, so marks count back from the end. */
  load(frames: number[], t: number, incidents: Pick<Incident, 't'>[]) {
    this.f = frames; const n = Math.floor(frames.length / FRAME), c = this.clip; c.len = Math.max(0, (n - 1) / HZ); c.at = 0; c.playing = false; c.speed = 1; c.loading = false;
    c.marks = incidents.map(i => { const at = c.len - (t - i.t); return at < -.5 || !n ? -1 : Math.max(0, Math.min(c.len, at)); });
  }
  /** Opens at a mistake, or at the start with -1. False when the recording does not hold it. */
  open(i: number): boolean {
    const m = i < 0 ? 0 : this.clip.marks[i] ?? -1; if (this.clip.len < 1 || m < 0) return false; this.seek(i < 0 ? 0 : m - LEAD); this.clip.playing = true; return true;
  }
  seek(at: number) { this.clip.at = Math.max(0, Math.min(this.clip.len, at)); this.waited = 0; }
  set(o: Partial<Pick<Clip, 'at' | 'playing' | 'speed'>>) {
    if (o.at !== undefined) this.seek(o.at); if (o.speed) this.clip.speed = o.speed;
    if (o.playing !== undefined) { if (o.playing && this.clip.at >= this.clip.len) this.seek(0); this.clip.playing = o.playing; }
  }
  /** Moves the play head. It waits while the street around the car is still loading. */
  step(dt: number, ready: (x: number, y: number) => boolean) {
    const c = this.clip, k = Math.floor(c.at * HZ) * FRAME; c.loading = !ready(this.f[k], this.f[k + 1]); this.waited = c.loading ? this.waited + dt : 0; if (!c.playing || (c.loading && this.waited < PATIENCE)) return;
    c.at += dt * c.speed; if (c.at >= c.len) { c.at = c.len; c.playing = false; }
  }
  /** The car at the play head. */
  shot(): Shot {
    const F = this.f, last = Math.max(0, F.length / FRAME - 2), i = Math.min(last, Math.floor(this.clip.at * HZ)), a = i * FRAME, b = a + FRAME, gap = Math.hypot(F[b] - F[a], F[b + 1] - F[a + 1]), jump = gap > JUMP, u = jump ? 0 : Math.min(1, this.clip.at * HZ - i), mix = (k: number) => F[a + k] + (F[b + k] - F[a + k]) * u;
    const d = F[b + 3] - F[a + 3], v = jump ? 0 : gap * HZ, p = a - 2 * FRAME, was = p < 0 ? v : Math.hypot(F[p + FRAME] - F[p], F[p + FRAME + 1] - F[p + 1]) * HZ;
    return { x: mix(0), y: mix(1), z: mix(2), h: F[a + 3] + Math.atan2(Math.sin(d), Math.cos(d)) * u, pitch: mix(4), steer: mix(6), v, braking: v < was - .3 || (v < .1 && was < .1) };
  }
}
