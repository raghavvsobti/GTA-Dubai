/** A race on the drive screen: place, time, who is near, the lamps of the start, and the list at the end. */
import '../css/race.css';
import { useEffect, useRef } from 'preact/hooks';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { clock, rw, type RW } from '../../game/race/words';
import { course } from '../../game/race/courses';
import type { RaceCard } from '../../game/race/race';
import { Shape } from './Setup';

export function RaceHud() {
  const { api, lang, fmt, hands } = useUi(), s = useStore(api.race.state), w = (k: RW, o?: Record<string, string | number>) => rw(k, lang, o); if (!s.on) return null; const setup = api.race.last(), gap = (g: NonNullable<typeof s.gap.ahead>, sign: string) => <><b dir="auto">{g.n}</b><bdi dir="ltr">{sign}{g.s.toFixed(1)}</bdi></>;
  if (s.phase === 'load') return <section class="race-load" role="status"><h1>{s.name?.[{ en: 0, ar: 1, hi: 2 }[lang]]}</h1><p>{w(setup && course(setup.course)?.sand ? 'loading_sand' : 'loading')}</p><i aria-hidden="true" /></section>;
  if (s.card) return <End card={s.card} />; if (s.phase === 'done') return <p class="race-big" role="status">{w('finish')}</p>;
  return <div class={`race-hud ${hands === 'touch' ? 'race-touch' : ''}`}>
    <section class="race-top" aria-label={w('pos')}><p class="race-place"><b>{fmt.num(s.place)}</b><small>/ {fmt.num(s.of)}</small></p><div><p class="race-time" dir="ltr">{clock(s.t)}{s.ghost !== null && <em data-good={s.ghost <= 0} title={w('ghost')}>{s.ghost > 0 ? '+' : '−'}{Math.abs(s.ghost).toFixed(1)}</em>}</p><p class="race-lap">{s.laps > 1 ? s.lap === s.laps ? w('last_lap') : <>{w('lap')} <bdi dir="ltr">{fmt.num(s.lap)} / {fmt.num(s.laps)}</bdi></> : <>{w('left')} {w('km', { n: fmt.num(s.left, 1) })}</>}</p></div>
      {setup && <Shape id={setup.course} size={64} dots={s.dots} hues={s.hues} />}</section>
    <ul class="race-gaps">{s.gap.ahead && <li aria-label={w('ahead')}><span class="race-up"><Icon n="down" size={16} /></span>{gap(s.gap.ahead, '+')}</li>}{s.gap.behind && <li aria-label={w('behind')}><Icon n="down" size={16} />{gap(s.gap.behind, '−')}</li>}</ul>
    {s.lamps > 0 && <div class="race-lamps" role="status" aria-label={s.lamps === 4 ? w('go') : fmt.num(4 - s.lamps)}>{[1, 2, 3].map(n => <i key={n} data-on={s.lamps === 4 ? 'go' : n <= s.lamps ? 'red' : ''} />)}<b>{s.lamps === 4 ? w('go') : fmt.num(4 - s.lamps)}</b></div>}
    {s.wrong ? <p class="race-warn" role="alert">{w('wrong')}</p> : s.back > 0 ? <p class="race-warn" role="alert">{w('back_in', { n: fmt.num(s.back) })}</p> : s.draft ? <p class="race-draft" role="status">{w('draft')}</p> : null}
    {s.phase === 'run' && <button type="button" class="tool race-reset" aria-label={w('reset')} title={w('reset')} onClick={e => { api.race.reset(); e.currentTarget.blur(); }}><Icon n="reset" /></button>}
  </div>;
}
function End({ card: c }: { card: RaceCard }) {
  const { api, lang, fmt, tx } = useUi(), w = (k: RW, o?: Record<string, string | number>) => rw(k, lang, o), go = useRef<HTMLButtonElement>(null), first = c.rows[0].t; useEffect(() => { const id = setTimeout(() => go.current?.focus({ preventScroll: true }), 120); return () => clearTimeout(id); }, []);
  // The game owns the keys while driving, so the card listens first: Enter for the marked button, 1 to 3 for each.
  useEffect(() => { const f = (e: KeyboardEvent) => { const n = /^(?:Digit|Numpad)([1-3])$/.exec(e.code)?.[1], cur = document.activeElement as HTMLElement | null, ok = e.key === 'Enter' || e.code === 'Space'; if (!n && !ok || e.repeat) return; e.preventDefault(); e.stopImmediatePropagation(); if (n === '1') api.race.again(); else if (n === '2') api.race.leave(); else if (n === '3') api.race.watch(); else (cur?.closest('.race-end button') as HTMLElement ?? go.current)?.click(); }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true); }, []);
  return <section class="race-end" role="dialog" aria-modal="true" aria-label={w('finish')}><header><h1>{c.place === 1 && c.of > 1 ? w('won') : c.medal ? w('podium') : w('place', { n: fmt.num(c.place) })}</h1><p class="race-time" dir="ltr">{clock(c.t)}</p></header>
    {(c.medal > 0 || c.record || c.pay > 0) && <p class="race-got">{c.medal > 0 && <em data-m={c.medal}>{w(`m${c.medal}` as RW)}</em>}{c.record && <b>{w('record')}</b>}{c.pay > 0 && <b>{w('pay', { n: fmt.num(c.pay) })}{c.daily ? `, ${w('daily')}` : ''}</b>}</p>}{c.cheated && <p class="race-hint">{w('cheat')}</p>}{!c.record && c.was !== null && <p class="race-hint">{w('best')} <bdi dir="ltr">{clock(c.was)}</bdi></p>}
    {!!c.sectors?.length && <p class="race-hint">{w('sector_times')} <bdi dir="ltr">{c.sectors.map(clock).join(' · ')}</bdi></p>}
    <ol>{c.rows.map((r, i) => { const car = api.cars.find(q => q.id === r.car); return <li key={i} data-you={r.you} data-m={i < 3 ? 3 - i : 0}><span>{fmt.num(i + 1)}</span><i style={{ background: r.hue || 'var(--amber)' }} /><b dir="auto">{r.name}</b><small dir="auto">{car ? tx(car.name) : ''}</small><bdi dir="ltr">{i ? `+${(r.t - first).toFixed(1)}` : clock(r.t)}</bdi></li>; })}</ol>
    <footer><button type="button" class="btn btn-go" ref={go} onClick={() => api.race.again()}>{w('again')}</button><button type="button" class="btn btn-plain" data-back onClick={() => api.race.leave()}>{w('setup')}</button><button type="button" class="btn btn-plain" onClick={() => api.race.watch()}>{w('watch')}</button></footer></section>;
}
