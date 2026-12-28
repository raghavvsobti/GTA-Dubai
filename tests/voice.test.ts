import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import castJson from '../pipeline/voice/cast.json';
import type { Lang } from '../src/game/api';
import { OUTING_BEATS } from '../src/game/story/outings';
import { SCRIPT } from '../src/game/story/script';
import type { Beat, Line } from '../src/game/story/types';
import { bestVoice } from '../src/game/voice/browser';
import { lineKey, SAID } from '../src/game/voice/key';
import manifestJson from '../src/game/voice/manifest.json';
import type { RoadGraph } from '../src/core/graph';
import { aheadLines, DISTANCES, navLines, roadLine, rowName, spokenDist } from '../src/game/voice/nav';
import { following, spokenLines, Talk, type Manifest, type Parts, type Sound } from '../src/game/voice/player';
import roadsJson from '../pipeline/voice/roads.json';

const LANGS: Lang[] = ['en', 'ar', 'hi'], manifest = manifestJson as unknown as Manifest, DIR = 'public/assets/voice';
/** Languages that an engine of cast.json speaks. A language without one has no clips: the browser voice speaks it. */
const RECORDED = LANGS.filter(L => Object.values(castJson.engines).some(e => (e.langs as string[]).includes(L)));
type Row = { beat?: string; kind?: string; src?: string; id?: string; who: string; role: string; text: Record<Lang, string>; key: Record<Lang, string>; spoken?: boolean };
/** The exporter runs once, the way make.py runs it. */
const exported: { story: Row[]; coach: Row[] } = (() => { const f = join(mkdtempSync(join(tmpdir(), 'voice-')), 'lines.json'); execFileSync(process.execPath, ['pipeline/voice/export.mjs', f], { stdio: ['ignore', 'ignore', 'ignore'] }); return JSON.parse(readFileSync(f, 'utf8')); })();
/** Every line of the sources, found without the exporter: any object with a speaker and a text in three languages. */
function linesOf(x: unknown, out: Line[] = []): Line[] {
  if (Array.isArray(x)) for (const q of x) linesOf(q, out);
  else if (x && typeof x === 'object') { const o = x as Record<string, unknown>; if (typeof o.who === 'string' && o.text && typeof (o.text as Line['text']).en === 'string') out.push(o as unknown as Line); else for (const q of Object.values(o)) linesOf(q, out); }
  return out;
}
const beats: Beat[] = [...SCRIPT.beats, /* the part for saves from before the suitcase is spoken too */ SCRIPT.late!.beat, ...Object.values(OUTING_BEATS).flatMap(b => b ?? [])];
const spoken = exported.story.filter(l => l.spoken), voiced = [...spoken, ...exported.coach];

describe('exporter of the voice pipeline', () => {
  it('finds every line of the story and the outings', () => {
    const all = linesOf(beats.map(b => ({ ...b, cast: null }))); expect(exported.story.length).toBe(all.length); expect(exported.story.length).toBeGreaterThan(150);
    const seen = new Set(exported.story.map(l => `${l.who}|${l.text.en}`)); for (const l of all) expect(seen.has(`${l.who}|${l.text.en}`), l.text.en).toBe(true);
  });
  it('has the same number of texts in each language, none of them empty', () => {
    // a street has no Arabic text where the map has no Arabic name for it
    for (const l of [...exported.story, ...exported.coach]) for (const L of LANGS) { if (l.src === 'road' && L === 'ar' && !l.text[L]) continue; expect(l.text[L]?.trim().length, `${L}: ${l.text.en}`).toBeGreaterThan(0); expect(l.key[L]).toBe(lineKey(l.who, l.text[L])); }
    const count = LANGS.map(L => new Set(voiced.filter(l => l.src !== 'road').map(l => l.key[L])).size); expect(count[1]).toBe(count[0]); expect(count[2]).toBe(count[0]);
  });
  it('speaks scenes, calls, rides, drives, the yard and tasks, and leaves the hero and written messages silent', () => {
    for (const l of exported.story) expect(l.spoken, `${l.kind} ${l.who}: ${l.text.en}`).toBe(['scene', 'call', 'ride', 'drive', 'yard', 'task'].includes(l.kind!) && l.who !== 'hero' && l.who !== 'system');
    for (const b of beats) for (let l = following(b, null); l; l = following(b, l)) expect(spoken.some(q => q.who === l!.who && q.text.en === l!.text.en), l.text.en).toBe(true);
  });
  it('gives the coach, the yard and the tour guide only sentences without a gap to fill', () => {
    expect(exported.coach.length).toBeGreaterThan(80); for (const c of exported.coach) { expect(c.who).toBe(SAID); for (const L of LANGS) if (c.src !== 'road' || c.text[L]) expect(c.text[L]).not.toMatch(/[{}]/); }
  });
});

