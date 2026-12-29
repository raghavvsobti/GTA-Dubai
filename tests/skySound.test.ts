import { expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { Audio, rainLevel } from '../src/game/audio';
import { steady } from '../src/game/sky/weather';

test('no rain, no sound of rain, at any speed', () => { for (const v of [0, 10, 60]) for (const inside of [true, false]) { expect(rainLevel(0, v, inside)).toBe(0); expect(rainLevel(.8, v, inside)).toBeGreaterThan(.05); } });

test('out of the car the sound of the rain ends with the rain', () => {
  const param = () => ({ setTargetAtTime: vi.fn() }), noise = () => ({ g: { gain: param() }, f: { frequency: param() } }), a = Object.assign(new Audio(), { c: { currentTime: 0 }, n: { rain: noise(), wind: noise() } }) as unknown as { sky: Audio['sky']; n: Record<'rain' | 'wind', { g: { gain: { setTargetAtTime: ReturnType<typeof vi.fn> } } }> };
  a.sky(steady('storm')); expect(a.n.rain.g.gain.setTargetAtTime.mock.lastCall![0]).toBeGreaterThan(.1); expect(a.n.wind.g.gain.setTargetAtTime.mock.lastCall![0]).toBeGreaterThan(0);
  a.sky(steady('clear')); expect(a.n.rain.g.gain.setTargetAtTime.mock.lastCall![0]).toBe(0); expect(a.n.wind.g.gain.setTargetAtTime.mock.lastCall![0]).toBe(0);
});

test('the game sets it on foot too', () => expect(readFileSync('src/game/game.ts', 'utf8')).toContain("else if (scr === 'driving') this.audio.sky(this.air())"));
