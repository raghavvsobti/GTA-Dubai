import { drives } from '../explore/plan';
import { CarFund, OwnedAct } from '../shifts';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { REAL_NAMES } from '../../core/models';
import { useStore, useUi } from '../ctx';
import { Kinds, LineCar, ofKind, Stand, type Kind } from '../garage/Stand';
import { lineOf } from '../garage/words';
import { Icon } from '../icons';
import { ownLook } from '../paints';
import { usePlay } from '../play/use';
import { Bar, Btn, Empty, Sheet } from '../parts';

export function Garage() {
  const { w } = usePlay(), { api, tr, fmt, open, toast, lang } = useUi(), p = useStore(api.profile), [at, setAt] = useState(p.activeCar), i = Math.min(at, p.cars.length - 1), own = p.cars[i], spec = own && api.cars.find(c => c.id === own.spec);
  const spaces = api.carSpaces();
  if (!own || !spec) return <Sheet wide title="garage"><Empty ic="garage" action={<Btn look="go" onClick={() => open('showroom')}>{tr('showroom')}</Btn>}>{tr('g_empty')}<CarFund /></Empty></Sheet>;
  // The game quotes no price before the repair, so the button names the action and the toast names the cost.
  const repair = () => { const cost = api.repairCar(i); if (cost > 0) toast(`${tr('repaired')}. ${fmt.money(cost)}`); }, parked = spaces > 0 ? ` ${tr('parked_n', { n: p.cars.length, of: spaces })}` : '';
  return <Stand title={tr('garage')} car={spec} colour={own.colour} line={lineOf(spec, lang)} onPaint={hex => api.paintCar(i, hex)} rest={<p class="hint">{w('g_price_d') + parked}</p>}
    also={i !== p.activeCar ? <Btn ic="plus" onClick={() => open('showroom')}>{tr('showroom')}</Btn> : undefined}
    go={i === p.activeCar ? <Btn look="go" ic="showroom" onClick={() => open('showroom')}>{tr('showroom')}</Btn> : <Btn look="go" ic="check" onClick={() => { api.selectCar(i); drives(spec.id); api.ignite(spec.id); }}>{tr('use_car')}</Btn>}
    cars={p.cars.map((c, n) => { const s = api.cars.find(x => x.id === c.spec); return s && <LineCar key={n} car={s} colour={c.colour} on={n === i} tag={n === p.activeCar && <><Icon n="check" size={16} />{tr('in_use')}</>} onPick={() => setAt(n)} />; })}>
    <div class="care"><span><small>{tr('odometer')}</small> <b>{fmt.dist(own.odometer)}</b></span>{own.damage > .5 && <><span class="care-hit"><small>{tr('damage')}</small><Bar value={own.damage} tone="low" /></span><Btn onClick={repair}>{tr('repair')}</Btn></>}</div>
  </Stand>;
}

export function Showroom() {
  const { w } = usePlay(), { api, tr, tx, fmt, toast, lang } = useUi(), p = useStore(api.profile), cars = useMemo(() => [...api.cars].sort((a, b) => a.price - b.price), [api]), [id, setId] = useState(cars[0]?.id), [colour, setColour] = useState(() => ownLook(cars[0]?.id ?? '')), car = cars.find(c => c.id === id), [kind, setKind] = useState<Kind>('all'), shown = cars.filter(c => ofKind(c, kind)), near = shown.findIndex(c => c.id === id), now = cars.find(c => c.id === p.cars[p.activeCar]?.spec);
  useEffect(() => { const t = setTimeout(() => api.ahead([1, -1].map(d => shown[near + d]?.id).filter(q => !!q)), 350); return () => clearTimeout(t); }, [id, kind]);
  if (!car) return <Sheet wide title="showroom"><Empty ic="showroom">{tr('loading')}</Empty></Sheet>;
  const short = car.price - p.money, spaces = api.carSpaces(), full = p.cars.length >= spaces, buy = () => { const ok = api.buyCar(car.id, colour); if (ok) drives(car.id); toast(tr(ok ? 'bought_car' : 'buy_failed')); };
  const mine = p.cars.findIndex(o => o.spec === car.id), act = mine >= 0 ? <OwnedAct index={mine} /> : full ? <Btn look="go" ic="home" onClick={() => api.go('property')}>{w('g_homes')}</Btn> : short > 0 ? <p class="show-short"><Icon n="lock" size={20} />{tr('short_by', { p: fmt.money(short) })}</p> : <Btn look="go" onClick={buy}>{tr('buy_for', { p: fmt.money(car.price) })}</Btn>;
  return <Stand title={tr('showroom')} car={car} colour={colour} had={now} onPaint={setColour} go={act} line={<>{full && mine < 0 ? w('g_full', { n: fmt.num(spaces) }) : lineOf(car, lang)}<b class="hall-price">{fmt.money(car.price)}</b></>} rest={<><CarFund /><p>{tx(car.blurb)}</p><p class="hint">{`${w('g_price_d')}${REAL_NAMES ? ` ${tr('car_names')}` : ''}`}</p></>} tabs={<Kinds cars={cars} value={kind} onPick={setKind} />}
    cars={shown.map(c => <LineCar key={c.id} car={c} on={c.id === id} sub={fmt.money(c.price)} tag={p.cars.some(o => o.spec === c.id) && <><Icon n="check" size={16} />{tr('owned')}</>} onPick={() => { setId(c.id); setColour(ownLook(c.id)); }} />)} />;
}
