import { h } from 'preact';
import { expect, test, vi } from 'vitest';
import { Store } from '../src/core/store';
import type { Lang } from '../src/game/api';
import { defaultSettings, newProfile } from '../src/game/save';
import { Settings } from '../src/ui/screens/Settings';
import { btn, extra, settle, show } from './miniDom';

const open = async (lang: Lang = 'en', parked = false) => { const settings = new Store(defaultSettings()), openLook = vi.fn(), resume = vi.fn(); extra.api = { screen: new Store('settings'), settings, parked, openLook, resume, profile: new Store(newProfile('A')), story: { view: new Store({ state: null }) }, drawn: new Store({ w: 1, h: 1, cw: 1, ch: 1, nw: 1, nh: 1 }) }; const r = await show(h(Settings, {}), lang); return { r, settings, openLook, resume }; };

test('the most used settings come first and work at once', async () => {
  const { r, settings, openLook } = await open(); for (const w of ['Graphics', 'Volume', 'Camera', 'Language', 'Steering', 'Your look']) expect(r.text, w).toContain(w); expect(r.text).not.toContain('Resume');
  btn(r, 'High').click(); await settle(); expect(settings.value.quality).toBe('high'); expect(r.text).toContain('working mirrors'); btn(r, 'Camera, Next').click(); await settle(); expect(settings.value.camera).not.toBe(defaultSettings().camera); btn(r, 'Your look').click(); expect(openLook).toHaveBeenCalled();
});
test('a drive that waits has its way back, and the look waits for its end', async () => { const { r, resume } = await open('en', true); btn(r, 'Resume').click(); expect(resume).toHaveBeenCalled(); expect(r.text).toContain('After this drive'); });
test('rare settings wait behind one word, in every language', async () => { for (const [l, more] of [['en', 'More'], ['ar', 'المزيد'], ['hi', 'और']] as const) { const { r } = await open(l), res = { en: 'Resolution', ar: 'الدقة', hi: 'रिज़ॉल्यूशन' }[l]; r.all(e => e.attrs['data-id'] === 'picture')[0].click(); await settle(); const n = r.text.length; expect(r.text).not.toContain(res); const b = r.all(e => e.attrs['aria-expanded'] !== undefined)[0]; expect(b.text).toBe(more); b.click(); await settle(); expect(r.text.length).toBeGreaterThan(n); } });
test('a phone chooses how to steer in one list, and motion brings its strength', async () => {
  const { r, settings } = await open(), list = () => r.all(e => e.localName === 'select')[0]; expect(r.text.indexOf('Steering')).toBeLessThan(r.text.indexOf('Graphics')); for (const w of ['Arrow buttons', 'Steering wheel', 'Motion sensor']) expect(r.text, w).toContain(w);
  const pick = async (v: string) => { const e = list(); e.on.change.call(e, { type: 'change', target: e, currentTarget: Object.assign(e, { value: v }) }); await settle(); };
  await pick('buttons'); expect(settings.value.touchLayout).toBe('buttons'); expect(settings.value.touchAuto).toBe(false); expect(r.text).not.toContain('Tilt strength'); await pick('tilt'); expect(settings.value.touchLayout).toBe('tilt'); expect(r.text).toContain('Tilt strength'); await pick('wheel'); expect(settings.value.touchLayout).toBe('wheel');
});
