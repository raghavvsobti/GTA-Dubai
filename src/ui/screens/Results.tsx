import { useMemo, useState } from 'preact/hooks';
import type { Incident } from '../../game/api';
import { useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { MapView } from '../map/MapView';
import type { Pin } from '../map/view';
import { Bar, Bi, Btn } from '../parts';
import { SKILLS } from './Progress';

export function Results() {
  const { api, tr, fmt } = useUi(), r = useStore(api.result), profile = useStore(api.profile), [at, setAt] = useState(-1);
  const routes = useMemo(() => r ? [{ line: r.path, main: true }] : [], [r]), pins = useMemo<Pin[]>(() => r ? r.incidents.map((i, n) => ({ x: i.x, y: i.y, kind: 'fault', text: String(n + 1), active: n === at })) : [], [r, at]);
  if (!r) return null;
  return <main class="results">
    <section class="verdict">
      <header class={`sign verdict-sign ${r.grade === 'Fail' ? 'verdict-fail' : ''}`}>
        <div class="verdict-grade" aria-label={`${tr('r_grade')} ${r.grade}`}><b>{r.grade === 'Fail' ? <Icon n="close" size={56} /> : r.grade}</b></div>
        <div><h1><Bi k={r.completed ? 'r_done' : 'r_stopped'} /></h1><p>{r.criticalFail ? `${tr('r_critical')}: ${r.criticalFail}` : r.mission?.title ?? r.reason}</p><p class="verdict-facts"><span>{tr('r_overall')} {fmt.num(r.overall)}</span><span>{fmt.dist(r.distance)}</span><span>{fmt.time(r.time)}</span></p></div>
      </header>
      <div class="sheet-body">
        <div class="earned"><b>{tr('u_xp', { n: fmt.num(r.xp) })}</b><b>{fmt.money(r.reward)}</b>{r.levelUp && <span class="award"><Icon n="star" size={18} />{tr('r_level_up', { n: profile.level })}</span>}{r.achievements.map(a => <span key={a} class="award"><Icon n="shield" size={18} />{tr('r_award')}: {a}</span>)}</div>
        <h2>{tr('r_skills')}</h2>
        <ul class="ranked">{SKILLS.map(k => { const v = r.skills[k]; return <li key={k}><span>{tr(`skill_${k}`)}</span><Bar value={v} tone={v !== null && v < 60 ? 'low' : undefined} /><b>{v === null ? <small>{tr('r_not_measured')}</small> : fmt.num(v)}</b></li>; })}</ul>
      </div>
      <footer class="sheet-foot"><Btn ic="restart" onClick={() => api.restart()}>{tr('r_again')}</Btn><Btn look="go" onClick={() => api.go('menu')} data-back>{tr('r_continue')}</Btn></footer>
    </section>
    <section class="review">
      {r.path.length > 3 && api.graph && <div class="review-map"><MapView still label={tr('results')} routes={routes} pins={pins} focus={r.path} focusKey={r.id} inset={{ l: 30, r: 30, t: 50, b: 25 }} /></div>}
      <div class="sheet-body">
        <h2>{tr('r_mistakes')}</h2>
        {r.incidents.length ? <ol class="faults">{r.incidents.map((i, n) => <Fault key={n} i={i} n={n} open={at === n} onOpen={() => setAt(at === n ? -1 : n)} />)}</ol> : <p>{tr('r_none')}</p>}
        {r.good.length > 0 && <><h2>{tr('r_good')}</h2><ul class="ticks">{r.good.map(g => <li key={g}><Icon n="check" size={18} />{g}</li>)}</ul></>}
        {r.practice.length > 0 && <><h2>{tr('r_practice')}</h2><ul class="ticks">{r.practice.map(g => <li key={g}><Icon n="restart" size={18} />{g}</li>)}</ul></>}
      </div>
    </section>
  </main>;
}

function Fault({ i, n, open, onOpen }: { i: Incident; n: number; open: boolean; onOpen: () => void }) {
  const { api, tr, fmt } = useUi(), p = i.penalty, ver = p?.verification === 'verified_primary' || p?.verification === 'verified_secondary' ? p.verification : 'other';
  return <li class={`fault fault-${i.severity}`}>
    <button class="fault-head" aria-expanded={open} onClick={onOpen}><span class="fault-n">{n + 1}</span><span class="row-main"><b>{i.title}</b><small>{i.road}{i.count > 1 && `, ${tr('r_times', { n: i.count })}`}</small></span><span class="sev">{tr(`sev_${i.severity}`)}</span><Icon n="down" size={20} /></button>
    {open && <div class="fault-body"><p>{i.detail}</p>
      <dl><dt>{tr('r_why')}</dt><dd>{i.why}</dd><dt>{tr('r_fix')}</dt><dd>{i.fix}</dd></dl>
      <Btn ic="film" onClick={() => api.replay(n)}>{tr('r_replay')}</Btn>
      {p && <div class="law"><h3>{tr('r_law')}</h3><small>{tr('r_law_d')}</small><p>{[p.fine === null ? tr('r_no_amount') : tr('r_fine', { p: fmt.money(p.fine) }), p.points ? tr('r_points', { n: p.points }) : ''].filter(Boolean).join(', ')}</p>{p.note && <p>{p.note}</p>}<small class="ver"><Icon n={ver === 'verified_primary' ? 'check' : 'info'} size={16} />{tr(`ver_${ver}`)}</small></div>}
    </div>}
  </li>;
}
