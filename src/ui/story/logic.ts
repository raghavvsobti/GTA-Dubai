import type { Beat, Chapter, Line, Script, StoryState, StoryView, TestScore, Who } from '../../game/story/types';
import type { Word } from './words';

/** One message, spoken or written. */
export type Said = Pick<Line, 'who' | 'text' | 'photo'>;
export interface Part { beat: Beat; day: number; lines: Said[]; /** plays now */ live: boolean }
export interface Thread { who: Who; parts: Part[]; /** waits for the player */ unread: boolean }

/** Index of the waiting beat. After the last beat it is the length of the script. */
export const pos = (script: Script, s: StoryState | null) => { const i = s ? script.beats.findIndex(b => b.id === s.beat) : -1; return i < 0 ? script.beats.length : i; };

/** Everything that was said in a beat. picked = the option the player chose. */
export function saidIn(b: Beat, picked?: string): Said[] {
  if (b.t === 'choice') { const o = b.options.find(x => x.id === picked); return [{ who: b.from, text: b.ask }, ...o ? [{ who: 'hero' as Who, text: o.text }, ...o.reply ?? []] : []]; }
  return 'lines' in b && b.lines ? b.lines : [];
}

/** What the running chat or choice shows, what comes next and what the player does. */
export interface Live { shown: Said[]; next: Said | null; /** the player has to pick */ asks: boolean; over: boolean }
/** picked = the answer the player gave in an evening out, which the story does not keep. */
export function live(view: StoryView & { picked?: string }): Live | null {
  const { beat: b, line, state } = view; if (!b || !state && !view.visit) return null;
  if (b.t === 'chat') { if (line < 0) return null; const n = Math.min(line + 1, b.lines.length); return { shown: b.lines.slice(0, n), next: b.lines[n] ?? null, asks: false, over: n >= b.lines.length }; }
  if (b.t !== 'choice') return null;
  // A choice from a saved game that stopped before its answer is open again.
  const all = saidIn(b, line >= 0 ? view.visit ? view.picked : state!.choices[b.id] : undefined); if (all.length < 2) return { shown: all, next: null, asks: true, over: false };
  const n = Math.min(line + 3, all.length); return { shown: all.slice(0, n), next: all[n] ?? null, asks: false, over: n >= all.length };
}

/** Chats by person, the newest first. A chat that waits unopened counts as unread and shows no text. */
export function threads(script: Script, view: StoryView): Thread[] {
  const s = view.state; if (view.visit) { const b = view.beat, l = live(view); return b?.t === 'chat' || b?.t === 'choice' ? [{ who: b.from, parts: l ? [{ beat: b, day: b.day, lines: l.shown, live: true }] : [], unread: !l }] : []; }
  if (!s) return []; const by = new Map<Who, Thread>(), at = pos(script, s);
  script.beats.forEach((b, i) => {
    if (b.t !== 'chat' && b.t !== 'choice' || i > at) return; const now = i === at, l = now ? live(view) : null, closed = now && (!l || s.unread.includes(b.id)); if (!now && !s.done[b.id]) return;
    const t = by.get(b.from) ?? { who: b.from, parts: [], unread: false }; by.delete(b.from); by.set(b.from, t);
    if (closed || s.unread.includes(b.id)) t.unread = true; if (!closed) t.parts.push({ beat: b, day: b.day, lines: now ? l!.shown : saidIn(b, s.choices[b.id]), live: now });
  });
  return [...by.values()].reverse();
}
/** Calls with their lines, the newest first. waiting = the person wants to talk now. */
export const calls = (script: Script, view: StoryView) => { const s = view.state, at = pos(script, s); return script.beats.flatMap((b, i) => b.t === 'call' && s && (i === at || s.done[b.id]) ? [{ beat: b, waiting: i === at }] : []).reverse(); };

export const DOCS = ['contract', 'visa', 'eid', 'learner', 'licence'] as const;
export type Doc = typeof DOCS[number];
/** The wallet: every document of the story and the day it came. */
export const wallet = (script: Script, s: StoryState | null) => { const at = pos(script, s); return DOCS.map(id => { const i = script.beats.findIndex(b => b.gives === id); return { id, day: i >= 0 && i < at ? script.beats[i].day : null }; }); };

