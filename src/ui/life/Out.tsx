import { useState } from 'preact/hooks';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { Btn, Frame, Sheet } from '../parts';
import { Balance, OutPic, useLife } from './parts';
import { outingCost, outings, type Way } from '../../game/life';

/** Evenings and days off. The picture of the chosen one fills the free side of the screen. */
export function Out() {
  const { api, fmt, place } = useUi(), { w, txt } = useLife(), p = useStore(api.profile), list = outings(p), [id, setId] = useState(list[0]?.id), [way, setWay] = useState<Way>('taxi'), o = list.find(x => x.id === id);
  if (!o) return <Sheet title="m_goout">{null}</Sheet>;
  // Without a licence nobody drives there.
  const free = api.licensed(), how: Way = o.taxi === undefined ? 'drive' : free ? way : 'taxi', total = outingCost(o, how), missing = o.needs.filter(n => !n.ok), short = total - p.money;
  const shut = missing.length ? <><Icon n="lock" size={20} />{w('needs')}: {w(`n_${missing[0].id}`)}</> : o.wait > 0 ? <><Icon n="clock" size={20} />{w('wait', { n: fmt.num(o.wait) })}</> : short > 0 ? <><Icon n="lock" size={20} />{w('short', { m: fmt.money(short) })}</> : null;
  return <Frame title="m_goout" cls="lf-out" note={<Balance />} act={shut ? <p class="show-short">{shut}</p> : <Btn look="go" onClick={() => api.life.go(o.id, how)}>{w('go', { m: fmt.money(total) })}</Btn>}
    view={<div class="show-back"><OutPic key={o.id} id={o.id} src={o.picture} /></div>}
    card={<><header><h2 dir="auto">{txt(o.name)}</h2><small>{[place(o.at), w('from', { t: fmt.clock(o.from * 3600) }), o.been > 0 && w('been', { n: fmt.num(o.been) })].filter(Boolean).join(' · ')}</small></header><p>{txt(o.what)}</p>
      {o.taxi !== undefined && <fieldset class="lf-way"><legend>{w('way')}</legend><div role="radiogroup" aria-label={w('way')}>{(['drive', 'taxi'] as const).map(k => { const no = k === 'drive' && !free; return <button key={k} type="button" role="radio" aria-checked={how === k} aria-disabled={no} onClick={() => { if (!no) setWay(k); }}><i /><span><b>{w(k === 'drive' && o.id === 'club' ? 'juice' : k)}</b><small>{no ? w('needs') + ': ' + w('n_licence') : k === 'taxi' ? w('taxi_note', { m: fmt.money(o.taxi!) }) : w('drive_note')}</small></span></button>; })}</div>{o.id === 'club' && <p><Icon n="shield" size={22} />{w('zero')}</p>}</fieldset>}</>}
    strip={list.map(x => <button key={x.id} type="button" class="car-tile" aria-pressed={x.id === id} onClick={() => setId(x.id)}><span class="car-photo"><OutPic id={x.id} src={x.picture} /></span>{x.needs.some(n => !n.ok) && <span class="tile-tag"><Icon n="lock" size={16} /></span>}<b dir="auto">{txt(x.name)}</b><small>{fmt.money(x.cost)}</small></button>)} />;
}
