import '../css/explore.css';
import { useMemo, useRef, useState } from 'preact/hooks';
import type { PlacePoint, Weather } from '../../game/api';
import { CARS } from '../../game/content';
import { BIKE_CARS } from '../../game/fun/bikes';
import { fits } from '../../game/race/setup';
import { DESERT } from '../../game/explore';
import { SZR } from '../../game/fun/chips';
import { fw } from '../../game/fun/words';
import { CAPERS } from '../../game/capers/list';
import { best } from '../../game/capers/pay';
import { cw } from '../../game/capers/words';
import { photosIn } from '../../game/photos';
import { endPoint, findSights, nameIn, type Sight } from '../../game/sights';
import { rw } from '../../game/race/words';
import { gapOf } from '../../game/shops';
import { useStore, useUi } from '../ctx';
import { ART, photoOf, usePhotos } from '../art';
import { begin, last, lastPlan, type Going, type Plan } from '../explore/plan';
import { yw } from '../explore/words';
import { Garage } from '../garage/Garage';
import { Icon, SKY_ICON } from '../icons';
import { Btn, Pic, Tile } from '../parts';
import { Status } from '../Status';

/** Six that look different. A drive that was kept with one of the others gets the one next to it. */
const SKIES = ['clear', 'clouds', 'rain', 'storm', 'fog', 'sandstorm'] as const, NEXT_TO: Partial<Record<Weather, Weather>> = { overcast: 'clouds', drizzle: 'rain', haze: 'fog', dust: 'sandstorm' }, HOURS = [['morning', 8], ['noon', 12.5], ['evening', 17.75], ['night', 21]] as const;
/** Districts that most people look for first. Every other one is found by its name. */
const AREAS = ['Downtown Dubai', 'Dubai Marina', 'Palm Jumeirah', 'Deira', 'Al Fahidi', 'Jumeirah', 'Business Bay', 'Al Barsha 1', 'Al Karama', 'Hatta'];
const same = (a: PlacePoint | null, b: PlacePoint) => !!a && a.x === b.x && a.y === b.y;

/** The words and the picture of a plan: for its card, for the first button of the home screen and for the loading screen. */
export function usePlan() {
  const { api, tx, tr, fmt, lang } = useUi(), list = useStore(api.sights.list), near = usePhotos(), i = lang === 'ar' ? 1 : lang === 'hi' ? 2 : 0;
  const name = (r: PlacePoint) => { const s = list.find(s => same(endPoint(s), r)); return s ? nameIn(s, lang) : lang === 'ar' && r.ar || lang === 'hi' && r.hi || tx(r.name); };
  return (p: Plan): Going => {
    const at = p.at, s = at && list.find(s => same(endPoint(s), at)), car = [...CARS, ...BIKE_CARS].find(c => c.id === p.car);
    return { title: at ? name(at) : yw('town', lang), art: s ? photoOf(s.n) : at && at.x === DESERT.x && at.y === DESERT.y ? ART.life : near(at, ART.firstCity), line: s ? s.look[i] ?? s.look[0] : at && at.x === DESERT.x && at.y === DESERT.y ? DESERT.note[i] : undefined, facts: [car ? tx(car.name) : '', fmt.clock(p.hour * 3600), tr(`weather_${p.weather}`)].filter(Boolean) };
  };
}

/** Explore Dubai: first the car, then the place with the hour and the weather. Also the fast travel of a running drive, and another car in the middle of it. */
export function Explore() {
  const { api, tab, lang } = useUi(), p = useStore(api.profile), own = p.cars[p.activeCar]?.spec ?? '', moving = tab === 'travel', swap = tab === 'car', was = useMemo(lastPlan, []), [picking, setPicking] = useState(swap || !moving && tab !== 'where'), [car, setCar] = useState(was.car || own || CARS[0].id);
  const take = (id: string) => { last.car = id; setCar(id); };
  if (picking) return <Garage title={swap ? fw('change', lang) : yw('car', lang)} car={car} onPick={take} onBack={moving ? () => setPicking(false) : undefined} go={swap ? { text: fw('take', lang), ic: 'check', act: () => api.swapCar(car) } : { text: moving ? fw('take', lang) : fw('where', lang), ic: moving ? 'check' : 'pin', act: () => setPicking(false) }} />;
  return <Where car={car} onCar={take} moving={moving} onBack={moving ? undefined : () => setPicking(true)} toCar={() => setPicking(true)} />;
}