export type Status = 'done' | 'now' | 'later';
/** One stop on a way. A way is a list of stops that the story passes one after the other. */
export interface Stop<K extends string = string> { id: K; status: Status; day: number | null }
/** The story is one line, so a stop is done when the story is past its last beat. A stop without a beat follows the stop after it. */
function way<K extends string>(script: Script, s: StoryState | null, ids: readonly K[], match: Record<K, (b: Beat) => boolean>): Stop<K>[] {
  const at = pos(script, s), ends: number[] = [], starts: number[] = [];
  for (let k = ids.length - 1; k >= 0; k--) { const hit = script.beats.flatMap((b, i) => match[ids[k]](b) ? [i] : []); starts[k] = hit[0] ?? starts[k + 1] ?? script.beats.length; ends[k] = hit.at(-1) ?? starts[k] - 1; }
  let open = at >= Math.min(...starts);
  return ids.map((id, k) => { const done = open && ends[k] < at, now = open && !done; if (now) open = false; return { id, status: done ? 'done' : now ? 'now' : 'later', day: done ? script.beats[ends[k]]?.day ?? null : null }; });
}
export const STEPS = ['file', 'eye', 'lectures', 'theory', 'yard', 'road', 'licence'] as const;
export type StepId = typeof STEPS[number];
export interface Step extends Stop<StepId> { test: TestScore | null }
/** Theory, yard, road and licence come from the kind of beat, the first three from the start of the beat id. */
const MATCH: Record<StepId, (b: Beat) => boolean> = {
  file: b => /^file/.test(b.id), eye: b => /^eye/.test(b.id), lectures: b => /^lecture/.test(b.id),
  theory: b => b.t === 'theory' && b.kind === 'test', yard: b => b.t === 'yard' && b.test, road: b => b.t === 'drive' && !!b.exam, licence: b => b.gives === 'licence',
};
/** The way to the licence. */
export const steps = (script: Script, s: StoryState | null): Step[] => way(script, s, STEPS, MATCH).map(x => ({ ...x, test: s && (x.id === 'theory' || x.id === 'yard' || x.id === 'road') && s.tests[x.id].tries ? s.tests[x.id] : null }));

export const PAPERS = ['contract', 'medical', 'result', 'prints', 'visa', 'eid'] as const;
export type Paper = typeof PAPERS[number];
const roomOf = (b: Beat) => 'room' in b ? b.room : undefined, isResult = (b: Beat) => /^(medical|fitness|test)-?result|^result-(medical|fitness)|^(medical|fitness)-ok/.test(b.id);
/** Contract, visa and card come with the beat that hands them over. The others play in their rooms. */
const PAPER: Record<Paper, (b: Beat) => boolean> = {
  contract: b => b.gives === 'contract', medical: b => !isResult(b) && (/^medical/.test(b.id) || ['medical-hall', 'blood-room', 'xray-room'].includes(roomOf(b) ?? '')), result: isResult,
  prints: b => /^(biometric|finger)/.test(b.id), visa: b => b.gives === 'visa', eid: b => b.gives === 'eid',
};
/** The way from the job offer to the Emirates ID. */
export const papers = (script: Script, s: StoryState | null) => way(script, s, PAPERS.filter(p => p !== 'result' || script.beats.some(isResult)), PAPER);
export function chapters(script: Script, s: StoryState | null): { chapter: Chapter; status: Status }[] {
  const at = pos(script, s), now = script.beats[at]?.chapter;
  return script.chapters.map(c => ({ chapter: c, status: c.id === now ? 'now' : script.beats.some((b, i) => b.chapter === c.id && i < at) ? 'done' : 'later' }));
}

/** The word on the one button for a waiting beat. */
export const verb = (b: Beat, failed = false): Word => failed ? 'again' : b.t === 'theory' ? b.kind === 'test' ? 'go_theory' : 'go_practice' : b.t === 'yard' ? b.test ? 'go_yardtest' : 'go_yard' : b.t === 'drive' && b.exam ? 'go_exam' : `go_${b.t}`;
/** Milliseconds before the next message: time to read the last one plus time to write the next one. */
export const pause = (last: string, next: string) => Math.max(500, Math.min(3200, last.length * 32)) + Math.max(600, Math.min(2200, next.length * 22));
/** Cuts a text into words. Letters of one word stay together, because Arabic and Hindi letters join. */
export const pieces = (s: string) => s.match(/\S+\s*/g) ?? [];
