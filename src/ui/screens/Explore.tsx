import '../css/explore.css';
import { useMemo, useState } from 'preact/hooks';
import type { PlacePoint, Weather } from '../../game/api';
import { CARS } from '../../game/content';
import { DESERT, EXPLORE } from '../../game/explore';
import { SZR } from '../../game/fun/chips';
import { fw } from '../../game/fun/words';
import { photosIn } from '../../game/photos';
import { endPoint, findSights, nameIn, type Sight } from '../../game/sights';
import { useStore, useUi } from '../ctx';
import { photoOf } from '../art';
import { Icon, SKY_ICON } from '../icons';
import { Btn, Sheet, Slide, Tile } from '../parts';
import { CarTile } from './Life';

const SKIES: Weather[] = ['clear', 'clouds', 'overcast', 'drizzle', 'rain', 'storm', 'haze', 'fog', 'dust', 'sandstorm'];
/** Districts that most people look for first. Every other one is found by its name. */
const AREAS = ['Downtown Dubai', 'Dubai Marina', 'Palm Jumeirah', 'Deira', 'Al Fahidi', 'Jumeirah', 'Business Bay', 'Al Barsha 1', 'Al Karama', 'Hatta'];
/** The chip of a district says it the short way. */
const SHORT: Record<string, string> = { 'Downtown Dubai': 'Downtown' };
/** What the player chose last, for as long as the page is open. */
const last: { at: PlacePoint | null; car: string; hour: number; weather: Weather } = { at: null, car: '', hour: EXPLORE.hour, weather: EXPLORE.weather };

/** Explore Dubai: where, in which car, at which hour and in which weather. Also the fast travel of a running drive. */
export function Explore() {
  const { api, tr, fmt, lang, tab, open } = useUi(), list = useStore(api.sights.list), p = useStore(api.profile), own = p.cars[p.activeCar]?.spec ?? '', moving = tab === 'travel';
  const [at, setAt] = useState<PlacePoint | null>(last.at), [car, setCar] = useState(last.car || own || CARS[0].id), [hour, setHour] = useState(last.hour), [weather, setWeather] = useState<Weather>(last.weather), [q, setQ] = useState('');
  const areas = useMemo(() => [SZR as PlacePoint, ...AREAS.map(n => { const l = api.search(n, 40); return l.find(r => r.kind === 'district' && r.name === n) ?? l.find(r => r.name === n); /* Palm Jumeirah: a place of the same name stands for the district */ }).filter((r): r is PlacePoint => !!r), DESERT as PlacePoint], []);
  const found = useMemo(() => q.trim().length > 1 ? api.search(q, 8) : [], [q]), shown = useMemo(() => q.trim() ? findSights(list, q) : list, [list, q, lang]);
  const name = (r: PlacePoint) => lang === 'ar' && r.ar || lang === 'hi' && r.hi || r.kind === 'district' && SHORT[r.name] || r.name, same = (r: PlacePoint) => !!at && at.x === r.x && at.y === r.y, pick = (r: PlacePoint | null) => { last.at = r; setAt(r); /* the sand asks for four driven wheels: the Patrol is set, any other car may be chosen after it */ if (r === DESERT) { last.car = DESERT.car; setCar(DESERT.car); } };
  const go = (jump: boolean) => { Object.assign(last, { car, hour, weather }); void api.explore({ ...(at ? jump ? { at } : { to: at } : {}), car, hour, weather }); };
  const place = (s: Sight) => endPoint(s);
  return <Sheet wide title={moving ? 'x_travel' : 'x_title'} foot={at ? <><Btn ic="free" onClick={() => go(true)}>{tr('x_jump')}</Btn><Btn look="go" ic="flag" onClick={() => { if (!moving) go(false); else if (api.guideTo(at)) api.resume(); }}>{`${tr('x_way')}: ${name(at)}`}</Btn></> : <Btn look="go" ic="play" onClick={() => go(true)}>{tr('x_start')}</Btn>}>
    <div class="x-top"><p class="x-line"><Icon n="info" size={20} /><span>{tr('x_line')}</span></p><Btn ic="star" onClick={() => open('explore', 'book')}>{fw('book', lang)} · {fmt.num(photosIn(p.discovered).size)}/{fmt.num(api.sights.total)}</Btn></div>
    <div class="x">
      <section class="x-where" aria-label={tr('x_place')}>
        <div class="x-find"><label class="search"><Icon n="search" size={20} /><input type="search" placeholder={tr('x_find')} aria-label={tr('x_find')} value={q} onInput={e => setQ(e.currentTarget.value)} /></label><Btn ic="pin" onClick={() => api.explorePick()}>{tr('x_map')}</Btn></div>
        <div class="toggles x-areas">{(found.length ? found : areas).map(r => <button key={`${r.name}${r.x}`} type="button" class="toggle" aria-pressed={same(r)} onClick={() => pick(same(r) ? null : r)}><Icon n={r.kind === 'district' ? 'layers' : r.kind === 'road' ? 'road' : 'pin'} size={16} /><span dir="auto">{name(r)}</span></button>)}</div>
        {same(DESERT as PlacePoint) && <p class="x-line"><Icon n="info" size={20} /><span dir="auto">{DESERT.note[lang === 'ar' ? 1 : lang === 'hi' ? 2 : 0]}</span></p>}
        <div class="tiles">{shown.map(s => <Tile key={s.n} art={photoOf(s.n)} title={nameIn(s, lang)} sub={s.district} aria-pressed={same(place(s))} onClick={() => pick(same(place(s)) ? null : place(s))} />)}</div>
      </section>
      <div class="x-side">
        <section class="x-set"><h2>{tr('x_car')}</h2><div class="x-cars">{CARS.map(c => <CarTile key={c.id} car={c} colour={p.cars.find(o => o.spec === c.id)?.colour} on={c.id === car} onPick={() => { last.car = c.id; setCar(c.id); }} />)}</div></section>
        <section class="x-set"><Slide label={tr('x_time')} value={hour} min={0} max={23.75} step={.25} show={fmt.clock(hour * 3600)} onPick={setHour} />
          <div class="sky" role="radiogroup" aria-label={tr('s_weather')}>{SKIES.map(k => <button key={k} type="button" role="radio" aria-checked={weather === k} onClick={() => setWeather(k)}><Icon n={SKY_ICON[k]} size={24} /><span>{tr(`weather_${k}`)}</span></button>)}</div></section>
        <p class="x-gives">{tr('x_gives')}</p>
      </div>
    </div>
  </Sheet>;
}
