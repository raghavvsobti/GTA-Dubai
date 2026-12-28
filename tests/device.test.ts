/** One device, one set of controls: what fits a phone, a computer and a controller, and no text for one that names the other. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test, vi } from 'vitest';
import { firstKind, fits, followKind, hands, inUse, isDriveKey, type Device } from '../src/game/device';
import type { InputKind } from '../src/game/api';

const phone: Device = { finger: true, glass: true, pad: false, shakes: true }, iphone = { ...phone, shakes: false }, laptop: Device = { finger: false, glass: false, pad: false, shakes: false }, hybrid = { ...laptop, glass: true };

describe('what a device has', () => {
  test('a phone: touch rows, tilt, vibration where it can, no keys, no controller', () => {
    expect(fits(phone, 'touch')).toEqual({ touch: true, tilt: true, vibrate: true, keys: false, pad: false, large: false, inputs: ['auto', 'touch'] });
    expect(fits(iphone, 'touch').vibrate).toBe(false); expect(fits({ ...phone, pad: true }, 'touch').inputs).toEqual(['auto', 'touch', 'gamepad', 'wheel']);
    expect(fits(phone, 'keys').keys, 'a keyboard on a tablet').toBe(true);
  });
  test('a computer: keys, no touch pedals, no tilt, no vibration. A glass one gets the touch rows with a finger', () => {
    expect(fits(laptop, 'keys')).toEqual({ touch: false, tilt: false, vibrate: false, keys: true, pad: false, large: true, inputs: ['auto', 'keyboard'] });
    expect(fits(hybrid, 'keys').touch).toBe(false); expect(fits(hybrid, 'touch')).toMatchObject({ touch: true, tilt: false, keys: true });
  });
  test('a choice that came with the account from another device does not count', () => {
    expect(inUse('keyboard', 'touch', phone)).toBe('touch'); expect(inUse('touch', 'keyboard', laptop)).toBe('keyboard'); expect(inUse('gamepad', 'touch', phone)).toBe('touch');
    expect(inUse('gamepad', 'touch', { ...phone, pad: true })).toBe('gamepad'); expect(inUse('touch', 'keyboard', hybrid)).toBe('touch'); expect(inUse('auto', 'gamepad', laptop)).toBe('gamepad');
    expect(firstKind(phone)).toBe('touch'); expect(firstKind(laptop)).toBe('keyboard'); expect([hands('tilt'), hands('wheel'), hands('keyboard')]).toEqual(['touch', 'pad', 'keys']);
  });
  test('the last input counts: a finger, a key and the mouse on a laptop. Typing a word counts for nothing', () => {
    const on = new EventTarget(); let kind: InputKind = 'keyboard', finger = false; vi.stubGlobal('matchMedia', () => ({ matches: finger }));
    const stop = followKind(k => { kind = k; }, () => kind, on as never), send = (n: string, p: object) => { on.dispatchEvent(Object.assign(new Event(n), p)); return kind; };
    expect(send('pointerdown', { pointerType: 'touch' })).toBe('touch'); expect(send('pointerdown', { pointerType: 'mouse' })).toBe('keyboard'); send('pointerdown', { pointerType: 'touch' }); expect(send('keydown', { code: 'KeyW' })).toBe('keyboard');
    finger = true; send('pointerdown', { pointerType: 'touch' }); expect(send('pointerdown', { pointerType: 'mouse' })).toBe('touch'); expect(send('keydown', { code: '' })).toBe('touch'); expect(send('gamepadconnected', {})).toBe('gamepad'); expect(send('gamepaddisconnected', {})).toBe('touch');
    stop(); expect(send('keydown', { code: 'KeyW' })).toBe('touch'); vi.unstubAllGlobals();
    expect(isDriveKey({ code: 'KeyW', target: { closest: () => ({}) } })).toBe(false); expect(isDriveKey({ code: 'KeyW', target: { closest: () => null } })).toBe(true);
  });
});

/** Words that belong to a keyboard, a mouse or a controller, and words that belong to a finger, in the three languages. */
const KEYS = /\b(click\w*|mouse|keyboard|space ?bar|arrow keys|new key|press(?: a)? key|scroll\w*|full ?screen|desktop|Esc|Ctrl)\b|الفأرة|انقر|لوحة المفاتيح|مفتاح المسافة|المفتاح الجديد|بالمفاتيح|माउस|क्लिक|कीबोर्ड|स्पेस बार|तीर कुंजि|कुंजी दबा|स्क्रॉल/i;
const CAPS = /(?:press|hold|with|اضغط|واضغط|عن) \{[a-z]\}|\{[a-z]\} (?:दबा|से [A-Z]|से गाड़ी चला|छोड़ें)/i;
const PAD = /\b(left|right) (stick|trigger)\b|\b(LB|RB|LT|RT|L2|R2)\b|\bpress B\b|\bcontroller\b|العصا(?!بات)|الزناد|يد التحكم|स्टिक(?!र)|ट्रिगर|कंट्रोलर/i;
const FINGER = /\b(tap(?:s|ped|ping)?|swipe|pinch|thumbs?|touchscreen|tilt\w*|vibrat\w*|with your finger|touch the (?:screen|wheel|map|picture|glass|phone))\b|(?<![\u0600-\u06ff])و?المس(?![\u0600-\u06ff])|إبهام|بإصبع|أمِل|إمالة|الإمالة|الاهتزاز|टैप|अँगूठ|चुटकी|झुका|कंपन/i;
/** Names of texts that are shown to one device only. */
const FOR = { keys: /(^|_)keys?($|_)|Key$|^(s_keys_d|press_key|key_used|input_keyboard|mouse|belt|rev_manual|select|forthGear|park|neutral|handbrake)$/, pad: /(^|_)pad($|_)|^(input_gamepad|k_stick)$/, touch: /(^|_)touch($|_)|Touch$|^(offer|tilt|strength|strength_d|vibrate|vibrate_d|centre|s_tilt|s_touch|s_scale|tilt_allow|input_tilt|nosensor|denied)$/ };
/** Stories and lessons speak of real things: a thumb on a glass, a phone in a hand. */
const TALES = /game\/(story|theory|capers)\/|ui\/lang\/content|game\/content\.ts|ui\/dev\/|manifest|game\/voice|core\/|render\//;
/** The texts of the finger print scene name fingers on every device, the button beside them works with every input. */
const FREE = new Set(['fin_now', 'fin_thumb', 'fin_how', 'fin_n', /* the inside of a bend */ 't_l2']);

