import type { Route } from '../../core/graph';
import type { Trip } from '../../game/trip';
import { useRoadNames, useUi } from '../ctx';
import { nearly } from '../format';
import { Icon, ManeuverIcon } from '../icons';
import { Btn } from '../parts';
import { mapWord } from './words';

interface Props { trip: Trip; ways: Route[]; /** the turn the map looks at */ step: number | null; onStep: (i: number | null) => void; onWay: (r: Route) => void; onOther: () => void; onEnd: () => void; onGo: () => void }

/** The running trip beside the map: next turn, time, distance, arrival, other routes and every turn that is left. */
export function TripPanel({ trip, ways, step, onStep, onWay, onOther, onEnd, onGo }: Props) {
  const { api, tr, fmt, lang, place } = useUi(), road = useRoadNames(), g = api.graph, next = trip.steps[0], w = (k: Parameters<typeof mapWord>[0], p?: Record<string, string>) => mapWord(k, lang, p);
  const what = (i: number) => { const { m } = trip.steps[i]; return `${m.kind === 'roundabout' && m.exitNo ? tr('mv_roundabout_n', { n: m.exitNo }) : tr(`mv_${m.kind}`)}${m.ref ? `, ${tr('exit_ref', { ref: m.ref })}` : ''}`; };
  const onto = (i: number) => { const { m } = trip.steps[i]; return m.kind === 'arrive' && trip.to ? place(trip.to) : g ? road(g.roadName(m.road, lang))[0] : ''; };
  return <>
    <header class="sheet-sign"><button class="sign-back" aria-label={tr('back')} data-back onClick={onGo}><Icon n="back" flip /></button><h1 dir="auto">{trip.to ? w('to', { n: place(trip.to) }) : w('title')}</h1></header>
    <div class="trip-now" aria-live="polite">
      <dl class="trip-facts"><div><dt>{w('time')}</dt><dd>{fmt.time(trip.eta)}</dd></div><div><dt>{w('left')}</dt><dd>{fmt.dist(nearly(trip.remaining))}</dd></div>{trip.at !== null && <div><dt>{w('arrive')}</dt><dd dir="ltr">{fmt.clock(trip.at * 3600)}</dd></div>}</dl>
      {next && <button class="sign trip-next" aria-pressed={step === 0} onClick={() => onStep(step === 0 ? null : 0)}><ManeuverIcon kind={next.m.kind} size={44} /><span><b>{fmt.dist(nearly(next.dist))}</b><span dir="auto">{onto(0) || what(0)}</span></span></button>}
    </div>
    <div class="sheet-body">
      <p class="hint">{trip.gates.length ? tr('tolls', { names: fmt.list([...new Set(trip.gates.map(q => q.name))]) }) : tr('no_tolls')}. {w('hint')}</p>
      {trip.free && <div class="trip-acts"><Btn ic="search" onClick={onOther}>{w('other')}</Btn><Btn ic="close" onClick={onEnd}>{w('end')}</Btn></div>}
      {ways.length > 0 && <><h2>{w('ways')}</h2><div class="routes">{ways.map((r, i) => { const d = Math.round((r.time - trip.eta) / 60); return <button key={i} class="route" onClick={() => onWay(r)}><b>{fmt.time(r.time)}</b><span>{fmt.dist(r.length)}</span><small>{d ? w(d > 0 ? 'more' : 'less', { t: fmt.time(Math.abs(d) * 60) }) : w('same')}</small><small>{r.tolls.length ? tr('tolls', { names: fmt.list(r.tolls) }) : tr('no_tolls')}</small></button>; })}</div></>}
      <h2>{w('turns')}</h2>
      <ol class="trip-steps">{trip.steps.map((s, i) => <li key={s.m.at}><button aria-pressed={step === i} onClick={() => onStep(step === i ? null : i)}><ManeuverIcon kind={s.m.kind} size={32} /><span><b>{what(i)}</b><span dir="auto">{onto(i)}</span>{s.m.toward.length > 0 && <small dir="auto">{tr('toward', { places: fmt.list(s.m.toward.slice(0, 3)) })}</small>}</span><small>{fmt.dist(nearly(s.dist))}</small></button></li>)}</ol>
    </div>
    <footer class="sheet-foot"><Btn look="go" ic="play" onClick={onGo}>{w('go')}</Btn></footer>
  </>;
}
