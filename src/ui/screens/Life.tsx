import { CarFund, OwnedAct } from '../shifts';
import { useMemo, useState } from 'preact/hooks';
import { REAL_NAMES } from '../../core/models';
import type { CarSpec } from '../../game/api';
import { useStore, useUi } from '../ctx';
import type { Key } from '../i18n';
import { BikeArt, CarArt } from '../CarArt';
import { Icon } from '../icons';
import { Stage } from '../Orbit';
import { carPhoto, ownLook, PAINTS } from '../paints';
import { photosIn } from '../../game/photos';
import { unlocked } from '../../game/fun/rewards';
import { three } from '../../game/fun/words';
import { usePlay } from '../play/use';
import { Bar, Btn, Empty, Frame, Sheet, useInRow } from '../parts';

/** Seats of the real car in its usual version for the Gulf. Cars that are not in the list have five. */
const SEATS: Record<string, number> = { mini: 4, p911: 4, mustang: 4, fortuner: 7, pajero: 7, lc300: 7, lx600: 7, patrol: 8, yukon: 8 };
const PAINT: [hex: string, name: Key][] = PAINTS.map((hex, i) => [hex, (['col_white', 'col_silver', 'col_black', 'col_sand', 'col_teal', 'col_blue', 'col_red', 'col_amber'] as const)[i]]);

export function Paints({ value, onPick }: { value: string; onPick: (hex: string) => void }) {
  const { tr, api, lang } = useUi(), stamps = photosIn(useStore(api.profile).discovered).size;
  // The paints of the sticker book come after the eight of every car.
  const all = [...PAINT.map(([hex, name]) => [hex, tr(name)]), ...unlocked(stamps).filter(r => r.paint).map(r => [r.paint!, three(r.name, lang)])];
  return <div class="paints" role="radiogroup" aria-label={tr('colour')}>{all.map(([hex, name]) => <button key={hex} role="radio" aria-checked={hex === value} aria-label={name} title={name} style={{ '--swatch': hex }} onClick={() => onPick(hex)} />)}</div>;
}

/** Five bars. Each one fills against the strongest car of the game; quicker to 100 is a longer bar. */
function Bars({ car }: { car: CarSpec }) {
  const { api, tr, fmt } = useUi(), { w } = usePlay(), top = useMemo(() => { const m = (f: (c: CarSpec) => number) => Math.max(...api.cars.map(f)); return { power: m(c => c.power), speed: m(c => c.topSpeed), quick: m(c => 1 / c.zeroTo100), mass: m(c => c.mass), price: m(c => Math.sqrt(c.price)) }; }, []);
  const rows: [string, number, string][] = [[tr('power'), car.power / top.power, tr('u_hp', { n: fmt.num(car.power) })], [tr('top_speed'), car.topSpeed / top.speed, tr('u_kmh', { n: fmt.num(car.topSpeed) })], [tr('zero100'), 1 / car.zeroTo100 / top.quick, tr('u_sec', { n: fmt.num(car.zeroTo100, 1) })], [tr('mass'), car.mass / top.mass, tr('u_kg', { n: fmt.num(car.mass) })], [w('g_price'), Math.sqrt(car.price) / top.price, fmt.money(car.price)]];
  return <dl class="spec-bars">{rows.map(([k, v, t]) => <div key={k}><dt>{k}</dt><dd>{t}</dd><i aria-hidden="true"><i style={{ '--v': v }} /></i></div>)}</dl>;
}

