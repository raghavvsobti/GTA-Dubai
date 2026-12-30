import type { Lang } from '../api';
import { again } from '../../core/again';
import { hear, track, type Track } from '../../core/heard';
import type { Beat, Line } from '../story/types';
import { deviceSpeech, type Speech } from './browser';
import { lineKey, SAID } from './key';

/** Written by pipeline/voice/make.py. For each language: key of a line -> [name of the clip, seconds]. */
export type Manifest = { v: number; ext: string } & Record<Lang, Record<string, [file: string, seconds: number]>>;
/** The part of an audio element that the player uses. Tests give a fake one. */
export interface Sound { currentTime?: number; src: string; volume: number; play(): Promise<void>; pause(): void; onended: ((...a: any[]) => any) | null; onerror: ((...a: any[]) => any) | null }
export interface Parts {
  /** The list of clips. null = there is none, every line goes to the browser voice. */ manifest(): Promise<Manifest | null>;
  /** Folder of the clips, with a slash at the end. */ base: string;
  sound(): Sound;
  /** A clip as a local address that the sound can play, or a rejection. */ load(url: string): Promise<string>; free(address: string): void;
  speech: Speech;
  /** a clip begins to sound, null = it is over. clock = its seconds. The lips follow it. */ hears?(address: string | null, clock?: () => number): void;
  /** Language tag of the browser voice, such as "ar-SA". */ tag(lang: Lang): string;
  /** Only for a text that the voice of the device may read: a clip that has not started after so many milliseconds counts as failed. */ patience: number;
  /** Calls `run` inside the first touch or key of the player. Phones let a sound start by itself only after that. */ gesture?(run: () => void): void;
  /** Address of a very short silent sound for that first touch. */ silence?(): string;
}
export interface Say {
  lang: Lang; /** 0..1 */ volume: number;
  /** true = the voice of the device reads a text that has no clip. It is a setting of the player and is off at first. Without it a text without a clip stays silent: the player reads it on the screen. */ device?: boolean;
  /** what the voice of the device reads. Without it, the texts themselves */ plain?: string;
}

