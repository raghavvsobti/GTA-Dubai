/** The voice of the device. It reads only texts that are made at run time, such as a turn with a street name. A line of the story never goes to it. */

/** The part of a browser voice that the choice needs. */
export interface DeviceVoice { name: string; lang: string; localService?: boolean; default?: boolean }
/** Words in the name of a voice that mark the natural ones, best first. */
const BETTER = [/natural/i, /neural/i, /enhanced/i, /premium/i, /google/i, /siri/i];

/** The best voice of the device for a language tag such as "ar-SA": a natural one if there is any, then the default of the device, then one that works without a connection. */
export function bestVoice<V extends DeviceVoice>(voices: readonly V[], tag: string): V | null {
  const norm = (s: string) => s.replace('_', '-').toLowerCase(), want = norm(tag), all = voices.filter(v => norm(v.lang).slice(0, 2) === want.slice(0, 2)); if (!all.length) return null;
  const score = (v: V) => { const i = BETTER.findIndex(r => r.test(v.name)); return (i < 0 ? BETTER.length : i) * 8 + (v.default ? 0 : 4) + (v.localService ? 0 : 2) + (norm(v.lang) === want ? 0 : 1); };
  return all.reduce((a, b) => score(b) < score(a) ? b : a);
}

export interface Speech { speak(text: string, tag: string, volume: number): void; stop(): void; readonly speaking: boolean }
/** Speech of the browser, or one that does nothing where the browser has none. */
export function deviceSpeech(): Speech {
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return { speak() {}, stop() {}, speaking: false };
  return {
    speak(text, tag, volume) { const u = new SpeechSynthesisUtterance(text), v = bestVoice(speechSynthesis.getVoices(), tag); u.lang = tag; if (v) u.voice = v; u.rate = .95; u.pitch = 1; u.volume = Math.max(0, Math.min(1, volume)); speechSynthesis.speak(u); },
    stop() { speechSynthesis.cancel(); },
    get speaking() { return speechSynthesis.speaking || speechSynthesis.pending; },
  };
}
