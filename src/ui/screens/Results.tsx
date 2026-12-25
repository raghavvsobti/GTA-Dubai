import { useMemo, useState } from 'preact/hooks';
import type { Incident } from '../../game/api';
import { useRoadNames, useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { MapView } from '../map/MapView';
import type { Pin } from '../map/view';
import { Bar, Bi, Btn, Credit, Points } from '../parts';
import { SKILLS } from './Progress';

export function Results() {
  const { api, tr, tx, mission, watch, fmt } = useUi(), r = useStore(api.result), profile = useStore(api.profile), [at, setAt] = useState(-1);
  const routes = useMemo(() => r ? [{ line: r.path, main: true }] : [], [r]), pins = useMemo<Pin[]>(() => r ? r.incidents.map((i, n) => ({ x: i.x, y: i.y, kind: 'fault', text: String(n + 1), active: n === at })) : [], [r, at]);
  if (!r) return null;
  return <main class="results">
    <section class="verdict">
      <header class={`sign verdict-sign ${r.grade === 'Fail' ? 'verdict-fail' : ''}`}>
        <div class="verdict-grade" aria-label={`${tr('r_grade')} ${r.grade}`}><b>{r.grade === 'Fail' ? <Icon n="close" size={56} /> : r.grade}</b></div>
        <div><h1><Bi k={r.completed ? 'r_done' : 'r_stopped'} /></h1><p>{r.criticalFail ? `${tr('r_critical')}: ${tx(r.criticalFail)}` : r.mission ? mission(r.mission).title : tr(`mode_${r.mode}`)}</p><p class="verdict-facts"><span>{tr('r_overall')} {fmt.num(r.overall)}</span><span>{fmt.dist(r.distance)}</span><span>{fmt.time(r.time)}</span></p></div>
      </header>
      <div class="sheet-body">
        <div class="earned">{r.story && <span class={`award ${r.story.passed ? '' : 'award-no'}`}><Icon n={r.story.passed ? 'check' : 'restart'} size={18} />{tr(r.story.passed ? 'st_pass' : 'st_fail')}</span>}<b>{tr('u_xp', { n: fmt.num(r.xp) })}</b>{r.reward > 0 && <b>{fmt.money(r.reward)}</b>}{r.levelUp && <span class="award"><Icon n="star" size={18} />{tr('r_level_up', { n: profile.level })}</span>}{r.achievements.map(a => <span key={a} class="award"><Icon n="shield" size={18} />{tr('r_award')}: {tx(a)}</span>)}</div>
        <h2>{tr('r_skills')}</h2>
        <ul class="ranked">{SKILLS.map(k => { const v = r.skills[k]; return <li key={k}><span>{tr(`skill_${k}`)}</span><Bar value={v} tone={v !== null && v < 60 ? 'low' : undefined} /><b>{v === null ? <small>{tr('r_not_measured')}</small> : fmt.num(v)}</b></li>; })}</ul>
      </div>
      <footer class="sheet-foot">{r.story ? <><Btn onClick={() => api.go('menu')} data-back>{tr('open_menu')}</Btn><Btn look="go" ic={r.story.passed ? 'check' : 'restart'} onClick={() => { const b = api.story.view.value.beat; if (r.story!.passed && b && 'drive ride yard theory'.includes(b.t)) api.go('phone'); else void api.story.play(); }}>{tr(r.story.passed ? 'st_go' : 'st_again')}</Btn></> : <><Btn ic="restart" onClick={() => api.restart()}>{tr('r_again')}</Btn><Btn look="go" onClick={() => api.go('menu')} data-back>{tr('r_continue')}</Btn></>}</footer>
    </section>
    <section class="review">
      {r.path.length > 3 && api.graph && <div class="review-map"><MapView still label={tr('results')} routes={routes} pins={pins} focus={r.path} focusKey={r.id} inset={{ l: 30, r: 30, t: 50, b: 25 }} /><Credit /></div>}
      <div class="sheet-body">
        {api.clip.len > 0 && <Btn ic="film" onClick={() => watch(-1)}>{tr('rp_all')}</Btn>}
        <h2>{tr('r_mistakes')}</h2>
        {r.incidents.length ? <ol class="faults">{r.incidents.map((i, n) => <Fault key={n} i={i} n={n} open={at === n} onOpen={() => setAt(at === n ? -1 : n)} />)}</ol> : <p>{tr('r_none')}</p>}
        {r.good.length > 0 && <><h2>{tr('r_good')}</h2><Points ic="check" items={r.good.map(tx)} /></>}
        {r.practice.length > 0 && <><h2>{tr('r_practice')}</h2><Points ic="restart" items={r.practice.map(tx)} /></>}
      </div>
    </section>
  </main>;
}

function Fault({ i, n, open, onOpen }: { i: Incident; n: number; open: boolean; onOpen: () => void }) {
  const { api, watch, tr, tx, fmt } = useUi(), road = useRoadNames()(i.road)[0], p = i.penalty, ver = p?.verification === 'verified_primary' || p?.verification === 'verified_secondary' ? p.verification : 'other';
  return <li class={`fault fault-${i.severity}`}>
    <button class="fault-head" aria-expanded={open} onClick={onOpen}><span class="fault-n">{n + 1}</span><span class="row-main"><b>{tx(i.title)}</b><small>{fmt.list([road, i.count > 1 ? tr('r_times', { n: i.count }) : ''].filter(Boolean))}</small></span><span class="sev">{tr(`sev_${i.severity}`)}</span><Icon n="down" size={20} /></button>
    {open && <div class="fault-body"><p>{tx(i.detail)}</p>
      <dl><dt>{tr('r_why')}</dt><dd>{tx(i.why)}</dd><dt>{tr('r_fix')}</dt><dd>{tx(i.fix)}</dd></dl>
      {api.clip.marks[n] >= 0 && <Btn ic="film" onClick={() => watch(n)}>{tr('r_replay')}</Btn>}
      {p && <div class="law"><h3>{tr('r_law')}</h3><small>{tr('r_law_d')}</small><p>{fmt.list([p.fine === null ? tr('r_no_amount') : tr('r_fine', { p: fmt.money(p.fine) }), p.points ? tr('r_points', { n: p.points }) : ''].filter(Boolean))}</p>{p.note && <p>{tx(p.note)}</p>}<small class="ver"><Icon n={ver === 'verified_primary' ? 'check' : 'info'} size={16} />{tr(`ver_${ver}`)}</small></div>}
    </div>}
  </li>;
}
