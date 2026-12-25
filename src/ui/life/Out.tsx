import { useState } from 'preact/hooks';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { Btn, Sheet } from '../parts';
import { Balance, OutPic, useLife } from './parts';
import { outingCost, outings, type Way } from '../../game/life';

/** Evenings and days off. The picture of the chosen one fills the free side of the screen. */
export function Out() {
  const { api, fmt, place } = useUi(), { w, txt } = useLife(), p = useStore(api.profile), list = outings(p), [id, setId] = useState(list[0]?.id), [way, setWay] = useState<Way>('taxi'), o = list.find(x => x.id === id);
  if (!o) return <Sheet title="m_goout">{null}</Sheet>;
  // Without a licence nobody drives there.
  const free = api.licensed(), how: Way = o.taxi === undefined ? 'drive' : free ? way : 'taxi', total = outingCost(o, how), missing = o.needs.filter(n => !n.ok), short = total - p.money;
  const foot = missing.length ? <span class="state"><Icon n="lock" size={20} />{w('needs')}: {fmt.list(missing.map(n => w(`n_${n.id}`)))}</span> : o.wait > 0 ? <span class="state"><Icon n="clock" size={20} />{w('wait', { n: fmt.num(o.wait) })}</span> : short > 0 ? <span class="state"><Icon n="lock" size={20} />{w('short', { m: fmt.money(short) })}</span> : <Btn look="go" onClick={() => api.life.go(o.id, how)}>{w('go', { m: fmt.money(total) })}</Btn>;
  return <div class="bay lf-bay lf-out"><Sheet title="m_goout" note={<Balance />} foot={foot}>
    <ul class="lf-outs">{list.map(x => <li key={x.id}><button type="button" class="lf-outing" aria-pressed={x.id === id} onClick={() => setId(x.id)}><OutPic id={x.id} src={x.picture} /><span class="row-main"><b>{txt(x.name)}</b><small>{place(x.at)}</small></span><span class="row-end"><b>{fmt.money(x.cost)}</b><small>{fmt.clock(x.from * 3600)}</small></span></button>
      {x.id === id && <div class="lf-about"><p>{txt(x.what)}</p>
        <dl class="specs"><div><dt>{w('when')}</dt><dd>{w('from', { t: fmt.clock(x.from * 3600) })}</dd></div>{x.needs.length > 0 && <div><dt>{w('needs')}</dt><dd>{x.needs.map(n => <span key={n.id} class={`lf-need ${n.ok ? '' : 'is-missing'}`}><Icon n={n.ok ? 'check' : 'lock'} size={18} />{w(`n_${n.id}`)}<small>{w(n.ok ? 'have_it' : 'miss_it')}</small></span>)}</dd></div>}</dl>
        {x.taxi !== undefined && <fieldset class="lf-way"><legend>{w('way')}</legend><div role="radiogroup" aria-label={w('way')}>{(['drive', 'taxi'] as const).map(k => { const shut = k === 'drive' && !free; return <button key={k} type="button" role="radio" aria-checked={how === k} aria-disabled={shut} onClick={() => { if (!shut) setWay(k); }}><i /><span><b>{w(k === 'drive' && x.id === 'club' ? 'juice' : k)}</b><small>{shut ? w('needs') + ': ' + w('n_licence') : k === 'taxi' ? w('taxi_note', { m: fmt.money(x.taxi!) }) : w('drive_note')}</small></span></button>; })}</div>{x.id === 'club' && <p><Icon n="shield" size={22} />{w('zero')}</p>}</fieldset>}
      </div>}</li>)}</ul>
  </Sheet>
    <div class="bay-view lf-big"><OutPic key={o.id} id={o.id} src={o.picture} /></div>
    <section class="bay-bar"><div><h2 dir="auto">{txt(o.name)}</h2><small>{place(o.at)}</small></div>{o.been > 0 && <span class="lf-been"><Icon n="flag" size={18} />{w('been', { n: fmt.num(o.been) })}</span>}</section>
  </div>;
}
