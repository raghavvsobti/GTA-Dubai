import { h } from 'preact';
import { describe, expect, test, vi } from 'vitest';
import { newProfile } from '../src/game/save';
import { besideCar, MenuPerson } from '../src/game/menuPerson';
import { hourAt, START } from '../src/game/sky/clock';
import { sampleStory } from '../src/ui/dev/storyMock';
import { Step } from '../src/ui/parts';
import { cityHour } from '../src/ui/Status';
import { StoryNext } from '../src/ui/story';
import { Words } from '../src/ui/Words';
import { btn, settle, show } from './miniDom';

test('the hour of the city: the world clock, or the hour that the player has fixed', () => {
  const p = newProfile('Meera'); expect(cityHour({ ...p, sky: undefined }, { time: 3, timeFlow: true })).toBe(hourAt(START)); expect(cityHour({ ...p, sky: { t: START + 500 } } as typeof p, { time: 3, timeFlow: true })).toBe(hourAt(START + 500)); expect(cityHour(p, { time: 3, timeFlow: false })).toBe(3);
});
describe('big words', () => {
  test('the first has the mark, a press opens it, a closed one says why and does nothing', async () => {
    const go = vi.fn(), shut = vi.fn(), at = vi.fn(), r = await show(h(Words, { label: 'Menu', onAt: at, items: [{ id: 'a', title: 'Explore Dubai', go }, { id: 'b', title: 'Garage', lock: 'Opens with your licence', go: shut }] }));
    const words = r.all(e => e.localName === 'button'); expect(words.map(e => e.attrs['data-on'])).toEqual(['true', 'false']); expect(at).toHaveBeenLastCalledWith('a'); expect(r.text).toContain('Opens with your licence');
    btn(r, 'Explore Dubai').click(); btn(r, 'Garage').click(); expect(go).toHaveBeenCalledOnce(); expect(shut).not.toHaveBeenCalled();
  });
  test('the story says what comes next and how far it is, in three languages', async () => {
    const view = sampleStory('chat-visa').view.value; expect((await show(h(StoryNext, { view }))).text).toContain('Read the news about your visa.'); for (const l of ['ar', 'hi'] as const) expect((await show(h(StoryNext, { view }), l)).text.length).toBeGreaterThan(10); expect((await show(h(StoryNext, { view: { ...view, beat: null } }))).text).toBe('');
  });
});
test('one value of many turns round at both ends', async () => {
  const pick = vi.fn(), r = await show(h(Step, { label: 'Weather', value: 'a', onPick: pick, items: [{ id: 'a', label: 'Clear' }, { id: 'b', label: 'Rain' }, { id: 'c', label: 'Fog' }] })), [back, next] = r.all(e => e.localName === 'button'); await settle();
  expect(r.text).toContain('Clear'); back.click(); expect(pick).toHaveBeenLastCalledWith('c'); next.click(); expect(pick).toHaveBeenLastCalledWith('b');
});

test('the player stands beside the car on the menu, faces the camera, and leaves the people to the next screen', async () => {
  const car = { x: 10, y: 20, z: 5, h: Math.PI / 2 }, p = besideCar(car); expect(p.x).toBeCloseTo(11.75); expect(p.y).toBeCloseTo(21.3);
  const cast = { load: vi.fn(), set: vi.fn(), update: vi.fn(), clear: vi.fn(), watch: vi.fn(), shot: vi.fn() }, me = new MenuPerson({ people: async () => cast as never, ground: () => 5.1, toEye: () => [0, 4, 1.6], look: () => ({}) as never, night: () => 0 });
  me.frame(5, car); await settle(); me.frame(.1, car); expect(cast.set).toHaveBeenCalledOnce(); const spot = cast.set.mock.calls[0][1]; expect(spot.h).toBeCloseTo(Math.PI / 2); expect(spot.z).toBe(5.1); me.frame(.1, car); expect(cast.update).toHaveBeenCalled(); me.frame(.1, null); me.frame(.1, null); expect(cast.clear).toHaveBeenCalledOnce();
});
