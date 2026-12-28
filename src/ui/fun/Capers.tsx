/** The shelf of the capers: a picture for each, its hook, its medal, and the things they gave. All of them are open. */
import '../css/fun.css';
import { CAPERS } from '../../game/capers/list';
import { best, hasBonus, hasItem } from '../../game/capers/pay';
import type { Def } from '../../game/capers/types';
import { at3, cw } from '../../game/capers/words';
import { useStore, useUi } from '../ctx';
import { Pic, Sheet } from '../parts';
import { Medals } from './CaperHud';

export function Capers() {
  const { api, lang, fmt } = useUi(), p = useStore(api.profile), i = at3(lang), seen = p.discovered, items = CAPERS.filter(d => hasItem(seen, d.item.id)), wear = (roof?: string) => api.profile.patch({ roof, updated: new Date().toISOString() });
  const card = (d: Def) => <li key={d.id}><button type="button" class="cap-tile" onClick={() => { api.capers.start(d.id); }}><Pic src={api.capers.picture(d.id) ?? `./capers/${d.id}.webp`} /><span class="cap-info"><b dir="auto">{d.name[i]}</b><span dir="auto">{d.hook[i]}</span><small><Medals n={best(seen, d.id)} bonus={hasBonus(seen, d.id)} /><span>{d.at.place[i]} · {cw('mins', lang, { n: fmt.num(d.mins) })}</span></small></span></button></li>;
  return <Sheet wide title="x_title" note={<b>{fmt.num(CAPERS.filter(d => best(seen, d.id)).length)} / {fmt.num(CAPERS.length)}</b>}>
    <div class="cap-shelf"><header><h2>{cw('shelf', lang)}</h2><p class="hint">{cw('how', lang)}</p></header><ul>{CAPERS.map(card)}</ul>
      {items.length > 0 && <section class="fun-rewards"><h3>{cw('roof', lang)}</h3><div class="fun-choices"><button type="button" aria-pressed={!p.roof} onClick={() => wear(undefined)}>{cw('none', lang)}</button>{items.map(d => <button type="button" key={d.id} aria-pressed={p.roof === d.item.id} onClick={() => wear(d.item.id)}>{d.item.name[i]}</button>)}</div></section>}
    </div>
  </Sheet>;
}
