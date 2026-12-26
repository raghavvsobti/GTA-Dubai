import { describe, expect, test } from 'vitest';
import { compose, lasts, render, TEMPO, type Tune } from '../src/game/play/music';
import { isStation, nextStation, STATIONS, type Station } from '../src/game/play/stations';
import { report, talkAt, TIPS } from '../src/game/play/talk';
import { duck, glide } from '../src/game/radio';
import { pw } from '../src/ui/play/words';

const TUNES = Object.keys(TEMPO) as Tune[];
describe('the radio makes room', () => {
  const quiet = { voice: false, beep: false, siren: false };
  test('a voice, a siren and the sensors lower the music, the voice most', () => { expect(duck(quiet)).toBe(1); expect(duck({ ...quiet, voice: true })).toBeLessThan(.25); expect(duck({ ...quiet, siren: true })).toBeLessThan(.3); expect(duck({ ...quiet, beep: true })).toBeLessThan(.6); expect(duck({ voice: true, beep: true, siren: true })).toBe(duck({ ...quiet, voice: true })); });
  test('down fast, up slowly', () => { expect(glide(1, .2)).toBeLessThan(.1); expect(glide(.2, 1)).toBeGreaterThan(.3); });
});
describe('stations', () => {
  test('previous and next go through all of them, off included', () => { const seen = new Set<Station>(); let s: Station = 'off'; for (let i = 0; i < STATIONS.length; i++) { seen.add(s); s = nextStation(s, 1); } expect(s).toBe('off'); expect(seen.size).toBe(STATIONS.length); expect(nextStation('off', -1)).toBe('talk'); expect(nextStation(nextStation('calm', 1), -1)).toBe('calm'); });
  test('an unknown value from a save is no station', () => { expect(isStation('oud')).toBe(true); for (const v of [undefined, 1, 'fm99', null]) expect(isStation(v)).toBe(false); });
});
describe('the music', () => {
  test('the same bar is always the same, and later bars differ', () => { for (const t of TUNES) expect(compose(t, 21)).toEqual(compose(t, 21)); for (const t of ['oud', 'night', 'calm'] as Tune[]) expect(new Set(Array.from({ length: 16 }, (_, i) => JSON.stringify(compose(t, i)))).size, t).toBeGreaterThan(8); });
  test('notes stay in their bar, in a sane range and not too many for a phone', () => { for (const t of TUNES) for (let b = 0; b < 64; b++) { const l = compose(t, b); expect(l.length, `${t} ${b}`).toBeLessThan(48); for (const n of l) { expect(n.at).toBeGreaterThanOrEqual(0); expect(n.at).toBeLessThan(4.5); expect(n.g).toBeGreaterThan(0); expect(n.g).toBeLessThanOrEqual(1); expect(n.m).toBeGreaterThan(24); expect(n.m).toBeLessThan(100); expect(Math.abs(n.pan ?? 0)).toBeLessThanOrEqual(1); } } });
  test('every voice gives clean sound that starts and ends at zero', () => { for (const v of ['oud', 'bass', 'dum', 'tek', 'kick', 'hat', 'snap', 'ep', 'pad', 'arp', 'lead'] as const) { const d = render(v, 57, .8, 12000); expect(d.length).toBe(Math.ceil(lasts(v, .8) * 12000)); let top = 0, sum = 0; for (const x of d) { expect(Number.isFinite(x)).toBe(true); top = Math.max(top, Math.abs(x)); sum += x * x; } expect(top, v).toBeCloseTo(1, 3); expect(sum, v).toBeGreaterThan(.5); expect(Math.abs(d[0])).toBeLessThan(.01); expect(Math.abs(d[d.length - 1])).toBeLessThan(.01); } });
  test('the oud plays in tune', () => { const rate = 24000, d = render('oud', 57, 1, rate), s = d.slice(4000, 16000); let best = 0, lag = 0; for (let l = 80; l < 140; l++) { let q = 0; for (let i = 0; i + l < s.length; i++) q += s[i] * s[i + l]; if (q > best) { best = q; lag = l; } } expect(Math.abs(rate / lag - 220)).toBeLessThan(4); });
});
describe('the talk station', () => {
  test('tips exist in three languages and promise nothing about speed', () => { expect(TIPS.length).toBeGreaterThan(12); for (const t of TIPS) { expect(t.ar).toMatch(/[\u0600-\u06ff]/); expect(t.hi).toMatch(/[\u0900-\u097f]/); expect(t.en).not.toMatch(/\bcan\b|\bmay\b|\bjust\b|\bvery\b|—/); expect(t.en.length).toBeLessThan(120); } });
  test('news come from the cars of the simulation and say so', () => { expect(report([], 80, false)).toBeNull(); expect(report([20, 21, 22], 80, false)).toBe('n_flow'); expect(report([5, 6, 7], 80, false)).toBe('n_slow'); expect(report([0, .5, 1], 80, false)).toBe('n_jam'); expect(report([20, 21, 22], 80, true)).toBe('n_siren'); for (const l of ['en', 'ar', 'hi'] as const) expect(pw('r_news', l).length).toBeGreaterThan(4); expect(pw('r_news', 'en')).toContain('Simulated'); });
  test('tips and news take turns and no tip comes twice in a row', () => { expect(talkAt(1, true).news).toBe(true); expect(talkAt(2, true).news).toBe(false); expect(talkAt(1, false).news).toBe(false); const seen = new Set<number>(); for (let i = 0; i < TIPS.length; i++) seen.add(talkAt(i, false).tip); expect(seen.size).toBe(TIPS.length); });
});
