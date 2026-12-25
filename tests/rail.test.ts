import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONSIST, legTime, Rail, SERVICE, trainLength, type LineId, type RailFile } from '../src/core/rail';

const file = JSON.parse(gunzipSync(readFileSync('public/world/rail.json.gz')).toString()) as RailFile, rail = new Rail(file), H = 3600, run = (id: string) => rail.runs.find(r => r.id === id)!;
const names = (id: string) => run(id).stops.map(s => rail.stations[s.st].name);

describe('tracks', () => {
  it('has both directions of every line with the stations in order', () => {
    expect(names('red_x_s')[0]).toBe('Centrepoint'); expect(names('red_x_s').at(-1)).toBe('Expo City Dubai'); expect(names('red_x_n')).toEqual([...names('red_x_s')].reverse()); expect(names('red_j_n')).toEqual([...names('red_j_s')].reverse()); expect(names('red_j_s').at(-1)).toBe('Life Pharmacy');
    expect(names('green_a')).toHaveLength(20); expect(names('green_b')).toEqual([...names('green_a')].reverse()); expect(names('green_a')).toContain('Union'); expect(names('mono_a')).toHaveLength(5); expect(new Set(names('tram')).size).toBe(11);
  });
  it('is continuous, without steps, kinks or steep ramps', () => {
    for (const r of rail.runs) for (let i = 1; i < r.s.length; i++) {
      const d = r.s[i] - r.s[i - 1]; expect(d, r.id).toBeLessThan(420); expect(Math.abs(r.z[i] - r.z[i - 1]), `${r.id} at ${r.s[i].toFixed(0)}`).toBeLessThan(.06 * d + .11);
      if (i > 1 && r.line !== 'tram') { const a = Math.atan2(r.y[i] - r.y[i - 1], r.x[i] - r.x[i - 1]) - Math.atan2(r.y[i - 1] - r.y[i - 2], r.x[i - 1] - r.x[i - 2]); expect(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), `${r.id} at ${r.x[i].toFixed(0)}, ${r.y[i].toFixed(0)}`).toBeLessThan(.2); }
    }
  });
  it('stands high enough at stations and dives below the ground in tunnels', () => {
    for (const s of rail.stations) if (!s.lines.includes('tram')) { if (s.up) expect(s.z - s.g, s.name).toBeGreaterThan(6); else expect(s.z - s.g, s.name).toBeLessThan(-7); }
    expect(rail.stations.find(s => s.name === 'Union')!.up).toBe(false); expect(rail.stations.find(s => s.name === 'Business Bay')!.up).toBe(true);
  });
  it('keeps every column on the ground and below its deck', () => { for (const p of rail.piers) expect(p[2] - p[7]).toBeGreaterThan(3); expect(rail.piers.length).toBeGreaterThan(2000); });
});

describe('timetable', () => {
  it('gives the same trains for the same time', () => { for (const r of rail.runs) expect(rail.trains(r, 8 * H + 123.4)).toEqual(rail.trains(r, 8 * H + 123.4)); });
  it('runs more often in the peak and rests at night', () => { for (const id of ['red_x_s', 'green_a']) { const n = (h: number) => rail.trains(run(id), h * H).length; expect(n(18)).toBeGreaterThan(n(13)); expect(n(3.5)).toBe(0); expect(n(12)).toBeGreaterThan(3); } });
  it('lets the last trains finish after midnight', () => { const r = run('red_x_s'); expect(rail.trains(r, .3 * H, 2).length).toBeGreaterThan(0); expect(rail.trains(r, .3 * H, 2).every(t => t.n < 2000)).toBe(true); });
  it('keeps trains of one track a train length apart, both Red Line branches together', () => {
    const [x, j] = [run('red_x_s'), run('red_j_s')], shared = j.stops[names('red_j_s').indexOf('DMCC')].s;
    for (let t = 6 * H; t < 21 * H; t += 97) { const s = [...rail.trains(x, t), ...rail.trains(j, t)].map(q => q.s).filter(q => q < shared).sort((a, b) => a - b); for (let i = 1; i < s.length; i++) expect(s[i] - s[i - 1], `t ${t}`).toBeGreaterThan(trainLength('red') + 60); }
  });
  it('moves smoothly and stops at every station', () => {
    const r = run('green_a'), t0 = rail.departures(r, 1)[20], n = 1020; let last = -1, v = 0; const seen = new Set<number>();
    for (let t = t0 - 4; t < t0 + r.time; t += .5) { const q = rail.trains(r, t).find(k => k.n === n)!; if (last >= 0) { expect(q.s).toBeGreaterThanOrEqual(last - 1e-6); expect(q.s - last).toBeLessThan(SERVICE.green.vmax * .5 + .1); expect(Math.abs(q.v - v)).toBeLessThan(.6); } if (q.dwell) seen.add(q.next); last = q.s; v = q.v; } expect(seen.size).toBe(20);
  });
  it('knows the time of a leg', () => { expect(legTime(1000, 20, 1)).toBeCloseTo(70); expect(legTime(100, 20, 1)).toBeCloseTo(20); });
  it('answers the next trains at a station', () => { const n = rail.next('metro_business_bay', 8 * H); expect(n).toHaveLength(3); expect(n[0].in).toBeLessThan(450); });
});

describe('trains', () => {
  it('has the published lengths', () => { expect(trainLength('red')).toBeCloseTo(85.5); expect(trainLength('tram')).toBeCloseTo(44); for (const l of Object.keys(CONSIST) as LineId[]) expect(CONSIST[l].cars.length).toBeGreaterThan(2); });
  it('couples the cars without gaps on curves', () => { for (const r of rail.runs) for (const t of rail.trains(r, 17 * H)) { const p = CONSIST[r.line].cars.map((_, k) => rail.car(t, k)); if (t.s - trainLength(r.line) < 0) continue; for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y), w = (CONSIST[r.line].cars[i].len + CONSIST[r.line].cars[i - 1].len) / 2; expect(Math.abs(d - w), r.id).toBeLessThan(.9); } } });
});
