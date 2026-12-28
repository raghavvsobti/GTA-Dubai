import '../css/explore.css';
import { useMemo, useState } from 'preact/hooks';
import type { PlacePoint, Weather } from '../../game/api';
import { CARS } from '../../game/content';
import { DESERT, EXPLORE } from '../../game/explore';
import { SZR } from '../../game/fun/chips';
import { fw } from '../../game/fun/words';
import { CAPERS } from '../../game/capers/list';
import { best } from '../../game/capers/pay';
import { cw } from '../../game/capers/words';
import { photosIn } from '../../game/photos';
import { endPoint, findSights, nameIn, type Sight } from '../../game/sights';
import { gapOf } from '../../game/shops';
import { useStore, useUi } from '../ctx';
import { photoOf } from '../art';
import { Icon, SKY_ICON } from '../icons';
import { Btn, Sheet, Slide, Tile } from '../parts';
import { CarPick } from '../fun/CarPick';
import { BIKE_CARS } from '../../game/fun/bikes';

const SKIES: Weather[] = ['clear', 'clouds', 'overcast', 'drizzle', 'rain', 'storm', 'haze', 'fog', 'dust', 'sandstorm'];
/** Districts that most people look for first. Every other one is found by its name. */
const AREAS = ['Downtown Dubai', 'Dubai Marina', 'Palm Jumeirah', 'Deira', 'Al Fahidi', 'Jumeirah', 'Business Bay', 'Al Barsha 1', 'Al Karama', 'Hatta'];
/** The chip of a district says it the short way. */
const SHORT: Record<string, string> = { 'Downtown Dubai': 'Downtown' };
/** What the player chose last, for as long as the page is open. */
const last: { at: PlacePoint | null; car: string; hour: number; weather: Weather } = { at: null, car: '', hour: EXPLORE.hour, weather: EXPLORE.weather };

/** What the player chose last, also for the next visit. */
const KEEP = 'dd-explore';
const kept = (): { car?: string; hour?: number; weather?: Weather; at?: PlacePoint | null } | null => { try { return JSON.parse(localStorage.getItem(KEEP) ?? 'null'); } catch { return null; } };