function texts(): { file: string; key: string; text: string }[] {
  const root = join(import.meta.dirname, '../src'), out: { file: string; key: string; text: string }[] = [];
  for (const f of readdirSync(root, { recursive: true }) as string[]) {
    const file = f.replace(/\\/g, '/'); if (!/\.tsx?$/.test(file) || TALES.test(file)) continue;
    const code = readFileSync(join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, ''); let key = '';
    for (const m of code.matchAll(/(\w+): ?(?=[\['"`T{])|(\w+): T\(|'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) {
      if (m[1] || m[2]) { if (!['en', 'ar', 'hi'].includes(m[1])) key = m[1] ?? m[2]; continue; } const text = m[3] ?? m[4] ?? m[5];
      if (text && (/[\u0600-\u06ff\u0900-\u097f]/.test(text) || / /.test(text) && /[a-z]/.test(text) && !/[{(]\w+ \+|=>|\bvar\(|\$\{|^[.#\[]|class=|^M\d/.test(text) && !/^[a-z-]+( [a-z-]+)+$/.test(text))) out.push({ file, key, text });
    }
  }
  return out;
}

describe('texts', () => {
  const all = texts();
  test('the search finds the texts of the game', () => { expect(all.length).toBeGreaterThan(2500); for (const l of [/Tilt strength/, /استعمل مفتاح المسافة/, /माउस से/]) expect(all.some(t => l.test(t.text)), String(l)).toBe(true); });
  test('a text that names a key, the mouse or a controller has a name for that device, and so has a text for fingers', () => {
    const bad = all.filter(t => !FREE.has(t.key)).flatMap(t => {
      const k = FOR.keys.test(t.key), p = FOR.pad.test(t.key), f = FOR.touch.test(t.key), out: string[] = [];
      if (!k && (KEYS.test(t.text) || /\b(for|on) (a )?(Mac|Windows)\b/.test(t.text) || CAPS.test(t.text))) out.push('keyboard'); if (!p && PAD.test(t.text)) out.push('controller'); if (!f && FINGER.test(t.text)) out.push('finger');
      return out.map(o => `${t.file} ${t.key}: ${o}: ${t.text}`);
    }); expect(bad).toEqual([]);
  });
  test('only the helper asks the browser about fingers', () => {
    const root = join(import.meta.dirname, '../src'), bad = (readdirSync(root, { recursive: true }) as string[]).filter(f => /\.tsx?$/.test(f) && !/^render|device\.ts$/.test(f) && /pointer: coarse/.test(readFileSync(join(root, f), 'utf8'))); expect(bad).toEqual([]);
  });
});
