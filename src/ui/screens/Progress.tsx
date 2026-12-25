import { useMemo, useState } from 'preact/hooks';
import type { SkillKey } from '../../game/api';
import { useRoadNames, useStore, useUi } from '../ctx';
import { Icon } from '../icons';
import { Bar, Empty, Sheet, Tabs } from '../parts';

export const SKILLS: SkillKey[] = ['lane', 'speed', 'indicator', 'route', 'following', 'mirrors', 'signals', 'braking', 'steering', 'hazard', 'parking'];

export function Progress() {
  const { api, tr, tx, area, mission, fmt } = useUi(), road = useRoadNames(), p = useStore(api.profile), [view, setView] = useState<'skills' | 'places' | 'awards' | 'history'>('skills');
  const top = (r: Record<string, number>, n: number) => Object.entries(r).sort((a, b) => b[1] - a[1]).slice(0, n);
  const districts = useMemo(() => top(p.districts, 30), [p.districts]), roads = useMemo(() => top(p.roads, 15), [p.roads]), awards = Object.entries(p.achievements).sort((a, b) => b[1].localeCompare(a[1]));
  const ranked = (rows: [string, number][], show: (n: number) => string, name: (k: string) => string) => <ul class="ranked">{rows.map(([k, v]) => <li key={k}><span>{name(k)}</span><Bar value={v / rows[0][1] * 100} /><b>{show(v)}</b></li>)}</ul>;
  return <Sheet title="progress" side={<><div class="tally"><div><b>{tr('level', { n: p.level })}</b><small>{tr('u_xp', { n: fmt.num(p.xp) })}</small></div><div><b>{fmt.dist(p.distance)}</b><small>{tr('odometer')}</small></div><div><b>{fmt.num(p.streak.days)}</b><small>{tr('p_streak')}</small></div></div>
    <Tabs label={tr('progress')} value={view} onPick={setView} items={[{ id: 'skills', label: tr('p_skills') }, { id: 'places', label: tr('p_places') }, { id: 'awards', label: tr('p_awards') }, { id: 'history', label: tr('p_history') }]} /></>}>
    {view === 'skills' && <ul class="ranked">{SKILLS.map(k => { const v = p.skills[k] || null; return <li key={k}><span>{tr(`skill_${k}`)}</span><Bar value={v} tone={v !== null && v < 60 ? 'low' : undefined} /><b>{v === null ? <small>{tr('p_no_skill')}</small> : fmt.num(v)}</b></li>; })}</ul>}
    {view === 'places' && (districts.length ? <><h2>{tr('p_districts')}</h2>{ranked(districts, fmt.dist, area)}{roads.length > 0 && <><h2>{tr('p_roads')}</h2>{ranked(roads, fmt.dist, k => road(k)[0])}</>}</> : <Empty ic="road">{tr('p_no_places')}</Empty>)}
    {view === 'awards' && (awards.length ? <ul class="awards">{awards.map(([name, when]) => <li key={name}><Icon n="shield" /><b>{tx(name)}</b><small>{fmt.date(when)}</small></li>)}</ul> : <Empty ic="shield">{tr('p_no_awards')}</Empty>)}
    {view === 'history' && (p.history.length ? <div class="rows">{p.history.map(h => <div key={h.id} class="row"><span class={`grade grade-${h.grade}`}>{h.grade === 'Fail' ? '×' : h.grade}</span><span class="row-main"><b>{h.mission ? mission(h.mission).title : tr(`mode_${h.mode}`)}</b><small>{fmt.date(h.date)}</small></span><span class="row-end"><b>{fmt.dist(h.distance)}</b><small>{h.completed ? fmt.time(h.time) : tr('p_unfinished')}</small></span></div>)}</div> : <Empty ic="clock">{tr('p_no_history')}</Empty>)}
  </Sheet>;
}