/** Explore Dubai: first the car, then where, at which hour and in which weather. Also the fast travel of a running drive. */
export function Explore() {
  const { api, tr, tx, fmt, lang, tab, open, area } = useUi(), list = useStore(api.sights.list), p = useStore(api.profile), own = p.cars[p.activeCar]?.spec ?? '', moving = tab === 'travel', swap = tab === 'car';
  const before = useMemo(() => { const k = kept(); if (k && !last.car) Object.assign(last, k); return !!k; }, []), [picking, setPicking] = useState(swap || !moving);
  const [at, setAt] = useState<PlacePoint | null>(last.at), [car, setCar] = useState(last.car || own || CARS[0].id), [hour, setHour] = useState(last.hour), [weather, setWeather] = useState<Weather>(last.weather), [q, setQ] = useState('');
  const areas = useMemo(() => [SZR as PlacePoint, ...AREAS.map(n => { const l = api.search(n, 40); return l.find(r => r.kind === 'district' && r.name === n) ?? l.find(r => r.name === n); /* Palm Jumeirah: a place of the same name stands for the district */ }).filter((r): r is PlacePoint => !!r), DESERT as PlacePoint], []);
  const found = useMemo(() => q.trim().length > 1 ? api.search(q, 8) : [], [q]), shown = useMemo(() => q.trim() ? findSights(list, q) : list, [list, q, lang]);
  const name = (r: PlacePoint) => lang === 'ar' && r.ar || lang === 'hi' && r.hi || r.kind === 'district' && SHORT[r.name] || r.name, same = (r: PlacePoint) => !!at && at.x === r.x && at.y === r.y, pick = (r: PlacePoint | null) => { last.at = r; setAt(r); /* the sand asks for four driven wheels: the Patrol is set, any other car may be chosen after it */ if (r === DESERT) { last.car = DESERT.car; setCar(DESERT.car); } };
  const go = (jump: boolean) => { Object.assign(last, { car, hour, weather, at }); try { localStorage.setItem(KEEP, JSON.stringify(last)); } catch { /* no store in this browser: asked again next time */ } void api.explore({ ...(at ? jump ? { at } : { to: at } : {}), car, hour, weather }); };
  const place = (s: Sight) => endPoint(s), take = (id: string) => { last.car = id; setCar(id); };
  if (picking) return <CarPick car={car} onPick={take} act={swap ? <Btn look="go" ic="check" onClick={() => { last.car = car; api.swapCar(car); }}>{fw('take', lang)}</Btn> : <>{before && <Btn look="go" ic="play" onClick={() => go(!at ? true : false)}>{fw('now', lang)}</Btn>}<Btn look={before ? undefined : 'go'} ic="pin" onClick={() => setPicking(false)}>{fw('where', lang)}</Btn>{!moving && <Btn ic="phone" onClick={() => open('explore', 'capers')}>{cw('shelf', lang)}</Btn>}</>} />;
  return <Sheet wide title={moving ? 'x_travel' : 'x_title'} foot={at ? <><Btn ic="free" onClick={() => go(true)}>{tr('x_jump')}</Btn><Btn look="go" ic="flag" onClick={() => { if (!moving) go(false); else if (api.guideTo(at)) api.resume(); }}>{`${tr('x_way')}: ${name(at)}`}</Btn></> : <Btn look="go" ic="play" onClick={() => go(true)}>{tr('x_start')}</Btn>}>
    <div class="x-top"><p class="x-line"><Icon n="info" size={20} /><span>{fw('explore', lang)}</span></p><Btn look="go" ic="phone" onClick={() => open('explore', 'capers')}>{cw('shelf', lang)} · {fmt.num(CAPERS.filter(d => best(p.discovered, d.id)).length)}/{fmt.num(CAPERS.length)}</Btn><Btn ic="star" onClick={() => open('explore', 'book')}>{fw('book', lang)} · {fmt.num(photosIn(p.discovered).size)}/{fmt.num(api.sights.total)}</Btn></div>
    <div class="x">
      <section class="x-where" aria-label={tr('x_place')}>
        <div class="x-find"><label class="search"><Icon n="search" size={20} /><input type="search" placeholder={tr('x_find')} aria-label={tr('x_find')} value={q} onInput={e => setQ(e.currentTarget.value)} /></label><Btn ic="pin" onClick={() => api.explorePick()}>{tr('x_map')}</Btn></div>
        <div class="toggles x-areas">{(found.length ? found : areas).map(r => <button key={`${r.name}${r.x}`} type="button" class="toggle" aria-pressed={same(r)} onClick={() => pick(same(r) ? null : r)}><Icon n={r.kind === 'district' ? 'layers' : r.kind === 'road' ? 'road' : 'pin'} size={16} /><span dir="auto">{name(r)}</span>{r.kind === 'shop' && <small>{[r.district && area(r.district), gapOf(r) !== undefined && fmt.dist(gapOf(r)!)].filter(Boolean).join(' · ')}</small>}</button>)}</div>
        {same(DESERT as PlacePoint) && <p class="x-line"><Icon n="info" size={20} /><span dir="auto">{DESERT.note[lang === 'ar' ? 1 : lang === 'hi' ? 2 : 0]}</span></p>}
        <div class="tiles">{shown.map(s => <Tile key={s.n} art={photoOf(s.n)} title={nameIn(s, lang)} sub={s.district} aria-pressed={same(place(s))} onClick={() => pick(same(place(s)) ? null : place(s))} />)}</div>
      </section>
      <div class="x-side">
        <section class="x-set"><h2>{tr('x_car')}</h2><Btn ic="showroom" onClick={() => setPicking(true)}>{`${fw('change', lang)}: ${tx([...CARS, ...BIKE_CARS].find(c => c.id === car)?.name ?? '')}`}</Btn></section>
        <section class="x-set"><Slide label={tr('x_time')} value={hour} min={0} max={23.75} step={.25} show={fmt.clock(hour * 3600)} onPick={setHour} />
          <div class="sky" role="radiogroup" aria-label={tr('s_weather')}>{SKIES.map(k => <button key={k} type="button" role="radio" aria-checked={weather === k} onClick={() => setWeather(k)}><Icon n={SKY_ICON[k]} size={24} /><span>{tr(`weather_${k}`)}</span></button>)}</div></section>
      </div>
    </div>
  </Sheet>;
}
