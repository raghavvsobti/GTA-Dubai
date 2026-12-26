import { useMemo, useState } from 'preact/hooks';
import { REAL_NAMES } from '../../core/models';
import type { CarSpec } from '../../game/api';
import { useStore, useUi } from '../ctx';
import type { Key } from '../i18n';
import { CarArt } from '../CarArt';
import { Icon } from '../icons';
import { Balance } from '../life/parts';
import { Stage } from '../Orbit';
import { usePlay } from '../play/use';
import { Bar, Btn, Empty, Sheet } from '../parts';

/** Seats of the real car in its usual version for the Gulf. Cars that are not in the list have five. */
const SEATS: Record<string, number> = { mini: 4, p911: 4, mustang: 4, fortuner: 7, pajero: 7, lc300: 7, lx600: 7, patrol: 8, yukon: 8 };
const PAINT: [hex: string, name: Key][] = [['#eef1ee', 'col_white'], ['#a9b4b5', 'col_silver'], ['#1c2326', 'col_black'], ['#c9b48a', 'col_sand'], ['#12666a', 'col_teal'], ['#2c5f8a', 'col_blue'], ['#a8322a', 'col_red'], ['#d98e1f', 'col_amber']];

function Paints({ value, onPick }: { value: string; onPick: (hex: string) => void }) {
  const { tr } = useUi();
  return <div class="paints" role="radiogroup" aria-label={tr('colour')}>{PAINT.map(([hex, name]) => <button key={hex} role="radio" aria-checked={hex === value} aria-label={tr(name)} title={tr(name)} style={{ '--swatch': hex }} onClick={() => onPick(hex)} />)}</div>;
}

function Specs({ car }: { car: CarSpec }) {
  const { tr, fmt } = useUi(), { w } = usePlay(), rows: [string, string][] = [[tr('power'), tr('u_hp', { n: fmt.num(car.power) })], [tr('top_speed'), tr('u_kmh', { n: car.topSpeed })], [tr('zero100'), tr('u_sec', { n: fmt.num(car.zeroTo100, 1) })], [tr('mass'), tr('u_kg', { n: fmt.num(car.mass) })], [tr('drivetrain'), tr(`drive_${car.drive}`)]];
  rows.splice(4, 0, [w('g_seats'), fmt.num(SEATS[car.id] ?? 5)]); rows.push([w('g_price'), fmt.money(car.price)]);
  return <dl class="specs">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}
/** The real car stands in the clear area. Its name and paint sit under it, everything else is on the panel. */
const Bay = ({ car, colour, onPaint, children }: { car: CarSpec; colour: string; onPaint: (hex: string) => void; children: preact.ComponentChildren }) => {
  const { tr, tx } = useUi();
  return <div class="bay">{children}<Turn car={car} colour={colour} /><section class="bay-bar"><div><h2>{tx(car.name)}</h2><small>{tr(`cat_${car.category}`)}</small></div><Paints value={colour} onPick={onPaint} /></section></div>;
};