interface ShowProps { title: Key; car: CarSpec; colour: string; onPaint: (hex: string) => void; /** main button */ act: preact.ComponentChildren; /** below the numbers */ lead?: preact.ComponentChildren; children?: preact.ComponentChildren; foot: string; strip: preact.ComponentChildren }
/** The real car stands in the middle of the screen. Its card is at the side, all cars in a row below. */
function Show({ title, car, colour, onPaint, act, lead, children, foot, strip }: ShowProps) {
  const { tr, tx, fmt } = useUi(), { w } = usePlay();
  return <Frame title={title} act={act} strip={strip} view={<Turn car={car} colour={colour} />} card={<><header><h2>{tx(car.name)}</h2><small>{[tr(`cat_${car.category}`), tr(`drive_${car.drive}`), `${w('g_seats')}: ${fmt.num(SEATS[car.id] ?? 5)}`].join(' · ')}</small></header><Bars car={car} /><Paints value={colour} onPick={onPaint} />{children}{lead}<p class="show-note">{foot}</p></>} />;
}
/** One car of the row. The picked one stays in sight. */
export function CarTile({ car, colour, on, tag, sub, onPick }: { car: CarSpec; colour?: string; on: boolean; tag?: preact.ComponentChildren; sub?: string; onPick: () => void }) {
  const { tx } = useUi(), box = useInRow(on);
  return <button ref={box} class="car-tile" aria-pressed={on} onClick={onPick}><CarPhoto car={car} colour={colour} />{tag && <span class="tile-tag">{tag}</span>}<b>{tx(car.name)}</b>{sub && <small>{sub}</small>}</button>;
}

