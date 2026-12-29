import { shared } from '../core/packs';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { nameIn, type Sight } from '../game/sights';
import { signs } from '../game/theory/bank/signs';
import type { SignId } from '../game/theory/pictures';
import { photoOf } from './art';
import { useStore, useUi } from './ctx';
import { usePlay } from './play/use';
import { Sign } from './signs/Sign';
import { useBeatArt } from './story';
import { useStill } from './story/parts';
import { say } from './story/words';

/** Signs of the theory test whose sentence stands alone, with the reason below it. Text and source are those of the question. */
const SIGNS = signs.flatMap(q => q.pic?.t === 'sign' ? [{ id: q.pic.id as SignId, n: q.pic.n, name: q.options[0], why: q.why }] : []);
/** Places for the first start, before the list of the game is there. The file is small and the game asks for it anyway. */
let early: Promise<Sight[]> | null = null;
const readEarly = () => early ??= shared('./world/sights.json').then(r => r.json()).then((f: { places: Sight[] }) => f.places).catch(() => []);
/** Where the round stands. It goes on from there, so two waits show different cards. */
let turn = Math.floor(Math.random() * 1e4);
export type Kind = 'story' | 'sign' | 'place';
/** The story once, then signs and places in turn. */
export const kindAt = (n: number, story: boolean): Kind => story && !n ? 'story' : n % 2 ? 'sign' : 'place';

/** Something to read while the city loads: the next part of the story, a road sign with its meaning, a place with its name. A new card every 5 seconds, with less motion it stays. */
export function Wait() {
  const { api, lang } = useUi(), { w } = usePlay(), still = useStill(), art = useBeatArt(), v = useStore(api.story.view), name = useStore(api.profile).name, known = useStore(api.sights.list), [list, setList] = useState(known), [n, setN] = useState(0), [on, setOn] = useState(false), from = useMemo(() => turn, []);
  // A wait shorter than this shows no card: it would only flash.
  useEffect(() => { const id = setTimeout(() => setOn(true), 700); return () => clearTimeout(id); }, []);
  useEffect(() => { if (known.length) setList(known); else void readEarly().then(l => { if (l.length) setList(l); }); }, [known]);
  useEffect(() => { if (!on || still) return; const id = setInterval(() => { turn++; setN(x => x + 1); }, 5000); return () => clearInterval(id); }, [on, still]);
  const b = v.beat, next = b && !('ahead' in b && b.ahead) ? b : null; let kind = kindAt(n, !!next && !v.visit); const k = from + n; if (kind === 'place' && !list.length) kind = 'sign'; if (!on) return null;
  // 37 and 5 share no factor with the lengths of the lists, so every card comes once before one comes again.
  const s = SIGNS[k * 5 % SIGNS.length], p = list.length ? list[k * 37 % list.length] : null, card = (key: string, pic: ComponentChildren, label: string, title: string, text?: string) => <section class="wait" key={key}>{pic}<div><small>{label}</small><h2 dir="auto">{title}</h2>{text && <p dir="auto">{text}</p>}</div></section>;
  if (kind === 'story' && next) return card(next.id, <img src={art(next).art} alt="" />, w('wait_next'), say(next.goal, lang, name));
  if (kind === 'place' && p) return card('p' + p.n, <img src={photoOf(p.n)} alt="" />, w('wait_place'), nameIn(p, lang), p.look[lang === 'ar' ? 1 : lang === 'hi' ? 2 : 0] ?? p.look[0]);
  return card('s' + s.id, <span class="wait-sign"><Sign id={s.id} n={s.n} /></span>, w('wait_sign'), s.name[lang], s.why[lang]);
}