describe('recorded clips', () => {
  it('cover every spoken line in every recorded language, and every file is there', () => {
    const lost: string[] = [];
    for (const L of LANGS) if (!RECORDED.includes(L)) expect(Object.keys(manifest[L]).length, `${L} has no engine in cast.json`).toBe(0);
    for (const l of voiced) for (const L of RECORDED) { if (!l.text[L]) continue; /* a street without an Arabic name has no Arabic clip */ const e = manifest[L][l.key[L]]; if (!e || !existsSync(`${DIR}/${L}/${e[0]}.${manifest.ext}`)) lost.push(`${L} ${l.role}: ${l.text[L]}`); }
    expect(lost.length, `${lost.length} lines have no clip. Run pipeline/voice/make.py. First ones:\n${lost.slice(0, 5).join('\n')}`).toBe(0);
  });
  it('have no file that no line uses', () => {
    for (const L of LANGS) { const used = new Set(Object.values(manifest[L]).map(e => `${e[0]}.${manifest.ext}`)); for (const f of existsSync(`${DIR}/${L}`) ? readdirSync(`${DIR}/${L}`) : []) expect(used.has(f), `${L}/${f}`).toBe(true); }
  });
  it('are no longer than 20 seconds and no shorter than a word', () => {
    for (const L of LANGS) for (const [k, [file, sec]] of Object.entries(manifest[L])) {
      expect(sec, `${L} ${k}`).toBeGreaterThan(.2); expect(sec, `${L} ${k}`).toBeLessThanOrEqual(20);
      const bytes = statSync(`${DIR}/${L}/${file}.${manifest.ext}`).size; expect(Math.abs(bytes * 8 / 48000 - sec), `${L} ${file}: ${bytes} bytes for ${sec} s`).toBeLessThan(.6); // 48 kbit/s, so the size tells the length
    }
  });
  it('speak at a pace a person can follow', () => {
    // Characters per second of the text on the screen. Arabic is written without short vowels, so its lines have fewer characters.
    const slow: string[] = []; for (const l of voiced) for (const L of LANGS) { const e = l.text[L] ? manifest[L][l.key[L]] : null; if (!e || l.text[L].length < 12) continue; /* one word such as Stop! has no pace */ const pace = l.text[L].replace(/\{name\}[!,.?،]?\s*/, '').length / e[1]; if (pace < 6 || pace > 26) slow.push(`${L} ${pace.toFixed(1)}/s: ${l.text[L]}`); }
    expect(slow, slow.join('\n')).toEqual([]);
  });
  it('say every turn of the navigation at every spoken distance, in three languages', () => {
    const g = { roadName: () => '' } as unknown as RoadGraph, lost: string[] = [];
    const kinds = ['right', 'left', 'slight_right', 'slight_left', 'sharp_right', 'sharp_left', 'keep_right', 'keep_left', 'exit_right', 'exit_left', 'uturn'];
    const has = (key: string, p: Record<string, number>, L: Lang) => { const n = navLines({ key, p }, L, g); if (n.clips.length !== 1 || !manifest[L][lineKey(SAID, n.clips[0])]) lost.push(`${L} ${key} ${JSON.stringify(p)}: ${n.clips[0]}`); };
    for (const L of RECORDED) {
      for (const k of [...kinds, 'depart']) has(`now_${k}`, {}, L);
      for (const exit of [1, 2, 3, 4, 5, 6]) has('now_roundabout', { exit }, L);
      // any distance the guidance can give, also one between two spoken ones
      for (const m of [40, 50, 70, 100, 130, 160, 200, 250, 350, 450, 550, 700, 900, 1100, 1300, 1700, 2600]) { for (const k of kinds) has(`in_${k}`, { m }, L); for (const exit of [1, 2, 3, 4, 5, 6]) has('in_roundabout', { m, exit }, L); if (m <= 250) has('arrive_soon', { m }, L); }
      for (const k of ['merge', 'reroute', 'arrived', 'exit_only', 'too_late']) has(k, {}, L);
      for (const k of ['move_right', 'move_left']) for (const n of [1, 2, 3, 4, 5, 6]) for (const est of [0, 1]) has(k, { n, est }, L);
    }
    expect(lost.length, lost.slice(0, 8).join('\n')).toBe(0);
  });
  it('name the chosen streets: English and Hindi always, Arabic where the map has the name in Arabic letters', () => {
    const rows = roadsJson.names as [string, string, string][], lost: string[] = [], count = { en: 0, ar: 0, hi: 0 };
    expect(rows.length).toBeGreaterThan(300); expect(rows.length).toBeLessThanOrEqual(400);
    for (const r of rows) for (const L of RECORDED) {
      const arabic = !r[0] || (!!r[1] && !/[A-Za-z]/.test(r[1])); if (L === 'ar' && !arabic) continue;
      if (manifest[L][lineKey(SAID, roadLine(rowName(r, L), L))]) count[L]++; else lost.push(`${L}: ${rowName(r, L)}`);
    }
    expect(lost.length, lost.slice(0, 8).join('\n')).toBe(0);
    if (RECORDED.includes('en')) expect(count.en).toBe(rows.length); if (RECORDED.includes('ar')) expect(count.ar).toBeGreaterThan(rows.length * .7);
  });
  it('stay under 45 MB in all', () => {
    let bytes = 0; for (const L of LANGS) for (const f of existsSync(`${DIR}/${L}`) ? readdirSync(`${DIR}/${L}`) : []) bytes += statSync(`${DIR}/${L}/${f}`).size;
    expect(bytes).toBeLessThan(45e6);
  });
});