/** The clear area with the car: drag, pinch, arrow keys or the round keys turn it. */
function Turn({ car, colour }: { car: CarSpec; colour: string }) {
  const { api, tx, toast } = useUi(), { w } = usePlay(), turn = (x: number, zoom = 0) => api.orbit(x, 0, zoom);
  const photo = async () => { const b = await api.snap(); if (!b) { toast(w('g_photo_no')); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `drive-dubai-${car.id}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(w('g_photo_ok')); };
  return <div class="turntable" role="group" aria-label={`${w('g_turn')}: ${tx(car.name)}`} onKeyDown={e => { if ((e.target as HTMLElement).closest('.turn-keys') && e.key.startsWith('Arrow')) return; const x = e.key === 'ArrowLeft' ? 60 : e.key === 'ArrowRight' ? -60 : 0; if (!x) return; e.preventDefault(); turn(x); }}>
    <div class="turn-pad" tabIndex={0} role="img" aria-label={`${tx(car.name)}. ${w('g_hint')}`}><Stage car={car} colour={colour} cls="bay-view" /></div>
    <div class="turn-keys" dir="ltr"><button type="button" class="tool" aria-label={w('g_left')} title={w('g_left')} onClick={() => turn(90)}><Icon n="restart" /></button><button type="button" class="tool" aria-label={w('g_far')} title={w('g_far')} onClick={() => turn(0, -2)}><Icon n="minus" /></button><button type="button" class="tool" aria-label={w('g_near')} title={w('g_near')} onClick={() => turn(0, 2)}><Icon n="plus" /></button><button type="button" class="tool turn-r" aria-label={w('g_right')} title={w('g_right')} onClick={() => turn(-90)}><Icon n="restart" /></button><button type="button" class="tool" aria-label={w('g_photo')} title={w('g_photo')} onClick={() => void photo()}><Icon n="camera" /></button></div>
  </div>;
}

/** Small picture of a car, taken from the game by tools/coverPhoto.mjs --cars. */
function CarPhoto({ car, colour }: { car: CarSpec; colour: string }) {
  const [gone, setGone] = useState(false); return gone ? <CarArt category={car.category} colour={colour} /> : <img class="car-photo" src={`./assets/cars/${car.id}.webp`} width={360} height={225} alt="" loading="lazy" decoding="async" onError={() => setGone(true)} />;
}

export function Garage() {
  const { w } = usePlay(), { api, tr, tx, fmt, open, toast } = useUi(), p = useStore(api.profile), [at, setAt] = useState(p.activeCar), i = Math.min(at, p.cars.length - 1), own = p.cars[i], spec = own && api.cars.find(c => c.id === own.spec);
  const spaces = api.carSpaces();
  if (!own || !spec) return <Sheet title="garage" note={<Balance />}><Empty ic="garage" action={<Btn look="go" onClick={() => open('showroom')}>{tr('showroom')}</Btn>}>{tr('g_empty')}</Empty></Sheet>;
  // The game quotes no price before the repair, so the button names the action and the toast names the cost.
  const repair = () => { const cost = api.repairCar(i); if (cost > 0) toast(`${tr('repaired')}. ${fmt.money(cost)}`); };
  return <Bay car={spec} colour={own.colour} onPaint={hex => api.paintCar(i, hex)}><Sheet title="garage" note={<Balance />} foot={<><Btn ic="showroom" onClick={() => open('showroom')}>{tr('showroom')}</Btn>{i === p.activeCar ? <span class="state"><Icon n="check" size={20} />{tr('in_use')}</span> : <Btn look="go" onClick={() => api.selectCar(i)}>{tr('use_car')}</Btn>}</>}>
    <div class="care"><div><small>{tr('damage')}</small>{own.damage > .5 ? <><Bar value={own.damage} tone="low" /><Btn onClick={repair}>{tr('repair')}</Btn></> : <b>{tr('no_damage')}</b>}</div><div><small>{tr('odometer')}</small><b>{fmt.dist(own.odometer)}</b></div></div>
    <Specs car={spec} /><p class="hint">{w('g_price_d')}</p>
    {spaces > 0 && <p class="hint">{tr('parked_n', { n: p.cars.length, of: spaces })}</p>}
    <div class="rows">{p.cars.map((c, n) => { const s = api.cars.find(x => x.id === c.spec); return s && <button key={n} class="row car-row" aria-pressed={n === i} onClick={() => setAt(n)}><CarPhoto car={s} colour={c.colour} /><span class="row-main"><b>{tx(s.name)}</b><small class="car-paint"><i style={{ background: c.colour }} />{tr(`cat_${s.category}`)}</small></span>{n === p.activeCar && <span class="row-end"><small>{tr('in_use')}</small></span>}</button>; })}</div>
  </Sheet></Bay>;
}

export function Showroom() {
  const { w } = usePlay(), { api, tr, tx, fmt, toast } = useUi(), p = useStore(api.profile), cars = useMemo(() => [...api.cars].sort((a, b) => a.price - b.price), [api]), [id, setId] = useState(cars[0]?.id), [colour, setColour] = useState(PAINT[0][0]), car = cars.find(c => c.id === id);
  if (!car) return <Sheet title="showroom"><Empty ic="showroom">{tr('loading')}</Empty></Sheet>;
  const short = car.price - p.money, spaces = api.carSpaces(), full = p.cars.length >= spaces, buy = () => toast(tr(api.buyCar(car.id, colour) ? 'bought_car' : 'buy_failed'));
  return <Bay car={car} colour={colour} onPaint={setColour}><Sheet title="showroom" note={<Balance />} foot={full ? <><span class="state">{w('g_full', { n: fmt.num(spaces) })}</span><Btn ic="home" onClick={() => api.go('property')}>{w('g_homes')}</Btn></> : short > 0 ? <span class="state">{tr('short_by', { p: fmt.money(short) })}</span> : <Btn look="go" onClick={buy}>{tr('buy_for', { p: fmt.money(car.price) })}</Btn>}>
    <p>{tx(car.blurb)}</p><Specs car={car} /><p class="hint">{w('g_price_d')}</p>
    <div class="rows">{cars.map(c => <button key={c.id} class="row car-row" aria-pressed={c.id === id} onClick={() => setId(c.id)}><CarPhoto car={c} colour="#b9c4c2" /><span class="row-main"><b>{tx(c.name)}</b><small>{tr(`cat_${c.category}`)}</small></span><span class="row-end"><b>{fmt.money(c.price)}</b>{p.cars.some(o => o.spec === c.id) && <small>{tr('owned')}</small>}</span></button>)}</div>
    {REAL_NAMES && <p class="hint">{tr('car_names')}</p>}
  </Sheet></Bay>;
}
