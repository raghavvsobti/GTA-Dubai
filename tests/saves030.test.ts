import { describe, expect, test } from 'vitest';
import { newProfile, save } from '../src/game/save';
import { newStory, Story } from '../src/game/story/engine';
import { SCRIPT } from '../src/game/story/script';
import { LOOK, type StoryState } from '../src/game/story/types';

/** The parts of version 0.3.0 (commit f9fd3ad), in their order. */
const V030 = 'one-year earlier taxi-ride contract medical-blood medical-xray open-day biometrics first-home first-night visa emirates-id file-open lesson-start eye-test lectures lesson-lanes theory-practice theory-test lesson-signals half-way lesson-rings money-home lesson-night yard-training yard-test yard-passed assessment lesson-highway examiner road-test result licence burj-drive payday-three first-car commute club-way club-drive club-night studio-drive first-studio studio-keys safari-drive safari-camp winter airport-drive arrivals ma-home global-village hatta-drive raise new-home full-circle handover your-dubai'.split(' ');
const L = SCRIPT.beats, i = (id: string) => L.findIndex(b => b.id === id), at = (id: string) => i(id) >= 0 ? id : SCRIPT.moved![id];

/** A save of 0.3.0 that waits at a part: read like a save file, then played to the end. */
function load(beat: string) {
  const n = V030.indexOf(beat), licence: StoryState['licence'] = n > V030.indexOf('licence') ? 'full' : n > V030.indexOf('file-open') ? 'learner' : 'none';
  const file = { ...newProfile('A'), story: { ...newStory(SCRIPT, LOOK), beat, licence, done: Object.fromEntries(V030.slice(1, n).map(k => [k, 'x'])) } };
  let s = save.read(JSON.stringify(file))!.story!; const y = new Story(SCRIPT, { load: () => s, save: q => { s = q!; }, show: () => {}, drive: async () => {} }); y.refresh();
  return { y, s: () => s };
}
function through(y: Story, s: () => StoryState) {
  const seen: string[] = [];
  for (let n = 0; s().beat && n < 200; n++) {
    const b = y.beat!; seen.push(b.id);
    if (b.t === 'drive' || b.t === 'ride' || b.t === 'yard') y.result({ completed: true, score: 100, critical: false, km: 1, min: 1 });
    else if (b.t === 'choice') { void y.play(); y.choose(b.options[0].id); if (y.beat?.id === b.id) y.next(); }
    else if (b.t === 'theory') y.theory(100, true);
    else { void y.play(); if (y.beat?.id === b.id) y.skipTalk(); }
  }
  return seen;
}

describe('saves of 0.3.0', () => {
  test('every part of 0.3.0 is still there or has its successor', () => { for (const id of V030) expect(i(at(id) ?? ''), id).toBeGreaterThanOrEqual(0); });
  test('each of them goes on at the same place, plays to the end, and nothing comes twice', () => {
    for (const id of V030) {
      const { y, s } = load(id); expect(y.beat!.id, id).toBe(at(id)); const seen = through(y, s); expect(s().beat, id).toBe(''); expect(new Set(seen).size, `${id}: ${seen.join(' ')}`).toBe(seen.length);
      for (const done of V030.slice(1, V030.indexOf(id))) expect(seen.includes(done), `${id} repeats ${done}`).toBe(false);
    }
  });
  test('a save behind the new paid shifts does not send the player back to them', () => { const { y, s } = load('lesson-start'); expect(through(y, s).filter(k => k.startsWith('shift-') && i(k) < i('lesson-start'))).toEqual([]); });
});
