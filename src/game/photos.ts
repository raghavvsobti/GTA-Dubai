import { gap, sightRange, type Sight } from './sights';

/**
 * Photo spots: your own picture of each of the 99 places.
 * The car has to stand, the place has to be near, and the camera has to look at it. So speed gives nothing, and a picture of a wall is no picture of the place.
 * The profile keeps only the numbers (photo:N in discovered, next to sight:N). The pictures stay in the store of the browser on this device.
 */
export const PHOTO = { /** degrees between the middle of the picture and the place */ angle: 40, /** m/s: the car stands */ still: .5, /** pixels of the longer side of the kept picture */ size: 640 };
export const photoKey = (n: number) => `photo:${n}`;
export const photosIn = (discovered: string[]) => new Set(discovered.filter(k => k.startsWith('photo:')).map(k => +k.slice(6)));

export type Aim =
  | { ok: true; s: Sight }
  /** moving = the car rolls, far = no place of the list is near, turn = a place is near and outside the picture: degrees to turn, to the left is positive */
  | { ok: false; why: 'moving' | 'far' } | { ok: false; why: 'turn'; s: Sight; turn: number };

/** May this picture count, and for which place? x, y in metres, v in m/s, look = direction of the camera in radians, counter-clockwise from east. */
export function aim(list: Sight[], c: { x: number; y: number; v: number; look: number }): Aim {
  if (Math.abs(c.v) > PHOTO.still) return { ok: false, why: 'moving' };
  let best: { s: Sight; off: number } | null = null;
  for (const s of list) {
    if (gap(s, c.x, c.y) > sightRange(s)) continue; const a = Math.atan2(s.y - c.y, s.x - c.x) - c.look, off = Math.atan2(Math.sin(a), Math.cos(a)) * 180 / Math.PI;
    // Inside a wide place every direction shows it.
    const inside = Math.hypot(s.x - c.x, s.y - c.y) < s.r, o = inside ? 0 : off; if (!best || Math.abs(o) < Math.abs(best.off)) best = { s, off: o };
  }
  if (!best) return { ok: false, why: 'far' };
  return Math.abs(best.off) <= PHOTO.angle ? { ok: true, s: best.s } : { ok: false, why: 'turn', s: best.s, turn: Math.round(best.off) };
}

/** A point in metres, z as high as the ground of the game counts. */
export interface Spot3 { x: number; y: number; z: number }
/** Is the straight line from a to b free of houses? roof = top of the house that stands at a point, -Infinity where none stands. The last `own` metres before b are not asked: the place itself is not in its own way. */
export function clear(a: Spot3, b: Spot3, roof: (x: number, y: number) => number, own = 0): boolean {
  const d = Math.hypot(b.x - a.x, b.y - a.y), end = d - own; for (let s = 3; s < end; s += 3) { const k = s / d; if (roof(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k) > a.z + (b.z - a.z) * k) return false; } return true;
}
/** Points of a place over its middle, from near the ground to the top. */
export const marks = (s: Sight, ground: number): Spot3[] => [.15, .35, .55, .75, .95].map(k => ({ x: s.x, y: s.y, z: ground + s.h * k }));
/**
 * Is the place in the picture? One of its marks has to lie inside the frame with no house between it and the camera.
 * Inside a wide place the answer is yes. eye = the camera, ground = height of the ground at the place, inFrame = the test of the real camera.
 */
export function shows(s: Sight, eye: Spot3, ground: number, inFrame: (p: Spot3) => boolean, roof: (x: number, y: number) => number): boolean {
  if (Math.hypot(s.x - eye.x, s.y - eye.y) < s.r) return true; return marks(s, ground).some(m => inFrame(m) && clear(eye, m, roof, s.r + 10));
}

/** Width and height of the kept picture: the longer side is PHOTO.size, never larger than the frame. */
export function fit(w: number, h: number): [number, number] { const k = Math.min(1, PHOTO.size / Math.max(w, h, 1)); return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]; }

/** The pictures of this device, by the number of the place. Without a store in the browser they live as long as the page. */
export interface Album { put(n: number, b: Blob): Promise<void>; get(n: number): Promise<Blob | null>; clear(): Promise<void> }
export function album(name = 'dd-photos'): Album {
  const mem = new Map<number, Blob>(), has = typeof caches !== 'undefined', url = (n: number) => `/photo/${n}.jpg`;
  return {
    async put(n, b) { mem.set(n, b); if (has) try { await (await caches.open(name)).put(url(n), new Response(b, { headers: { 'content-type': b.type || 'image/jpeg' } })); } catch { /* the page keeps it */ } },
    async get(n) { const m = mem.get(n); if (m) return m; if (!has) return null; try { const r = await (await caches.open(name)).match(url(n)); return r ? await r.blob() : null; } catch { return null; } },
    async clear() { mem.clear(); if (has) try { await caches.delete(name); } catch { /* nothing to clear */ } },
  };
}
