import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const file = JSON.parse(readFileSync('data/rules/uae-dubai.v1.json', 'utf8')), rules: any[] = file.rules, by = (id: string) => rules.find(r => r.id === id);
/** Hosts of the authorities. A check at any other address is not a primary check. */
const OFFICIAL = /^https:\/\/(assets\.u\.ae|u\.ae|www\.dubaipolice\.gov\.ae|www\.rta\.ae|moi\.gov\.ae|dlp\.dubai\.gov\.ae|uaelegislation\.gov\.ae|www\.salik\.ae)\//;

describe('rules file', () => {
  test('passes its own validator', () => expect(execFileSync('node', ['scripts/validate-rules.mjs'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })).toContain('OK: 40 rules'));
  test('a primary check names an official page, a quote and a date', () => {
    for (const r of rules.filter(r => r.verification === 'verified_primary')) { expect(r.source.url, r.id).toMatch(OFFICIAL); expect(r.source.primary, r.id).toBe(true); expect(r.evidence, r.id).toBe('official_page_opened'); expect(r.verification_note, r.id).toMatch(/"[^"]{10,}" \(https:\/\/\S+, opened \d{4}-\d{2}-\d{2}\)/); }
    for (const r of rules) for (const p of [r.penalty, ...(r.penalty_tiers ?? [])]) if (p?.verification === 'verified_primary') expect(p.source_url, r.id).toMatch(OFFICIAL);
  });
  test('a rule without an open page does not claim one', () => { for (const r of rules.filter(r => r.verification !== 'verified_primary')) expect(r.evidence, r.id).not.toBe('official_page_opened'); });
  test('speeding bands match the federal table', () => expect(by('SPD-001').penalty_tiers.map((t: any) => [t.over_max_kmh, t.fine_aed, t.black_points, t.impound_days])).toEqual([[20, 300, 0, null], [30, 600, 0, null], [40, 700, 0, null], [50, 1000, 0, null], [60, 1500, 6, 15], [80, 2000, 12, 30], [null, 3000, 23, 60]]));
  test('main fines match the Dubai Police table', () => {
    const want: Record<string, [number, number | null, number | null]> = { 'SIG-001': [1000, 12, 30], 'WRG-001': [600, 4, 7], 'EMG-001': [3000, 6, 30], 'PHN-001': [800, 4, null], 'SBT-001': [400, 4, null], 'FOL-001': [400, 4, null], 'PED-001': [500, 6, null], 'SCH-001': [1000, 10, null], 'RCK-001': [2000, 23, 60], 'LAN-003': [1000, 4, null], 'SPD-002': [400, 4, null] };
    for (const [id, v] of Object.entries(want)) { const p = by(id).penalty; expect([p.fine_aed, p.black_points, p.impound_days], id).toEqual(v); }
  });
});