/** A sound that plays nothing and tells what it was asked to do. */
class FakeSound implements Sound {
  src = ''; volume = 1; playing = false; played: string[] = []; onended: (() => void) | null = null; onerror: (() => void) | null = null; fail = false;
  play() { if (this.fail) return Promise.reject(new Error('not allowed')); this.playing = true; this.played.push(this.src); return Promise.resolve(); }
  pause() { this.playing = false; }
  end() { this.playing = false; this.onended?.(); }
}
const LIST: Manifest = { v: 1, ext: 'mp3', en: { [lineKey('friend', 'Hello {name}.')]: ['aaa', 2.5], [lineKey('friend', 'Second line.')]: ['bbb', 1.5], [lineKey(SAID, 'Check your mirrors.')]: ['ccc', 1.2] }, ar: {}, hi: { [lineKey('friend', 'नमस्ते।')]: ['ddd', 1] } };
const NAV: Manifest = { v: 1, ext: 'mp3', en: { [lineKey(SAID, 'In 300 metres, turn right.')]: ['t01', 2.1], [lineKey(SAID, 'Turn right now.')]: ['t02', 1.2], [lineKey(SAID, 'Onto Al Wasl Road.')]: ['r01', 1.4] }, ar: {}, hi: {} };
function rig(o: { manifest?: Manifest | null; load?: (url: string) => Promise<string>; patience?: number } = {}) {
  const sound = new FakeSound(), said: { text: string; tag: string; volume: number }[] = [], loads: string[] = []; let speaking = false, stops = 0;
  const parts: Parts = {
    manifest: () => Promise.resolve(o.manifest === undefined ? LIST : o.manifest), base: 'https://game/assets/voice/', tag: l => ({ en: 'en-GB', ar: 'ar-SA', hi: 'hi-IN' })[l], patience: o.patience ?? 1000,
    sound: () => sound, load: url => { loads.push(url); return o.load ? o.load(url) : Promise.resolve('blob:' + url); }, free() {},
    speech: { speak(text, tag, volume) { said.push({ text, tag, volume }); speaking = true; }, stop() { stops++; speaking = false; }, get speaking() { return speaking; } },
  };
  return { talk: new Talk(parts, false), sound, said, loads, stops: () => stops };
}
const settle = () => new Promise(r => setTimeout(r, 0)), opt = { lang: 'en' as Lang, volume: .9 };

