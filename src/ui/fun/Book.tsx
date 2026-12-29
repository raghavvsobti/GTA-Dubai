import '../css/fun.css';
import { useMemo } from 'preact/hooks';
import { AREAS, nextReward, REWARDS } from '../../game/fun/rewards';
import { fw, three } from '../../game/fun/words';
import { kw } from '../../game/khalas/causes';
import { photosIn } from '../../game/photos';
import { endPoint, nameIn, type Sight } from '../../game/sights';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { Bar, Sheet } from '../parts';

/** The sticker book: one stamp for your own photo of each of the 99 places, by area, and what the stamps unlock. */
export function Book() {
  const { api, lang, fmt } = useUi(), list = useStore(api.sights.list), p = useStore(api.profile), have = useMemo(() => photosIn(p.discovered), [p.discovered]), k = have.size, of = api.sights.total, next = nextReward(k);
  const pages = useMemo(() => Object.keys(AREAS).map(g => ({ g, places: list.filter(s => s.group === g) })).filter(q => q.places.length), [list]);
  const go = (s: Sight) => void api.explore({ at: endPoint(s) });
  const choose = (o: { plate?: string; xpaint?: string }) => api.profile.patch({ ...o, updated: new Date().toISOString() });
  const paints = REWARDS.filter(r => r.paint), plates = REWARDS.filter(r => r.plate);
  return <Sheet wide title="x_title" note={<div class="fun-sum"><b>{fw('stamps', lang, { k: fmt.num(k), n: fmt.num(of) })}</b><Bar value={k / of * 100} /></div>}>
    <div class="fun-pages">
      <h2>{fw('book', lang)}</h2>
      <p class="hint">{fw('how', lang)}{next && <> {fw('next', lang, { n: fmt.num(next.at), r: three(next.name, lang) })}</>}</p>
      <button type="button" class="btn btn-plain" onClick={() => dispatchEvent(new CustomEvent('dd-khalas'))}>{kw('book', lang)}</button>
      <section class="fun-rewards" aria-label={fw('rewards', lang)}>
        <h3>{fw('paint', lang)}</h3>
        <div class="fun-choices"><button type="button" aria-pressed={!p.xpaint} onClick={() => choose({ xpaint: undefined })}>{fw('usual', lang)}</button>
          {paints.map(r => <button type="button" key={r.at} class="fun-swatch" style={{ '--swatch': r.paint! }} disabled={k < r.at} aria-pressed={p.xpaint === r.paint} onClick={() => choose({ xpaint: r.paint })}><i>{k < r.at && <Icon n="lock" size={16} />}</i><span>{three(r.name, lang)}{k < r.at && <small>{fw('locked', lang, { n: fmt.num(r.at) })}</small>}</span></button>)}</div>
        <h3>{fw('plate', lang)}</h3>
        <div class="fun-choices"><button type="button" aria-pressed={!p.plate} onClick={() => choose({ plate: undefined })}>{fw('usual', lang)}</button>
          {plates.map(r => <button type="button" key={r.at} class="fun-plate" disabled={k < r.at} aria-pressed={p.plate === r.plate} onClick={() => choose({ plate: r.plate })}><b dir="ltr">DUBAI {r.plate}</b>{k < r.at && <small><Icon n="lock" size={14} /> {fw('locked', lang, { n: fmt.num(r.at) })}</small>}</button>)}</div>
      </section>
      {pages.map(({ g, places }) => { const n = places.filter(s => have.has(s.n)).length; return <section key={g} class="fun-page">
        <h3><span>{three(AREAS[g], lang)}</span><small dir="ltr">{fmt.num(n)} / {fmt.num(places.length)}</small></h3><Bar value={n / places.length * 100} />
        <ul>{places.map(s => <li key={s.n}><button type="button" class={have.has(s.n) ? 'fun-got' : ''} onClick={() => go(s)}><i><b>{fmt.num(s.n)}</b>{have.has(s.n) && <Icon n="check" size={16} />}</i><span dir="auto">{nameIn(s, lang)}</span></button></li>)}</ul>
      </section>; })}
    </div>
  </Sheet>;
}
