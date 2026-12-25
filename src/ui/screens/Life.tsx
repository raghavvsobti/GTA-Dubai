import { useMemo, useState } from 'preact/hooks';
import { REAL_NAMES } from '../../core/models';
import type { CarSpec, PropertySpec } from '../../game/api';
import { useStore, useUi } from '../ctx';
import type { Key } from '../i18n';
import { CarArt } from '../CarArt';
import { Icon } from '../icons';
import { MapView } from '../map/MapView';
import type { Pin } from '../map/view';
import { Stage } from '../Orbit';
import { Bar, Btn, Empty, Sheet } from '../parts';

const PAINT: [hex: string, name: Key][] = [['#eef1ee', 'col_white'], ['#a9b4b5', 'col_silver'], ['#1c2326', 'col_black'], ['#c9b48a', 'col_sand'], ['#12666a', 'col_teal'], ['#2c5f8a', 'col_blue'], ['#a8322a', 'col_red'], ['#d98e1f', 'col_amber']];

function Paints({ value, onPick }: { value: string; onPick: (hex: string) => void }) {
  const { tr } = useUi();
  return <div class="paints" role="radiogroup" aria-label={tr('colour')}>{PAINT.map(([hex, name]) => <button key={hex} role="radio" aria-checked={hex === value} aria-label={tr(name)} title={tr(name)} style={{ '--swatch': hex }} onClick={() => onPick(hex)} />)}</div>;
}
const Balance = () => { const { api, fmt, tr } = useUi(), p = useStore(api.profile); return <span class="balance"><small>{tr('balance')}</small><b>{fmt.money(p.money)}</b></span>; };

function Specs({ car }: { car: CarSpec }) {
  const { tr, fmt } = useUi(), rows: [string, string][] = [[tr('power'), tr('u_hp', { n: fmt.num(car.power) })], [tr('top_speed'), tr('u_kmh', { n: car.topSpeed })], [tr('zero100'), tr('u_sec', { n: fmt.num(car.zeroTo100, 1) })], [tr('mass'), tr('u_kg', { n: fmt.num(car.mass) })], [tr('drivetrain'), tr(`drive_${car.drive}`)]];
  return <dl class="specs">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}
/** The real car stands in the clear area. Its name and paint sit under it, everything else is on the panel. */
const Bay = ({ car, colour, onPaint, children }: { car: CarSpec; colour: string; onPaint: (hex: string) => void; children: preact.ComponentChildren }) => {
  const { tr, tx } = useUi();
  return <div class="bay">{children}<Stage car={car} colour={colour} cls="bay-view" /><section class="bay-bar"><div><h2>{tx(car.name)}</h2><small>{tr(`cat_${car.category}`)}</small></div><Paints value={colour} onPick={onPaint} /></section></div>;
};

export function Garage() {
  const { api, tr, tx, fmt, open, toast } = useUi(), p = useStore(api.profile), [at, setAt] = useState(p.activeCar), i = Math.min(at, p.cars.length - 1), own = p.cars[i], spec = own && api.cars.find(c => c.id === own.spec);
  const spaces = p.properties.reduce((n, id) => n + (api.properties.find(x => x.id === id)?.garage ?? 0), 0);
  if (!own || !spec) return <Sheet title="garage" note={<Balance />}><Empty ic="garage" action={<Btn look="go" onClick={() => open('showroom')}>{tr('showroom')}</Btn>}>{tr('g_empty')}</Empty></Sheet>;
  // The game quotes no price before the repair, so the button names the action and the toast names the cost.
  const repair = () => { const cost = api.repairCar(i); if (cost > 0) toast(`${tr('repaired')}. ${fmt.money(cost)}`); };
  return <Bay car={spec} colour={own.colour} onPaint={hex => api.paintCar(i, hex)}><Sheet title="garage" note={<Balance />} foot={<><Btn ic="showroom" onClick={() => open('showroom')}>{tr('showroom')}</Btn>{i === p.activeCar ? <span class="state"><Icon n="check" size={20} />{tr('in_use')}</span> : <Btn look="go" onClick={() => api.selectCar(i)}>{tr('use_car')}</Btn>}</>}>
    <div class="care"><div><small>{tr('damage')}</small>{own.damage > .5 ? <><Bar value={own.damage} tone="low" /><Btn onClick={repair}>{tr('repair')}</Btn></> : <b>{tr('no_damage')}</b>}</div><div><small>{tr('odometer')}</small><b>{fmt.dist(own.odometer)}</b></div></div>
    <Specs car={spec} />
    {spaces > 0 && <p class="hint">{tr('parked_n', { n: p.cars.length, of: spaces })}</p>}
    <div class="rows">{p.cars.map((c, n) => { const s = api.cars.find(x => x.id === c.spec); return s && <button key={n} class="row car-row" aria-pressed={n === i} onClick={() => setAt(n)}><CarArt category={s.category} colour={c.colour} /><span class="row-main"><b>{tx(s.name)}</b><small>{tr(`cat_${s.category}`)}</small></span>{n === p.activeCar && <span class="row-end"><small>{tr('in_use')}</small></span>}</button>; })}</div>
  </Sheet></Bay>;
}

