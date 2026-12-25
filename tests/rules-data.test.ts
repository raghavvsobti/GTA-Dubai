import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { Monitor } from '../src/core/rules';

const file = JSON.parse(readFileSync('data/rules/uae-dubai.v1.json', 'utf8')), rules: any[] = file.rules, by = (id: string) => rules.find(r => r.id === id);
/** Hosts of the authorities. A check at any other address is not a primary check. */
const OFFICIAL = /^https:\/\/(assets\.u\.ae|u\.ae|www\.dubaipolice\.gov\.ae|www\.rta\.ae|moi\.gov\.ae|dlp\.dubai\.gov\.ae|uaelegislation\.gov\.ae|www\.salik\.ae)\//;

describe('rules file', () => {
  test('passes its own validator', () => expect(execFileSync('node', ['scripts/validate-rules.mjs'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })).toContain('OK: 41 rules'));
  test('a primary check names an official page, a quote and a date', () => {
    for (const r of rules.filter(r => r.verification === 'verified_primary')) { expect(r.source.url, r.id).toMatch(OFFICIAL); expect(r.source.primary, r.id).toBe(true); expect(r.evidence, r.id).toBe('official_page_opened'); expect(r.verification_note, r.id).toMatch(/"[^"]{10,}" \(https:\/\/\S+, opened \d{4}-\d{2}-\d{2}\)/); }
    for (const r of rules) for (const p of [r.penalty, ...(r.penalty_tiers ?? [])]) if (p?.verification === 'verified_primary') expect(p.source_url, r.id).toMatch(OFFICIAL);
  });
  test('a rule without an open page does not claim one', () => { for (const r of rules.filter(r => r.verification !== 'verified_primary')) expect(r.evidence, r.id).not.toBe('official_page_opened'); });
  test('speeding bands match the federal table', () => expect(by('SPD-001').penalty_tiers.map((t: any) => [t.over_max_kmh, t.fine_aed, t.black_points, t.impound_days])).toEqual([[20, 300, 0, null], [30, 600, 0, null], [40, 700, 0, null], [50, 1000, 0, null], [60, 1500, 6, 15], [80, 2000, 12, 30], [null, 3000, 23, 60]]));
  test('main fines match the Dubai Police table', () => {
    const want: Record<string, [number, number | null, number | null]> = { 'SIG-001': [1000, 12, 30], 'WRG-001': [600, 4, 7], 'EMG-001': [3000, 6, 30], 'PHN-001': [800, 4, null], 'SBT-001': [400, 4, null], 'FOL-001': [400, 4, null], 'PED-001': [500, 6, null], 'SCH-001': [1000, 10, null], 'RCK-001': [2000, 23, 60], 'LAN-003': [1000, 4, null], 'SPD-002': [400, 4, null], 'PRK-004': [1000, 6, null] };
    for (const [id, v] of Object.entries(want)) { const p = by(id).penalty; expect([p.fine_aed, p.black_points, p.impound_days], id).toEqual(v); }
  });
});

describe('stopping in a live lane', () => {
  /** An empty straight main road, so only the stop itself can cause a finding. */
  const stand = (seconds: number, lane = 1, more: { gap?: number; light?: string } = {}) => {
    const edge = { id: 1, a: 1, b: 2, cls: 2, flags: 0, cf: 0, lf: 3, lb: 0, lw: 3.6, hw: 5.4, len: 900, speed: 80, tile: '0_0' }, pos = { edge, dir: 1, s: 300, lat: 0, lane, lanes: 3, dh: 0 };
    const world = { tiles: new Map(), nodes: new Map(), next: () => [], surface: () => ({ z: 0, edge, paved: true, deck: false, edgeDist: 0 }) }, traffic = { agents: more.gap ? [{ edge, dir: 1, lane, s: 300 + more.gap, v: 0, x: 0, y: 0, len: 4.8 }] : [], peds: [], events: [], time: 0, near: () => [], lightFor: () => more.light ? { state: more.light, s: 310 } : null };
    const car = { x: 0, y: 0, z: 0, vx: 0, vy: 0, ax: 0, ay: 0, kmh: 0, heading: 0, steer: 0, contacts: [], spec: { length: 4.8, width: 1.9 } }, m = new Monitor(world as never, {} as never, traffic as never);
    for (let t = 0; t < seconds; t += .1) m.update({ dt: .1, car, pos, ind: 'off', belt: true, lights: true, night: false, mirror: 0, throttle: 0, brake: 1, onRoute: null, practice: false, road: 'Test road' } as never); return m;
  };
  test('gives PRK-004 with its fine and lowers the hazard skill', () => {
    const m = stand(16); expect(m.incidents.map(i => i.rule)).toEqual(['PRK-004']); expect(m.incidents[0]).toMatchObject({ title: 'Do not stop in a live lane', severity: 'major', penalty: { fine: 1000, points: 6 } }); expect(m.incidents[0].fix).toContain('live lane'); expect(m.skills().hazard).toBe(85);
  });
  test('a short stop, a red light, a queue and the shoulder are fine', () => { for (const m of [stand(10), stand(30, 1, { light: 'red' }), stand(30, 1, { gap: 9 }), stand(30, -1)]) expect(m.incidents).toEqual([]); });
});
