/** Metres from a point to a map tile of 1 km, 0 inside. */
const box = (i: number, j: number, x: number, y: number) => Math.hypot(Math.max(i * 1000 - x, 0, x - i * 1000 - 1000), Math.max(j * 1000 - y, 0, y - j * 1000 - 1000));
/** The look ahead of the game is the way of the next 7 seconds. */
const LOOK = 7, /** seconds of driving that count for the order */ SEE = [3, 7, 12, 18], /** what a second of waiting is worth in metres */ WORTH = 10;

/** Tiles within R metres of the car or of the place it reaches in 7 s, the most urgent first. Standing, that is the nearest. On the move a tile you will reach comes before one of the same distance that you leave. ax, ay = way of the next 7 s in metres. */
export function wanted(have: ReadonlySet<string>, x: number, y: number, ax: number, ay: number, R: number): string[] {
  const l: [number, string][] = [], still = !ax && !ay;
  for (let i = Math.floor((x - R - 600) / 1000); i <= Math.floor((x + R + 600) / 1000); i++) for (let j = Math.floor((y - R - 600) / 1000); j <= Math.floor((y + R + 600) / 1000); j++) {
    const k = `${i}_${j}`; if (!have.has(k)) continue; const d = box(i, j, x, y); if (Math.min(d, box(i, j, x + ax, y + ay) + 150) >= R) continue;
    let rank = d; if (!still) { const far = box(i, j, x + ax * 18 / LOOK, y + ay * 18 / LOOK); if (d && far > d) rank += (far - d) * .45; /* you leave it */ for (const t of SEE) rank = Math.min(rank, box(i, j, x + ax * t / LOOK, y + ay * t / LOOK) + (d && far > d ? 1e4 : t * WORTH)); } l.push([rank, k]);
  }
  return l.sort((a, b) => a[0] - b[0]).map(q => q[1]);
}

/** Tiles that come into reach within 40 s at this speed, the first ones first. Their files can travel before a worker has time for them. Below 30 km/h there are none: at that speed a tile is always here in time. */
export function soon(have: ReadonlySet<string>, x: number, y: number, ax: number, ay: number, R: number): string[] {
  if (Math.hypot(ax, ay) < 30 / 3.6 * LOOK) return []; const l = new Set<string>(), near = new Set(wanted(have, x, y, ax, ay, R));
  for (let t = 10; t <= 40; t += 5) { const px = x + ax * t / LOOK, py = y + ay * t / LOOK, W = 700; for (const k of wanted(have, px, py, 0, 0, W)) if (!near.has(k)) l.add(k); }
  return [...l];
}

/** Tiles under the car and on its way of the next `secs` seconds, the first ones first. */
export function onWay(have: ReadonlySet<string>, x: number, y: number, ax: number, ay: number, secs = 6): string[] {
  const l: string[] = [], R = 60; for (let t = 0; t <= secs; t += ax || ay ? .75 : secs + 1) { const px = x + ax * t / LOOK, py = y + ay * t / LOOK; for (let i = Math.floor((px - R) / 1000); i <= Math.floor((px + R) / 1000); i++) for (let j = Math.floor((py - R) / 1000); j <= Math.floor((py + R) / 1000); j++) { const k = `${i}_${j}`; if (have.has(k) && !l.includes(k)) l.push(k); } }
  return l;
}
/** Metres of road that have to be there in front of the car. The autopilot plans 250 m ahead, and the other cars drive up to 390 m ahead and brake where the road ends: with less they queue there, back to the player. */
export const ROAD_AHEAD = 560;
/** Tiles under a straight line of that length in the direction h, from 60 m behind the car, the first ones first. At any speed, also standing. */
export function along(have: ReadonlySet<string>, x: number, y: number, h: number, far = ROAD_AHEAD): string[] {
  const l: string[] = [], R = 60, c = Math.cos(h), s = Math.sin(h); for (let d = 0; d <= far; d += 80) { const px = x + c * d, py = y + s * d; for (let i = Math.floor((px - R) / 1000); i <= Math.floor((px + R) / 1000); i++) for (let j = Math.floor((py - R) / 1000); j <= Math.floor((py + R) / 1000); j++) { const k = `${i}_${j}`; if (have.has(k) && !l.includes(k)) l.push(k); } } return l;
}
