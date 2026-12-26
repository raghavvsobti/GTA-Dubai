import { useEffect, useMemo, useState } from 'preact/hooks';
import { useSize, useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { MapView } from '../map/MapView';
import type { Pin } from '../map/view';
import { hasWebGL, Orbit } from '../Orbit';
import { Btn, Seg, Sheet } from '../parts';
import { Amount, Balance, Bill, useLife } from './parts';
import { Plan } from './Plan';
import { ROOM_SIZE } from '../../core/roomSize';
import type { PropertySpec } from '../../game/api';
import { homes, mayMove, missionPay, moveCost, type Home, type HomeStep } from '../../game/life';

const STEPS: HomeStep[] = [1, 2, 3, 4, 5];
type HomeCard = Omit<Home, 'name'> & { name: Home['name'] | string; /** id among the properties of the player, '' for a home to rent */ mine: string };
/** A small home from an older save. Its owner keeps it, nobody else sees it. */
const kept = (q: PropertySpec): HomeCard => ({ id: `own-${q.id}`, mine: q.id, step: 5, name: q.name, district: q.district, x: q.x, y: q.y, room: q.kind === 'studio' ? 'studio' : 'onebed', rent: 0, price: q.price, garage: q.garage });
/** The ladder from the partition to a home of your own. */
export function Homes() {
  const { api, lang, tr, area, fmt, toast } = useUi(), { w, txt } = useLife(), p = useStore(api.profile), life = useStore(api.life.state), list = useMemo<HomeCard[]>(() => { const all = homes().map(h => ({ ...h, mine: h.step === 5 ? h.id : '' })); return [...all, ...api.properties.filter(q => p.properties.includes(q.id) && !all.some(h => h.mine === q.id)).map(kept)]; }, [p.properties]), mine = list.find(h => life.home ? h.id === life.home : !!h.mine && h.mine === p.home), home = mine?.id;
  const next = mine && STEPS[mine.step] ? list.find(h => h.step === mine.step + 1) : undefined, [id, setId] = useState((next ?? mine ?? list[0])?.id), pick = list.find(h => h.id === id), [step, setStep] = useState<HomeStep | 0>(pick?.step ?? 1), [side, setSide] = useState<'room' | 'map'>('room');
  const pins = useMemo<Pin[]>(() => list.map(h => ({ x: h.x, y: h.y, kind: h.id === home || p.properties.includes(h.mine) ? 'home' : 'forsale', active: h.id === id })), [list, id, home, p.properties]);
  const show = (h: HomeCard) => { setId(h.id); setStep(h.step); }, unfold = (n: HomeStep) => { if (n === step) return setStep(0); setStep(n); const h = pick?.step === n ? pick : list.find(x => x.id === home && x.step === n) ?? list.find(x => x.step === n); if (h) setId(h.id); };
  const near = (x: number, y: number) => { const h = [...list].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (h) show(h); };
  const own = !!pick && p.properties.includes(pick.mine), sale = pick?.step === 5, cost = pick ? moveCost(p, own ? pick.mine : pick.id) : null, short = cost?.short ?? 0, pay = useMemo(() => missionPay(p), [p.level]), runs = pay > 0 ? Math.ceil(short / pay) : 0, free = mayMove(p), pays = sale ? api.properties.find(q => q.id === pick.mine)?.rent ?? 0 : 0;
  const move = () => { if (!pick) return; if (own) { api.setHome(pick.mine); toast(w('moved')); } else toast(api.life.move(pick.id) ? w('moved') : tr('buy_failed')); };
  const foot = !pick ? undefined : pick.id === home ? <span class="state"><Icon n="home" size={20} />{w('here')}</span>
    : !free ? <span class="state"><Icon n="lock" size={20} />{w('later')}</span> : short > 0 ? <div class="lf-short"><b><Icon n="lock" size={20} />{w('short', { m: fmt.money(short) })}</b>{runs > 0 && <span>{runs === 1 ? w('mission1', { m: fmt.money(pay) }) : w('missions', { n: fmt.num(runs), m: fmt.money(pay) })}</span>}</div>
      : sale && !own ? <Btn look="go" onClick={move}>{tr('buy_for', { p: fmt.money(pick.price!) })}</Btn> : <Btn look="go" ic="home" onClick={move}>{w('move')}</Btn>;
  return <div class="bay lf-bay"><Sheet title="homes" note={<Balance />} foot={foot}>
    <ol class="lf-ladder" aria-label={w('ladder')}>{STEPS.map(n => {
      const at = list.filter(h => h.step === n), open = n === step, low = Math.min(...at.filter(h => !h.id.startsWith('own-')).map(h => h.price ?? h.rent)), here = mine?.step === n; if (!at.length) return null;
      return <li key={n} class={`lf-step ${here ? 'is-here' : ''}`}><button type="button" class="lf-head" aria-expanded={open} aria-current={here ? 'step' : undefined} onClick={() => unfold(n)}><span class="lf-plot"><Plan step={n} /></span><span class="lf-name"><b>{w(`h${n}`)}</b><small>{here ? <><Icon n="home" size={16} />{w('here')}</> : n === 5 ? fmt.money(low) : w('month', { m: fmt.money(low) })}</small></span><Icon n="down" size={20} /></button>
        {open && <div class="lf-open"><p>{w(`h${n}_note`)}</p>
          <div class="lf-offers" role="radiogroup" aria-label={w(`h${n}`)}>{at.map(h => <button key={h.id} type="button" role="radio" aria-checked={h.id === id} onClick={() => show(h)}><span class="row-main"><b>{area(h.district)}</b><small>{txt(h.name)}</small></span><span class="row-end"><b>{fmt.money(h.price ?? h.rent)}</b><small>{h.id === home ? w('here') : p.properties.includes(h.mine) ? tr('owned') : ''}</small></span></button>)}</div>
          {pick?.step === n && pick.id !== home && cost && (own ? cost.back > 0 : true) && <Bill>{!own && <Amount label={w(sale ? 'price' : 'first')} n={cost.first} />}{!sale && <Amount label={w('deposit')} n={cost.deposit} />}{cost.back > 0 && <Amount label={w('back')} n={cost.back} sign="-" />}<Amount label={w(cost.pay < 0 ? 'get' : 'pay')} n={Math.abs(cost.pay)} kind="sum" />{cost.keep > 0 && <Amount label={w('keep')} n={cost.keep} kind="side" />}<Amount label={w('have')} n={p.money} kind="side" /></Bill>}
          {pick?.step === n && <p class="hint">{[pick.garage > 0 && tr('garage_n', { n: fmt.num(pick.garage) }), pays > 0 && tr('rent_out', { p: fmt.money(pays) })].filter(Boolean).join(lang === 'hi' ? '। ' : '. ')}</p>}
        </div>}</li>;
    })}</ol><p class="hint">{w('scale')}</p>
  </Sheet>
    {side === 'map' ? <div class="bay-view lf-map"><MapView label={tr('homes')} pins={pins} focus={pick ? [pick.x, pick.y] : list.flatMap(h => [h.x, h.y])} focusKey={pick?.id ?? ''} maxK={.09} inset={{ l: 20, r: 20, t: 20, b: 130 }} onTap={near} /></div> : pick && <RoomView home={pick} />}
    {pick && <section class="bay-bar"><div><h2 dir="auto">{txt(pick.name)}</h2><small>{area(pick.district)}</small></div><Seg label={w('show')} value={side} onPick={setSide} items={[{ id: 'room', label: w('room') }, { id: 'map', label: w('map') }]} /></section>}
  </div>;
}

/** The real room behind a see-through area. A device that cannot show it gets the floor plan. */
function RoomView({ home }: { home: HomeCard }) {
  const { api } = useUi(), [box, size] = useSize<HTMLDivElement>(), { w } = useLife(), real = hasWebGL() && Object.hasOwn(ROOM_SIZE, home.room);
  useEffect(() => { const r = box.current?.getBoundingClientRect(); if (r?.width && real) api.room(home.room, (r.left + r.width / 2) / innerWidth, (r.top + r.height / 2) / innerHeight, home.mine || home.id); }, [real, home.room, home.mine || home.id, size.w, size.h]);
  useEffect(() => () => api.room(null), []);
  return <div class="bay-view" ref={box}><Orbit>{real ? <p class="lf-turn">{w('turn')}</p> : <div class="lf-blue"><Plan step={home.room === 'studio' ? 2 : home.room === 'onebed' ? 3 : home.step} /></div>}</Orbit></div>;
}
