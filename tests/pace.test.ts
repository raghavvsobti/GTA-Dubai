import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { AHEAD, rideTime } from '../src/game/story/engine';
import { atWheel, gaps, idle, PACE } from '../src/game/story/pace';
import { SCRIPT } from '../src/game/story/script';

const L = SCRIPT.beats, way = L.slice(0, L.findIndex(b => b.gives === 'licence') + 2).filter(b => !b.when || b.id !== 'claims-group') /* one of the two answers of the search */, G = gaps(way, rideTime), at = (id: string) => L.findIndex(b => b.id === id);
const jobs = L.filter(b => b.t === 'yard' && !!b.job);

describe('the first licence, at the wheel', () => {
  test('a table of every part, written to test-results/story-pace.txt', () => {
    const rows = way.map(b => `${b.id.padEnd(16)} ${b.t.padEnd(7)} ${atWheel(b) ? 'wheel' : `${idle(b, rideTime).toFixed(0).padStart(3)} s`}`);
    const stretches = G.map(g => `${g.seconds.toFixed(0).padStart(3)} s  ${g.after} -> ${g.before}  (${g.parts.join(', ') || 'load'})`);
    mkdirSync('test-results', { recursive: true }); writeFileSync('test-results/story-pace.txt', ['Estimate per part (load ' + PACE.load + ' s not included)', ...rows, '', 'Time without the wheel', ...stretches].join('\n') + '\n');
  });
  test('no stretch without the wheel or a toy is longer than about a minute, from the start to the licence' /* the toys came with the suitcase: they are play, not waiting */ + '', () => { for (const g of G) expect(g.seconds, `${g.after} -> ${g.before}: ${g.parts.join(', ')}`).toBeLessThanOrEqual(62); expect(way.at(-1)!.id).toBe('burj-drive'); });
  test('the opening drive takes 90 seconds at most', () => expect(AHEAD).toBeLessThanOrEqual(90));
  test('between the contract and the Emirates ID the player drives at least twice for pay, all of it in a closed yard', () => {
    const between = L.slice(at('contract'), at('emirates-id'));
    expect(between.filter(b => b.t === 'yard' && b.job).length).toBeGreaterThanOrEqual(2); expect(between.filter(b => b.t === 'drive')).toEqual([]);
  });
  test('three to five paid shifts lie before the licence', () => { expect(jobs.length).toBeGreaterThanOrEqual(3); expect(jobs.length).toBeLessThanOrEqual(5); for (const b of jobs) expect(at(b.id)).toBeLessThan(L.findIndex(q => q.gives === 'licence')); });
  test('X-ray and fingerprints: one step each, two lines at most, under 32 seconds together' /* the blood sample left the story: three forms in a row were 47 seconds without play */, () => {
    const three = ['medical-xray', 'biometrics'].map(id => L[at(id)]);
    for (const b of three) { expect(b.t).toBe('task'); if (b.t !== 'task') continue; expect(b.steps.length, b.id).toBe(1); expect(b.steps.flatMap(q => [q.say, q.after]).filter(Boolean).length, b.id).toBeLessThanOrEqual(2); }
    expect(three.reduce((a, b) => a + idle(b, rideTime) + PACE.load, 0)).toBeLessThan(32);
  });
});
