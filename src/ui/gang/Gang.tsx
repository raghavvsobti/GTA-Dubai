/** The page of Gangster mode: what it is, how far you are, the goals of the day, and the way in. */
import '../css/gang.css';
import { useState } from 'preact/hooks';
import { DARES } from '../../game/gang/dares';
import { JUMPS } from '../../game/gang/sites';
import { GOALS } from '../../game/gang/goals';
import { rankOf, RANKS, toNext } from '../../game/gang/ranks';
import { gw } from '../../game/gang/text';
import { kw } from '../../game/khalas/causes';
import { BIKE_CARS } from '../../game/fun/bikes';
import { CARS } from '../../game/content';
import { fw } from '../../game/fun/words';
import { lastPlan } from '../explore/plan';
import { yw } from '../explore/words';
import { Garage } from '../garage/Garage';
import { ART } from '../art';
import { useUi } from '../ctx';
import { Icon } from '../icons';
import { Behind, Btn } from '../parts';
import { Hints } from '../play/Hints';

export function Gang() {
  const { api, lang, tr, tx, back, fmt } = useUi(), g = api.gang, s = g.save, [grown, set] = useState(s.adult), was = lastPlan(), own = api.profile.value.cars[api.profile.value.activeCar]?.spec, [car, take] = useState(s.car || was.car || own || CARS[0].id), [picking, pick] = useState(false), next = toNext(s.earned), r = rankOf(s.earned);
  if (picking) return <Garage title={yw('car', lang)} car={car} onPick={take} onBack={() => pick(false)} go={{ text: fw('take', lang), ic: 'check', act: () => { g.start(car); pick(false); } }} />;
  return <main class="gang-page"><Behind src={ART.firstCity} />
    <section class="gang-sheet">
      <header class="sheet-sign"><button class="sign-back" aria-label={tr('back')} data-back onClick={back}><Icon n="back" flip /></button><div class="brief-title"><h1>{gw('title', lang)}</h1><p>{gw('fiction', lang)}</p></div></header>
      <div class="gang-body"><p>{gw('about', lang)}</p>
        {grown && <><dl class="facts"><div><dt class="fact-small">{RANKS[r].name[lang]}</dt><dd>{gw('rank', lang)}</dd></div><div><dt>{gw('aed', lang, { n: fmt.num(s.cash) })}</dt><dd>{gw('cash', lang)}</dd></div></dl>{next > 0 && <small class="hint">{gw('next', lang, { n: fmt.num(next) })}</small>}
          <button type="button" class="btn btn-plain" onClick={() => pick(true)}><Icon n="showroom" size={20} /> {tx([...CARS, ...BIKE_CARS].find(c => c.id === car)?.name ?? '')}</button>
          {g.van() && <p class="gang-van"><Icon n="pin" size={20} /><span>{gw('vans', lang)}</span><b>{g.van()}</b></p>}
          <p class="gang-van"><Icon n="star" size={20} /><span>{gw('places', lang)}</span><b dir="ltr">{fmt.num(s.dares.length)} / {fmt.num(DARES.length)}</b></p><p class="gang-van"><Icon n="star" size={20} /><span>{gw('ramps', lang)}</span><b dir="ltr">{fmt.num(s.jumps.length)} / {fmt.num(JUMPS.length)}</b></p>
          <button type="button" class="btn btn-plain" onClick={() => dispatchEvent(new CustomEvent('dd-khalas'))}>{kw('book', lang)}</button>
          <h2>{gw('goals', lang)}</h2><ul class="gang-goals">{g.today().map(q => <li key={q.id} data-done={q.done}><Icon n={q.done ? 'check' : 'star'} size={20} /><span>{GOALS[q.id].text[lang]}</span><b>{q.done ? gw('done', lang) : gw('aed', lang, { n: fmt.num(GOALS[q.id].pay) })}</b></li>)}</ul></>}</div>
      <footer class="sheet-foot">{grown ? <Btn look="go" ic="play" onClick={() => void g.play()}>{gw('play', lang)}</Btn> : <Btn look="go" ic="check" onClick={() => { g.grown(); set(true); }}>{gw('adult', lang)}</Btn>}</footer>
      <Hints items={['ok', 'back']} />
    </section>
  </main>;
}
