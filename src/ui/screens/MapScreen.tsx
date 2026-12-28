import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Mode, PlacePoint } from '../../game/api';
import { gapOf } from '../../game/shops';
import type { Route, RouteOptions } from '../../core/graph';
import { useSize, useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { COVERAGE_MARK, MapView } from '../map/MapView';
import { useCoverage } from '../map/coverage';
import { TripPanel } from '../map/TripPanel';
import { mapWord } from '../map/words';
import { PinForm } from '../map/PinForm';
import { pinAt, sameSpot } from '../../game/pins';
import type { MapLine, Pin } from '../map/view';
import { Btn, Credit, Empty, Seg } from '../parts';
import { Briefing } from './Briefing';
import { fw } from '../../game/fun/words';

type Slot = 'from' | 'to' | 'stop';
const TAG_ICON = { home: 'home', work: 'commute', friend: 'pin', star: 'star' } as const;
const TRIP_MODES = ['navigate', 'memory', 'assessment'] as const;
const samePlace = (a: PlacePoint, b: PlacePoint) => a.x === b.x && a.y === b.y;

export const usePlaceName = () => useUi().place;

function PlaceList({ items, far, onPick, onRemove }: { items: PlacePoint[]; /** shows how far a shop is */ far?: boolean; onPick: (p: PlacePoint) => void; onRemove?: (p: PlacePoint) => void }) {
  const name = usePlaceName(), { tr, area, fmt } = useUi();
  return <ul class="places">{items.map(p => <li key={`${p.x},${p.y},${p.name}`}><button class="place" onClick={() => onPick(p)}><Icon n={p.kind === 'mine' ? TAG_ICON[p.tag ?? 'star'] : 'pin'} size={20} /><span><b>{name(p)}</b>{p.district && <small>{area(p.district)}{far && gapOf(p) !== undefined && ` · ${fmt.dist(gapOf(p)!)}`}</small>}</span></button>{onRemove && <button class="tool" aria-label={tr('remove')} onClick={() => onRemove(p)}><Icon n="close" size={18} /></button>}</li>)}</ul>;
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
  /* a running trip comes first: the route on the whole map. "New destination" and a tap on the map lead to the planner */
  const [trip, setTrip] = useState(() => api.trip()), [plan, setPlan] = useState(false), [step, setStep] = useState<number | null>(null), [ways, setWays] = useState<Route[]>([]), [look, setLook] = useState(0), live = plan ? null : trip;
  useEffect(() => {
    setWays([]); if (!trip?.free || !trip.to || trip.via.length || trip.remaining < 1500) return;
    const id = setTimeout(() => { const own = new Set(api.activeRoute.value?.arcs), g = api.graph; if (g) setWays(api.plan(null, trip.to!, [], {}).filter(r => { let new_ = 0; for (const a of r.arcs) if (!own.has(a)) new_ += g.arcLen(a); return new_ > r.length * .15; }).slice(0, 2)); }, 60); return () => clearTimeout(id);
  }, [trip]);
  const whole = () => { setStep(null); setLook(look + 1); }, guide = (p: PlacePoint | null, r?: Route) => { if (!api.guideTo(p, r)) return; setTrip(api.trip()); whole(); };

  useEffect(() => {
    setRoutes(null); setSel(0); if (!to) return; setBusy(true);
    // Lets the panel paint before the search runs.
    const id = setTimeout(() => { setRoutes(api.plan(from, to, via, opt)); setBusy(false); }, 30); return () => clearTimeout(id);
  }, [from, to, via, opt]);

  const results = useMemo(() => q.trim().length > 1 ? api.search(q.trim(), 12) : [], [q]);
  const place = (p: PlacePoint, s: Slot) => { if (live) setPlan(true); setPicked(null); setQ(''); if (s === 'from') setFrom(p); else if (s === 'to') setTo(p); else setVia([...via, p]); setSlot('to'); };
  const route = routes?.[sel], car = { x: api.hud.x, y: api.hud.y };
  const [pinning, setPinning] = useState(false), kept = picked && profile.saved.find(q => sameSpot(q, picked)), mine = profile.saved.filter(q => !kept || q !== kept).map((q): Pin => ({ x: q.x, y: q.y, kind: 'mine', text: q.tag ?? 'star', label: name(q) }));
  const lines = useMemo<MapLine[]>(() => live ? [...ways.map(r => ({ line: r.line, main: false })), { line: live.done, main: false, done: true }, { line: live.left, main: true }] : (routes ?? []).map((r, i) => ({ line: r.line, main: i === sel })), [routes, sel, live, ways]);
  const todo = useMemo(() => [...api.fun.pins(), ...api.capers.pins()], []), near = picked && todo.map(p => ({ p, d: Math.hypot(p.x - picked.x, p.y - picked.y) })).filter(q => q.d < 150).sort((a, b) => a.d - b.d)[0]?.p;
  const pins = useMemo<Pin[]>(() => live ? [
    ...mine,
    ...live.steps.slice(0, -1).map((s, i): Pin => ({ x: s.x, y: s.y, kind: 'turn', active: i === step })).sort((a, b) => +!!a.active - +!!b.active), ...live.gates.map((q): Pin => ({ x: q.x, y: q.y, kind: 'gate', text: 'Salik' })),
    ...ways.map((r): Pin => { const k = Math.floor(r.line.length / 4) * 2; return { x: r.line[k], y: r.line[k + 1], kind: 'tag', text: fmt.time(r.time) }; }), ...live.via.map((p, i): Pin => ({ ...p, kind: 'stop', text: String(i + 1) })),
    { x: live.left[live.left.length - 2], y: live.left[live.left.length - 1], kind: 'to' }, { ...car, kind: 'car', heading: api.hud.heading }, ...(picked ? [kept ? { x: kept.x, y: kept.y, kind: 'mine', text: kept.tag ?? 'star', label: name(kept), active: true } as Pin : { ...picked, kind: 'place', active: true } as Pin] : []),
  ] : [
    ...mine, ...todo.map((p): Pin => ({ x: p.x, y: p.y, kind: 'job', text: p.kind })),
    from ? { ...from, kind: 'from' } : { ...car, kind: 'car', heading: api.hud.heading }, ...via.map((p, i): Pin => ({ ...p, kind: 'stop', text: String(i + 1) })), ...(to ? [{ ...to, kind: 'to' } as Pin] : []), ...(picked ? [kept ? { x: kept.x, y: kept.y, kind: 'mine', text: kept.tag ?? 'star', label: name(kept), active: true } as Pin : { ...picked, kind: 'place', active: true } as Pin] : []),
  ], [from, to, via, picked, live, ways, step, profile.saved]);
  const at = live && step !== null ? live.steps[step] : null, focus = at ? [at.x - 160, at.y - 110, at.x + 160, at.y + 110] : live ? live.left : route ? route.line : picked ? [picked.x, picked.y] : to ? [to.x, to.y] : [car.x - 5000, car.y - 3500, car.x + 5000, car.y + 3500];
  const focusKey = at ? `s${step}` : live ? `l${look}` : route ? `r${sel}${route.length}` : to ? `t${to.x}` : 'car';
  const inset = tall ? { l: 30, r: 30, t: 80, b: size.h * .56 } : { l: Math.min(430, size.w * .5), r: 80, t: 60, b: live ? 80 : 50 };
  const start = () => void api.start({ mode, from, to: to!, route });

  if (brief && route && to) return <Briefing preview={api.previewTrip(from, to, route, mode)} onBack={() => setBrief(false)} onStart={start} />;

  const point = (label: string, p: PlacePoint | null, s: Slot, clear?: () => void) => <div class="stop-row"><button class="stop" aria-pressed={slot === s && !p} onClick={() => { setSlot(s); if (s === 'to') setTo(null); }}><small>{label}</small><b>{p ? name(p) : tr('my_position')}</b></button>{clear && p && <button class="tool" aria-label={tr('remove')} onClick={clear}><Icon n="close" size={18} /></button>}</div>;

  return <main class="map-screen" ref={box}>
    <MapView label={tr('map')} routes={lines} pins={pins} coverage={cover} focus={focus} focusKey={focusKey} inset={inset} maxK={at ? 1.4 : undefined} whole={live ? { label: mapWord('whole', lang), on: whole } : undefined} onTap={live && !live.free ? undefined : (x, y, k) => { setPicked(pinAt(profile.saved, x, y, k) ?? api.describe(x, y)); setPinning(false); setCover(false); }} locate={() => [car.x - 900, car.y - 600, car.x + 900, car.y + 600]} />
    {!live && <button class="map-layer btn btn-plain" aria-pressed={cover} onClick={() => setCover(!cover)}><Icon n="layers" size={20} /><span>{tr('coverage')}</span></button>}
    <section class={`map-panel ${live && !picked ? 'map-trip' : ''}`}>
      {live && !picked ? <TripPanel trip={live} ways={ways} step={step} onStep={setStep} onWay={r => guide(live.to, r)} onOther={() => { setPlan(true); setStep(null); }} onEnd={() => { guide(null); api.resume(); }} onGo={() => api.resume()} /> : <>
      <header class="sheet-sign"><button class="sign-back" aria-label={tr('back')} data-back onClick={() => picked && live ? setPicked(null) : trip ? (setPlan(false), setTo(null), setFrom(null), setVia([]), setPicked(null), setTrip(api.trip())) : back()}><Icon n="back" flip /></button><h1>{tr('map')}</h1></header>
      <div class="sheet-body">
        {cover ? <Coverage /> : picked && pinning ? <div class="picked"><h2>{mapWord(kept ? 'rename' : 'keep', lang)}</h2><p dir="auto">{name(picked)}{picked.district && `, ${area(picked.district)}`}</p><PinForm at={kept ?? picked} onDone={p => { setPinning(false); if (p) setPicked(p); }} /></div> : picked ? <div class="picked"><h2>{name(picked)}</h2>{picked.district && <p>{area(picked.district)}</p>}
          {near && <><p dir="auto"><b>{near.title}</b></p><div class="stack"><Btn look="go" ic="play" onClick={() => { api.resume(); if (near.kind === 'caper') api.capers.start(near.id.slice(6)); else api.fun.start(near.id); }}>{fw('start', lang)}</Btn></div></>}<div class="stack"><Btn look="go" ic="flag" onClick={() => place(picked, 'to')}>{tr('set_to')}</Btn><Btn ic="free" onClick={() => void api.startFree(picked)}>{tr(api.hud.travel ? 'x_jump' : 'drive_from_here')}</Btn>{!live && <Btn ic="locate" onClick={() => place(picked, 'from')}>{tr('set_from')}</Btn>}{to && <Btn ic="plus" onClick={() => place(picked, 'stop')}>{tr('add_stop')}</Btn>}<Btn ic="star" onClick={() => setPinning(true)}>{mapWord(kept ? 'rename' : 'keep', lang)}</Btn>{kept && <Btn ic="close" onClick={() => { api.removePlace(kept); toast(mapWord('gone', lang)); setPicked(null); }}>{tr('remove')}</Btn>}<Btn look="quiet" onClick={() => setPicked(null)}>{tr('cancel')}</Btn></div>
        </div> : <>
          {(to || from) && <div class="stops">{point(tr('from'), from, 'from', () => setFrom(null))}{via.map((v, i) => <div key={i}>{point(tr('stop_n', { n: i + 1 }), v, 'stop', () => setVia(via.filter(x => !samePlace(x, v))))}</div>)}{to && point(tr('to'), to, 'to', () => setTo(null))}</div>}
          {(!to || slot !== 'to') && <>
            <label class="search"><Icon n="search" size={20} /><input type="search" placeholder={slot === 'from' ? tr('from') : tr('search_ph')} aria-label={tr('search_ph')} value={q} onInput={e => setQ(e.currentTarget.value)} /></label>
            {q.trim().length > 1 ? results.length ? <PlaceList far items={results} onPick={p => place(p, slot)} /> : <Empty ic="search">{tr('no_results', { q })}</Empty>
              : <><p class="hint">{tr('pick_dest')}</p><Seg label={tr('saved')} value={list} onPick={setList} items={[{ id: 'recent', label: tr('recent') }, { id: 'saved', label: tr('saved') }]} />
                {(list === 'saved' ? profile.saved : profile.recent).length ? <PlaceList items={list === 'saved' ? profile.saved : profile.recent} onPick={p => place(p, slot)} onRemove={list === 'saved' ? p => { api.removePlace(p); toast(mapWord('gone', lang)); } : undefined} /> : list === 'saved' && <Empty ic="star">{tr('no_saved')}</Empty>}{list === 'saved' && api.hud.mapReady && <Btn ic="locate" onClick={() => { setPicked(api.describe(car.x, car.y)); setPinning(true); }}>{mapWord('here', lang)}</Btn>}</>}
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
      </>}
      <Credit />
    </section>
  </main>;
}