export function Showroom() {
  const { api, tr, tx, fmt, toast } = useUi(), p = useStore(api.profile), cars = useMemo(() => [...api.cars].sort((a, b) => a.price - b.price), [api]), [id, setId] = useState(cars[0]?.id), [colour, setColour] = useState(PAINT[0][0]), car = cars.find(c => c.id === id);
  if (!car) return <Sheet title="showroom"><Empty ic="showroom">{tr('loading')}</Empty></Sheet>;
  const short = car.price - p.money, buy = () => toast(tr(api.buyCar(car.id, colour) ? 'bought_car' : 'buy_failed'));
  return <Bay car={car} colour={colour} onPaint={setColour}><Sheet title="showroom" note={<Balance />} foot={short > 0 ? <span class="state">{tr('short_by', { p: fmt.money(short) })}</span> : <Btn look="go" onClick={buy}>{tr('buy_for', { p: fmt.money(car.price) })}</Btn>}>
    <p>{tx(car.blurb)}</p><Specs car={car} />
    <div class="rows">{cars.map(c => <button key={c.id} class="row car-row" aria-pressed={c.id === id} onClick={() => setId(c.id)}><CarArt category={c.category} colour={c.id === id ? colour : '#b9c4c2'} /><span class="row-main"><b>{tx(c.name)}</b><small>{tr(`cat_${c.category}`)}</small></span><span class="row-end"><b>{fmt.money(c.price)}</b>{p.cars.some(o => o.spec === c.id) && <small>{tr('owned')}</small>}</span></button>)}</div>
    {REAL_NAMES && <p class="hint">{tr('car_names')}</p>}
  </Sheet></Bay>;
}

export function Property() {
  const { api, lang, tr, tx, area, fmt, back, toast } = useUi(), p = useStore(api.profile), list = useMemo(() => [...api.properties].sort((a, b) => a.price - b.price), [api]), [id, setId] = useState(p.home ?? list[0]?.id), pick = list.find(h => h.id === id);
  const pins = useMemo<Pin[]>(() => list.map(h => ({ x: h.x, y: h.y, kind: p.properties.includes(h.id) ? 'home' : 'forsale', active: h.id === id })), [list, id, p.properties]), all = useMemo(() => list.flatMap(h => [h.x, h.y]), [list]);
  const near = (x: number, y: number) => { const h = [...list].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (h) setId(h.id); };
  const action = (h: PropertySpec) => {
    if (h.id === p.home) return <span class="state"><Icon n="home" size={20} />{tr('your_home')}</span>;
    if (p.properties.includes(h.id)) return <Btn look="go" ic="home" onClick={() => api.setHome(h.id)}>{tr('set_home')}</Btn>;
    return h.price > p.money ? <span class="state">{tr('short_by', { p: fmt.money(h.price - p.money) })}</span> : <Btn look="go" onClick={() => toast(tr(api.buyProperty(h.id) ? 'bought_home' : 'buy_failed'))}>{tr('buy_for', { p: fmt.money(h.price) })}</Btn>;
  };
  return <div class="split"><MapView label={tr('homes')} pins={pins} focus={pick ? [pick.x, pick.y] : all} focusKey={pick?.id ?? ''} maxK={.09} inset={innerWidth < 700 ? { l: 20, r: 20, t: 20, b: innerHeight * .55 } : { l: Math.min(innerWidth * .5, 560), r: 20, t: 20, b: 20 }} onTap={near} />
    <Sheet title="homes" note={<Balance />} onBack={back} foot={pick && action(pick)}>
      {pick && <section class="home-pick"><h2>{tx(pick.name)}</h2><p>{fmt.list([tr(`home_${pick.kind}`), area(pick.district)])}</p><p>{tx(pick.blurb)}</p><p class="hint">{tr('garage_n', { n: pick.garage })}{lang === 'hi' ? '।' : '.'} {tr('rent_out', { p: fmt.money(pick.rent) })}{lang === 'hi' ? '।' : '.'}</p></section>}
      <div class="rows">{list.map(h => <button key={h.id} class="row" aria-pressed={h.id === id} onClick={() => setId(h.id)}><Icon n="home" /><span class="row-main"><b>{tx(h.name)}</b><small>{fmt.list([tr(`home_${h.kind}`), area(h.district)])}</small></span><span class="row-end"><b>{fmt.money(h.price)}</b><small>{h.id === p.home ? tr('your_home') : p.properties.includes(h.id) ? tr('owned') : ''}</small></span></button>)}</div>
    </Sheet></div>;
}
