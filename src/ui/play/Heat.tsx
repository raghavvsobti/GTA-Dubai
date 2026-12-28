/** The police on the drive screen: five small lamps on the small map, a ring for the cool down, and one short card at the end of a chase. */
import '../css/police.css';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PoliceView } from '../../game/police/types';
import { officerLine, pol, whyText } from '../../game/police/words';
import { onFrame, useHud, useUi } from '../ctx';

/** Like useHud, for what the police shows. */
export function usePolice<T extends string | number | boolean>(pick: (v: PoliceView) => T): T {
  const { api } = useUi(), cur = useRef(pick); cur.current = pick; const [v, set] = useState(() => pick(api.police)), last = useRef(v);
  useEffect(() => onFrame(() => { const n = cur.current(api.police); if (n !== last.current) { last.current = n; set(() => n); } }), [api]); return v;
}
const R = 7, ROUND = 2 * Math.PI * R;

/** Five lamps like the bar on a roof. Lit and changing sides while they chase you, going on and off while they search. Nothing at all without heat. */
export function Heat() {
  const { lang, fmt } = useUi(), state = usePolice(v => v.state), level = usePolice(v => v.level), cool = usePolice(v => v.state === 'search' ? Math.round(v.cool * 100) : 0), on = state === 'called' || state === 'chase' || state === 'search';
  if (!on || state !== 'called' && !level) return null;
  return <div class={`heat heat-${state}`} dir="ltr" role="status" aria-label={state === 'called' ? pol('called', lang) : pol('level', lang, { n: fmt.num(level) })}>
    <span class="heat-lamps" aria-hidden="true">{[1, 2, 3, 4, 5].map(i => <i key={i} class={i <= level ? 'heat-on' : ''} />)}</span>
    {state === 'search' && <svg class="heat-ring" viewBox="0 0 18 18" width="18" height="18" role="img" aria-label={pol('search', lang, { p: Math.round(cool / 10) * 10 })}><circle cx="9" cy="9" r={R} /><circle class="heat-cool" cx="9" cy="9" r={R} stroke-dasharray={`${ROUND * cool / 100} ${ROUND}`} transform="rotate(-90 9 9)" /></svg>}
  </div>;
}

interface Card { state: 'caught' | 'lost'; line: string; why: string; fine: number; t: number; m: number; best: number; record: boolean }
/** Caught: what the officer says, and the fine. Got away: how long and how far. Gone after a few seconds. */
export function PoliceCard() {
  const { api, lang, fmt, tr } = useUi(), state = usePolice(v => v.state), foot = useHud(h => !!h.foot?.on), [card, set] = useState<Card | null>(null), best = useRef(0);
  useEffect(() => {
    const v = api.police, c = v.chase; if (state === 'chase') best.current = c.best;
    if (state === 'caught') { const n = performance.now(); set({ state, line: officerLine(v, lang, n / 7 + c.t * 3, foot), why: v.why, fine: v.fine, t: c.t, m: c.m, best: c.best, record: false }); return; }
    if (state === 'lost' && c.t > 0) { set({ state, line: '', why: '', fine: 0, t: c.t, m: c.m, best: Math.max(c.best, c.t), record: c.t > best.current + .5 && best.current > 0 }); const id = setTimeout(() => set(null), 5000); return () => clearTimeout(id); }
    // the card of a chase that is over stays its time, a new chase takes it away
    if (state !== 'none') { set(null); return; } const id = setTimeout(() => set(null), 1500); return () => clearTimeout(id);
  }, [state]);
  if (!card) return null; const time = fmt.timer(card.t), way = card.m < 1000 ? tr('u_m', { n: fmt.num(Math.round(card.m / 10) * 10) }) : tr('u_km', { n: fmt.num(card.m / 1000, 1) });
  return card.state === 'caught' ? <section class="heat-card heat-caught" role="status"><p dir="auto">{card.line}</p><footer><b>{pol('fine', lang)} <span>{pol('aed', lang, { n: fmt.num(card.fine) })}</span></b>{whyText(card.why, lang) && <small>{whyText(card.why, lang)}</small>}</footer></section>
    : <section class="heat-card heat-lost" role="status"><b class="heat-title">{pol('lost', lang)}</b><footer><span><small>{pol('time', lang)}</small> <b dir="ltr">{time}</b></span><span><small>{pol('way', lang)}</small> <b>{way}</b></span>{card.record ? <span class="heat-record">{pol('record', lang)}</span> : <span><small>{pol('best', lang)}</small> <b dir="ltr">{fmt.timer(card.best)}</b></span>}</footer></section>;
}