describe('voice player', () => {
  it('plays the clip of a line and leaves the browser voice silent', async () => {
    const r = rig(); r.talk.say('friend', 'Hello {name}.', { ...opt, plain: 'Hello Asha.' }); await settle();
    expect(r.sound.played).toEqual(['blob:https://game/assets/voice/en/aaa.mp3']); expect(r.sound.volume).toBe(.9); expect(r.said).toEqual([]); expect(r.talk.busy).toBe(true);
    r.sound.end(); expect(r.talk.busy).toBe(false); expect(r.talk.seconds('friend', 'Hello {name}.', 'en')).toBe(2.5);
  });
  it('leaves a line without a clip silent: the text on the screen is all there is', async () => {
    const r = rig(); r.talk.say('friend', 'No clip for {name}.', opt); await settle(); expect(r.sound.played).toEqual([]); expect(r.said).toEqual([]); expect(r.talk.busy).toBe(false);
    r.talk.coach('A sentence of the coach that has no clip yet.', opt); await settle(); expect(r.said).toEqual([]); expect(r.sound.played).toEqual([]);
    const none = rig({ manifest: null }); none.talk.say('friend', 'Second line.', opt); await settle(); expect(none.said).toEqual([]); expect(none.talk.busy).toBe(false);
  });
  it('stays silent when the clip of a line does not load, does not play or breaks', async () => {
    const lost = rig({ load: () => Promise.reject(new Error('404')) }); lost.talk.say('friend', 'Second line.', opt); await settle(); expect(lost.said).toEqual([]); expect(lost.sound.played).toEqual([]); expect(lost.talk.busy).toBe(false);
    const blocked = rig(); blocked.sound.fail = true; blocked.talk.say('friend', 'Second line.', opt); await settle(); expect(blocked.said).toEqual([]); expect(blocked.sound.playing).toBe(false); expect(blocked.talk.busy).toBe(false);
    const broken = rig(); broken.talk.say('friend', 'Second line.', opt); await settle(); broken.sound.onerror?.(); broken.sound.onerror?.(); expect(broken.said).toEqual([]); expect(broken.sound.playing).toBe(false); expect(broken.talk.busy).toBe(false);
  });
  it('lets the voice of the device read a text made at run time, and only where the caller allows it', async () => {
    const r = rig(), turn = { ...opt, device: true }; r.talk.coach('Turn left into Al Wasl Road.', turn); await settle(); expect(r.said).toEqual([{ text: 'Turn left into Al Wasl Road.', tag: 'en-GB', volume: .9 }]); expect(r.sound.played).toEqual([]);
    r.talk.coach('Check your mirrors.', turn); await settle(); expect(r.sound.played.at(-1)).toContain('ccc.mp3'); expect(r.said.length).toBe(1); // a clip wins over the voice of the device
    const lost = rig({ load: () => Promise.reject(new Error('404')) }); lost.talk.coach('Check your mirrors.', turn); await settle(); expect(lost.said.map(s => s.text)).toEqual(['Check your mirrors.']);
    const broken = rig(); broken.talk.coach('Check your mirrors.', turn); await settle(); broken.sound.onerror?.(); broken.sound.onerror?.(); expect(broken.said.length).toBe(1); expect(broken.sound.playing).toBe(false);
  });
  it('plays the clips of the navigation one after the other: the turn, then the street', async () => {
    const r = rig({ manifest: NAV }); r.talk.chain(['In 300 metres, turn right.', 'Onto Al Wasl Road.'], opt); await settle();
    expect(r.loads.length).toBe(2); expect(r.sound.played.map(u => u.slice(-7))).toEqual(['t01.mp3']); expect(r.talk.busy).toBe(true); // both are in memory before the first starts
    r.sound.end(); await settle(); expect(r.sound.played.map(u => u.slice(-7))).toEqual(['t01.mp3', 'r01.mp3']); expect(r.talk.busy).toBe(true);
    r.sound.end(); await settle(); expect(r.talk.busy).toBe(false); expect(r.said).toEqual([]);
  });
  it('leaves a street without a clip out of the speech and never calls the voice of the device for it', async () => {
    const r = rig({ manifest: NAV }); r.talk.chain(['In 300 metres, turn right.', 'Onto 99z Street.'], { ...opt, plain: 'In 340 metres, turn right onto 99z Street.' }); await settle();
    expect(r.sound.played.map(u => u.slice(-7))).toEqual(['t01.mp3']); r.sound.end(); await settle(); expect(r.talk.busy).toBe(false); expect(r.said).toEqual([]);
    const lost = rig({ manifest: NAV, load: url => url.includes('r01') ? Promise.reject(new Error('404')) : Promise.resolve('blob:' + url) }); lost.talk.chain(['In 300 metres, turn right.', 'Onto Al Wasl Road.'], opt); await settle();
    expect(lost.sound.played.length).toBe(1); lost.sound.end(); await settle(); expect(lost.talk.busy).toBe(false); expect(lost.said).toEqual([]);
    const none = rig({ manifest: NAV }); none.talk.chain(['A turn that has no clip.', 'Onto Al Wasl Road.'], opt); await settle(); expect(none.sound.played).toEqual([]); expect(none.said).toEqual([]); // a street alone says nothing
  });
  it('with the voice of the device switched on, lets it read the whole sentence when a part has no clip, and never mixes the two', async () => {
    const on = { ...opt, device: true, plain: 'In 340 metres, turn right onto 99z Street.' };
    const r = rig({ manifest: NAV }); r.talk.chain(['In 300 metres, turn right.', 'Onto 99z Street.'], on); await settle(); expect(r.sound.played).toEqual([]); expect(r.said.map(s => s.text)).toEqual([on.plain]);
    r.talk.chain(['In 300 metres, turn right.', 'Onto Al Wasl Road.'], on); await settle(); expect(r.sound.played.length).toBe(1); expect(r.said.length).toBe(1); // every part has a clip: the clips speak
    r.talk.chain([], on); await settle(); expect(r.said.length).toBe(2); // an exit number that no clip says
    r.talk.chain([], opt); await settle(); expect(r.said.length).toBe(2);
    const late = rig({ manifest: NAV, load: url => url.includes('r01') ? Promise.reject(new Error('404')) : Promise.resolve('blob:' + url) }); late.talk.chain(['In 300 metres, turn right.', 'Onto Al Wasl Road.'], on); await settle();
    late.sound.end(); await settle(); expect(late.said).toEqual([]); // the turn was heard: nothing is read a second time
  });
  it('gives a language without any clip to the voice of the device, so it is not left without a voice', async () => {
    const r = rig(); r.talk.coach('انعطف يميناً الآن.', { ...opt, lang: 'ar' }); await settle(); expect(r.said).toEqual([{ text: 'انعطف يميناً الآن.', tag: 'ar-SA', volume: .9 }]); expect(r.sound.played).toEqual([]);
    r.talk.chain(['بعد 300 متر، انعطف يميناً.', 'إلى شارع الوصل.'], { ...opt, lang: 'ar', plain: 'بعد 340 متر، انعطف يميناً إلى شارع الوصل.' }); await settle(); expect(r.said.at(-1)?.text).toBe('بعد 340 متر، انعطف يميناً إلى شارع الوصل.');
    r.talk.coach('A sentence of the coach that has no clip yet.', opt); await settle(); expect(r.said.length).toBe(2); // English has clips: a sentence without one stays silent
  });
  it('fetches the clips of the next turns ahead', async () => {
    const r = rig({ manifest: NAV }); r.talk.warm(['Turn right now.', 'Onto Al Wasl Road.', 'Onto 99z Street.'], 'en'); await settle(); expect(r.loads.map(u => u.slice(-7))).toEqual(['t02.mp3', 'r01.mp3']); expect(r.sound.played).toEqual([]);
  });
  it('never waits for a clip: a slow one starts when it is there, as long as its line is still on', async () => {
    let arrive!: (a: string) => void; const r = rig({ load: () => new Promise<string>(ok => { arrive = ok; }), patience: 20 }); r.talk.say('friend', 'Second line.', opt);
    await new Promise(q => setTimeout(q, 60)); expect(r.said).toEqual([]); expect(r.sound.played).toEqual([]); arrive('blob:late'); await settle(); expect(r.sound.played).toEqual(['blob:late']);
    // where the voice of the device may speak, it takes over after the patience and the late clip stays away
    const t = rig({ load: () => new Promise<string>(ok => { arrive = ok; }), patience: 20 }); t.talk.coach('Check your mirrors.', { ...opt, device: true });
    await new Promise(q => setTimeout(q, 60)); expect(t.said.length).toBe(1); arrive('blob:late'); await settle(); expect(t.sound.played).toEqual([]);
  });
  it('stops the old line when a new one starts, clip or browser voice', async () => {
    const r = rig(); r.talk.say('friend', 'Hello {name}.', opt); await settle(); expect(r.sound.playing).toBe(true);
    r.talk.say('friend', 'Second line.', opt); expect(r.sound.playing).toBe(false); await settle(); expect(r.sound.played.at(-1)).toContain('bbb.mp3'); expect(r.said).toEqual([]);
    r.talk.coach('In 300 metres turn right.', { ...opt, device: true }); await settle(); expect(r.sound.playing).toBe(false); expect(r.said.length).toBe(1); const before = r.stops();
    r.talk.say('friend', 'Hello {name}.', opt); expect(r.stops()).toBe(before + 1); await settle(); expect(r.sound.playing).toBe(true); expect(r.said.length).toBe(1);
    r.talk.stop(); expect(r.sound.playing).toBe(false); expect(r.talk.busy).toBe(false);
  });
  it('never lets a line that was replaced speak, however late its clip comes', async () => {
    const waits: ((a: string) => void)[] = [], r = rig({ load: () => new Promise<string>(ok => waits.push(ok)) });
    r.talk.say('friend', 'Hello {name}.', opt); await settle(); r.talk.say('friend', 'Second line.', opt); await settle();
    waits[0]('blob:first'); await settle(); expect(r.sound.played).toEqual([]); waits[1]('blob:second'); await settle(); expect(r.sound.played).toEqual(['blob:second']); expect(r.said).toEqual([]);
  });
  it('fetches the next clip ahead and fetches no clip twice', async () => {
    const r = rig(); r.talk.preload('friend', 'Second line.', 'en'); await settle(); expect(r.loads).toEqual(['https://game/assets/voice/en/bbb.mp3']);
    r.talk.say('friend', 'Second line.', opt); await settle(); expect(r.loads.length).toBe(1); expect(r.sound.played.length).toBe(1);
    r.talk.preload('friend', 'No clip here.', 'en'); await settle(); expect(r.loads.length).toBe(1);
  });
  it('fetches the clips of a part of the story ahead, in the language of the player only', async () => {
    const r = rig(), line = (who: string, en: string, hi = en): Line => ({ who, text: { en, ar: en, hi } }) as Line, beat = { t: 'scene', id: 'x', lines: [line('friend', 'Hello {name}.'), line('hero', 'Hi.'), line('friend', 'Second line.', 'नमस्ते।'), line('friend', 'No clip here.')] } as unknown as Beat;
    expect(spokenLines(beat).map(l => l.text.en)).toEqual(['Hello {name}.', 'Second line.', 'No clip here.']);
    r.talk.part(beat, 'en'); await settle(); expect(r.loads).toEqual(['aaa', 'bbb'].map(f => `https://game/assets/voice/en/${f}.mp3`)); r.talk.part(beat, 'en'); await settle(); expect(r.loads.length).toBe(2);
    r.talk.say('friend', 'Second line.', opt); await settle(); expect(r.loads.length).toBe(2); expect(r.sound.played.length).toBe(1);
    const h = rig(); h.talk.part(beat, 'hi'); await settle(); expect(h.loads).toEqual(['https://game/assets/voice/hi/ddd.mp3']); h.talk.part(null, 'hi'); await settle(); expect(h.loads.length).toBe(1);
  });
  it('lists the clips of one language for the offline pack', async () => {
    const r = rig(); expect(r.talk.urls('en')).toEqual([]); await r.talk.ready();
    expect(r.talk.urls('en').sort()).toEqual(['aaa', 'bbb', 'ccc'].map(f => `https://game/assets/voice/en/${f}.mp3`)); expect(r.talk.urls('hi')).toEqual(['https://game/assets/voice/hi/ddd.mp3']); expect(r.talk.urls('ar')).toEqual([]);
  });
  it('finds the line that is spoken next', () => {
    const scene = beats.find(b => b.t === 'scene' && b.lines.filter(l => l.who !== 'hero').length > 1) as Extract<Beat, { t: 'scene' }>, first = following(scene, null)!;
    expect(first.who).not.toBe('hero'); const next = following(scene, first); expect(next && scene.lines.indexOf(next)).toBeGreaterThan(scene.lines.indexOf(first)); expect(following(scene, scene.lines.at(-1)!)).toBeNull(); expect(following(null, null)).toBeNull();
    const task = beats.find(b => b.t === 'task' && /* at the belt only the hero talks, and the hero has no voice */ b.steps.some(s => [s.say, s.after].some(l => l && l.who !== 'hero'))) as Extract<Beat, { t: 'task' }>, said = task.steps.flatMap(s => [s.say, s.after]).filter(Boolean); expect(following(task, null)).toBe(said.find(l => l!.who !== 'hero'));
  });
});

