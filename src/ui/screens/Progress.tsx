import { useMemo } from 'preact/hooks';
import type { SkillKey } from '../../game/api';
import { useRoadNames, useStore, useUi } from '../ctx';
import { xpFor } from '../../game/content';
import { LOOK } from '../../game/story/types';
import { Bar, Sheet } from '../parts';
import { usePlay } from '../play/use';
import { Face } from '../story';

export const SKILLS: SkillKey[] = ['lane', 'speed', 'indicator', 'route', 'following', 'mirrors', 'signals', 'braking', 'steering', 'hazard', 'parking'];

/** What you have reached, as things of the road: your licence card, a wall of street signs and plates, stamps in the ink of an office. */
export function Progress() {
  const { api, tr, tx, area, mission, fmt, lang } = useUi(), { w } = usePlay(), road = useRoadNames(), p = useStore(api.profile), v = useStore(api.story.view), paper = api.licensed();
  const top = (r: Record<string, number>, n: number) => Object.entries(r).sort((a, b) => b[1] - a[1]).slice(0, n), seen = p.discovered.filter(k => k.startsWith('sight:')).length;
  const districts = useMemo(() => top(p.districts, 12), [p.districts]), roads = useMemo(() => top(p.roads, 10), [p.roads]), awards = Object.entries(p.achievements).sort((a, b) => b[1].localeCompare(a[1]));
  const skills = SKILLS.filter(k => p.skills[k]).sort((a, b) => p.skills[b] - p.skills[a]), low = xpFor(p.level), up = xpFor(p.level + 1) - low, facts: [string, string][] = [[tr('odometer'), fmt.dist(p.distance)], [tr('p_places'), w('m_seen', { n: fmt.num(seen), of: fmt.num(api.sights.total) })], [tr('p_streak'), fmt.num(p.streak.days)]];
  return <Sheet wide title="progress"><div class="prog">
    <section class="lic" aria-label={tr('level', { n: fmt.num(p.level) })}><header><b>{tr('app')}</b><span>{paper ? tr('level', { n: fmt.num(p.level) }) : tr('needs_licence')}</span></header><div class="lic-face"><Face who="hero" look={v.state?.look ?? LOOK} name={p.name} alone /></div><div class="lic-main"><h2 dir="auto">{p.name}</h2><dl>{facts.map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl></div><b class="lic-level">{fmt.num(p.level)}</b><footer><Bar value={Math.max(0, Math.min(100, (p.xp - low) / up * 100))} /><span>{tr('u_xp', { n: fmt.num(p.xp) })}</span></footer></section>
    <div class="prog-wall">
      <section><h2>{tr('p_roads')}</h2>{roads.length ? <ul class="plates">{roads.map(([k, d]) => { const [name, other] = road(k); return <li key={k} class="plate-road"><b dir="auto">{name}</b>{other && <span lang={lang === 'ar' ? 'en' : 'ar'} dir="auto">{other}</span>}<em>{fmt.dist(d)}</em></li>; })}</ul> : <p class="hint">{tr('p_no_places')}</p>}</section>
      {districts.length > 0 && <section><h2>{tr('p_districts')}</h2><ul class="plates">{districts.map(([k, d]) => <li key={k} class="plate-area"><b dir="auto">{area(k)}</b><em>{fmt.dist(d)}</em></li>)}</ul></section>}
      <section><h2>{tr('p_awards')}</h2>{awards.length ? <ul class="stamps">{awards.map(([name, when]) => <li key={name}><b dir="auto">{tx(name)}</b><small>{fmt.date(when)}</small></li>)}</ul> : <p class="hint">{tr('p_no_awards')}</p>}</section>
      {skills.length > 0 && <section><h2>{tr('p_skills')}</h2><ul class="ranked">{skills.map(k => <li key={k}><span>{tr(`skill_${k}`)}</span><Bar value={p.skills[k]} tone={p.skills[k] < 60 ? 'low' : undefined} /><b>{fmt.num(p.skills[k])}</b></li>)}</ul></section>}
      {p.history.length > 0 && <section><h2>{tr('p_history')}</h2><div class="rows">{p.history.slice(0, 12).map(h => <div key={h.id} class="row"><span class={`grade grade-${h.grade}`}>{h.grade === 'Fail' ? '×' : h.grade}</span><span class="row-main"><b>{h.mission ? mission(h.mission).title : tr(`mode_${h.mode}`)}</b><small>{fmt.date(h.date)}</small></span><span class="row-end"><b>{fmt.dist(h.distance)}</b><small>{h.completed ? fmt.time(h.time) : tr('p_unfinished')}</small></span></div>)}</div></section>}
    </div>
  </div></Sheet>;
}