/** The place, the hour and the weather. It stands on the same lines as the choice of the car: words at the side, the choice beside them, the main button in the last corner. */
function Where({ car, onCar, moving, onBack, toCar }: { car: string; onCar(id: string): void; moving: boolean; onBack?: () => void; toCar(): void }) {
  const { api, tr, tx, fmt, lang, open, area, back } = useUi(), list = useStore(api.sights.list), p = useStore(api.profile), near = usePhotos(), tell = usePlan();
  const [at, setAt] = useState<PlacePoint | null>(last.at), [hour, setHour] = useState(last.hour), [weather, setWeather] = useState<Weather>(NEXT_TO[last.weather] ?? last.weather), [q, setQ] = useState(''), [tab, setTab] = useState<'places' | 'areas'>(at && !list.some(s => same(endPoint(s), at)) ? 'areas' : 'places'), [when, setWhen] = useState(false), row = useRef<HTMLDivElement>(null);
  const areas = useMemo(() => [SZR as PlacePoint, ...AREAS.map(n => { const l = api.search(n, 40); return l.find(r => r.kind === 'district' && r.name === n) ?? l.find(r => r.name === n); /* Palm Jumeirah: a place of the same name stands for the district */ }).filter((r): r is PlacePoint => !!r), DESERT as PlacePoint], []);
  const found = useMemo(() => q.trim().length > 1 ? api.search(q, 12) : [], [q]), sights = useMemo(() => q.trim() ? findSights(list, q) : list, [list, q, lang]), hits = found.filter(r => !sights.some(s => same(endPoint(s), r)));
  const name = (r: PlacePoint) => lang === 'ar' && r.ar || lang === 'hi' && r.hi || r.name;
  /** nothing chosen yet: the first place stands ready, so one press starts */ const to = at ?? (list[0] ? endPoint(list[0]) : null), plan = { at: to, car, hour, weather }, show = tell(plan), sinks = !!to && same(to, DESERT as PlacePoint) && fits(car, { sand: true }) === 'stuck', sky = SKIES.find(k => k === weather) ?? 'clear';
  const pick = (r: PlacePoint) => { last.at = r; setAt(r); /* the car stays the one the player chose, the page says so when the sand is too much for it */ };
  const go = (jump: boolean) => begin(api, plan, jump, show), spot = (r: PlacePoint, key: string, art: string, title: string, sub?: string) => <Tile key={key} art={art} title={title} sub={sub} aria-pressed={same(to, r)} onClick={() => pick(r)} />;
  const place = (s: Sight) => spot(endPoint(s), `s${s.n}`, photoOf(s.n), nameIn(s, lang), area(s.district));
  const land = (r: PlacePoint) => spot(r, `${r.name}${r.x}`, same(r, DESERT as PlacePoint) ? ART.life : near(r), name(r), r.kind === 'shop' ? [r.district && area(r.district), gapOf(r) !== undefined && fmt.dist(gapOf(r)!)].filter(Boolean).join(', ') : r.kind !== 'district' && r.district ? area(r.district) : undefined);
  const book = `${fmt.num(photosIn(p.discovered).size)}/${fmt.num(api.sights.total)}`, capers = `${fmt.num(CAPERS.filter(d => best(p.discovered, d.id)).length)}/${fmt.num(CAPERS.length)}`;
  return <main class="hall way" data-side={when ? 'when' : undefined}>
    <header class="hall-top"><button type="button" class="sign-back" aria-label={tr('back')} data-back onClick={onBack ?? back}><Icon n="back" flip /></button><h1>{yw('where', lang)}</h1><Status /></header>
    <section class="hall-card way-card"><div class="way-photo"><Pic src={show.art ?? ART.firstCity} eager /></div><header><h2 dir="auto">{show.title}</h2>{sinks ? <p dir="auto"><Icon n="info" size={18} /> {rw('stuck', lang)}</p> : show.line && <p dir="auto">{show.line}</p>}</header>
      <div class="way-when"><div class="way-hours" role="group" aria-label={tr('x_time')}>{HOURS.map(([k, h]) => <button key={k} type="button" aria-pressed={Math.abs(hour - h) < .01} onClick={() => setHour(h)}>{yw(k, lang)}</button>)}</div>
        <label class="way-clock"><output dir="ltr">{fmt.clock(hour * 3600)}</output><input type="range" aria-label={tr('x_time')} min={0} max={23.75} step={.25} value={hour} style={{ '--at': `${hour / 23.75 * 100}%` }} onInput={e => setHour(+e.currentTarget.value)} /></label>
        <div class="way-sky" role="radiogroup" aria-label={tr('s_weather')}>{SKIES.map(k => <button key={k} type="button" role="radio" aria-checked={sky === k} onClick={() => setWeather(k)}><Icon n={SKY_ICON[k]} size={20} />{rw(k, lang)}</button>)}</div></div>
      <div class="hall-keys"><button type="button" class="hall-key way-key" aria-expanded={when} onClick={() => setWhen(!when)}><Icon n={when ? 'check' : SKY_ICON[sky]} size={20} />{when ? yw('done', lang) : <><span class="sr">{yw('when', lang)} </span><bdi dir="ltr">{fmt.clock(hour * 3600)}</bdi></>}</button>
        <button type="button" class="hall-key" onClick={toCar}><Icon n="showroom" size={20} />{tx([...CARS, ...BIKE_CARS].find(c => c.id === car)?.name ?? '')}</button></div></section>
    <section class="way-pick" aria-label={tr('x_place')}>
      <div class="way-find"><nav class="tabs hall-tabs">{(['places', 'areas'] as const).map(k => <button key={k} type="button" aria-current={!q.trim() && tab === k ? 'true' : undefined} onClick={() => { setQ(''); setTab(k); row.current?.scrollTo?.(0, 0); }}>{yw(k, lang)}</button>)}</nav>
        <label class="search"><Icon n="search" size={20} /><input type="search" placeholder={tr('x_find')} aria-label={tr('x_find')} value={q} onInput={e => setQ(e.currentTarget.value)} /></label><button type="button" class="hall-key" aria-label={tr('x_map')} title={tr('x_map')} onClick={() => api.explorePick()}><Icon n="pin" size={20} /><span>{tr('map')}</span></button></div>
      <div class="way-tiles" ref={row}>{q.trim() ? <>{sights.map(place)}{hits.map(land)}{!sights.length && !hits.length && <p class="hint">{yw('none', lang)}</p>}</> : tab === 'places' ? sights.map(place) : areas.map(land)}</div>
    </section>
    <footer class="hall-go">{!moving && <div class="way-side"><button type="button" class="hall-key" onClick={() => open('explore', 'capers')}><Icon n="phone" size={20} />{cw('shelf', lang)} <small>{capers}</small></button><button type="button" class="hall-key" onClick={() => open('explore', 'book')}><Icon n="star" size={20} />{fw('book', lang)} <small>{book}</small></button></div>}
      <Btn onClick={() => go(moving)}>{yw(moving ? 'jump' : 'way', lang)}</Btn><Btn look="go" ic={moving ? 'flag' : 'play'} disabled={!to} onClick={() => { if (!moving) go(true); else if (to && api.guideTo(to)) api.resume(); }}>{yw(moving ? 'show' : 'here', lang)}</Btn></footer>
  </main>;
}
