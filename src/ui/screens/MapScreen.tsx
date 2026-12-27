import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Mode, PlacePoint } from '../../game/api';
import { gapOf } from '../../game/shops';
import type { Route, RouteOptions } from '../../core/graph';
import { useSize, useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { COVERAGE_MARK, MapView } from '../map/MapView';
import { useCoverage } from '../map/coverage';
import type { Pin } from '../map/view';
import { Btn, Credit, Empty, Seg } from '../parts';
import { Briefing } from './Briefing';
import { fw } from '../../game/fun/words';

type Slot = 'from' | 'to' | 'stop';
const TRIP_MODES = ['navigate', 'memory', 'assessment'] as const;
const samePlace = (a: PlacePoint, b: PlacePoint) => a.x === b.x && a.y === b.y;

export const usePlaceName = () => useUi().place;

function PlaceList({ items, far, onPick, onRemove }: { items: PlacePoint[]; /** shows how far a shop is */ far?: boolean; onPick: (p: PlacePoint) => void; onRemove?: (p: PlacePoint) => void }) {
  const name = usePlaceName(), { tr, area, fmt } = useUi();
  return <ul class="places">{items.map(p => <li key={`${p.x},${p.y},${p.name}`}><button class="place" onClick={() => onPick(p)}><Icon n="pin" size={20} /><span><b>{name(p)}</b>{p.district && <small>{area(p.district)}{far && gapOf(p) !== undefined && ` · ${fmt.dist(gapOf(p)!)}`}</small>}</span></button>{onRemove && <button class="tool" aria-label={tr('remove')} onClick={() => onRemove(p)}><Icon n="close" size={18} /></button>}</li>)}</ul>;
}

/** What the map knows, district by district, and how it was checked. */
function Coverage() {
  const { tr, fmt } = useUi(), name = usePlaceName(), districts = useCoverage();
  const checked = districts.filter(d => d.status === 'verified' || d.status === 'partial').length;
  if (!districts.length) return <Empty ic="layers">{tr('cov_none')}</Empty>;
  return <div class="coverage"><h2>{tr('coverage')}</h2><p>{checked ? tr('cov_some', { n: checked }) : tr('cov_all')}</p><p class="hint">{tr('cov_intro')}</p>
    <ul class="legend">{(['unverified', 'partial', 'verified'] as const).map(s => <li key={s}><i class="mark">{COVERAGE_MARK[s]}</i>{tr(`cov_${s}`)}</li>)}</ul>
    <ul class="cov-list">{districts.slice(0, 40).map(d => { const pct = (v?: number) => fmt.num(d.km_main ? (v ?? 0) / d.km_main * 100 : 0); return <li key={d.d + d.x}><b>{name({ name: d.d, ar: d.ar, x: 0, y: 0, kind: '' })}</b><span>{fmt.dist(d.km * 1000)}</span><small>{tr('cov_lanes', { n: pct(d.km_lanes) })}</small><small>{tr('cov_speed', { n: pct(d.km_speed) })}</small></li>; })}</ul></div>;
}

export function MapScreen() {
  const { api, tr, tx, area, fmt, back, tab, toast, open, lang } = useUi(), profile = useStore(api.profile), name = usePlaceName();
  const [from, setFrom] = useState<PlacePoint | null>(null), [to, setTo] = useState<PlacePoint | null>(null), [via, setVia] = useState<PlacePoint[]>([]), [picked, setPicked] = useState<PlacePoint | null>(null);
  const [slot, setSlot] = useState<Slot>('to'), [q, setQ] = useState(''), [list, setList] = useState<'recent' | 'saved'>('recent'), [opt, setOpt] = useState<RouteOptions>({});
  const [routes, setRoutes] = useState<Route[] | null>(null), [sel, setSel] = useState(0), [mode, setMode] = useState<Mode>('navigate'), [cover, setCover] = useState(false), [naming, setNaming] = useState<string | null>(null), [brief, setBrief] = useState(false), [busy, setBusy] = useState(false);
  const [box, size] = useSize<HTMLElement>(), tall = size.w < 700;

  useEffect(() => {
    setRoutes(null); setSel(0); if (!to) return; setBusy(true);
    // Lets the panel paint before the search runs.
    const id = setTimeout(() => { setRoutes(api.plan(from, to, via, opt)); setBusy(false); }, 30); return () => clearTimeout(id);
  }, [from, to, via, opt]);

  const results = useMemo(() => q.trim().length > 1 ? api.search(q.trim(), 12) : [], [q]);
  const place = (p: PlacePoint, s: Slot) => { setPicked(null); setQ(''); if (s === 'from') setFrom(p); else if (s === 'to') setTo(p); else setVia([...via, p]); setSlot('to'); };
  const route = routes?.[sel], car = { x: api.hud.x, y: api.hud.y };
  const lines = useMemo(() => (routes ?? []).map((r, i) => ({ line: r.line, main: i === sel })), [routes, sel]);
  const todo = useMemo(() => api.fun.pins(), []), near = picked && todo.map(p => ({ p, d: Math.hypot(p.x - picked.x, p.y - picked.y) })).filter(q => q.d < 150).sort((a, b) => a.d - b.d)[0]?.p;
  const pins = useMemo<Pin[]>(() => [
    ...todo.map((p): Pin => ({ x: p.x, y: p.y, kind: 'job', text: p.kind })),
    from ? { ...from, kind: 'from' } : { ...car, kind: 'car', heading: api.hud.heading }, ...via.map((p, i): Pin => ({ ...p, kind: 'stop', text: String(i + 1) })), ...(to ? [{ ...to, kind: 'to' } as Pin] : []), ...(picked ? [{ ...picked, kind: 'place', active: true } as Pin] : []),
  ], [from, to, via, picked]);
  const focus = route ? route.line : picked ? [picked.x, picked.y] : to ? [to.x, to.y] : [car.x - 5000, car.y - 3500, car.x + 5000, car.y + 3500];
  const focusKey = route ? `r${sel}${route.length}` : to ? `t${to.x}` : 'car';
  const inset = tall ? { l: 30, r: 30, t: 80, b: size.h * .56 } : { l: Math.min(430, size.w * .45), r: 80, t: 60, b: 50 };
  const start = () => void api.start({ mode, from, to: to!, route });

  if (brief && route && to) return <Briefing preview={api.previewTrip(from, to, route, mode)} onBack={() => setBrief(false)} onStart={start} />;

  const point = (label: string, p: PlacePoint | null, s: Slot, clear?: () => void) => <div class="stop-row"><button class="stop" aria-pressed={slot === s && !p} onClick={() => { setSlot(s); if (s === 'to') setTo(null); }}><small>{label}</small><b>{p ? name(p) : tr('my_position')}</b></button>{clear && p && <button class="tool" aria-label={tr('remove')} onClick={clear}><Icon n="close" size={18} /></button>}</div>;

  return <main class="map-screen" ref={box}>
    <MapView label={tr('map')} routes={lines} pins={pins} coverage={cover} focus={focus} focusKey={focusKey} inset={inset} onTap={(x, y) => { setPicked(api.describe(x, y)); setCover(false); }} locate={() => [car.x - 900, car.y - 600, car.x + 900, car.y + 600]} />
    <button class="map-layer btn btn-plain" aria-pressed={cover} onClick={() => setCover(!cover)}><Icon n="layers" size={20} /><span>{tr('coverage')}</span></button>
    <section class="map-panel">
      <header class="sheet-sign"><button class="sign-back" aria-label={tr('back')} data-back onClick={back}><Icon n="back" flip /></button><h1>{tr('map')}</h1></header>
      <div class="sheet-body">
        {cover ? <Coverage /> : picked ? <div class="picked"><h2>{name(picked)}</h2>{picked.district && <p>{area(picked.district)}</p>}
          {near && <><p dir="auto"><b>{near.title}</b></p><div class="stack"><Btn look="go" ic="play" onClick={() => { api.resume(); api.fun.start(near.id); }}>{fw('start', lang)}</Btn></div></>}<div class="stack"><Btn look="go" ic="flag" onClick={() => place(picked, 'to')}>{tr('set_to')}</Btn><Btn ic="free" onClick={() => void api.startFree(picked)}>{tr(api.hud.travel ? 'x_jump' : 'drive_from_here')}</Btn><Btn ic="locate" onClick={() => place(picked, 'from')}>{tr('set_from')}</Btn>{to && <Btn ic="plus" onClick={() => place(picked, 'stop')}>{tr('add_stop')}</Btn>}<Btn ic="star" onClick={() => { api.savePlace(picked); toast(tr('place_saved')); }}>{tr('save_place')}</Btn><Btn look="quiet" onClick={() => setPicked(null)}>{tr('cancel')}</Btn></div>
        </div> : <>
          {(to || from) && <div class="stops">{point(tr('from'), from, 'from', () => setFrom(null))}{via.map((v, i) => <div key={i}>{point(tr('stop_n', { n: i + 1 }), v, 'stop', () => setVia(via.filter(x => !samePlace(x, v))))}</div>)}{to && point(tr('to'), to, 'to', () => setTo(null))}</div>}
          {(!to || slot !== 'to') && <>
            <label class="search"><Icon n="search" size={20} /><input type="search" placeholder={slot === 'from' ? tr('from') : tr('search_ph')} aria-label={tr('search_ph')} value={q} onInput={e => setQ(e.currentTarget.value)} /></label>
            {q.trim().length > 1 ? results.length ? <PlaceList far items={results} onPick={p => place(p, slot)} /> : <Empty ic="search">{tr('no_results', { q })}</Empty>
              : <><p class="hint">{tr('pick_dest')}</p><Seg label={tr('saved')} value={list} onPick={setList} items={[{ id: 'recent', label: tr('recent') }, { id: 'saved', label: tr('saved') }]} />
                {(list === 'saved' ? profile.saved : profile.recent).length ? <PlaceList items={list === 'saved' ? profile.saved : profile.recent} onPick={p => place(p, slot)} /> : list === 'saved' && <Empty ic="star">{tr('no_saved')}</Empty>}</>}
          </>}
          {to && slot === 'to' && <>
            {busy || !routes ? <p class="hint">{tr('b_loading')}</p> : !routes.length ? <Empty ic="road">{tr('no_route')}</Empty> : <div role="radiogroup" aria-label={tr('preview')} class="routes">
              {routes.map((r, i) => <button key={i} class="route" role="radio" aria-checked={i === sel} onClick={() => setSel(i)}><b>{fmt.time(r.time)}</b><span>{fmt.dist(r.length)}</span><small>{i === 0 ? tr('route_best') : tr('route_n', { n: i + 1 })}</small><small>{r.tolls.length ? tr('tolls', { names: fmt.list(r.tolls.map(tx)) }) : tr('no_tolls')}</small></button>)}
              {via.length > 0 && <p class="hint">{tr('via_one')}</p>}
            </div>}
            <div class="toggles">{(['avoidTolls', 'avoidHighways', 'preferHighways'] as const).map((k, i) => <button key={k} class="toggle" aria-pressed={!!opt[k]} onClick={() => setOpt({ ...opt, [k]: !opt[k], ...(k === 'avoidHighways' ? { preferHighways: false } : k === 'preferHighways' ? { avoidHighways: false } : {}) })}>{opt[k] && <Icon n="check" size={16} />}{tr((['opt_tolls', 'opt_highways', 'opt_prefer'] as const)[i])}</button>)}<button class="toggle" onClick={() => setSlot('stop')}><Icon n="plus" size={16} />{tr('add_stop')}</button></div>
            {route && <><h2>{tr('how')}</h2><div class="modes" role="radiogroup" aria-label={tr('how')}>{TRIP_MODES.map(m => <button key={m} class="mode" role="radio" aria-checked={m === mode} onClick={() => setMode(m)}><b>{tr(`mode_${m}`)}</b><small>{tr(`mode_${m}_d`)}</small></button>)}</div>
              {naming === null ? <Btn ic="commute" look="quiet" onClick={() => setNaming('')}>{tr('save_commute')}</Btn> : <form class="inline-form" onSubmit={e => { e.preventDefault(); api.saveCommute(naming.trim(), from ?? api.describe(car.x, car.y), to); setNaming(null); toast(tr('commute_saved')); if (tab === 'commute') open('missions', 'commutes'); }}><input required autoFocus maxLength={30} placeholder={tr('commute_name')} aria-label={tr('commute_name')} value={naming} onInput={e => setNaming(e.currentTarget.value)} /><Btn type="submit">{tr('save')}</Btn></form>}</>}
          </>}
        </>}
      </div>
      {route && !picked && !cover && slot === 'to' && <footer class="sheet-foot"><Btn ic="road" onClick={() => setBrief(true)}>{tr('preview')}</Btn><Btn look="go" ic="play" onClick={start}>{tr('start_drive')}</Btn></footer>}
      <Credit />
    </section>
  </main>;
}