/** Reads each clip once beside its playing. The sound itself is not touched: it does not go through a graph that a phone may stop. */
function listener() {
  const kept = new Map<string, Promise<Track | null>>(); let on: string | null = null;
  const read = async (a: string): Promise<Track | null> => { if (typeof OfflineAudioContext === 'undefined') return null; const b = await (await fetch(a)).arrayBuffer(), s = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(b); return track(s.getChannelData(0), s.sampleRate); };
  return (a: string | null, clock?: () => number) => { on = a; hear(null); if (!a) return; let t = kept.get(a); if (!t) { kept.set(a, t = read(a).catch(() => null)); if (kept.size > 12) kept.delete(kept.keys().next().value!); } void t.then(q => { if (on === a) hear(q, clock); }); };
}
const base = () => new URL(`${(import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './'}assets/voice/`, typeof document === 'undefined' ? 'http://localhost/' : document.baseURI).href;
/** The parts of a real browser. The clip is fetched whole and played from memory, so a service worker never has to answer a request for a part of a file. */
export const browserParts = (tag: (lang: Lang) => string): Parts => ({
  manifest: () => again(() => import('./manifest.json')).then(m => (m.default ?? m) as unknown as Manifest, () => null), base: base(), tag, speech: deviceSpeech(), patience: 3000,
  sound: () => typeof Audio === 'undefined' ? { src: '', volume: 1, play: () => Promise.reject(new Error('no audio')), pause() {}, onended: null, onerror: null } : new Audio(),
  load: async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status}`); return URL.createObjectURL(await r.blob()); }, free: a => URL.revokeObjectURL(a), hears: listener(),
  gesture: run => { if (typeof addEventListener === 'undefined') return; const on = () => { for (const k of ['pointerdown', 'touchend', 'keydown']) removeEventListener(k, on, true); run(); }; for (const k of ['pointerdown', 'touchend', 'keydown']) addEventListener(k, on, true); },
  silence: () => { const n = 400, b = new DataView(new ArrayBuffer(44 + n)), w = (at: number, t: string) => [...t].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0))); w(0, 'RIFF'); b.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); w(36, 'data'); b.setUint32(40, n, true); for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); return URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); },
});

/** So many clips stay in memory: the lines of the part that plays and of the next one. A clip has about 25 kB. */
const KEEP = 64;

/** The line of a beat that is spoken after `line`. With null, the first one. Lines of the hero and written messages have no voice. */
export function following(beat: Beat | null, line: Line | null): Line | null {
  if (!beat) return null; const all = beat.t === 'task' ? beat.steps.flatMap(s => [s.say, s.after]).filter((l): l is Line => !!l) : beat.t === 'scene' || beat.t === 'call' || beat.t === 'ride' || beat.t === 'drive' || beat.t === 'yard' ? beat.lines ?? [] : [];
  return all.slice(line ? all.indexOf(line) + 1 : 0).find(l => l.who !== 'hero' && l.who !== 'system') ?? null;
}

/** The spoken lines of a beat, in their order. Lines of the hero and written messages have no voice. */
export function spokenLines(beat: Beat | null): Line[] { const out: Line[] = []; for (let l = following(beat, null); l; l = following(beat, l)) out.push(l); return out; }

/** Speaks the lines of the story, the sentences of the coach and the navigation with recorded clips. A text without a clip is silent and stays text on the screen. The voice of the device reads such a text only where the player has switched it on, then the whole of it, and never together with a clip. */
export class Talk {
  private list: Manifest | null | undefined; private asked: Promise<Manifest | null> | null = null; private el: Sound | null = null; private turn = 0; private playing = false;
  /** clips in memory, newest last */ private kept = new Map<string, Promise<string | null>>();
  /** eager = load the list of clips now, so the offline pack knows them before the first line. */
  constructor(private p: Parts, eager = true) { p.gesture?.(() => this.prime()); if (eager) void this.ready(); }
  /** Plays a moment of silence inside a touch. After it the same sound may start later without one. */
  private prime() { if (this.playing || !this.p.silence) return; const el = this.el ??= this.p.sound(), turn = this.turn; el.volume = 0; el.src = this.p.silence(); void el.play().then(() => { if (turn === this.turn && !this.playing) el.pause(); }, () => {}); }

  /** Loads the list of clips. The first line after it has no wait. */
  ready(): Promise<Manifest | null> { return this.asked ??= this.p.manifest().catch(() => null).then(m => this.list = m && m.v === 1 ? m : null); }
  private entry(who: string, text: string, lang: Lang) { return this.list?.[lang]?.[lineKey(who, text)] ?? null; }
  private url(lang: Lang, file: string) { return `${this.p.base}${lang}/${file}.${this.list!.ext}`; }
  /** Length of the clip of a line in seconds, 0 when it has none or the list is not loaded yet. */
  seconds(who: string, text: string, lang: Lang) { return this.entry(who, text, lang)?.[1] ?? 0; }
  /** True while a clip or the browser voice speaks. */
  get busy() { return this.playing || this.p.speech.speaking; }
  /** Addresses of all clips of one language, for the offline pack. Empty until the list is loaded. */
  urls(lang: Lang): string[] { return this.list ? [...new Set(Object.values(this.list[lang] ?? {}).map(e => this.url(lang, e[0])))] : []; }

  private fetch(url: string): Promise<string | null> {
    let hit = this.kept.get(url); if (hit) { this.kept.delete(url); this.kept.set(url, hit); return hit; }
    hit = this.p.load(url).catch(() => { this.kept.delete(url); return null; }); this.kept.set(url, hit);
    if (this.kept.size > KEEP) { const [old, was] = this.kept.entries().next().value!; this.kept.delete(old); void was.then(a => { if (a) this.p.free(a); }); }
    return hit;
  }
  /** Fetches the clip of a line that comes soon, so it starts at once. */
  preload(who: string, text: string, lang: Lang) { void this.ready().then(() => { const e = this.entry(who, text, lang); if (e) void this.fetch(this.url(lang, e[0])); }); }
  /** Fetches the clips of one part of the story in the background. Nothing waits for them: a part starts with or without its clips. */
  part(beat: Beat | null, lang: Lang) { for (const l of spokenLines(beat).slice(0, KEEP / 2)) this.preload(l.who, l.text[lang], lang); }

  /** Stops the clip and the browser voice. */
  stop() { this.turn++; this.playing = false; this.p.hears?.(null); if (this.el) { this.el.onended = this.el.onerror = null; this.el.pause(); } this.p.speech.stop(); }

  /** Fetches clips of the coach or the navigation that come soon, such as the street names of the next turns. */
  warm(texts: string[], lang: Lang) { for (const t of texts.slice(0, KEEP / 2)) this.preload(SAID, t, lang); }

  /** Speaks a line: `who` is the speaker of a story line, or SAID for the coach and the guide. Whatever spoke before stops. */
  say(who: string, text: string, o: Say): void { this.stop(); if (text) void this.run(this.turn, who, [text], o); }
  /** A sentence of the coach, the yard or the tour guide. */
  coach(text: string, o: Say) { this.say(SAID, text, o); }
  /** Sentences of the navigation, one clip after the other: the turn, then the street. A later sentence without a clip is left out. With the voice of the device switched on, it reads the whole instead, so no word is lost and the two voices never mix. An empty list is for a text that the clips cannot say in full. */
  chain(texts: string[], o: Say): void { this.stop(); if (texts.length || o.plain) void this.run(this.turn, SAID, texts, o); }

  private async run(turn: number, who: string, texts: string[], say: Say) {
    const now = () => turn === this.turn; let failed = false, done = 0, late: ReturnType<typeof setTimeout> | undefined, o = say;
    /** No clip: silence, or the voice of the device where the player has switched it on. It speaks once, and never after a clip of the same text has been heard to its end. */
    const fail = () => { clearTimeout(late); if (failed || !now()) return; failed = true; this.playing = false; if (this.el) { this.el.onended = this.el.onerror = null; this.el.pause(); } if (o.device && !done) this.p.speech.speak(o.plain ?? texts.join(' '), this.p.tag(o.lang), o.volume); };
    if (this.list === undefined) await this.ready(); if (!now()) return;
    // A language that has no clip at all (its engine was taken out of cast.json) is read by the voice of the device, or it would have no voice.
    if (this.list && !Object.keys(this.list[o.lang] ?? {}).length) o = { ...o, device: true };
    const found = texts.map(t => this.entry(who, t, o.lang)); if (!found[0] || o.device && found.some(e => !e)) return fail();
    this.playing = true; // from here on the radio is turned down and the coach waits
    if (o.device) late = setTimeout(fail, this.p.patience); // without the voice of the device there is nothing to change to: the clip starts when it is there, as long as its line is still on
    // every clip is in memory before the first one starts, so the next follows without a wait
    const all = await Promise.all(found.filter(e => !!e).map(e => this.fetch(this.url(o.lang, e![0]))));
    if (!now() || failed) { clearTimeout(late); return; } if (!all[0]) return fail();
    const rest = all.filter((a): a is string => !!a), el = this.el ??= this.p.sound(); el.volume = Math.max(0, Math.min(1, o.volume));
    const next = async () => {
      const address = rest.shift(); if (!address) { this.playing = false; this.p.hears?.(null); return; }
      el.onended = () => { done++; if (now() && !failed) void next(); }; el.onerror = fail; el.src = address;
      this.p.hears?.(address, () => el.currentTime ?? 0); try { await el.play(); clearTimeout(late); } catch { fail(); }
    };
    await next();
  }
}
