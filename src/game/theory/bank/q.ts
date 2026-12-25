import type { Question, Topic } from '../engine';
import type { Pic } from '../pictures';
import type { Source } from '../sources';

/** One line per language: question|right answer|wrong answers|reason. */
export function q(id: string, topic: Topic, ref: Source | (string & {}), en: string, ar: string, hi: string, pic?: Pic): Question {
  const [e, a, h] = [en, ar, hi].map(s => s.split('|').map(x => x.trim())), n = e.length - 1; if (a.length !== n + 1 || h.length !== n + 1) throw new Error(`${id}: the languages do not have the same parts`);
  const at = (i: number) => ({ en: e[i], ar: a[i], hi: h[i] }); return { id, topic, ref, pic, ask: at(0), options: Array.from({ length: n - 1 }, (_, i) => at(i + 1)), why: at(n) };
}