describe('words of the navigation', () => {
  const g = { roadName: (e: number, lang: Lang = 'en') => e === 7 ? (lang === 'ar' ? 'شارع الوصل' : 'Al Wasl Road') : '' } as unknown as RoadGraph;
  it('rounds a distance to the nearest one that has a clip', () => {
    expect([40, 50, 74, 76, 340, 360, 450, 950, 1200, 1300, 1800, 5000].map(spokenDist)).toEqual([50, 50, 50, 100, 300, 400, 400, 1000, 1000, 1500, 2000, 2000]);
    expect(DISTANCES).toEqual([...DISTANCES].sort((a, b) => a - b));
  });
  it('says the turn without the street and the street as a sentence of its own', () => {
    const p = { m: 340, road: 7, exit: 0, ref: '', named: 1 };
    expect(navLines({ key: 'in_right', p }, 'en', g)).toEqual({ clips: ['In 300 metres, turn right.', 'Onto Al Wasl Road.'], full: 'In 340 metres, turn right onto Al Wasl Road.', whole: true });
    expect(navLines({ key: 'now_left', p }, 'ar', g).clips).toEqual(['الآن، انعطف يساراً.', 'إلى شارع الوصل.']);
    expect(navLines({ key: 'now_left', p }, 'hi', g).clips).toEqual(['अब बाएँ मुड़ें।', 'Al Wasl Road']);
    expect(navLines({ key: 'in_right', p: { ...p, named: 0 } }, 'en', g).clips).toEqual(['In 300 metres, turn right.']);
    expect(navLines({ key: 'now_uturn', p }, 'en', g).clips).toEqual(['Make a U-turn now.']);
    expect(navLines({ key: 'arrive_soon', p: { m: 180 } }, 'en', g).clips).toEqual(['Your destination is 200 metres ahead.']);
    expect(navLines({ key: 'reroute' }, 'en', g).clips.length).toBe(1);
  });
  it('tells when the clips leave out the number of an exit', () => {
    const n = navLines({ key: 'in_exit_right', p: { m: 800, road: 7, exit: 0, ref: '41', named: 1 } }, 'en', g);
    expect(n.whole).toBe(false); expect(n.full).toContain('exit 41'); expect(n.clips[0]).toBe('In 800 metres, take the exit on the right.');
  });
  it('lists the clips of the turns ahead', () => {
    const turn = (kind: string, road: number) => ({ kind, road, exitNo: 2, ref: '', at: 0, arc: 0, toward: [], lanes: null, angle: 0 }) as never;
    expect(aheadLines([turn('right', 7), null, turn('roundabout', 3), turn('arrive', 7), turn('straight', 7)], 'en', g)).toEqual(['Turn right now.', 'Onto Al Wasl Road.', 'Take the second exit at the roundabout now.']);
  });
});

