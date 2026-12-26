import { useMemo } from 'preact/hooks';
import type { SkillKey } from '../../game/api';
import { useRoadNames, useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { xpFor } from '../../game/content';
import { Bar, Empty, Sheet } from '../parts';

export const SKILLS: SkillKey[] = ['lane', 'speed', 'indicator', 'route', 'following', 'mirrors', 'signals', 'braking', 'steering', 'hazard', 'parking'];

export function Progress() {
  const { api, tr, tx, area, mission, fmt } = useUi(), road = useRoadNames(), p = useStore(api.profile);
  const top = (r: Record<string, number>, n: number) => Object.entries(r).sort((a, b) => b[1] - a[1]).slice(0, n);
  const districts = useMemo(() => top(p.districts, 10), [p.districts]), roads = useMemo(() => top(p.roads, 10), [p.roads]), awards = Object.entries(p.achievements).sort((a, b) => b[1].localeCompare(a[1]));
  const ranked = (rows: [string, number][], show: (n: number) => string, name: (k: string) => string) => <ul class="ranked">{rows.map(([k, v]) => <li key={k}><span>{name(k)}</span><Bar value={v / rows[0][1] * 100} /><b>{show(v)}</b></li>)}</ul>;
  const skills = SKILLS.filter(k => p.skills[k]).sort((a, b) => p.skills[b] - p.skills[a]), low = xpFor(p.level), up = xpFor(p.level + 1) - low;
  return <Sheet wide title="progress"><div class="tally"><div><b>{tr('level', { n: fmt.num(p.level) })}</b><Bar value={Math.max(0, Math.min(100, (p.xp - low) / up * 100))} /><small>{tr('u_xp', { n: fmt.num(p.xp) })}</small></div><div><b>{fmt.dist(p.distance)}</b><small>{tr('odometer')}</small></div><div><b>{fmt.num(p.streak.days)}</b><small>{tr('p_streak')}</small></div><div><b>{fmt.num(awards.length)}</b><small>{tr('p_awards')}</small></div></div>
    <div class="sets">
      <section class="set"><h2>{tr('p_skills')}</h2>{skills.length ? <ul class="ranked">{skills.map(k => <li key={k}><span>{tr(`skill_${k}`)}</span><Bar value={p.skills[k]} tone={p.skills[k] < 60 ? 'low' : undefined} /><b>{fmt.num(p.skills[k])}</b></li>)}</ul> : <Empty ic="road">{tr('p_no_skill')}</Empty>}</section>
      <section class="set"><h2>{tr('p_awards')}</h2>{awards.length ? <ul class="awards">{awards.map(([name, when]) => <li key={name}><Icon n="shield" /><b>{tx(name)}</b><small>{fmt.date(when)}</small></li>)}</ul> : <Empty ic="shield">{tr('p_no_awards')}</Empty>}</section>
      {p.history.length > 0 && <section class="set"><h2>{tr('p_history')}</h2><div class="rows">{p.history.slice(0, 12).map(h => <div key={h.id} class="row"><span class={`grade grade-${h.grade}`}>{h.grade === 'Fail' ? '×' : h.grade}</span><span class="row-main"><b>{h.mission ? mission(h.mission).title : tr(`mode_${h.mode}`)}</b><small>{fmt.date(h.date)}</small></span><span class="row-end"><b>{fmt.dist(h.distance)}</b><small>{h.completed ? fmt.time(h.time) : tr('p_unfinished')}</small></span></div>)}</div></section>}
      {districts.length > 0 && <section class="set"><h2>{tr('p_districts')}</h2>{ranked(districts, fmt.dist, area)}</section>}
      {roads.length > 0 && <section class="set"><h2>{tr('p_roads')}</h2>{ranked(roads, fmt.dist, k => road(k)[0])}</section>}
    </div>
  </Sheet>;
}