/** The clear area with the car: drag, pinch, arrow keys or the round keys turn it. A finger needs no round keys. */
export function Turn({ car, colour }: { car: CarSpec; colour: string }) {
  const { api, tx, toast, hands } = useUi(), { w } = usePlay(), turn = (x: number, zoom = 0) => api.orbit(x, 0, zoom);
  const photo = async () => { const b = await api.snap(true); if (!b) { toast(w('g_photo_no')); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `drive-dubai-${car.id}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(w('g_photo_ok')); };
  return <div class="turntable" role="group" aria-label={`${w('g_turn')}: ${tx(car.name)}`} onKeyDown={e => { if ((e.target as HTMLElement).closest('.turn-keys') && e.key.startsWith('Arrow')) return; const x = e.key === 'ArrowLeft' ? 60 : e.key === 'ArrowRight' ? -60 : 0; if (!x) return; e.preventDefault(); turn(x); }}>
    <div class="turn-pad" tabIndex={0} role="img" aria-label={`${tx(car.name)}. ${w(`g_hint_${hands}`)}`}><Stage car={car} colour={colour} cls="show-view" /></div>
    <div class="turn-keys" dir="ltr">{hands !== 'touch' && <><button type="button" class="tool" aria-label={w('g_left')} title={w('g_left')} onClick={() => turn(90)}><Icon n="restart" /></button><button type="button" class="tool" aria-label={w('g_far')} title={w('g_far')} onClick={() => turn(0, -2)}><Icon n="minus" /></button><button type="button" class="tool" aria-label={w('g_near')} title={w('g_near')} onClick={() => turn(0, 2)}><Icon n="plus" /></button><button type="button" class="tool turn-r" aria-label={w('g_right')} title={w('g_right')} onClick={() => turn(-90)}><Icon n="restart" /></button></>}<button type="button" class="tool" aria-label={w('g_photo')} title={w('g_photo')} onClick={() => void photo()}><Icon n="camera" /></button></div>
  </div>;
}

/** The studio picture of a car, from tools/carPhotos.mjs. */
function CarPhoto({ car, colour }: { car: CarSpec; colour?: string }) {
  const src = carPhoto(car.id, colour), [gone, setGone] = useState(car.bike ? src : ''); return car.bike ? <BikeArt id={car.id} colour={colour ?? '#b9c4c2'} /> : gone === src ? <CarArt category={car.category} colour={colour ?? '#b9c4c2'} /> : <img class="car-photo car-cut" src={src} width={400} height={250} alt="" loading="lazy" decoding="async" onError={() => setGone(src)} />;
}

export function Garage() {
  const { w } = usePlay(), { api, tr, tx, fmt, open, toast } = useUi(), p = useStore(api.profile), [at, setAt] = useState(p.activeCar), i = Math.min(at, p.cars.length - 1), own = p.cars[i], spec = own && api.cars.find(c => c.id === own.spec);
  const spaces = api.carSpaces();
  if (!own || !spec) return <Sheet wide title="garage"><Empty ic="garage" action={<Btn look="go" onClick={() => open('showroom')}>{tr('showroom')}</Btn>}>{tr('g_empty')}<CarFund /></Empty></Sheet>;
  // The game quotes no price before the repair, so the button names the action and the toast names the cost.
  const repair = () => { const cost = api.repairCar(i); if (cost > 0) toast(`${tr('repaired')}. ${fmt.money(cost)}`); }, parked = spaces > 0 ? ` ${tr('parked_n', { n: p.cars.length, of: spaces })}` : '';
  return <Show title="garage" car={spec} colour={own.colour} onPaint={hex => api.paintCar(i, hex)} foot={w('g_price_d') + parked}
    act={i === p.activeCar ? <Btn look="go" ic="showroom" onClick={() => open('showroom')}>{tr('showroom')}</Btn> : <Btn look="go" ic="check" onClick={() => api.selectCar(i)}>{tr('use_car')}</Btn>}
    strip={<>{p.cars.map((c, n) => { const s = api.cars.find(x => x.id === c.spec); return s && <CarTile key={n} car={s} colour={c.colour} on={n === i} tag={n === p.activeCar && <><Icon n="check" size={16} />{tr('in_use')}</>} onPick={() => setAt(n)} />; })}{i !== p.activeCar && <button class="car-tile car-more" onClick={() => open('showroom')}><Icon n="plus" size={32} /><b>{tr('showroom')}</b></button>}</>}>
    <div class="care"><span><small>{tr('odometer')}</small> <b>{fmt.dist(own.odometer)}</b></span>{own.damage > .5 && <><span class="care-hit"><small>{tr('damage')}</small><Bar value={own.damage} tone="low" /></span><Btn onClick={repair}>{tr('repair')}</Btn></>}</div>
  </Show>;
}

export function Showroom() {
  const { w } = usePlay(), { api, tr, tx, fmt, toast } = useUi(), p = useStore(api.profile), cars = useMemo(() => [...api.cars].sort((a, b) => a.price - b.price), [api]), [id, setId] = useState(cars[0]?.id), [colour, setColour] = useState(() => ownLook(cars[0]?.id ?? '')), car = cars.find(c => c.id === id);
  if (!car) return <Sheet wide title="showroom"><Empty ic="showroom">{tr('loading')}</Empty></Sheet>;
  const short = car.price - p.money, spaces = api.carSpaces(), full = p.cars.length >= spaces, buy = () => toast(tr(api.buyCar(car.id, colour) ? 'bought_car' : 'buy_failed'));
  const mine = p.cars.findIndex(o => o.spec === car.id), act = mine >= 0 ? <OwnedAct index={mine} /> : full ? <Btn look="go" ic="home" onClick={() => api.go('property')}>{w('g_homes')}</Btn> : short > 0 ? <p class="show-short"><Icon n="lock" size={20} />{tr('short_by', { p: fmt.money(short) })}</p> : <Btn look="go" onClick={buy}>{tr('buy_for', { p: fmt.money(car.price) })}</Btn>;
  return <Show title="showroom" car={car} colour={colour} onPaint={setColour} act={act} foot={`${w('g_price_d')}${REAL_NAMES ? ` ${tr('car_names')}` : ''}`}
    strip={cars.map(c => <CarTile key={c.id} car={c} on={c.id === id} sub={fmt.money(c.price)} tag={p.cars.some(o => o.spec === c.id) && <><Icon n="check" size={16} />{tr('owned')}</>} onPick={() => { setId(c.id); setColour(ownLook(c.id)); }} />)} lead={<><p>{full && mine < 0 ? w('g_full', { n: fmt.num(spaces) }) : tx(car.blurb)}</p><CarFund /></>} />;
}