describe('browser voice', () => {
  const v = (name: string, lang: string, o: { localService?: boolean; default?: boolean } = {}) => ({ name, lang, localService: true, ...o });
  it('prefers a natural voice of the language, then the default of the device', () => {
    expect(bestVoice([v('Microsoft Zira', 'en-US', { default: true }), v('Microsoft Sonia Online (Natural)', 'en-GB', { localService: false }), v('Google UK English Female', 'en-GB')], 'en-GB')!.name).toContain('Natural');
    expect(bestVoice([v('Lekha', 'hi-IN'), v('Lekha (Enhanced)', 'hi-IN'), v('Samantha', 'en-US', { default: true })], 'hi-IN')!.name).toBe('Lekha (Enhanced)');
    expect(bestVoice([v('Maged', 'ar_SA'), v('Google العربية', 'ar-XA', { localService: false }), v('Siri Arabic', 'ar-SA')], 'ar-SA')!.name).toBe('Google العربية');
    expect(bestVoice([v('Daniel', 'en-GB'), v('Alex', 'en-US', { default: true }), v('Remote', 'en-GB', { localService: false })], 'en-GB')!.name).toBe('Alex');
    expect(bestVoice([v('Remote', 'en-US', { localService: false }), v('Daniel', 'en-GB')], 'en-GB')!.name).toBe('Daniel');
    expect(bestVoice([v('Anna', 'de-DE')], 'ar-SA')).toBeNull();
  });
});
