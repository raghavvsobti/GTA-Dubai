import '../css/fun.css';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { FunItem, FunJob, FunState } from '../../game/fun/fun';
import { fw, three } from '../../game/fun/words';
import { MARK_COLOUR, drawIcon, type MarkKind } from '../../render/funMarks';
import { photoOf } from '../art';
import { useHud, useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { CaperHud } from './CaperHud';

/** The round sign of a kind, the same as in the street. */
export function Kind({ k, size = 28 }: { k: MarkKind; size?: number }) {
  const el = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = el.current!, g = c.getContext('2d')!; c.width = c.height = 100; g.beginPath(); g.arc(50, 50, 50, 0, 7); g.fillStyle = MARK_COLOUR[k]; g.fill(); drawIcon(g, k); }, [k]);
  return <canvas ref={el} class="fun-kind" style={{ '--size': `${size}px` }} aria-hidden="true" />;
}

/** Things to do in Explore Dubai on the drive screen: what is near, the job that is on, its pay and a new stamp. */
export function FunHud() {
  const { api } = useUi(), s = useStore(api.fun.state);
  return <>
    <CaperHud />
    {(s.on || s.stamp) && <div class="fun">{s.job ? <JobCard j={s.job} /> : s.result ? <Result r={s.result} /> : s.near.length > 0 && <Near list={s.near} />}</div>}
    {s.stamp && <Stamp s={s.stamp} />}
    {s.moment && !s.stamp && <Card m={s.moment} />}
  </>;
}

const far = (m: number, num: (n: number, d?: number) => string, tr: (k: 'u_m' | 'u_km', p: { n: string }) => string) => m < 1000 ? tr('u_m', { n: num(m) }) : tr('u_km', { n: num(m / 1000, 1) });

function Near({ list }: { list: FunItem[] }) {
  const { api, tr, fmt, lang } = useUi(), moving = useHud(h => Math.abs(h.speed) > 8), own = useHud(h => !!h.nav), [open, set] = useState<boolean | null>(null), shown = open ?? false;
  // A press on the button holds until the car starts to roll: then the list is out of the way again.
  useEffect(() => { if (moving) set(null); }, [moving]);
  return <section class={`fun-near ${shown ? 'fun-open' : ''} ${own && !shown ? 'fun-calm' : ''}`} aria-label={fw('goal', lang)}>
    <button type="button" class="fun-tab" aria-expanded={shown} onClick={e => { set(!shown); e.currentTarget.blur(); }}><Kind k={list[0].kind} size={24} /><span><b>{fw('goal', lang)}</b><small>{list[0].title}</small></span><span class="fun-dist">{far(list[0].dist, fmt.num, tr)}</span></button>
    {shown && <ul>{list.map(i => <li key={i.id}><button type="button" onClick={e => { api.fun.start(i.id); set(null); e.currentTarget.blur(); }}><Kind k={i.kind} /><span><b dir="auto">{i.title}</b><small>{far(i.dist, fmt.num, tr)}{i.pay > 0 && ` · ${fw('up_to', lang, { n: fmt.num(i.done ? Math.round(i.pay / 4) : i.pay) })}`}{i.done && ` · ${fw('done_tag', lang)}`}{i.lucky && ` · ${fw('double', lang)}`}</small></span></button></li>)}
      <li><button type="button" class="fun-book" onClick={() => { api.pause(); window.dispatchEvent(new CustomEvent('dd-book')); }}><Icon n="star" size={20} /><span><b>{fw('book', lang)}</b></span></button></li></ul>}
  </section>;
}

function JobCard({ j }: { j: FunJob }) {
  const { api, tr, fmt, lang } = useUi(), [shake, set] = useState(0), was = useRef(j.jolts);
  useEffect(() => { if (j.jolts > was.current) set(n => n + 1); was.current = j.jolts; }, [j.jolts]);
  return <section class="fun-job" role="status">
    <header><Kind k={j.kind} /><b dir="auto">{j.title}</b></header>
    <p dir="auto">{j.text}</p>
    <div class="fun-line">
      <span class="fun-arrow" style={{ '--turn': `${j.turn}deg` }} aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 3l8 17-8-4-8 4z" fill="currentColor" /></svg></span><span class="fun-dist">{far(j.dist, fmt.num, tr)}</span>
      {j.cup !== null && <span class="fun-cup" role="meter" aria-label={fw('cup', lang)} aria-valuenow={j.cup} aria-valuemin={0} aria-valuemax={100}><i key={shake} class={shake ? 'fun-slosh' : ''}><i style={{ height: `${j.cup}%` }} /></i><b>{fmt.num(j.cup)}%</b></span>}
      {j.stars !== null && <span class="fun-stars" key={shake} aria-label={fw('r_fare', lang, { n: j.stars })}>{'★'.repeat(j.stars)}<i>{'★'.repeat(5 - j.stars)}</i></span>}
      <button type="button" class="fun-leave" onClick={e => { e.currentTarget.blur(); api.fun.leave(); }}>{fw('leave', lang)}</button>
    </div>
  </section>;
}

function Result({ r }: { r: NonNullable<FunState['result']> }) {
  const { api, fmt, lang } = useUi();
  const care = r.stars !== undefined ? fw('r_fare', lang, { n: r.stars }) : r.cup !== undefined ? fw('r_cup', lang, { n: r.cup }) : r.kind === 'park' ? fw(r.straight ? 'r_straight' : 'r_park', lang) : fw(r.jolts ? 'r_parcel' : 'r_smooth', lang);
  return <section class="fun-result" role="status">
    <header><Kind k={r.kind} /><b>{fw('done', lang)}</b></header>
    <p dir="auto">{r.title}</p>
    {r.stars !== undefined && <p class="fun-stars fun-big" aria-hidden="true">{'★'.repeat(r.stars)}<i>{'★'.repeat(5 - r.stars)}</i></p>}
    <p class="fun-pay">{fw('earned', lang, { n: fmt.num(r.pay) })}</p>
    <p class="fun-care">{care}{r.again && ` · ${fw('again', lang)}`}</p>
    <button type="button" class="fun-leave" onClick={() => api.fun.dismiss()}>{fw('ok', lang)}</button>
  </section>;
}

/** A short moment on the screen: a district explored, or something nice that happens. A press puts it away. */
function Card({ m }: { m: NonNullable<FunState['moment']> }) {
  const { api } = useUi();
  return <button type="button" class={`fun-moment fun-${m.kind}`} key={m.title} aria-live="polite" onClick={() => api.fun.dismiss()}>
    {m.picture !== undefined && <img src={photoOf(m.picture)} alt="" />}<span><b dir="auto">{m.title}</b><small dir="auto">{m.line}</small></span>
  </button>;
}

/** The stamp comes down on the page. */
function Stamp({ s }: { s: NonNullable<FunState['stamp']> }) {
  const { api, lang, fmt } = useUi();
  return <button type="button" class="fun-stamp" key={s.n} onClick={() => api.fun.dismiss()}>
    <span class="fun-ink"><small>{fw('new_stamp', lang)}</small><b>{fmt.num(s.n)}</b><span dir="auto">{s.name}</span><small>DUBAI</small></span>
    <em>{fw('stamps', lang, { k: fmt.num(s.count), n: fmt.num(s.of) })}</em>
    {s.reward && <strong>{fw('unlocked', lang, { r: three(s.reward.name, lang) })}</strong>}
  </button>;
}
